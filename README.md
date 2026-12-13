# Customer Churn Prediction

Exploratory analysis and classification (scikit-learn) to predict which customers will churn and why.
Compares **Logistic Regression** and **Random Forest** using accuracy, precision, recall, F1 and ROC-AUC,
and ranks the main churn drivers.

**Data:** synthetic telecom-style dataset generated in `churn_model.py` (fixed seed). Not real customer data.

## Agent

`agent/graph.py` is a LangGraph flow. It classifies a question against the recorded facts, retrieves one fact, asks a hosted chat model to quote that fact, and checks the note. A tie, no match, or a question about cause or a production model stops at a handoff and does not call the model.

```bash
pip install -r requirements-agent.txt
python -m agent.run
```

The sample notes are in `public/traces.json`. The rows stay synthetic. Held-out ROC-AUC is 0.807 for logistic regression and 0.800 for random forest. Tenure is the top random-forest driver at 0.430.

## Run
```bash
pip install pandas numpy matplotlib scikit-learn
python churn_model.py
```
Outputs: `churn_data.csv`, `model_results.csv`, charts in `charts/`.
