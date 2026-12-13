"""Alert lifecycle for InduShield AI. Detection and alerting only; nothing is blocked."""
import json
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

ALERTS_PATH = Path(__file__).resolve().parent.parent / "data" / "alerts.json"
COOLDOWN_MINUTES = 10
VALID_STATUS = {"new", "investigating", "resolved", "false_positive"}
_lock = threading.Lock()


def _now():
    return datetime.now(timezone.utc)


def _load():
    if ALERTS_PATH.exists():
        try:
            return json.loads(ALERTS_PATH.read_text(encoding="utf-8"))
        except Exception:
            return []
    return []


def _save(alerts):
    ALERTS_PATH.write_text(json.dumps(alerts, indent=2), encoding="utf-8")


def severity_for(flow_count, avg_score, distinct_targets):
    """Documented severity rules (score alone is not enough)."""
    if avg_score >= 0.95 and (flow_count >= 100 or distinct_targets >= 20):
        return "critical"
    if avg_score >= 0.90 and (flow_count >= 20 or distinct_targets >= 5):
        return "high"
    if avg_score >= 0.70 and flow_count >= 5:
        return "medium"
    return "low"


def _features(flow_count, distinct_targets, distinct_ports, avg_score):
    return [
        {"name": "Flagged flows from this source", "value": str(flow_count), "baseline": "not measured"},
        {"name": "Distinct destination IPs", "value": str(distinct_targets), "baseline": "not measured"},
        {"name": "Distinct destination ports", "value": str(distinct_ports), "baseline": "not measured"},
        {"name": "Average model score", "value": f"{avg_score:.3f}", "baseline": "not measured"},
    ]


def record_detection(source_ip, protocol, flow_count, avg_score, distinct_targets,
                     distinct_ports, example_dst, file_name):
    """Create an alert, or update an existing open one inside the cooldown window."""
    with _lock:
        alerts = _load()
        now = _now()
        key = f"{source_ip}|{protocol}"
        sev = severity_for(flow_count, avg_score, distinct_targets)

        for a in alerts:
            if a.get("key") == key and a["status"] in ("new", "investigating"):
                last = datetime.fromisoformat(a["timestamp"])
                if now - last < timedelta(minutes=COOLDOWN_MINUTES):
                    a["flowCount"] += flow_count
                    a["timestamp"] = now.isoformat()
                    a["severity"] = severity_for(a["flowCount"], avg_score, distinct_targets)
                    a["score"] = round(avg_score, 4)
                    a["features"] = _features(a["flowCount"], distinct_targets, distinct_ports, avg_score)
                    a["timeline"].append({
                        "time": now.isoformat(),
                        "event": f"Repeated detection inside cooldown: +{flow_count} flagged flows ({file_name}). No duplicate alert created.",
                    })
                    _save(alerts)
                    return a, "updated"

        alert = {
            "id": f"AL-{len(alerts) + 1:04d}",
            "key": key,
            "title": f"Possible scanning activity from {source_ip}",
            "severity": sev,
            "status": "new",
            "timestamp": now.isoformat(),
            "sourceIp": str(source_ip),
            "destIp": str(example_dst) if distinct_targets <= 1 else f"{example_dst} (+{distinct_targets - 1} more)",
            "deviceName": str(source_ip),
            "protocol": str(protocol),
            "detectionMethod": "Random Forest (supervised)",
            "score": round(avg_score, 4),
            "flowCount": flow_count,
            "reason": (
                f"The Random Forest model flagged {flow_count} flows from {source_ip} ({protocol}) as attack-like, "
                f"spread across {distinct_targets} destination IPs and {distinct_ports} ports. "
                "This resembles the scanning traffic in the training data. It is a model finding that "
                "needs investigation, not a confirmed attack."
            ),
            "features": _features(flow_count, distinct_targets, distinct_ports, avg_score),
            "timeline": [{"time": now.isoformat(), "event": f"Alert created from dataset upload: {file_name}"}],
        }
        alerts.append(alert)
        _save(alerts)
        return alert, "created"


def list_alerts(search=None, severity=None, status=None, page=1, page_size=10):
    alerts = sorted(_load(), key=lambda a: a["timestamp"], reverse=True)
    s = (search or "").strip().lower()

    def ok(a):
        if severity and severity != "all" and a["severity"] != severity:
            return False
        if status and status != "all" and a["status"] != status:
            return False
        if s and not any(s in str(a.get(k, "")).lower()
                         for k in ("id", "title", "sourceIp", "destIp", "deviceName", "protocol")):
            return False
        return True

    f = [a for a in alerts if ok(a)]
    start = (page - 1) * page_size
    return {"items": f[start:start + page_size], "total": len(f), "page": page, "pageSize": page_size}


def all_alerts():
    return sorted(_load(), key=lambda a: a["timestamp"], reverse=True)


def get_alert(alert_id):
    return next((a for a in _load() if a["id"] == alert_id), None)


def update_status(alert_id, status):
    with _lock:
        alerts = _load()
        for a in alerts:
            if a["id"] == alert_id:
                a["status"] = status
                a["timeline"].append({"time": _now().isoformat(), "event": f"Status changed to {status}"})
                _save(alerts)
                return a
    return None


def reset():
    with _lock:
        _save([])