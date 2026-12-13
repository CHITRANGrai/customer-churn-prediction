# Customer Churn Prediction

Exploratory analysis and classification (scikit-learn) to predict which customers will churn and why.
Compares **Logistic Regression** and **Random Forest** using accuracy, precision, recall, F1 and ROC-AUC,
and ranks the main churn drivers.

**Data:** synthetic telecom-style dataset generated in `churn_model.py` (fixed seed). Not real customer data.

**Live view:** https://customer-churn-prediction-ashen-eight.vercel.app

**Power BI:** open `powerbi/ChurnPrediction.pbip` in Power BI Desktop and press Refresh. The query reads `churn_data.csv` in this repository. On another computer, set that file path under Transform data. Full file: 5,000 customers, 1,660 churned, 33.2% churn rate. Held-out ROC-AUC is 0.807 and 0.800. Those scores are not a production result.

## Run
```bash
pip install pandas numpy matplotlib scikit-learn
python churn_model.py
```
Outputs: `churn_data.csv`, `model_results.csv`, charts in `charts/`.
