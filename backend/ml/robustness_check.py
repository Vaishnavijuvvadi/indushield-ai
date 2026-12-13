"""Honesty / robustness check for the saved IDS model.

This script does NOT overwrite classifier.joblib or metadata.json.
It only writes backend/ml/models/robustness_report.json.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

try:
    import joblib
    import pandas as pd
    from sklearn.metrics import (
        confusion_matrix,
        f1_score,
        precision_score,
        recall_score,
    )
except ImportError:
    print("Error: a required package is missing.")
    print("From the backend folder, run: pip install -r requirements.txt")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from train_model import (  # noqa: E402
    METADATA_PATH,
    MODEL_PATH,
    MODELS_DIR,
    build_pipeline,
    load_cleaned_dataset,
    make_train_test_split,
    prepare_xy,
    split_numeric_categorical,
)

REPORT_PATH = MODELS_DIR / "robustness_report.json"
PROTECTED_FILES = {MODEL_PATH.resolve(), METADATA_PATH.resolve()}

# Shortcuts we want to test: ports and connection state.
SHORTCUT_COLUMNS = ["src_port", "dst_port", "conn_state"]


def binary_attack_metrics(y_true, y_pred) -> dict:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    false_positive_rate = float(fp / (fp + tn)) if (fp + tn) else 0.0
    return {
        "precision": float(precision_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "false_positive_rate": false_positive_rate,
        "true_negative": int(tn),
        "false_positive": int(fp),
        "false_negative": int(fn),
        "true_positive": int(tp),
    }


def print_type_counts(df: pd.DataFrame) -> dict[str, int]:
    if "type" not in df.columns:
        print("Error: column 'type' was not found in the cleaned CSV.")
        sys.exit(1)

    counts = df["type"].value_counts(dropna=False)
    print("=" * 60)
    print("ROWS PER TYPE (FULL CLEANED DATASET)")
    print("=" * 60)
    type_counts = {str(name): int(count) for name, count in counts.items()}
    for name, count in type_counts.items():
        print(f"  {name}: {count}")
    print(f"Total rows: {len(df)}")
    print()
    return type_counts


def recall_per_type(type_test: pd.Series, y_true: pd.Series, y_pred) -> list[dict]:
    y_pred_series = pd.Series(y_pred, index=y_true.index)
    rows = []

    print("=" * 60)
    print("RECALL PER TYPE (SAVED MODEL, TEST SET ONLY)")
    print("=" * 60)
    print("Attack recall = of the real attacks of this type, how many were caught.")
    print()

    for type_name in sorted(type_test.fillna("missing").unique(), key=str):
        mask = type_test.fillna("missing") == type_name
        y_true_t = y_true[mask]
        y_pred_t = y_pred_series[mask]
        attack_rows = int((y_true_t == 1).sum())
        normal_rows = int((y_true_t == 0).sum())
        attacks_caught = int(((y_true_t == 1) & (y_pred_t == 1)).sum())
        attacks_missed = int(((y_true_t == 1) & (y_pred_t == 0)).sum())
        false_positives = int(((y_true_t == 0) & (y_pred_t == 1)).sum())
        normals_correct = int(((y_true_t == 0) & (y_pred_t == 0)).sum())

        entry: dict = {
            "type": str(type_name),
            "test_rows": int(mask.sum()),
            "label_0_normal_rows": normal_rows,
            "label_1_attack_rows": attack_rows,
            "attacks_caught": attacks_caught,
            "attacks_missed": attacks_missed,
            "false_positives": false_positives,
            "normals_correct": normals_correct,
        }

        print(f"Type: {type_name}")
        print(f"  Test rows: {entry['test_rows']}")
        print(f"  Normal rows (label 0): {normal_rows}")
        print(f"  Attack rows (label 1): {attack_rows}")

        if attack_rows == 0:
            entry["attack_recall"] = None
            entry["attack_recall_note"] = (
                "No attack rows of this type in the test set, so attack recall cannot be computed."
            )
            normal_correct_rate = (
                float(normals_correct / normal_rows) if normal_rows else None
            )
            entry["normal_correct_rate"] = normal_correct_rate
            print("  Attack recall: not applicable (this type has no attacks here).")
            if normal_correct_rate is not None:
                print(f"  Normal traffic correctly left as normal: {normal_correct_rate:.6f}")
        else:
            attack_recall = float(attacks_caught / attack_rows)
            entry["attack_recall"] = attack_recall
            print(f"  Attacks caught: {attacks_caught}")
            print(f"  Attacks missed: {attacks_missed}")
            print(f"  Attack recall: {attack_recall:.6f}")

        print()
        rows.append(entry)

    return rows


def train_ablation_model(X_train, X_test, y_train, y_test) -> tuple[dict, list[str]]:
    missing = [name for name in SHORTCUT_COLUMNS if name not in X_train.columns]
    if missing:
        print(f"Error: expected to remove these columns, but they are missing: {missing}")
        sys.exit(1)

    keep_columns = [name for name in X_train.columns if name not in SHORTCUT_COLUMNS]
    X_train_ab = X_train[keep_columns].copy()
    X_test_ab = X_test[keep_columns].copy()
    numeric_columns, categorical_columns = split_numeric_categorical(X_train_ab)
    if categorical_columns:
        X_train_ab[categorical_columns] = X_train_ab[categorical_columns].astype(str)
        X_test_ab[categorical_columns] = X_test_ab[categorical_columns].astype(str)

    print("=" * 60)
    print("SECOND MODEL (SHORTCUT COLUMNS REMOVED)")
    print("=" * 60)
    print(f"Removed: {SHORTCUT_COLUMNS}")
    print(f"Features left: {len(keep_columns)}")
    print("Training a new Random Forest with the same settings. This is NOT saved as classifier.joblib.")
    pipeline = build_pipeline(numeric_columns, categorical_columns)
    pipeline.fit(X_train_ab, y_train)
    y_pred = pipeline.predict(X_test_ab)
    metrics = binary_attack_metrics(y_test, y_pred)
    print(f"  Precision:            {metrics['precision']:.6f}")
    print(f"  Recall:               {metrics['recall']:.6f}")
    print(f"  F1:                   {metrics['f1']:.6f}")
    print(f"  False-positive rate:  {metrics['false_positive_rate']:.6f}")
    print()
    return metrics, keep_columns


def print_comparison(first: dict, second: dict) -> dict:
    comparison = {
        "precision_change": float(second["precision"] - first["precision"]),
        "recall_change": float(second["recall"] - first["recall"]),
        "f1_change": float(second["f1"] - first["f1"]),
        "false_positive_rate_change": float(
            second["false_positive_rate"] - first["false_positive_rate"]
        ),
    }

    print("=" * 60)
    print("COMPARISON (SECOND MODEL MINUS FIRST MODEL)")
    print("=" * 60)
    print("A big drop after removing ports and conn_state means the first model")
    print("was leaning on those shortcut clues.")
    print()
    print(f"  Precision change:           {comparison['precision_change']:+.6f}")
    print(f"  Recall change:              {comparison['recall_change']:+.6f}")
    print(f"  F1 change:                  {comparison['f1_change']:+.6f}")
    print(f"  False-positive rate change: {comparison['false_positive_rate_change']:+.6f}")
    print()
    return comparison


def save_report(report: dict) -> None:
    if REPORT_PATH.resolve() in PROTECTED_FILES:
        print("Error: refusing to write a protected file.")
        sys.exit(1)

    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved robustness report: {REPORT_PATH}")
    print("Did not overwrite classifier.joblib or metadata.json.")


def run_check() -> None:
    if not MODEL_PATH.exists():
        print(f"Error: saved model not found: {MODEL_PATH}")
        print("Train the model first: python backend/ml/train_model.py")
        sys.exit(1)

    print("Honesty check: loading the saved model (read-only).")
    print(f"Model file: {MODEL_PATH}")
    try:
        saved_model = joblib.load(MODEL_PATH)
    except Exception as exc:  # noqa: BLE001
        print(f"Error: could not load the saved model: {MODEL_PATH}")
        print(exc)
        sys.exit(1)

    df = load_cleaned_dataset()
    type_counts = print_type_counts(df)

    X, y, feature_columns, _numeric_columns, _categorical_columns = prepare_xy(df)
    X_train, X_test, y_train, y_test = make_train_test_split(X, y)
    type_test = df.loc[X_test.index, "type"]

    expected_features = list(getattr(saved_model, "feature_names_in_", feature_columns))
    if list(X_test.columns) != list(expected_features):
        print("Error: current feature columns do not match the saved model.")
        print("Retrain with: python backend/ml/train_model.py")
        sys.exit(1)

    print("=" * 60)
    print("TEST SPLIT")
    print("=" * 60)
    print("Same stratified 80/20 split with random_state=42.")
    print(f"Test rows: {len(X_test)}")
    print()

    y_pred_saved = saved_model.predict(X_test)
    first_metrics = binary_attack_metrics(y_test, y_pred_saved)
    print("=" * 60)
    print("SAVED MODEL (FIRST MODEL) ON THE TEST SET")
    print("=" * 60)
    print(f"  Precision:            {first_metrics['precision']:.6f}")
    print(f"  Recall:               {first_metrics['recall']:.6f}")
    print(f"  F1:                   {first_metrics['f1']:.6f}")
    print(f"  False-positive rate:  {first_metrics['false_positive_rate']:.6f}")
    print()

    per_type = recall_per_type(type_test, y_test, y_pred_saved)
    second_metrics, ablation_features = train_ablation_model(
        X_train, X_test, y_train, y_test
    )
    comparison = print_comparison(first_metrics, second_metrics)

    report = {
        "protected_files_not_overwritten": [str(MODEL_PATH), str(METADATA_PATH)],
        "full_dataset_rows": int(len(df)),
        "type_counts_full_dataset": type_counts,
        "split": {
            "test_size": 0.20,
            "stratify": "label",
            "random_state": 42,
            "train_rows": int(len(X_train)),
            "test_rows": int(len(X_test)),
        },
        "saved_model": {
            "path": str(MODEL_PATH),
            "feature_columns": feature_columns,
            "test_metrics": first_metrics,
        },
        "recall_per_type_test_set": per_type,
        "ablation_model": {
            "note": (
                "Trained only for this honesty check. Not saved as classifier.joblib."
            ),
            "removed_columns": SHORTCUT_COLUMNS,
            "feature_columns": ablation_features,
            "test_metrics": second_metrics,
        },
        "comparison_second_minus_first": comparison,
    }
    save_report(report)


if __name__ == "__main__":
    run_check()
