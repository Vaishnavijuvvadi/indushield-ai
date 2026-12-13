"""Inspect Network_dataset_2.csv without changing any files."""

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
FILE_1 = DATA_DIR / "Network_dataset_1.csv"
FILE_2 = DATA_DIR / "Network_dataset_2.csv"


def load_csv(csv_path: Path, nrows: int | None = None) -> pd.DataFrame:
    if not csv_path.exists():
        print(f"Error: CSV file not found: {csv_path}")
        sys.exit(1)

    try:
        return pd.read_csv(csv_path, low_memory=False, nrows=nrows)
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


def inspect_dataset_2() -> None:
    print(f"Reading dataset 2 (read-only): {FILE_2}")
    df2 = load_csv(FILE_2)
    print()

    rows, cols = df2.shape
    print("=" * 60)
    print("DATASET 2 SHAPE")
    print("=" * 60)
    print(f"Rows: {rows}")
    print(f"Columns: {cols}")
    print()

    print("=" * 60)
    print("COLUMN NAMES COMPARED WITH DATASET 1")
    print("=" * 60)
    header1 = load_csv(FILE_1, nrows=0)
    cols1 = list(header1.columns)
    cols2 = list(df2.columns)

    print(f"Dataset 1 columns: {len(cols1)}")
    print(f"Dataset 2 columns: {len(cols2)}")

    only_in_1 = [name for name in cols1 if name not in cols2]
    only_in_2 = [name for name in cols2 if name not in cols1]
    order_differs = cols1 != cols2 and not only_in_1 and not only_in_2

    if cols1 == cols2:
        print("Column names match Network_dataset_1.csv (same names, same order).")
    else:
        print("Column names do NOT match exactly.")
        if only_in_1:
            print("In dataset 1 but missing from dataset 2:")
            for name in only_in_1:
                print(f"  - {name}")
        else:
            print("In dataset 1 but missing from dataset 2: none")
        if only_in_2:
            print("In dataset 2 but missing from dataset 1:")
            for name in only_in_2:
                print(f"  - {name}")
        else:
            print("In dataset 2 but missing from dataset 1: none")
        if order_differs:
            print("The names are the same, but the column order is different.")
    print()

    print("=" * 60)
    print("LABEL COLUMN VALUE COUNTS")
    print("=" * 60)
    if "label" not in df2.columns:
        print("Error: Column 'label' was not found in dataset 2.")
        print(f"Available columns: {cols2}")
    else:
        print(df2["label"].value_counts(dropna=False).to_string())
    print()

    print("=" * 60)
    print("TYPE COLUMN VALUE COUNTS")
    print("=" * 60)
    if "type" not in df2.columns:
        print("Error: Column 'type' was not found in dataset 2.")
        print(f"Available columns: {cols2}")
    else:
        print(df2["type"].value_counts(dropna=False).to_string())
    print()

    print("=" * 60)
    print("MISSING VALUES PER COLUMN")
    print("=" * 60)
    missing = df2.isna().sum()
    print(missing.to_string())
    print()
    print(f"Total missing values: {int(missing.sum())}")
    print()
    print("Inspection finished. No CSV files or models were modified.")


if __name__ == "__main__":
    inspect_dataset_2()
