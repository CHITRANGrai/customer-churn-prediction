"""Customer Churn Prediction: EDA + Logistic Regression vs Random Forest on a synthetic telecom-style dataset."""
import numpy as np, pandas as pd, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, RocCurveDisplay

rng = np.random.default_rng(7); out = Path(__file__).parent; (out / "charts").mkdir(exist_ok=True)
n = 5000
tenure = rng.integers(1, 72, n)
contract = rng.choice(["Month-to-month", "One year", "Two year"], n, p=[.55, .25, .2])
monthly = rng.normal(70, 25, n).clip(20, 140).round(2)
tickets = rng.poisson(1.5, n)
internet = rng.choice(["Fiber", "DSL", "None"], n, p=[.45, .4, .15])
logit = (-0.6 - 0.045 * tenure + 0.015 * (monthly - 70) + 0.45 * tickets
         + 1.1 * (contract == "Month-to-month") - 0.9 * (contract == "Two year") + 0.4 * (internet == "Fiber"))
churn = (rng.random(n) < 1 / (1 + np.exp(-logit))).astype(int)
df = pd.DataFrame(dict(tenure=tenure, contract=contract, monthly_charges=monthly, support_tickets=tickets, internet=internet, churn=churn))
df.to_csv(out / "churn_data.csv", index=False)
print(f"Rows: {n} | Churn rate: {df.churn.mean():.1%}")
print(df.groupby("contract").churn.mean().round(3).rename("churn_rate_by_contract"))

X = pd.get_dummies(df.drop(columns="churn"), drop_first=True); y = df.churn
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)
sc = StandardScaler().fit(Xtr)
models = {"Logistic Regression": (LogisticRegression(max_iter=1000), True),
          "Random Forest": (RandomForestClassifier(n_estimators=200, max_depth=8, random_state=42), False)}
res, fitted = [], {}
for name, (m, scale) in models.items():
    a, b = (sc.transform(Xtr), sc.transform(Xte)) if scale else (Xtr, Xte)
    m.fit(a, ytr); p = m.predict(b); pr = m.predict_proba(b)[:, 1]; fitted[name] = (m, b)
    res.append(dict(model=name, accuracy=accuracy_score(yte, p), precision=precision_score(yte, p),
                    recall=recall_score(yte, p), f1=f1_score(yte, p), roc_auc=roc_auc_score(yte, pr)))
res = pd.DataFrame(res).round(3); print(res.to_string(index=False)); res.to_csv(out / "model_results.csv", index=False)

rf = fitted["Random Forest"][0]
imp = pd.Series(rf.feature_importances_, index=X.columns).sort_values(ascending=False)
print("Top drivers of churn:\n", imp.head(4).round(3))
fig, ax = plt.subplots(figsize=(7, 4)); imp.head(8)[::-1].plot.barh(ax=ax, color="#1a4fa0"); ax.set_title("Feature Importance (Random Forest)")
plt.tight_layout(); plt.savefig(out / "charts/feature_importance.png", dpi=150); plt.close()
fig, ax = plt.subplots(figsize=(5, 4))
for k, (m, b) in fitted.items(): RocCurveDisplay.from_estimator(m, b, yte, ax=ax, name=k)
ax.set_title("ROC Curves"); plt.tight_layout(); plt.savefig(out / "charts/roc_curves.png", dpi=150); plt.close()
