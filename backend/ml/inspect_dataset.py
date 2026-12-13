"""Inspect the Industrial IoT dataset without modifying it."""

from pathlib import Path
import sys

try:
    import pandas as pd
except ImportError:
    print("Error: pandas is not installed.")
    print("Install it with: pip install pandas")
    sys.exit(1)

# Paths are based on this file so the script works from any working directory.
SCRIPT_DIR = Path(__file__).resolve().parent
DATA_DIR = SCRIPT_DIR.parent / "data"  # backend/data/


def find_csv(data_dir: Path) -> Path:
    """Return the first CSV file in backend/data/."""
    if not data_dir.exists():
        raise FileNotFoundError(
            f"Data folder not found: {data_dir}\n"
            "Create the folder backend/data/ and place your dataset CSV there."
        )

    csv_files = sorted(data_dir.glob("*.csv"))
    if not csv_files:
        raise FileNotFoundError(
            f"No CSV file found in: {data_dir}\n"
            "Place your dataset CSV inside backend/data/ and run this script again."
        )

    if len(csv_files) > 1:
        print(f"Found {len(csv_files)} CSV files. Using: {csv_files[0].name}")
        print("All CSV files found:")
        for path in csv_files:
            print(f"  - {path.name}")
        print()

    return csv_files[0]


def inspect_dataset() -> None:
    try:
        csv_path = find_csv(DATA_DIR)
    except FileNotFoundError as exc:
        print(f"Error: {exc}")
        sys.exit(1)

    print(f"Reading dataset (read-only): {csv_path}")
    print()

    try:
        df = pd.read_csv(csv_path)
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

    rows, cols = df.shape

    print("=" * 60)
    print("DATASET SHAPE")
    print("=" * 60)
    print(f"Rows: {rows}")
    print(f"Columns: {cols}")
    print()

    print("=" * 60)
    print("COLUMN NAMES")
    print("=" * 60)
    for index, name in enumerate(df.columns, start=1):
        print(f"{index}. {name}")
    print()

    print("=" * 60)
    print("FIRST 5 ROWS")
    print("=" * 60)
    print(df.head(5).to_string())
    print()

    print("=" * 60)
    print("LABEL COLUMN VALUE COUNTS")
    print("=" * 60)
    label_column = None
    if "label" in df.columns:
        label_column = "label"
    else:
        matches = [name for name in df.columns if name.lower() == "label"]
        if matches:
            label_column = matches[0]
            print(f"Note: using column '{label_column}' (matched case-insensitively).")

    if label_column is None:
        print("Error: Column 'label' was not found in the dataset.")
        print(f"Available columns: {list(df.columns)}")
    else:
        print(df[label_column].value_counts(dropna=False).to_string())
    print()

    print("=" * 60)
    print("MISSING VALUES PER COLUMN")
    print("=" * 60)
    missing = df.isna().sum()
    print(missing.to_string())
    print()
    print(f"Total missing values: {int(missing.sum())}")
    print()
    print("Inspection finished. The original CSV was not modified.")


if __name__ == "__main__":
    inspect_dataset()
