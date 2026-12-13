"""Train a first intrusion-detection model.

This script:
- loads the cleaned CSV
- keeps only safe features (no cheating columns)
- splits data into train (80%) and test (20%)
- fits preprocessing on training data only
- trains a Random Forest
- evaluates on the test set
- saves the model and metrics

It does not change the original or cleaned CSV files.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

try:
    import joblib
    import numpy as np
    import pandas as pd
    from sklearn.compose import ColumnTransformer
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.impute import SimpleImputer
    from sklearn.metrics import (
        accuracy_score,
        confusion_matrix,
        f1_score,
        precision_score,
        recall_score,
    )
    from sklearn.model_selection import train_test_split
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import OneHotEncoder
except ImportError:
    print("Error: a required package is missing.")
    print("From the backend folder, run: pip install -r requirements.txt")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
DATA_DIR = SCRIPT_DIR.parent / "data"
MODELS_DIR = SCRIPT_DIR / "models"
CLEANED_CSV = DATA_DIR / "cleaned_network_data.csv"
MODEL_PATH = MODELS_DIR / "classifier.joblib"
METADATA_PATH = MODELS_DIR / "metadata.json"

TARGET_COLUMN = "label"
RANDOM_STATE = 42
TEST_SIZE = 0.20

# These columns are dropped on purpose. Using them can leak the answer
# or let the model memorize names instead of learning traffic behaviour.
EXCLUDED_COLUMNS = {
    "label": "This is the answer we want to predict. Using it would be cheating.",
    "type": (
        "This names the traffic category (for example normal or scanning). "
        "It matches the label very closely, so the model would not learn real attack patterns."
    ),
    "ts": (
        "This is a timestamp, not a behaviour feature. "
        "The model could memorize when events happened instead of how the traffic looks."
    ),
    "src_ip": (
        "This is the sender's address. The model could memorize devices instead of traffic patterns."
    ),
    "dst_ip": (
        "This is the receiver's address. Same risk as src_ip: it identifies machines, not behaviour."
    ),
    "dns_query": (
        "This text column has many unique domain names (high cardinality). "
        "The model could memorize rare strings instead of learning general attack signs."
    ),
    "http_uri": (
        "Website paths also have many unique values. High-cardinality text does not generalize well."
    ),
    "ssl_subject": (
        "Certificate identity text. Like other name fields, it can be memorized and is not a traffic behaviour feature."
    ),
    "ssl_issuer": (
        "Certificate issuer name. Excluded for the same reason as ssl_subject."
    ),
}


def load_cleaned_dataset() -> pd.DataFrame:
    if not CLEANED_CSV.exists():
        print(f"Error: cleaned dataset not found: {CLEANED_CSV}")
        print("Run this first: python backend/ml/prepare_dataset.py")
        sys.exit(1)

    print(f"Loading cleaned dataset: {CLEANED_CSV}")
    try:
        df = pd.read_csv(CLEANED_CSV, low_memory=False)
    except (OSError, pd.errors.ParserError, pd.errors.EmptyDataError, UnicodeDecodeError) as exc:
        print(f"Error: could not read {CLEANED_CSV}")
        print(exc)
        sys.exit(1)

    if TARGET_COLUMN not in df.columns:
        print(f"Error: target column '{TARGET_COLUMN}' was not found.")
        print(f"Available columns: {list(df.columns)}")
        sys.exit(1)

    return df


def get_feature_columns(df: pd.DataFrame) -> list[str]:
    missing_exclusions = [name for name in EXCLUDED_COLUMNS if name not in df.columns]
    if missing_exclusions:
        print("Note: these excluded names were not in the CSV (that is OK):")
        for name in missing_exclusions:
            print(f"  - {name}")

    feature_columns = [name for name in df.columns if name not in EXCLUDED_COLUMNS]
    if not feature_columns:
        print("Error: no feature columns left after exclusions.")
        sys.exit(1)
    return feature_columns


def split_numeric_categorical(X: pd.DataFrame) -> tuple[list[str], list[str]]:
    numeric_columns = X.select_dtypes(include=["number"]).columns.tolist()
    categorical_columns = [name for name in X.columns if name not in numeric_columns]
    return numeric_columns, categorical_columns


def build_pipeline(numeric_columns: list[str], categorical_columns: list[str]) -> Pipeline:
    """Preprocessing is inside the pipeline so it is fit on training data only."""
    numeric_pipeline = Pipeline(
        steps=[("imputer", SimpleImputer(strategy="median"))]
    )
    categorical_pipeline = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]
    )

    transformers = []
    if numeric_columns:
        transformers.append(("num", numeric_pipeline, numeric_columns))
    if categorical_columns:
        transformers.append(("cat", categorical_pipeline, categorical_columns))

    preprocess = ColumnTransformer(transformers=transformers)

    model = RandomForestClassifier(
        n_estimators=100,
        n_jobs=-1,
        class_weight="balanced",
        random_state=RANDOM_STATE,
    )

    return Pipeline(steps=[("preprocess", preprocess), ("model", model)])


def make_train_test_split(
    X: pd.DataFrame, y: pd.Series
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]:
    return train_test_split(
        X,
        y,
        test_size=TEST_SIZE,
        stratify=y,
        random_state=RANDOM_STATE,
    )


def evaluate_predictions(y_true, y_pred, feature_names: np.ndarray, importances: np.ndarray) -> dict:
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    false_positive_rate = float(fp / (fp + tn)) if (fp + tn) else 0.0

    metrics = {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision": float(precision_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "recall": float(recall_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "f1": float(f1_score(y_true, y_pred, pos_label=1, zero_division=0)),
        "false_positive_rate": false_positive_rate,
        "confusion_matrix": {
            "true_negative": int(tn),
            "false_positive": int(fp),
            "false_negative": int(fn),
            "true_positive": int(tp),
        },
    }

    ranked = sorted(
        (
            {"feature": str(name), "importance": float(score)}
            for name, score in zip(feature_names, importances)
        ),
        key=lambda item: item["importance"],
        reverse=True,
    )
    metrics["top_10_features"] = ranked[:10]
    return metrics


def print_exclusion_reasons() -> None:
    print("=" * 60)
    print("COLUMNS NOT USED AS FEATURES")
    print("=" * 60)
    for name, reason in EXCLUDED_COLUMNS.items():
        print(f"- {name}: {reason}")
    print()


def print_metrics(metrics: dict) -> None:
    cm = metrics["confusion_matrix"]
    print("=" * 60)
    print("TEST SET RESULTS")
    print("=" * 60)
    print(f"Accuracy:            {metrics['accuracy']:.6f}")
    print(f"Precision (attack):  {metrics['precision']:.6f}")
    print(f"Recall (attack):     {metrics['recall']:.6f}")
    print(f"F1 (attack):         {metrics['f1']:.6f}")
    print(f"False-positive rate: {metrics['false_positive_rate']:.6f}")
    print()
    print("Confusion matrix (rows = actual, columns = predicted):")
    print(f"  True negative  (normal predicted normal): {cm['true_negative']}")
    print(f"  False positive (normal predicted attack): {cm['false_positive']}")
    print(f"  False negative (attack predicted normal): {cm['false_negative']}")
    print(f"  True positive  (attack predicted attack): {cm['true_positive']}")
    print()
    print("Top 10 important features:")
    for index, item in enumerate(metrics["top_10_features"], start=1):
        print(f"  {index:2d}. {item['feature']}: {item['importance']:.6f}")
    print()


def warn_if_suspiciously_perfect(metrics: dict) -> str | None:
    high_scores = (
        metrics["accuracy"] >= 0.999
        or metrics["f1"] >= 0.999
        or metrics["precision"] >= 0.999
        or metrics["recall"] >= 0.999
    )
    if not high_scores:
        return None

    warning = (
        "WARNING: these scores look suspiciously perfect (around 99.9% or higher). "
        "That can mean data leakage (the model saw information too close to the answer), "
        "or that this CSV is an easy split (here: mostly normal vs scanning). "
        "Do not treat this as a finished real-world IDS. Check that label/type/IPs "
        "were not used, and look at which features were most important."
    )
    print(warning)
    print()
    return warning


def get_transformed_feature_names(pipeline: Pipeline) -> np.ndarray:
    preprocess = pipeline.named_steps["preprocess"]
    return np.asarray(preprocess.get_feature_names_out())


def save_artifacts(pipeline: Pipeline, metadata: dict) -> None:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(pipeline, MODEL_PATH)
    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Saved model:    {MODEL_PATH}")
    print(f"Saved metadata: {METADATA_PATH}")


def prepare_xy(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, list[str], list[str], list[str]]:
    feature_columns = get_feature_columns(df)
    X = df[feature_columns].copy()
    y = df[TARGET_COLUMN].astype(int)

    numeric_columns, categorical_columns = split_numeric_categorical(X)
    if categorical_columns:
        X[categorical_columns] = X[categorical_columns].astype(str)
    return X, y, feature_columns, numeric_columns, categorical_columns


def train() -> None:
    print_exclusion_reasons()
    df = load_cleaned_dataset()
    X, y, feature_columns, numeric_columns, categorical_columns = prepare_xy(df)

    print("=" * 60)
    print("FEATURES USED")
    print("=" * 60)
    print(f"Total features: {len(feature_columns)}")
    print(f"Numeric columns ({len(numeric_columns)}): {numeric_columns}")
    print(f"Categorical columns ({len(categorical_columns)}): {categorical_columns}")
    print()

    X_train, X_test, y_train, y_test = make_train_test_split(X, y)
    print("=" * 60)
    print("TRAIN / TEST SPLIT")
    print("=" * 60)
    print("Stratified 80/20 split with random_state=42 (same class mix in both sets).")
    print(f"Train rows: {len(X_train)}")
    print(f"Test rows:  {len(X_test)}")
    print("Train label counts:")
    print(y_train.value_counts().sort_index().to_string())
    print("Test label counts:")
    print(y_test.value_counts().sort_index().to_string())
    print()

    pipeline = build_pipeline(numeric_columns, categorical_columns)
    print("Fitting preprocessing on TRAIN data only, then training RandomForestClassifier...")
    pipeline.fit(X_train, y_train)
    print("Training finished.")
    print()

    y_pred = pipeline.predict(X_test)
    feature_names = get_transformed_feature_names(pipeline)
    importances = pipeline.named_steps["model"].feature_importances_
    metrics = evaluate_predictions(y_test, y_pred, feature_names, importances)
    print_metrics(metrics)
    warning = warn_if_suspiciously_perfect(metrics)

    metadata = {
        "target_column": TARGET_COLUMN,
        "target_meaning": {"0": "normal", "1": "attack"},
        "input_csv": str(CLEANED_CSV),
        "excluded_columns": EXCLUDED_COLUMNS,
        "feature_columns": feature_columns,
        "numeric_columns": numeric_columns,
        "categorical_columns": categorical_columns,
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "split": {
            "test_size": TEST_SIZE,
            "stratify": True,
            "random_state": RANDOM_STATE,
        },
        "model": {
            "type": "RandomForestClassifier",
            "n_estimators": 100,
            "n_jobs": -1,
            "class_weight": "balanced",
            "random_state": RANDOM_STATE,
        },
        "metrics": metrics,
        "suspiciously_perfect_warning": warning,
    }
    save_artifacts(pipeline, metadata)
    print("The cleaned CSV was not modified. This is a first model, not a final IDS.")


if __name__ == "__main__":
    train()
