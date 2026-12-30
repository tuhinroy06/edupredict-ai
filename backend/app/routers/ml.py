from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from typing import Optional
import json
from datetime import datetime

from ..database import get_db
from ..models import User, Student, AcademicRecord, Prediction
from ..ml_engine import predictor, assign_risk_category
from .auth import get_current_user

router = APIRouter()


class RiskPolicyUpdate(BaseModel):
    high_risk_cgpa_below: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    high_risk_backlogs_above: Optional[int] = Field(default=None, ge=0, le=15)
    high_risk_dropout_prob_above: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    medium_risk_cgpa_below: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    medium_risk_attendance_below: Optional[float] = Field(default=None, ge=0.0, le=100.0)


@router.get("/metrics")
def get_model_metrics(current_user: User = Depends(get_current_user)):
    return predictor.get_metrics()


@router.get("/risk-policy")
def get_risk_policy(current_user: User = Depends(get_current_user)):
    return {
        "policy": predictor.get_risk_policy(),
        "note": "Risk thresholds are decoupled from the ML regressor (Section 4.3) so academic staff can review thresholds without retraining.",
    }


@router.put("/risk-policy")
def update_risk_policy(
    req: RiskPolicyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role not in ["admin", "faculty"]:
        raise HTTPException(status_code=403, detail="Faculty or Institution Admin access required")

    updates = {k: v for k, v in req.model_dump().items() if v is not None}
    updated_policy = predictor.update_risk_policy(updates)

    # Re-apply updated risk thresholds across existing student predictions without retraining ML weights
    students = db.query(Student).all()
    updated_students = 0
    for s in students:
        records = db.query(AcademicRecord).filter(AcademicRecord.student_id == s.id).all()
        failed_subjects = len([r for r in records if r.grade == "F" or r.total_marks < 40])
        pred = db.query(Prediction).filter(Prediction.student_id == s.id).order_by(Prediction.prediction_date.desc()).first()
        if pred:
            pred.risk_level = assign_risk_category(
                pred.predicted_cgpa,
                s.attendance_percentage,
                failed_subjects,
                pred.dropout_probability or 0.0,
                updated_policy,
            )
            updated_students += 1
    db.commit()

    return {
        "message": f"Risk policy thresholds updated and re-applied to {updated_students} students without model retraining.",
        "policy": updated_policy,
    }


@router.post("/train")
def trigger_training(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role not in ["admin", "faculty"]:
        raise HTTPException(status_code=403, detail="Institution or Faculty access required")

    metrics = predictor.train_from_uci_datasets()

    # Re-evaluate all enrolled students with the freshly trained UCI models
    students = db.query(Student).all()
    updated_count = 0
    for s in students:
        records = db.query(AcademicRecord).filter(AcademicRecord.student_id == s.id).all()
        failed_subjects = len([r for r in records if r.grade == "F" or r.total_marks < 40])
        avg_internal = (
            sum(r.internal_marks for r in records) / len(records) if records else 20.0
        )

        ml_res = predictor.predict(
            current_cgpa=s.cgpa,
            attendance=s.attendance_percentage,
            avg_internal=avg_internal,
            failed_subjects=failed_subjects,
        )

        pred = db.query(Prediction).filter(Prediction.student_id == s.id).first()
        if not pred:
            pred = Prediction(student_id=s.id)
            db.add(pred)
        pred.predicted_cgpa = ml_res["predicted_cgpa"]
        pred.dropout_probability = ml_res["dropout_probability"]
        pred.risk_level = ml_res["risk_level"]
        pred.explanation_json = json.dumps(
            {
                "positive_factors": ml_res["positive_factors"],
                "negative_factors": ml_res["negative_factors"],
            }
        )
        pred.prediction_date = datetime.utcnow()
        updated_count += 1

    db.commit()

    return {
        "status": "completed",
        "message": f"Retrained RandomForestRegressor & RandomForestClassifier on {metrics['total_training_records']} UCI benchmark records and updated {updated_count} student predictions.",
        "metrics": metrics,
        "students_updated": updated_count,
    }
