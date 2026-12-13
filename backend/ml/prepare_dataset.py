"""Clean the Industrial IoT dataset without training a model.

This script only reads the original CSV, then writes a new cleaned file.
The original file is never overwritten.
"""

from pathlib import Path
import sys

try:
    import pandas as pd
except ImportError:
    print("Error: pandas is not installed.")
    print("Install it with: pip install pandas")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
DATA_DIR = SCRIPT_DIR.parent / "data"
INPUT_CSV = DATA_DIR / "Network_dataset_1.csv"
OUTPUT_CSV = DATA_DIR / "cleaned_network_data.csv"

# Columns that should stay as text (names, protocols, attack type, etc.).
TEXT_COLUMNS = {
    "src_ip",
    "dst_ip",
    "proto",
    "service",
    "conn_state",
    "dns_query",
    "dns_AA",
    "dns_RD",
    "dns_RA",
    "dns_rejected",
    "ssl_version",
    "ssl_cipher",
    "ssl_resumed",
    "ssl_established",
    "ssl_subject",
    "ssl_issuer",
    "http_method",
    "http_uri",
    "http_referrer",
    "http_version",
    "http_user_agent",
    "http_orig_mime_types",
    "http_resp_mime_types",
    "weird_name",
    "weird_addl",
    "weird_notice",
    "type",
}


def load_dataset(csv_path: Path) -> pd.DataFrame:
    if not csv_path.exists():
        print(f"Error: CSV file not found: {csv_path}")
        print("Place Network_dataset_1.csv inside backend/data/ and run this script again.")
        sys.exit(1)

    print(f"Loading dataset (read-only): {csv_path}")
    try:
        # low_memory=False helps pandas look at more rows before choosing types.
        df = pd.read_csv(csv_path, low_memory=False)
    except pd.errors.EmptyDataError:
        print(f"Error: The CSV file is empty: {csv_path}")
        sys.exit(1)
    except pd.errors.ParserError as exc:
        print(f"Error: Could not parse the CSV file: {csv_path}")
        print(exc)
        sys.exit(1)
    except UnicodeDecodeError as exc:
        print(f"Error: Could not decode the CSV file: {csv_path}")
        print(exc)
        sys.exit(1)
    except OSError as exc:
        print(f"Error: Could not read the CSV file: {csv_path}")
        print(exc)
        sys.exit(1)

    return df


def convert_mixed_numeric_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Turn mixed-type numeric columns (for example src_bytes) into numbers."""
    converted = []

    for column in df.columns:
        if column in TEXT_COLUMNS:
            continue
        if pd.api.types.is_numeric_dtype(df[column]):
            continue

        numeric_column = pd.to_numeric(df[column], errors="coerce")
        converted_ratio = numeric_column.notna().mean()

        # Keep the numeric version when almost every value is a real number.
        if converted_ratio >= 0.95:
            df[column] = numeric_column
            converted.append(column)
            print(
                f"Converted '{column}' to numbers "
                f"({converted_ratio:.2%} of values are numeric)."
            )

    if not converted:
        print("No mixed-type numeric columns needed conversion.")
    return df


def prepare_dataset() -> None:
    df = load_dataset(INPUT_CSV)
    print(f"Original shape: {df.shape[0]} rows, {df.shape[1]} columns")
    print()

    print("=" * 60)
    print("FIX MIXED-TYPE COLUMNS")
    print("=" * 60)
    df = convert_mixed_numeric_columns(df)
    print()

    print("=" * 60)
    print("REMOVE DUPLICATE ROWS")
    print("=" * 60)
    duplicate_count = int(df.duplicated().sum())
    print(f"Duplicate rows found: {duplicate_count}")
    df = df.drop_duplicates()
    print(f"Rows after removing duplicates: {len(df)}")
    print()

    required_columns = ["label", "type"]
    missing_columns = [name for name in required_columns if name not in df.columns]
    if missing_columns:
        print(f"Error: Missing required column(s): {missing_columns}")
        print(f"Available columns: {list(df.columns)}")
        sys.exit(1)

    print("=" * 60)
    print("CLEANED DATASET SHAPE")
    print("=" * 60)
    print(f"Rows: {df.shape[0]}")
    print(f"Columns: {df.shape[1]}")
    print("Kept both 'label' (0/1) and 'type' (attack category) columns.")
    print()

    print("=" * 60)
    print("LABEL COUNTS")
    print("=" * 60)
    print(df["label"].value_counts(dropna=False).to_string())
    print()

    print("=" * 60)
    print("TYPE COUNTS")
    print("=" * 60)
    print(df["type"].value_counts(dropna=False).to_string())
    print()

    print("=" * 60)
    print("COLUMN DATA TYPES")
    print("=" * 60)
    print(df.dtypes.to_string())
    print()

    try:
        df.to_csv(OUTPUT_CSV, index=False)
    except OSError as exc:
        print(f"Error: Could not save the cleaned CSV: {OUTPUT_CSV}")
        print(exc)
        sys.exit(1)

    print(f"Saved cleaned dataset to: {OUTPUT_CSV}")
    print("The original Network_dataset_1.csv was not modified.")
    print("No model was trained.")


if __name__ == "__main__":
    prepare_dataset()
