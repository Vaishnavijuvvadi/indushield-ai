# InduShield AI

Beginner project: an AI-driven intrusion detection system for industrial IoT network traffic.

This first model reads cleaned network records and predicts:

- `0` = normal traffic
- `1` = attack

## 1. Install Python packages

In a terminal, go to the project folder, then run:

```powershell
pip install -r backend/requirements.txt
```

## 2. Inspect the original dataset (optional)

```powershell
python backend/ml/inspect_dataset.py
```

Place `Network_dataset_1.csv` in `backend/data/` first.

## 3. Clean the dataset

```powershell
python backend/ml/prepare_dataset.py
```

This creates `backend/data/cleaned_network_data.csv`. The original CSV is not changed.

## 4. Train the first model

```powershell
python backend/ml/train_model.py
```

This uses 80% of the rows for training and 20% for testing. Preprocessing (filling missing values and encoding text columns) is fit on the training data only.

Saved files:

- `backend/ml/models/classifier.joblib` — the trained model
- `backend/ml/models/metadata.json` — feature list and test metrics

## 5. Evaluate the saved model

```powershell
python backend/ml/evaluate_model.py
```

This loads the saved model and scores the same test split. It does not train again.

## What the model is allowed to learn

It uses traffic features such as ports, protocol, bytes, packets, and connection flags.

It does **not** use:

- `label` (the answer)
- `type` (attack name, too close to the answer)
- timestamps
- IP addresses
- high-cardinality text such as DNS queries and URLs

## Honest warning

If accuracy looks like 99.99%, be careful. That can mean:

- the model saw leaked information, or
- this file is an easy case (this CSV is mostly **normal vs scanning**)

Very high scores are not proof that the system is ready for a real factory network.
