"""Evaluate the saved intrusion-detection model on the held-out test set.

This script does not train a new model. It loads classifier.joblib and
recreates the same 80/20 stratified split (random_state=42), then scores
the test rows only.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

try:
    import joblib
except ImportError:
    print("Error: joblib is not installed.")
    print("From the backend folder, run: pip install -r requirements.txt")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from train_model import (  # noqa: E402
    METADATA_PATH,
    MODEL_PATH,
    evaluate_predictions,
    get_transformed_feature_names,
    load_cleaned_dataset,
    make_train_test_split,
    prepare_xy,
    print_metrics,
    warn_if_suspiciously_perfect,
)


def evaluate() -> None:
    if not MODEL_PATH.exists():
        print(f"Error: saved model not found: {MODEL_PATH}")
        print("Train the model first: python backend/ml/train_model.py")
        sys.exit(1)

    print(f"Loading saved model: {MODEL_PATH}")
    try:
        pipeline = joblib.load(MODEL_PATH)
    except Exception as exc:  # noqa: BLE001 - show a clear beginner-friendly error
        print(f"Error: could not load the saved model: {MODEL_PATH}")
        print(exc)
        sys.exit(1)

    df = load_cleaned_dataset()
    X, y, feature_columns, _numeric_columns, _categorical_columns = prepare_xy(df)
    _X_train, X_test, _y_train, y_test = make_train_test_split(X, y)

    expected_features = list(getattr(pipeline, "feature_names_in_", feature_columns))
    if list(X_test.columns) != list(expected_features):
        print("Error: current feature columns do not match the saved model.")
        print(f"Model expects: {expected_features}")
        print(f"Current data:  {list(X_test.columns)}")
        print("Retrain with: python backend/ml/train_model.py")
        sys.exit(1)

    print(f"Evaluating on the test set only ({len(X_test)} rows).")
    y_pred = pipeline.predict(X_test)
    feature_names = get_transformed_feature_names(pipeline)
    importances = pipeline.named_steps["model"].feature_importances_
    metrics = evaluate_predictions(y_test, y_pred, feature_names, importances)
    print_metrics(metrics)
    warn_if_suspiciously_perfect(metrics)

    if METADATA_PATH.exists():
        try:
            saved = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
            saved_metrics = saved.get("metrics", {})
            print("Saved metadata accuracy (from training run): "
                  f"{saved_metrics.get('accuracy')}")
        except (OSError, json.JSONDecodeError) as exc:
            print(f"Note: could not read metadata.json: {exc}")

    print(f"Feature list used: {len(feature_columns)} columns")
    print("Evaluation used the saved model. No new model was trained.")


if __name__ == "__main__":
    evaluate()
