from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Any, Optional
import json
from datetime import datetime

from ..database import get_db
from ..models import User, Student, Prediction, Intervention, AcademicRecord, Subject, PathwayRecommendation
from ..schemas import (
    InterventionCreate, InterventionUpdate, InterventionResponse, AcademicRecordResponse, SubjectResponse,
    StudentCreateAdmin, StudentUpdateAdmin, SubjectCreateAdmin, SubjectUpdateAdmin,
    AcademicRecordCreateAdmin, AcademicRecordUpdateAdmin, InterventionAdminResponse
)
from .auth import get_current_user, get_password_hash
from ..ml_engine import predictor

router = APIRouter()

def check_faculty(user: User):
    if user.role not in ["faculty", "admin"]:
        raise HTTPException(status_code=403, detail="Faculty or Admin access required")

def calculate_grade_and_point(total_marks: float) -> tuple[str, float]:
    if total_marks >= 90:
        return 'O', 10.0
    elif total_marks >= 80:
        return 'A+', 9.0
    elif total_marks >= 70:
        return 'A', 8.0
    elif total_marks >= 60:
        return 'B+', 7.0
    elif total_marks >= 50:
        return 'B', 6.0
    elif total_marks >= 40:
        return 'C', 5.0
    else:
        return 'F', 0.0

def recalculate_and_predict(student_id: int, db: Session):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        return None

    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student_id).all()
    if records:
        total_points = 0.0
        total_credits = 0
        total_attendance = 0.0
        total_internal = 0.0

        for r in records:
            r.total_marks = round((r.internal_marks or 0.0) + (r.external_marks or 0.0), 1)
            grade, gp = calculate_grade_and_point(r.total_marks)
            r.grade = grade
            credits = r.subject.credits if r.subject and r.subject.credits else 4
            total_points += gp * credits
            total_credits += credits
            total_attendance += (r.attendance or 0.0)
            total_internal += (r.internal_marks or 0.0)

        new_cgpa = round(total_points / total_credits, 2) if total_credits > 0 else student.cgpa
        new_att = round(total_attendance / len(records), 1) if records else student.attendance_percentage
        student.cgpa = new_cgpa
        student.attendance_percentage = new_att

        avg_internal = total_internal / len(records)
        failed_subjects = len([r for r in records if r.grade == 'F' or r.total_marks < 40])
    else:
        avg_internal = 20.0
        failed_subjects = 0

    # Run ML prediction
    ml_res = predictor.predict(
        current_cgpa=student.cgpa,
        attendance=student.attendance_percentage,
        avg_internal=avg_internal,
        failed_subjects=failed_subjects
    )

    pred = db.query(Prediction).filter(Prediction.student_id == student_id).first()
    if not pred:
        pred = Prediction(student_id=student_id)
        db.add(pred)

    pred.predicted_cgpa = ml_res["predicted_cgpa"]
    pred.dropout_probability = ml_res["dropout_probability"]
    pred.risk_level = ml_res["risk_level"]
    pred.explanation_json = json.dumps({
        "positive_factors": ml_res["positive_factors"],
        "negative_factors": ml_res["negative_factors"]
    })
    pred.prediction_date = datetime.utcnow()

    db.commit()
    return pred

# ==================== STUDENT MANAGEMENT ====================

@router.get("/students")
def get_all_students(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    
    students = db.query(Student).all()
    result = []
    for s in students:
        pred = db.query(Prediction).filter(Prediction.student_id == s.id).order_by(Prediction.prediction_date.desc()).first()
        records_count = db.query(AcademicRecord).filter(AcademicRecord.student_id == s.id).count()
        interventions_count = db.query(Intervention).filter(Intervention.student_id == s.id).count()
        
        result.append({
            "id": s.id,
            "user_id": s.user_id,
            "registration_no": s.registration_no or f"1250{1000 + s.id}",
            "cohort": s.cohort or "D1P2512",
            "name": s.user.full_name if s.user and s.user.full_name else (s.user.username if s.user else "Unknown"),
            "username": s.user.username if s.user else "unknown",
            "email": s.user.email if s.user else "",
            "department": s.department,
            "current_semester": s.current_semester,
            "cgpa": s.cgpa,
            "attendance": s.attendance_percentage,
            "risk_level": pred.risk_level if pred else "UNKNOWN",
            "predicted_cgpa": pred.predicted_cgpa if pred else s.cgpa,
            "dropout_probability": pred.dropout_probability if pred else 0.0,
            "explanation_json": pred.explanation_json if pred else "{}",
            "records_count": records_count,
            "interventions_count": interventions_count
        })
    return result

@router.post("/students", status_code=status.HTTP_201_CREATED)
def create_student(req: StudentCreateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    existing_user = db.query(User).filter((User.username == req.username) | (User.email == req.email)).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username or email already exists in system")

    new_user = User(
        username=req.username,
        email=req.email,
        full_name=req.full_name or req.username,
        department=req.department,
        hashed_password=get_password_hash(req.password or "student123"),
        role="student",
        is_active=True
    )
    db.add(new_user)
    db.flush()

    reg_no = req.registration_no or f"1259{new_user.id:04d}"
    new_student = Student(
        user_id=new_user.id,
        registration_no=reg_no,
        cohort=req.cohort or "D1P2512",
        department=req.department,
        current_semester=req.current_semester,
        cgpa=req.cgpa,
        attendance_percentage=req.attendance_percentage
    )
    db.add(new_student)
    db.flush()

    # Initial ML prediction for the new student
    ml_res = predictor.predict(
        current_cgpa=req.cgpa,
        attendance=req.attendance_percentage,
        avg_internal=22.0,
        failed_subjects=0
    )
    pred = Prediction(
        student_id=new_student.id,
        predicted_cgpa=ml_res["predicted_cgpa"],
        dropout_probability=ml_res["dropout_probability"],
        risk_level=ml_res["risk_level"],
        explanation_json=json.dumps({
            "positive_factors": ml_res["positive_factors"],
            "negative_factors": ml_res["negative_factors"]
        }),
        prediction_date=datetime.utcnow()
    )
    db.add(pred)

    db.commit()
    db.refresh(new_student)

    return {
        "message": "Student created successfully",
        "student_id": new_student.id,
        "username": new_user.username,
        "risk_level": ml_res["risk_level"],
        "predicted_cgpa": ml_res["predicted_cgpa"]
    }

@router.put("/students/{student_id}")
def update_student(student_id: int, req: StudentUpdateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if req.department is not None:
        student.department = req.department
    if req.cohort is not None:
        student.cohort = req.cohort
    if req.registration_no is not None:
        student.registration_no = req.registration_no
    if req.current_semester is not None:
        student.current_semester = req.current_semester
    if req.cgpa is not None:
        student.cgpa = req.cgpa
    if req.attendance_percentage is not None:
        student.attendance_percentage = req.attendance_percentage
    if req.email is not None and student.user:
        student.user.email = req.email

    db.commit()
    recalculate_and_predict(student_id, db)

    return {"message": "Student updated successfully", "student_id": student.id}

@router.delete("/students/{student_id}")
def delete_student(student_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    user_id = student.user_id

    # Cascade delete associated records
    db.query(AcademicRecord).filter(AcademicRecord.student_id == student_id).delete()
    db.query(Prediction).filter(Prediction.student_id == student_id).delete()
    db.query(PathwayRecommendation).filter(PathwayRecommendation.student_id == student_id).delete()
    db.query(Intervention).filter(Intervention.student_id == student_id).delete()

    db.delete(student)
    if user_id:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            db.delete(user)

    db.commit()
    return {"message": "Student and all associated records deleted successfully"}

# ==================== RISK SUMMARY ====================

@router.get("/risk-summary")
def get_risk_summary(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    
    students = db.query(Student).all()
    summary = {
        "LOW RISK": 0, 
        "MEDIUM RISK": 0, 
        "HIGH RISK": 0, 
        "UNKNOWN": 0,
        "total_students": len(students),
        "avg_cgpa": round(sum(s.cgpa for s in students) / len(students), 2) if students else 0.0,
        "avg_attendance": round(sum(s.attendance_percentage for s in students) / len(students), 1) if students else 0.0
    }
    
    for s in students:
        pred = db.query(Prediction).filter(Prediction.student_id == s.id).order_by(Prediction.prediction_date.desc()).first()
        risk = pred.risk_level if pred else "UNKNOWN"
        if risk in summary:
            summary[risk] += 1
        else:
            summary["UNKNOWN"] += 1
            
    return summary

# ==================== ACADEMIC RECORDS & GRADES ====================

@router.get("/students/{student_id}/records", response_model=List[AcademicRecordResponse])
def get_student_records(student_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student_id).all()
    return records

@router.post("/records", status_code=status.HTTP_201_CREATED)
def create_academic_record(req: AcademicRecordCreateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    student = db.query(Student).filter(Student.id == req.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    subject = db.query(Subject).filter(Subject.id == req.subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    total_marks = round(req.internal_marks + req.external_marks, 1)
    grade, _ = calculate_grade_and_point(total_marks)

    new_record = AcademicRecord(
        student_id=req.student_id,
        subject_id=req.subject_id,
        semester=req.semester,
        internal_marks=req.internal_marks,
        external_marks=req.external_marks,
        total_marks=total_marks,
        grade=grade,
        attendance=req.attendance
    )
    db.add(new_record)
    db.commit()

    recalculate_and_predict(req.student_id, db)
    return {"message": "Academic record added successfully", "record_id": new_record.id}

@router.put("/records/{record_id}")
def update_academic_record(record_id: int, req: AcademicRecordUpdateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    record = db.query(AcademicRecord).filter(AcademicRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Academic record not found")

    if req.internal_marks is not None:
        record.internal_marks = req.internal_marks
    if req.external_marks is not None:
        record.external_marks = req.external_marks
    if req.attendance is not None:
        record.attendance = req.attendance

    record.total_marks = round((record.internal_marks or 0.0) + (record.external_marks or 0.0), 1)
    grade, _ = calculate_grade_and_point(record.total_marks)
    record.grade = grade

    db.commit()
    recalculate_and_predict(record.student_id, db)

    return {
        "message": "Grade and attendance updated successfully. ML model re-predicted.",
        "record_id": record.id,
        "total_marks": record.total_marks,
        "grade": record.grade
    }

@router.delete("/records/{record_id}")
def delete_academic_record(record_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    record = db.query(AcademicRecord).filter(AcademicRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")

    student_id = record.student_id
    db.delete(record)
    db.commit()

    recalculate_and_predict(student_id, db)
    return {"message": "Academic record deleted successfully"}

# ==================== SUBJECT / COURSE CATALOG ====================

@router.get("/subjects", response_model=List[SubjectResponse])
def get_all_subjects(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    subjects = db.query(Subject).order_by(Subject.semester, Subject.code).all()
    return subjects

@router.post("/subjects", status_code=status.HTTP_201_CREATED)
def create_subject(req: SubjectCreateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    existing = db.query(Subject).filter(Subject.code == req.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Subject code already exists")

    new_sub = Subject(
        name=req.name,
        code=req.code,
        credits=req.credits,
        semester=req.semester,
        category=req.category
    )
    db.add(new_sub)
    db.commit()
    db.refresh(new_sub)
    return {"message": "Subject added to catalog", "id": new_sub.id, "name": new_sub.name}

@router.put("/subjects/{subject_id}")
def update_subject(subject_id: int, req: SubjectUpdateAdmin, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    if req.name is not None:
        subject.name = req.name
    if req.code is not None:
        subject.code = req.code
    if req.credits is not None:
        subject.credits = req.credits
    if req.semester is not None:
        subject.semester = req.semester
    if req.category is not None:
        subject.category = req.category

    db.commit()
    return {"message": "Subject updated successfully"}

@router.delete("/subjects/{subject_id}")
def delete_subject(subject_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    subject = db.query(Subject).filter(Subject.id == subject_id).first()
    if not subject:
        raise HTTPException(status_code=404, detail="Subject not found")

    # Check if subject is referenced in academic records
    records_count = db.query(AcademicRecord).filter(AcademicRecord.subject_id == subject_id).count()
    if records_count > 0:
        raise HTTPException(status_code=400, detail=f"Cannot delete subject: referenced by {records_count} student record(s)")

    db.delete(subject)
    db.commit()
    return {"message": "Subject deleted successfully"}

# ==================== INTERVENTIONS & AUDIT LOG ====================

@router.get("/interventions")
def get_all_interventions(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)

    interventions = db.query(Intervention).order_by(Intervention.date_logged.desc()).all()
    result = []
    for item in interventions:
        st = db.query(Student).filter(Student.id == item.student_id).first()
        fc = db.query(User).filter(User.id == item.faculty_id).first()
        result.append({
            "id": item.id,
            "student_id": item.student_id,
            "student_name": st.user.full_name if st and st.user and st.user.full_name else (st.user.username if st and st.user else f"Student #{item.student_id}"),
            "student_reg": st.registration_no if st else "",
            "student_dept": st.department if st else "N/A",
            "faculty_id": item.faculty_id,
            "faculty_name": fc.full_name if fc and fc.full_name else (fc.username if fc else "Faculty Advisor"),
            "notes": item.notes,
            "status": item.status or "Open",
            "date_logged": item.date_logged.strftime("%b %d, %Y %H:%M") if item.date_logged else ""
        })
    return result

@router.post("/interventions", response_model=InterventionResponse)
def log_intervention(req: InterventionCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    new_int = Intervention(
        student_id=req.student_id,
        faculty_id=current_user.id,
        notes=req.notes,
        status=req.status or "Open",
        date_logged=datetime.utcnow()
    )
    db.add(new_int)
    db.commit()
    db.refresh(new_int)
    return new_int

@router.put("/interventions/{intervention_id}", response_model=InterventionResponse)
def update_intervention_status(
    intervention_id: int,
    req: InterventionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_faculty(current_user)
    item = db.query(Intervention).filter(Intervention.id == intervention_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Intervention record not found")
    item.status = req.status
    if req.notes is not None:
        item.notes = req.notes
    db.commit()
    db.refresh(item)
    return item

@router.get("/interventions/{student_id}", response_model=List[InterventionResponse])
def get_student_interventions(student_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    check_faculty(current_user)
    interventions = db.query(Intervention).filter(Intervention.student_id == student_id).order_by(Intervention.date_logged.desc()).all()
    return interventions
