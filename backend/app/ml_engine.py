import os
import json
from datetime import datetime
import joblib
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.linear_model import LinearRegression
from sklearn.tree import DecisionTreeRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split, KFold, cross_validate
from sklearn.metrics import (
    r2_score,
    mean_absolute_error,
    root_mean_squared_error,
    accuracy_score,
    precision_recall_fscore_support,
    confusion_matrix,
)

BASE_DIR = os.path.dirname(__file__)
DATA_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "data"))

MODEL_PATH = os.path.join(BASE_DIR, "model.pkl")
SCALER_PATH = os.path.join(BASE_DIR, "scaler.pkl")
CLF_PATH = os.path.join(BASE_DIR, "dropout_clf.pkl")
CLF_SCALER_PATH = os.path.join(BASE_DIR, "dropout_scaler.pkl")
METRICS_PATH = os.path.join(BASE_DIR, "model_metrics.json")
POLICY_PATH = os.path.join(BASE_DIR, "risk_policy.json")


def _read_path(path: str) -> str:
    if os.getenv("VERCEL"):
        tmp = os.path.join("/tmp", os.path.basename(path))
        if os.path.exists(tmp):
            return tmp
    return path


def _write_path(path: str) -> str:
    if os.getenv("VERCEL"):
        return os.path.join("/tmp", os.path.basename(path))
    return path

DEFAULT_RISK_POLICY = {
    "high_risk_cgpa_below": 5.5,
    "high_risk_backlogs_above": 1,
    "high_risk_dropout_prob_above": 65.0,
    "medium_risk_cgpa_below": 7.0,
    "medium_risk_attendance_below": 75.0,
}


def assign_risk_category(pred_cgpa: float, attendance: float, failed_subjects: int, dropout_prob: float, policy: dict) -> str:
    """
    Separate rule-based risk classification layer (Section 4.3):
    Allows academic staff to review and adjust risk thresholds without retraining the Random Forest model.
    """
    if (
        pred_cgpa < policy["high_risk_cgpa_below"]
        or failed_subjects > policy["high_risk_backlogs_above"]
        or dropout_prob >= policy["high_risk_dropout_prob_above"]
    ):
        return "HIGH RISK"
    elif (
        pred_cgpa < policy["medium_risk_cgpa_below"]
        or attendance < policy["medium_risk_attendance_below"]
        or dropout_prob >= 40.0
    ):
        return "MEDIUM RISK"
    return "LOW RISK"


class AcademicPredictor:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.dropout_clf = None
        self.dropout_scaler = None
        self.metrics = {}
        self.risk_policy = dict(DEFAULT_RISK_POLICY)
        self._load_policy()
        self._load_or_train()

    def _load_policy(self):
        p_path = _read_path(POLICY_PATH)
        if os.path.exists(p_path):
            try:
                with open(p_path, "r") as f:
                    loaded = json.load(f)
                self.risk_policy = {**DEFAULT_RISK_POLICY, **loaded}
            except Exception:
                self.risk_policy = dict(DEFAULT_RISK_POLICY)
        else:
            try:
                with open(_write_path(POLICY_PATH), "w") as f:
                    json.dump(self.risk_policy, f, indent=2)
            except OSError:
                pass

    def get_risk_policy(self) -> dict:
        return dict(self.risk_policy)

    def update_risk_policy(self, new_policy: dict) -> dict:
        self.risk_policy = {**self.risk_policy, **new_policy}
        with open(_write_path(POLICY_PATH), "w") as f:
            json.dump(self.risk_policy, f, indent=2)
        return dict(self.risk_policy)

    def _load_or_train(self):
        paths = [_read_path(p) for p in [MODEL_PATH, SCALER_PATH, CLF_PATH, CLF_SCALER_PATH, METRICS_PATH]]
        all_exist = all(os.path.exists(p) for p in paths)
        if all_exist:
            self.model = joblib.load(paths[0])
            self.scaler = joblib.load(paths[1])
            self.dropout_clf = joblib.load(paths[2])
            self.dropout_scaler = joblib.load(paths[3])
            with open(paths[4], "r") as f:
                self.metrics = json.load(f)
            # Re-train if older metrics lack baseline_comparison or risk_confusion_matrix
            if "baseline_comparison" not in self.metrics or "risk_confusion_matrix" not in self.metrics:
                self.train_from_uci_datasets()
        else:
            self.train_from_uci_datasets()

    def train_from_uci_datasets(self) -> dict:
        """
        Trains and evaluates:
        1. RandomForestRegressor on UCI #320 (Student Performance, n=1,044) with 5-fold CV and baseline comparisons
           (Current CGPA persistence, Cohort Mean, Linear Regression, Single Decision Tree — Section 6.2).
        2. RandomForestClassifier on UCI #697 (Higher Education Academic Success, n=4,244 valid multi-sem students)
           plus risk-category Precision/Recall & Confusion Matrix.
        """
        mat_path = os.path.join(DATA_DIR, "student-mat.csv")
        por_path = os.path.join(DATA_DIR, "student-por.csv")
        uci697_path = os.path.join(DATA_DIR, "data.csv")

        if not (os.path.exists(mat_path) and os.path.exists(por_path) and os.path.exists(uci697_path)):
            raise FileNotFoundError(
                f"UCI benchmark CSV files missing in {DATA_DIR}. Expected data.csv, student-mat.csv, student-por.csv."
            )

        # 1. Next-Semester CGPA Regressor (UCI #320)
        df_mat = pd.read_csv(mat_path, sep=";")
        df_por = pd.read_csv(por_path, sep=";")
        df320 = pd.concat([df_mat, df_por], ignore_index=True)

        cgpa_320 = np.clip(df320["G1"].values / 2.0, 0.0, 10.0)
        att_320 = np.clip(98.0 - df320["absences"].values * 1.5, 45.0, 99.0)
        int_320 = np.clip((df320["G2"].values / 20.0) * 30.0, 0.0, 30.0)
        fail_320 = df320["failures"].values
        target_320 = np.clip(df320["G3"].values / 2.0, 0.0, 10.0)

        X_reg = np.column_stack([cgpa_320, att_320, int_320, fail_320])
        X_reg_tr, X_reg_te, y_reg_tr, y_reg_te = train_test_split(
            X_reg, target_320, test_size=0.2, random_state=42
        )

        self.scaler = StandardScaler()
        X_reg_tr_s = self.scaler.fit_transform(X_reg_tr)
        X_reg_te_s = self.scaler.transform(X_reg_te)

        self.model = RandomForestRegressor(
            n_estimators=150, max_depth=8, min_samples_leaf=3, random_state=42
        )
        # 5-fold cross-validation on training portion only (no test leakage — Section 6.2)
        kf = KFold(n_splits=5, shuffle=True, random_state=42)
        cv_scores = cross_validate(
            RandomForestRegressor(n_estimators=150, max_depth=8, min_samples_leaf=3, random_state=42),
            X_reg_tr_s,
            y_reg_tr,
            cv=kf,
            scoring=("r2", "neg_mean_absolute_error", "neg_root_mean_squared_error"),
        )

        self.model.fit(X_reg_tr_s, y_reg_tr)
        reg_preds = self.model.predict(X_reg_te_s)

        r2 = float(round(r2_score(y_reg_te, reg_preds), 4))
        mae = float(round(mean_absolute_error(y_reg_te, reg_preds), 4))
        rmse = float(round(root_mean_squared_error(y_reg_te, reg_preds), 4))

        # Baseline comparisons (Section 6.2 Validation protocol)
        # Baseline A: Cohort Mean
        mean_preds = np.full_like(y_reg_te, float(np.mean(y_reg_tr)))
        # Baseline B: Current CGPA persistence
        persist_preds = X_reg_te[:, 0]
        # Baseline C: Linear Regression
        lr = LinearRegression().fit(X_reg_tr_s, y_reg_tr)
        lr_preds = np.clip(lr.predict(X_reg_te_s), 0.0, 10.0)
        # Baseline D: Single Decision Tree
        dt = DecisionTreeRegressor(max_depth=6, min_samples_leaf=5, random_state=42).fit(X_reg_tr_s, y_reg_tr)
        dt_preds = np.clip(dt.predict(X_reg_te_s), 0.0, 10.0)

        baseline_comparison = [
            {
                "model": "Cohort Average Baseline",
                "mae": float(round(mean_absolute_error(y_reg_te, mean_preds), 4)),
                "rmse": float(round(root_mean_squared_error(y_reg_te, mean_preds), 4)),
                "r2": float(round(r2_score(y_reg_te, mean_preds), 4)),
            },
            {
                "model": "Current CGPA Persistence",
                "mae": float(round(mean_absolute_error(y_reg_te, persist_preds), 4)),
                "rmse": float(round(root_mean_squared_error(y_reg_te, persist_preds), 4)),
                "r2": float(round(r2_score(y_reg_te, persist_preds), 4)),
            },
            {
                "model": "Linear Regression",
                "mae": float(round(mean_absolute_error(y_reg_te, lr_preds), 4)),
                "rmse": float(round(root_mean_squared_error(y_reg_te, lr_preds), 4)),
                "r2": float(round(r2_score(y_reg_te, lr_preds), 4)),
            },
            {
                "model": "Single Decision Tree",
                "mae": float(round(mean_absolute_error(y_reg_te, dt_preds), 4)),
                "rmse": float(round(root_mean_squared_error(y_reg_te, dt_preds), 4)),
                "r2": float(round(r2_score(y_reg_te, dt_preds), 4)),
            },
            {
                "model": "RandomForestRegressor (EduPredict AI)",
                "mae": mae,
                "rmse": rmse,
                "r2": r2,
            },
        ]

        # Risk Category Confusion Matrix (Section 6.2 Risk categories evaluation)
        labels = ["LOW RISK", "MEDIUM RISK", "HIGH RISK"]
        true_risks = [
            assign_risk_category(float(yt), float(X_reg_te[idx, 1]), int(X_reg_te[idx, 3]), 0.0, self.risk_policy)
            for idx, yt in enumerate(y_reg_te)
        ]
        pred_risks = [
            assign_risk_category(float(yp), float(X_reg_te[idx, 1]), int(X_reg_te[idx, 3]), 0.0, self.risk_policy)
            for idx, yp in enumerate(reg_preds)
        ]
        cm = confusion_matrix(true_risks, pred_risks, labels=labels)
        prec, rec, f1, sup = precision_recall_fscore_support(
            true_risks, pred_risks, labels=labels, zero_division=0
        )
        risk_eval = {
            "labels": labels,
            "confusion_matrix": cm.tolist(),
            "per_class": [
                {
                    "category": labels[i],
                    "precision": float(round(prec[i], 4)),
                    "recall": float(round(rec[i], 4)),
                    "f1": float(round(f1[i], 4)),
                    "support": int(sup[i]),
                }
                for i in range(len(labels))
            ],
        }

        # 2. Dropout Risk Classifier (UCI #697)
        df697 = pd.read_csv(uci697_path, sep=";")
        valid = df697[
            (df697["Curricular units 1st sem (enrolled)"] > 0)
            & (df697["Curricular units 2nd sem (enrolled)"] > 0)
        ].copy()

        e1 = valid["Curricular units 1st sem (enrolled)"].values
        a1 = valid["Curricular units 1st sem (approved)"].values
        g1 = valid["Curricular units 1st sem (grade)"].values
        we1 = valid["Curricular units 1st sem (without evaluations)"].values

        cgpa_697 = np.where(
            g1 >= 10.0,
            5.5 + ((g1 - 10.0) / 8.5) * 4.1,
            2.5 + (g1 / 10.0) * 2.5,
        )
        cgpa_697 = np.clip(cgpa_697 - (1.0 - (a1 / np.maximum(e1, 1))) * 0.8, 0.0, 10.0)
        int_697 = np.clip((cgpa_697 / 10.0) * 29.0 + (a1 / np.maximum(e1, 1)) * 1.0, 5.0, 30.0)
        attended_ratio = np.clip(1.0 - (we1 / np.maximum(e1, 1)), 0.0, 1.0)
        att_697 = np.clip(
            50.0 + attended_ratio * 24.0 + (g1 / 18.5) * 14.0 + (a1 / np.maximum(e1, 1)) * 10.0,
            40.0,
            98.0,
        )
        fail_697 = np.maximum(0, e1 - a1)
        is_dropout = (valid["Target"].values == "Dropout").astype(int)

        X_clf = np.column_stack([cgpa_697, att_697, int_697, fail_697])
        X_clf_tr, X_clf_te, y_clf_tr, y_clf_te = train_test_split(
            X_clf, is_dropout, test_size=0.2, random_state=42
        )

        self.dropout_scaler = StandardScaler()
        X_clf_tr_s = self.dropout_scaler.fit_transform(X_clf_tr)
        X_clf_te_s = self.dropout_scaler.transform(X_clf_te)

        self.dropout_clf = RandomForestClassifier(
            n_estimators=150, max_depth=5, min_samples_leaf=10, random_state=42
        )
        self.dropout_clf.fit(X_clf_tr_s, y_clf_tr)
        clf_preds = self.dropout_clf.predict(X_clf_te_s)
        clf_acc = float(round(accuracy_score(y_clf_te, clf_preds), 4))

        feature_names = ["Current CGPA", "Attendance %", "Avg Internal Marks", "Failed Backlogs"]
        reg_imp = {
            name: float(round(val, 4))
            for name, val in zip(feature_names, self.model.feature_importances_)
        }
        clf_imp = {
            name: float(round(val, 4))
            for name, val in zip(feature_names, self.dropout_clf.feature_importances_)
        }

        self.metrics = {
            "datasets": [
                {
                    "id": "UCI-697",
                    "name": "Predict Students' Dropout and Academic Success (Realinho et al.)",
                    "records_total": int(len(df697)),
                    "records_used": int(len(valid)),
                    "role": "Dropout Risk Classifier",
                    "source": "UCI Machine Learning Repository",
                },
                {
                    "id": "UCI-320",
                    "name": "Student Performance Dataset (Cortez & Silva)",
                    "records_total": int(len(df320)),
                    "records_used": int(len(df320)),
                    "role": "Next-Semester CGPA Regressor",
                    "source": "UCI Machine Learning Repository",
                },
            ],
            "total_training_records": int(len(df320) + len(valid)),
            "regressor_metrics": {
                "algorithm": "RandomForestRegressor (150 trees, max_depth=8, min_samples_leaf=3)",
                "r2_score": r2,
                "mae": mae,
                "rmse": rmse,
                "cv_5fold_r2": float(round(np.mean(cv_scores["test_r2"]), 4)),
                "cv_5fold_mae": float(round(-np.mean(cv_scores["test_neg_mean_absolute_error"]), 4)),
                "cv_5fold_rmse": float(round(-np.mean(cv_scores["test_neg_root_mean_squared_error"]), 4)),
                "train_samples": int(len(X_reg_tr)),
                "test_samples": int(len(X_reg_te)),
                "feature_importances": reg_imp,
            },
            "classifier_metrics": {
                "algorithm": "RandomForestClassifier (150 trees, max_depth=5, min_samples_leaf=10)",
                "accuracy": clf_acc,
                "train_samples": int(len(X_clf_tr)),
                "test_samples": int(len(X_clf_te)),
                "feature_importances": clf_imp,
            },
            "baseline_comparison": baseline_comparison,
            "risk_confusion_matrix": risk_eval,
            "risk_policy": self.get_risk_policy(),
            "trained_at": datetime.utcnow().isoformat() + "Z",
        }

        joblib.dump(self.model, _write_path(MODEL_PATH))
        joblib.dump(self.scaler, _write_path(SCALER_PATH))
        joblib.dump(self.dropout_clf, _write_path(CLF_PATH))
        joblib.dump(self.dropout_scaler, _write_path(CLF_SCALER_PATH))
        with open(_write_path(METRICS_PATH), "w") as f:
            json.dump(self.metrics, f, indent=2)

        return self.metrics

    def get_metrics(self) -> dict:
        m_path = _read_path(METRICS_PATH)
        if not self.metrics and os.path.exists(m_path):
            with open(m_path, "r") as f:
                self.metrics = json.load(f)
        if self.metrics:
            self.metrics["risk_policy"] = self.get_risk_policy()
        return self.metrics

    def predict(
        self,
        current_cgpa: float,
        attendance: float,
        avg_internal: float,
        failed_subjects: int,
    ) -> dict:
        # Input sanitization & range enforcement (Section 4.3 & T02)
        c_cgpa = float(min(max(current_cgpa, 0.0), 10.0))
        att = float(min(max(attendance, 0.0), 100.0))
        avg_int = float(min(max(avg_internal, 0.0), 30.0))
        fails = max(0, int(failed_subjects))

        features = np.array([[c_cgpa, att, avg_int, fails]], dtype=float)

        reg_scaled = self.scaler.transform(features)
        pred_cgpa = float(self.model.predict(reg_scaled)[0])
        pred_cgpa = round(min(max(pred_cgpa, 0.0), 10.0), 2)

        clf_scaled = self.dropout_scaler.transform(features)
        dropout_prob = round(float(self.dropout_clf.predict_proba(clf_scaled)[0][1]) * 100.0, 1)

        risk_level = assign_risk_category(pred_cgpa, att, fails, dropout_prob, self.risk_policy)

        pos_factors = []
        neg_factors = []

        if att >= 85:
            pos_factors.append(f"High attendance ({att:.1f}% ≥ 85%) strongly lowers academic dropout probability.")
        elif att < self.risk_policy["medium_risk_attendance_below"]:
            neg_factors.append(
                f"Attendance ({att:.1f}%) is below the {self.risk_policy['medium_risk_attendance_below']}% institutional threshold."
            )

        if avg_int >= 22:
            pos_factors.append(f"Strong continuous internal evaluation ({avg_int:.1f}/30 ≥ 22) anchors next-semester CGPA.")
        elif avg_int < 16:
            neg_factors.append(f"Low continuous internal average ({avg_int:.1f}/30) drags down next-semester forecast.")

        if fails == 0:
            pos_factors.append("Zero active backlogs enables full credit focus in upcoming semester.")
        else:
            neg_factors.append(
                f"{fails} active backlog(s) trigger early-warning escalation ({dropout_prob}% UCI-697 dropout risk)."
            )

        if not pos_factors:
            pos_factors.append("Consistent weekly tutorial participation can rapidly recover CGPA.")
        if not neg_factors:
            neg_factors.append("All core telemetry indicators remain within healthy institutional thresholds.")

        return {
            "predicted_cgpa": pred_cgpa,
            "dropout_probability": dropout_prob,
            "risk_level": risk_level,
            "positive_factors": pos_factors,
            "negative_factors": neg_factors,
        }


predictor = AcademicPredictor()
