# Customer Churn Prediction

Exploratory analysis and classification (scikit-learn) to predict which customers will churn and why.
Compares **Logistic Regression** and **Random Forest** using accuracy, precision, recall, F1 and ROC-AUC,
and ranks the main churn drivers.

**Data:** synthetic telecom-style dataset generated in `churn_model.py` (fixed seed). Not real customer data.

**Live view:** https://customer-churn-prediction-ashen-eight.vercel.app

## Run
```bash
pip install pandas numpy matplotlib scikit-learn
python churn_model.py
```
Outputs: `churn_data.csv`, `model_results.csv`, charts in `charts/`.
