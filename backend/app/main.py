"""InduShield AI - backend API (detection and alerting only, nothing is blocked)."""
import io
import json
from pathlib import Path

import joblib
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app import alert_store

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "ml" / "models" / "classifier.joblib"
METADATA_PATH = BASE_DIR / "ml" / "models" / "metadata.json"

MAX_UPLOAD_MB = 25
MAX_ROWS = 50_000
MAX_ALERTS_PER_UPLOAD = 20

app = FastAPI(title="InduShield AI API")

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)

try:
    model = joblib.load(MODEL_PATH)
    FEATURES = list(model.feature_names_in_)
except Exception as exc:
    model = None
    FEATURES = []
    print(f"WARNING: could not load model: {exc}")


def numeric_columns():
    cols = []
    try:
        first_step = model.steps[0][1]
        for name, _, columns in first_step.transformers_:
            if name == "num":
                cols = list(columns)
    except Exception:
        pass
    return cols


class StatusUpdate(BaseModel):
    status: str


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": model is not None}


@app.get("/api/model/metrics")
def model_metrics():
    if not METADATA_PATH.exists():
        raise HTTPException(503, "Model metadata is not available.")
    return json.loads(METADATA_PATH.read_text(encoding="utf-8"))


@app.post("/api/analyze/csv")
async def analyze_csv(file: UploadFile = File(...)):
    if model is None:
        raise HTTPException(503, "Model is not available.")
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(400, "Please upload a .csv file.")

    raw = await file.read()
    if len(raw) > MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"File is larger than {MAX_UPLOAD_MB} MB.")

    try:
        df = pd.read_csv(io.BytesIO(raw), nrows=MAX_ROWS + 1, low_memory=False)
    except Exception:
        raise HTTPException(400, "Could not read this file as a CSV.")

    if df.empty:
        raise HTTPException(400, "The CSV has no rows.")
    if len(df) > MAX_ROWS:
        raise HTTPException(400, f"Too many rows (limit is {MAX_ROWS}).")

    missing = [c for c in FEATURES if c not in df.columns]
    if missing:
        raise HTTPException(400, {"error": "CSV is missing required columns", "missing": missing})

    X = df[FEATURES].copy()
    for col in numeric_columns():
        if col in X.columns:
            X[col] = pd.to_numeric(X[col], errors="coerce")

    try:
        preds = model.predict(X)
        scores = model.predict_proba(X)[:, 1] if hasattr(model, "predict_proba") else None
    except Exception:
        raise HTTPException(400, "The data could not be processed by the model.")

    out = pd.DataFrame({"row": range(len(df)), "prediction": preds.astype(int)})
    out["attack_score"] = scores.round(4) if scores is not None else 1.0
    for col in ("ts", "src_ip", "dst_ip", "proto", "dst_port"):
        if col in df.columns:
            out[col] = df[col].values

    flagged = out[out["prediction"] == 1]

    # ---- Alert creation (grouped per source IP + protocol, with cooldown dedup) ----
    created, updated = [], []
    if len(flagged) > 0 and "src_ip" in flagged.columns:
        fl = flagged.copy()
        if "proto" not in fl.columns:
            fl["proto"] = "unknown"
        if "dst_ip" not in fl.columns:
            fl["dst_ip"] = "unknown"
        if "dst_port" not in fl.columns:
            fl["dst_port"] = -1
        groups = sorted(fl.groupby(["src_ip", "proto"]), key=lambda kv: len(kv[1]), reverse=True)
        for (src, proto), g in groups[:MAX_ALERTS_PER_UPLOAD]:
            alert, action = alert_store.record_detection(
                source_ip=str(src),
                protocol=str(proto),
                flow_count=int(len(g)),
                avg_score=float(g["attack_score"].mean()),
                distinct_targets=int(g["dst_ip"].nunique()),
                distinct_ports=int(g["dst_port"].nunique()),
                example_dst=str(g["dst_ip"].iloc[0]),
                file_name=file.filename,
            )
            (created if action == "created" else updated).append(alert["id"])

    return {
        "rows_analyzed": int(len(df)),
        "predicted_attacks": int(len(flagged)),
        "predicted_normal": int(len(df) - len(flagged)),
        "alerts_created": created,
        "alerts_updated": updated,
        "note": "attack_score is the model's score, not a calibrated probability. "
        "A flagged row needs investigation; it is not a confirmed attack.",
        "flagged_preview": flagged.head(50).to_dict(orient="records"),
    }


@app.get("/api/alerts")
def api_list_alerts(search: str = "", severity: str = "all", status: str = "all",
                    page: int = 1, pageSize: int = 10):
    return alert_store.list_alerts(search, severity, status, max(page, 1), min(max(pageSize, 1), 100))


@app.get("/api/alerts/all")
def api_all_alerts():
    return alert_store.all_alerts()


@app.get("/api/alerts/recent")
def api_recent_alerts(limit: int = 6):
    return alert_store.all_alerts()[: min(max(limit, 1), 50)]


@app.get("/api/alerts/new-count")
def api_new_count():
    return {"count": len([a for a in alert_store.all_alerts() if a["status"] == "new"])}


@app.post("/api/alerts/reset")
def api_reset_alerts():
    alert_store.reset()
    return {"status": "alerts cleared"}


@app.get("/api/alerts/{alert_id}")
def api_get_alert(alert_id: str):
    a = alert_store.get_alert(alert_id)
    if a is None:
        raise HTTPException(404, "Alert not found.")
    return a


@app.patch("/api/alerts/{alert_id}")
def api_update_alert(alert_id: str, body: StatusUpdate):
    if body.status not in alert_store.VALID_STATUS:
        raise HTTPException(400, "Invalid status.")
    a = alert_store.update_status(alert_id, body.status)
    if a is None:
        raise HTTPException(404, "Alert not found.")
    return a