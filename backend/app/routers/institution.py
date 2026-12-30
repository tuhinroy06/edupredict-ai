from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime

from ..database import get_db
from ..models import User, Student, Subject, AcademicRecord, Prediction, Intervention, PathwayRecommendation
from .auth import get_current_user, get_password_hash
from ..ml_engine import predictor

router = APIRouter()


def check_institution_admin(user: User):
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Institution Executive / Admin access required")


class FacultyCreateRequest(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    department: str
    password: Optional[str] = "faculty123"


@router.get("/overview")
def get_institution_overview(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_institution_admin(current_user)

    students = db.query(Student).all()
    faculty_users = db.query(User).filter(User.role == "faculty").all()
    subjects = db.query(Subject).all()
    interventions = db.query(Intervention).all()
    predictions = db.query(Prediction).all()

    pred_by_student = {}
    for p in predictions:
        if p.student_id not in pred_by_student or p.prediction_date > pred_by_student[p.student_id].prediction_date:
            pred_by_student[p.student_id] = p

    total_students = len(students)
    avg_cgpa = round(sum(s.cgpa for s in students) / total_students, 2) if total_students else 0.0
    avg_attendance = round(sum(s.attendance_percentage for s in students) / total_students, 1) if total_students else 0.0

    risk_counts = {"LOW RISK": 0, "MEDIUM RISK": 0, "HIGH RISK": 0}
    high_risk_ids = set()
    avg_dropout_prob = 0.0
    avg_predicted_cgpa = 0.0
    pred_count = 0

    for s in students:
        p = pred_by_student.get(s.id)
        risk = p.risk_level if p else "LOW RISK"
        if risk in risk_counts:
            risk_counts[risk] += 1
        if risk == "HIGH RISK":
            high_risk_ids.add(s.id)
        if p:
            avg_dropout_prob += (p.dropout_probability or 0.0)
            if p.predicted_cgpa is not None:
                avg_predicted_cgpa += p.predicted_cgpa
                pred_count += 1

    avg_dropout_prob = round(avg_dropout_prob / total_students, 1) if total_students else 0.0
    avg_predicted_cgpa = round(avg_predicted_cgpa / pred_count, 2) if pred_count else avg_cgpa
    retention_rate = round(((total_students - risk_counts["HIGH RISK"]) / total_students) * 100.0, 1) if total_students else 100.0

    intervened_students = {i.student_id for i in interventions}
    covered_high_risk = len(high_risk_ids.intersection(intervened_students))
    intervention_coverage = (
        round((covered_high_risk / len(high_risk_ids)) * 100.0, 1) if high_risk_ids else 100.0
    )

    intervention_status_counts = {"Open": 0, "In Progress": 0, "Follow-Up Required": 0, "Resolved": 0}
    for iv in interventions:
        st = getattr(iv, "status", None) or "Open"
        intervention_status_counts[st] = intervention_status_counts.get(st, 0) + 1

    # Department breakdown
    dept_map = {}
    for s in students:
        dept = s.department or "Computer Science & Engineering"
        if dept not in dept_map:
            dept_map[dept] = {
                "department": dept,
                "students": 0,
                "total_cgpa": 0.0,
                "total_attendance": 0.0,
                "low_risk": 0,
                "medium_risk": 0,
                "high_risk": 0,
                "tier1_ready": 0,
            }
        d = dept_map[dept]
        d["students"] += 1
        d["total_cgpa"] += s.cgpa
        d["total_attendance"] += s.attendance_percentage
        p = pred_by_student.get(s.id)
        risk = p.risk_level if p else "LOW RISK"
        if risk == "HIGH RISK":
            d["high_risk"] += 1
        elif risk == "MEDIUM RISK":
            d["medium_risk"] += 1
        else:
            d["low_risk"] += 1
        if s.cgpa >= 7.5 and s.attendance_percentage >= 80.0:
            d["tier1_ready"] += 1

    departments = []
    for dept_name, d in dept_map.items():
        cnt = d["students"]
        departments.append({
            "department": dept_name,
            "students": cnt,
            "avg_cgpa": round(d["total_cgpa"] / cnt, 2),
            "avg_attendance": round(d["total_attendance"] / cnt, 1),
            "low_risk": d["low_risk"],
            "medium_risk": d["medium_risk"],
            "high_risk": d["high_risk"],
            "placement_ready_pct": round((d["tier1_ready"] / cnt) * 100.0, 1),
        })

    # Semester cohort performance distribution
    sem_map = {}
    for s in students:
        sem = s.current_semester
        sem_map.setdefault(sem, {"semester": f"Sem {sem}", "students": 0, "total_cgpa": 0.0, "total_att": 0.0})
        sem_map[sem]["students"] += 1
        sem_map[sem]["total_cgpa"] += s.cgpa
        sem_map[sem]["total_att"] += s.attendance_percentage

    semester_distribution = [
        {
            "semester": v["semester"],
            "students": v["students"],
            "avg_cgpa": round(v["total_cgpa"] / v["students"], 2),
            "avg_attendance": round(v["total_att"] / v["students"], 1),
        }
        for _, v in sorted(sem_map.items())
    ]

    # Placement readiness distribution
    placement_funnel = {
        "Tier-1 Product Ready (CGPA >= 8.2)": len([s for s in students if s.cgpa >= 8.2 and s.attendance_percentage >= 80]),
        "High-Growth Tech (CGPA 7.0 - 8.19)": len([s for s in students if 7.0 <= s.cgpa < 8.2]),
        "Standard Campus Placement (CGPA 6.0 - 6.99)": len([s for s in students if 6.0 <= s.cgpa < 7.0]),
        "Remedial Upskilling Needed (CGPA < 6.0)": len([s for s in students if s.cgpa < 6.0]),
    }

    total_placement_eligible = len([s for s in students if s.cgpa >= 7.5 and s.attendance_percentage >= 80.0])
    total_placement_eligible_pct = round((total_placement_eligible / total_students) * 100.0, 1) if total_students else 0.0

    return {
        "kpis": {
            "total_students": total_students,
            "total_faculty": len(faculty_users),
            "total_courses": len(subjects),
            "total_interventions": len(interventions),
            "mean_cgpa": avg_cgpa,
            "avg_predicted_cgpa": avg_predicted_cgpa,
            "mean_attendance": avg_attendance,
            "projected_retention_rate": retention_rate,
            "avg_dropout_probability": avg_dropout_prob,
            "high_risk_intervention_coverage": intervention_coverage,
            "placement_eligible_pct": total_placement_eligible_pct,
        },
        "risk_distribution": risk_counts,
        "intervention_status_counts": intervention_status_counts,
        "departments": departments,
        "semester_distribution": semester_distribution,
        "placement_funnel": [{"tier": k, "count": v} for k, v in placement_funnel.items()],
        "ml_metrics": predictor.get_metrics(),
    }


@router.get("/faculty")
def get_faculty_roster(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_institution_admin(current_user)

    faculty_users = db.query(User).filter(User.role == "faculty").all()
    result = []
    for f in faculty_users:
        ints = db.query(Intervention).filter(Intervention.faculty_id == f.id).all()
        unique_mentees = len({i.student_id for i in ints})
        dept_students = (
            db.query(Student).filter(Student.department == f.department).count()
            if f.department
            else db.query(Student).count()
        )
        result.append({
            "id": f.id,
            "username": f.username,
            "full_name": f.full_name or f.username,
            "email": f.email,
            "department": f.department or "Computer Science & Engineering",
            "is_active": f.is_active,
            "interventions_logged": len(ints),
            "unique_mentees_counseled": unique_mentees,
            "assigned_cohort_size": dept_students,
        })
    return result


@router.post("/faculty", status_code=status.HTTP_201_CREATED)
def create_faculty_advisor(req: FacultyCreateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_institution_admin(current_user)

    existing = db.query(User).filter((User.username == req.username) | (User.email == req.email)).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username or email already exists")

    new_fac = User(
        username=req.username,
        email=req.email,
        full_name=req.full_name,
        department=req.department,
        hashed_password=get_password_hash(req.password or "faculty123"),
        role="faculty",
        is_active=True,
    )
    db.add(new_fac)
    db.commit()
    db.refresh(new_fac)
    return {
        "message": "Faculty advisor onboarded successfully",
        "id": new_fac.id,
        "username": new_fac.username,
        "full_name": new_fac.full_name,
        "department": new_fac.department,
    }


@router.get("/export-report")
def export_accreditation_report(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_institution_admin(current_user)

    students = db.query(Student).all()
    rows = []
    for s in students:
        pred = db.query(Prediction).filter(Prediction.student_id == s.id).order_by(Prediction.prediction_date.desc()).first()
        int_count = db.query(Intervention).filter(Intervention.student_id == s.id).count()
        rec_count = db.query(AcademicRecord).filter(AcademicRecord.student_id == s.id).count()
        rows.append({
            "student_id": s.id,
            "name": s.user.full_name if s.user and s.user.full_name else (s.user.username if s.user else "Unknown"),
            "username": s.user.username if s.user else "",
            "email": s.user.email if s.user else "",
            "department": s.department,
            "semester": s.current_semester,
            "cgpa": s.cgpa,
            "attendance_pct": s.attendance_percentage,
            "predicted_cgpa": pred.predicted_cgpa if pred else s.cgpa,
            "dropout_probability_pct": pred.dropout_probability if pred else 0.0,
            "risk_level": pred.risk_level if pred else "UNKNOWN",
            "courses_completed": rec_count,
            "counseling_sessions_logged": int_count,
        })

    return JSONResponse(content={
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "institution": "EduPredict Partner University",
        "accreditation_standard": "NAAC / NBA Outcome-Based Telemetry",
        "total_students": len(rows),
        "records": rows,
    })
