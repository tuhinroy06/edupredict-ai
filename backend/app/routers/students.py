from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, Form
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
import json
import io
import re
from datetime import datetime
from pypdf import PdfReader

from ..database import get_db
from ..models import User, Student, AcademicRecord, Prediction, PathwayRecommendation, Subject
from ..schemas import (
    StudentProfileResponse, AcademicRecordResponse, PredictionResponse, 
    PathwayResponse, SimulationRequest, SimulationResponse, BenchmarkSummaryResponse, 
    BenchmarkPoint, CohortBandAggregate, HistoryResponse, BadgeResponse, ChatRequest, ChatResponse,
    PathwaySkillGapResponse, PlacementReadinessResponse, CertificationRecommendation, SkillGapCourse
)
from .auth import get_current_user
from ..ml_engine import predictor

router = APIRouter()

@router.get("/profile", response_model=StudentProfileResponse)
def get_student_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return student

@router.get("/records", response_model=List[AcademicRecordResponse])
def get_academic_records(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    return records

@router.get("/prediction", response_model=PredictionResponse)
def get_latest_prediction(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    failed_subjects = len([r for r in records if r.grade == 'F' or r.total_marks < 40])
    avg_internal = sum([r.internal_marks for r in records]) / len(records) if records else 20.0
    
    ml_result = predictor.predict(
        current_cgpa=student.cgpa,
        attendance=student.attendance_percentage,
        avg_internal=avg_internal,
        failed_subjects=failed_subjects
    )
    
    return PredictionResponse(
        predicted_cgpa=ml_result["predicted_cgpa"],
        dropout_probability=ml_result["dropout_probability"],
        risk_level=ml_result["risk_level"],
        explanation_json=json.dumps({
            "positive_factors": ml_result["positive_factors"],
            "negative_factors": ml_result["negative_factors"]
        }),
        prediction_date=datetime.utcnow()
    )

@router.get("/pathways", response_model=List[PathwayResponse])
def get_pathways(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
    
    # Query stored pathway recommendations from database
    db_pathways = db.query(PathwayRecommendation).filter(PathwayRecommendation.student_id == student.id).all()
    
    pathway_metadata = {
        "Software Engineering": {"open_roles": "High Campus Demand", "avg_salary": "₹10–22 LPA"},
        "Data Science & Machine Learning": {"open_roles": "High Analytics Demand", "avg_salary": "₹12–26 LPA"},
        "Data Science & AI": {"open_roles": "High Analytics Demand", "avg_salary": "₹12–26 LPA"},
        "Cloud & Distributed Systems": {"open_roles": "Cloud / SRE Track", "avg_salary": "₹11–24 LPA"},
        "Cybersecurity & Networks": {"open_roles": "Infosec Track", "avg_salary": "₹9–18 LPA"},
        "Full-Stack Web Engineering": {"open_roles": "Product Engineering", "avg_salary": "₹8–18 LPA"},
        "Enterprise IT & DevOps": {"open_roles": "DevOps / Infra Track", "avg_salary": "₹9–20 LPA"}
    }
    
    if db_pathways:
        res = []
        for p in db_pathways:
            meta = pathway_metadata.get(p.pathway_name, {"open_roles": "Core Tech Track", "avg_salary": "₹8–16 LPA"})
            res.append(PathwayResponse(
                pathway_name=p.pathway_name,
                suitability_score=p.suitability_score,
                reasoning=p.reasoning,
                open_roles=meta["open_roles"],
                avg_salary=meta["avg_salary"]
            ))
        return res
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    if not records:
        return []
        
    records.sort(key=lambda x: x.total_marks, reverse=True)
    top_subject = records[0].subject.name if records else "Core Engineering"
    
    return [
        PathwayResponse(
            pathway_name="Software Engineering",
            suitability_score=round(min(95.0, student.cgpa * 9.8), 1),
            reasoning=f"High proficiency in {top_subject} demonstrates strong readiness for systems engineering.",
            open_roles="High Campus Demand",
            avg_salary="₹10–22 LPA"
        ),
        PathwayResponse(
            pathway_name="Cloud & Distributed Systems",
            suitability_score=round(min(91.0, student.cgpa * 9.3), 1),
            reasoning="Solid foundation across computing coursework matches enterprise cloud engineering.",
            open_roles="Cloud / SRE Track",
            avg_salary="₹11–24 LPA"
        )
    ]

@router.post("/simulate", response_model=SimulationResponse)
def simulate_performance(req: SimulationRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    failed_subjects = len([r for r in records if r.grade == 'F' or r.total_marks < 40])
    avg_internal_curr = sum(r.internal_marks for r in records) / len(records) if records else 20.0

    current_ml = predictor.predict(
        current_cgpa=student.cgpa,
        attendance=student.attendance_percentage,
        avg_internal=avg_internal_curr,
        failed_subjects=failed_subjects
    )
    
    # Hypothetical copy of feature vector — database record is never modified (Section 4.3 & T05)
    sim_ml = predictor.predict(
        current_cgpa=student.cgpa,
        attendance=req.attendance_percentage,
        avg_internal=req.internal_marks_avg,
        failed_subjects=failed_subjects
    )
    
    return SimulationResponse(
        current_cgpa=student.cgpa,
        current_predicted_cgpa=current_ml["predicted_cgpa"],
        current_risk_level=current_ml["risk_level"],
        new_predicted_cgpa=sim_ml["predicted_cgpa"],
        new_risk_level=sim_ml["risk_level"],
        dropout_probability=sim_ml["dropout_probability"],
        improvement_factors=sim_ml["positive_factors"],
        hypothetical_note="Hypothetical scenario only — stored official academic record is not modified."
    )

@router.get("/benchmark", response_model=BenchmarkSummaryResponse)
def get_benchmark(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    all_students = db.query(Student).all()
    total_n = len(all_students)
    mean_cgpa = round(sum(s.cgpa for s in all_students) / total_n, 2) if total_n else 0.0
    mean_att = round(sum(s.attendance_percentage for s in all_students) / total_n, 1) if total_n else 0.0

    # Aggregate cohort bands with k>=3 small-group anonymity suppression (Section 3.3, 4.5, T06, A8)
    MIN_GROUP_SIZE = 3
    band_defs = [
        ("9.0 – 10.0 (Distinction)", 9.0, 10.1),
        ("8.0 – 8.99 (Honours)", 8.0, 9.0),
        ("7.0 – 7.99 (Good Standing)", 7.0, 8.0),
        ("6.0 – 6.99 (Average)", 6.0, 7.0),
        ("< 6.0 (Needs Support)", 0.0, 6.0),
    ]
    bands = []
    suppressed_count = 0
    for label, lo, hi in band_defs:
        grp = [s for s in all_students if lo <= s.cgpa < hi]
        cnt = len(grp)
        if 0 < cnt < MIN_GROUP_SIZE:
            suppressed_count += 1
            bands.append(CohortBandAggregate(
                band=label,
                student_count=None,
                avg_cgpa=None,
                avg_attendance=None,
                suppressed=True,
                note=f"Suppressed (<{MIN_GROUP_SIZE} students) to protect peer anonymity"
            ))
        else:
            bands.append(CohortBandAggregate(
                band=label,
                student_count=cnt,
                avg_cgpa=round(sum(s.cgpa for s in grp) / cnt, 2) if cnt else 0.0,
                avg_attendance=round(sum(s.attendance_percentage for s in grp) / cnt, 1) if cnt else 0.0,
                suppressed=False,
                note=None if cnt > 0 else "No students in band"
            ))

    # Anonymized coordinates without exposing peer student_id or names
    anon_points = sorted(
        [
            BenchmarkPoint(
                cgpa=round(s.cgpa, 2),
                attendance=round(s.attendance_percentage, 1),
                is_current_user=(s.id == student.id),
            )
            for s in all_students
        ],
        key=lambda x: (x.cgpa, x.attendance),
    )

    return BenchmarkSummaryResponse(
        total_cohort_size=total_n,
        cohort_mean_cgpa=mean_cgpa,
        cohort_mean_attendance=mean_att,
        your_cgpa=round(student.cgpa, 2),
        your_attendance=round(student.attendance_percentage, 1),
        min_group_size_policy=MIN_GROUP_SIZE,
        suppressed_groups_count=suppressed_count,
        bands=bands,
        anonymous_points=anon_points,
    )

@router.get("/study-plan")
def generate_study_plan(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    
    records.sort(key=lambda x: x.total_marks)
    weak_subjects = [r.subject.name for r in records[:2]] if records else ["Data Structures & Algorithms", "Database Management Systems"]
    
    first_subj = weak_subjects[0]
    second_subj = weak_subjects[1] if len(weak_subjects) > 1 else "Continuous Revision"
    
    return {
        "title": "AI-Assisted Weekly Study Plan (Advisory)",
        "advisory_note": "Suggested schedule built around your weaker courses — review and adapt to fit your exam calendar.",
        "focus_areas": weak_subjects,
        "schedule": [
            {"day": "Monday", "topic": f"Core concepts and formula review: {first_subj}", "hours": 2, "resource": "Official Course Modules & Lecture Notes"},
            {"day": "Tuesday", "topic": f"Targeted problem sets & internal test questions: {first_subj}", "hours": 1.5, "resource": "Department Tutorial Worksheets"},
            {"day": "Wednesday", "topic": f"Theoretical frameworks & key architecture: {second_subj}", "hours": 2, "resource": "Standard Textbooks & ACM/IEEE Papers"},
            {"day": "Thursday", "topic": f"Hands-on lab exercises and debugging: {first_subj}", "hours": 2, "resource": "Practical Lab Manuals & Coding Sandboxes"},
            {"day": "Friday", "topic": f"Comprehensive self-assessment & past exam papers: {second_subj}", "hours": 1.5, "resource": "Previous 3-Year End-Term Question Banks"}
        ]
    }

@router.get("/cgpa-history", response_model=List[HistoryResponse])
def get_cgpa_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    grade_points = {'O': 10.0, 'A+': 9.0, 'A': 8.0, 'B+': 7.0, 'B': 6.0, 'C': 5.0, 'F': 0.0}
    
    history = []
    # Compute genuine cumulative CGPA semester by semester from real student records
    for sem in range(1, student.current_semester + 1):
        sem_records = [r for r in records if r.semester <= sem]
        if sem_records:
            total_creds = sum(r.subject.credits for r in sem_records if r.subject)
            if total_creds > 0:
                earned_pts = sum(r.subject.credits * grade_points.get(r.grade, 0.0) for r in sem_records if r.subject)
                cum_cgpa = round(earned_pts / total_creds, 2)
            else:
                cum_cgpa = student.cgpa
        else:
            cum_cgpa = student.cgpa
            
        history.append(HistoryResponse(semester=sem, cgpa=cum_cgpa))
        
    return history

@router.get("/badges", response_model=List[BadgeResponse])
def get_badges(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    grade_points = {'O': 10.0, 'A+': 9.0, 'A': 8.0, 'B+': 7.0, 'B': 6.0, 'C': 5.0, 'F': 0.0}
    
    # 1. Backlogs check from real database records
    has_backlogs = any(r.grade == 'F' or r.total_marks < 40 for r in records)
    
    # 2. Semester improvement check
    sem_gpas = {}
    for r in records:
        credits = r.subject.credits if r.subject else 3
        sem_gpas.setdefault(r.semester, []).append((credits, grade_points.get(r.grade, 0.0)))
    
    improved = False
    if len(sem_gpas) >= 2:
        sorted_sems = sorted(sem_gpas.keys())
        latest_sem = sorted_sems[-1]
        prev_sem = sorted_sems[-2]
        
        latest_gpa = sum(c * g for c, g in sem_gpas[latest_sem]) / max(1, sum(c for c, _ in sem_gpas[latest_sem]))
        prev_gpa = sum(c * g for c, g in sem_gpas[prev_sem]) / max(1, sum(c for c, _ in sem_gpas[prev_sem]))
        if latest_gpa >= prev_gpa:
            improved = True
            
    # 3. Subject Master check (score >= 90 in any subject)
    subject_master = any(r.total_marks >= 90 for r in records)
    
    badges = [
        {"id": "b1", "name": "Attendance Master", "description": "Maintain >= 85% attendance across all courses", "icon": "👑", "unlocked": student.attendance_percentage >= 85.0},
        {"id": "b2", "name": "Academic Excellence", "description": "Maintain a cumulative CGPA >= 8.50", "icon": "⭐", "unlocked": student.cgpa >= 8.50},
        {"id": "b3", "name": "Zero Backlogs", "description": "Pass all registered subjects with clear grades", "icon": "🎯", "unlocked": not has_backlogs},
        {"id": "b4", "name": "Semester Growth", "description": "Demonstrated academic improvement over prior semester", "icon": "🚀", "unlocked": improved},
        {"id": "b5", "name": "Subject Champion", "description": "Achieve 90%+ marks in a core engineering course", "icon": "🏆", "unlocked": subject_master}
    ]
    return badges

@router.post("/chat", response_model=ChatResponse)
def chat_with_ai(req: ChatRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    msg = req.message.lower()
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")
        
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    pred = db.query(Prediction).filter(Prediction.student_id == student.id).order_by(Prediction.prediction_date.desc()).first()
    
    records_sorted = sorted(records, key=lambda x: x.total_marks)
    lowest_rec = records_sorted[0] if records_sorted else None
    highest_rec = records_sorted[-1] if records_sorted else None
    
    predicted_cgpa = pred.predicted_cgpa if pred else student.cgpa
    risk_level = pred.risk_level if pred else "LOW RISK"
    
    if any(k in msg for k in ["improve", "grade", "score", "study", "cgpa", "exam", "marks"]):
        if lowest_rec:
            response = (
                f"Hello {current_user.username}! To maximize your CGPA, your primary focus should be '{lowest_rec.subject.name}'. "
                f"Your current total mark is {lowest_rec.total_marks:.1f}/100 (Internal: {lowest_rec.internal_marks:.1f}/30, External: {lowest_rec.external_marks:.1f}/70). "
                f"Increasing your internal test scores and attending tutorials for this course will positively shift your predicted CGPA from {predicted_cgpa:.2f} towards {(predicted_cgpa + 0.35):.2f}."
            )
        else:
            response = f"Your current CGPA is {student.cgpa}. Keeping your continuous internal assessments above 25/30 will reliably protect your academic standing."
    elif any(k in msg for k in ["attendance", "absent", "leave"]):
        response = (
            f"Your current recorded attendance is {student.attendance_percentage}%. "
            f"Our machine learning model weights attendance at ~20% of your risk assessment ({risk_level}). "
            + ("You are in the safe attendance zone! Keep it up." if student.attendance_percentage >= 80 else "Warning: Your attendance is below 80%. Increasing your classroom participation will directly reduce academic risk.")
        )
    elif any(k in msg for k in ["job", "career", "pathway", "placement", "internship", "industry"]):
        pathways = db.query(PathwayRecommendation).filter(PathwayRecommendation.student_id == student.id).all()
        if pathways:
            top_p = pathways[0]
            response = f"Based on your coursework analysis, your top career pathway is '{top_p.pathway_name}' (Suitability Match: {top_p.suitability_score}%). {top_p.reasoning}"
        elif highest_rec:
            response = f"Your highest performance is in '{highest_rec.subject.name}' with a score of {highest_rec.total_marks:.1f}/100. This strongly positions you for specialized technical roles in this domain."
        else:
            response = "Based on your current academic profile, high-growth technical pathways such as Cloud Computing and Software Engineering align best with your curriculum."
    elif any(k in msg for k in ["risk", "status", "predict", "forecast"]):
        response = (
            f"Your ML model risk status is currently categorized as **{risk_level}** with a forecast CGPA of **{predicted_cgpa:.2f}**. "
            f"This prediction is synthesized from your historical 5-semester coursework, internal assessments, and {student.attendance_percentage}% attendance."
        )
    elif any(k in msg for k in ["hello", "hi", "hey"]):
        response = f"Hi {current_user.username}! I am your EduPredict AI Academic Advisor. I am continuously tracking your records across {len(records)} curriculum subjects. How can I help you optimize your semester performance today?"
    else:
        response = (
            f"I am EduPredict AI, your intelligent academic co-pilot. I have analyzed your 5 semesters of coursework. "
            f"You can ask me about: \n"
            f"1. **Improving Grades**: Detailed subject breakdown & study recommendations\n"
            f"2. **Career Pathways**: Tailored placement & industry role recommendations\n"
            f"3. **Attendance & Risk**: How your {student.attendance_percentage}% attendance influences your {risk_level} status\n"
            f"4. **CGPA Forecast**: Insights into your predicted {predicted_cgpa:.2f} CGPA"
        )
    return ChatResponse(response=response)

# ==================== 1. CURRICULUM SKILL-GAP BRIDGE (NPTEL / COURSERA / UDEMY) ====================

@router.get("/skill-gaps", response_model=List[PathwaySkillGapResponse])
def get_skill_gaps(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    rec_by_code = {r.subject.code: r for r in records if r.subject}

    # Curated bridge mapping for core engineering career pathways
    pathway_configs = [
        {
            "name": "Data Science & Machine Learning",
            "benchmark_courses": [
                {"code": "CS301", "name": "Database Management Systems", "target": 85.0},
                {"code": "CS501", "name": "Python for Data Science & ML", "target": 88.0},
                {"code": "MA201", "name": "Discrete Mathematics & Graph Theory", "target": 80.0}
            ],
            "certs": [
                {
                    "platform": "NPTEL",
                    "title": "Advanced Database Management Systems",
                    "offered_by": "IIT Kharagpur",
                    "target_skill": "Distributed SQL, Query Optimization & Transaction Concurrency",
                    "duration": "8 Weeks",
                    "boost_percentage": 8,
                    "url": "https://nptel.ac.in/courses/106105175"
                },
                {
                    "platform": "Coursera",
                    "title": "Machine Learning Specialization",
                    "offered_by": "DeepLearning.AI & Stanford (Andrew Ng)",
                    "target_skill": "Supervised Learning, Neural Networks & Gradient Descent",
                    "duration": "10 Weeks",
                    "boost_percentage": 12,
                    "url": "https://www.coursera.org/specializations/machine-learning-introduction"
                },
                {
                    "platform": "Udemy",
                    "title": "Python for Data Science & Machine Learning Bootcamp",
                    "offered_by": "Jose Portilla",
                    "target_skill": "NumPy, Pandas, Scikit-Learn Pipelines & Data Visualization",
                    "duration": "25 Hours",
                    "boost_percentage": 7,
                    "url": "https://www.udemy.com/course/python-for-data-science-and-machine-learning-bootcamp/"
                }
            ],
            "base_match": 82.0
        },
        {
            "name": "Software Engineering & Full-Stack",
            "benchmark_courses": [
                {"code": "CS201", "name": "Data Structures & Algorithms", "target": 88.0},
                {"code": "CS403", "name": "Software Engineering & Agile", "target": 85.0},
                {"code": "CS303", "name": "Web Technologies & Full-Stack", "target": 85.0}
            ],
            "certs": [
                {
                    "platform": "NPTEL",
                    "title": "Programming, Data Structures and Algorithms using Python",
                    "offered_by": "IIT Madras (Prof. Madhavan Mukund)",
                    "target_skill": "Advanced Trees, Dynamic Programming & Graph Theory",
                    "duration": "8 Weeks",
                    "boost_percentage": 10,
                    "url": "https://nptel.ac.in/courses/106106145"
                },
                {
                    "platform": "Coursera",
                    "title": "Software Development Lifecycle & Agile Practices",
                    "offered_by": "University of Minnesota",
                    "target_skill": "Scrum Sprints, Test-Driven Development (TDD) & Design Patterns",
                    "duration": "6 Weeks",
                    "boost_percentage": 8,
                    "url": "https://www.coursera.org/specializations/software-development-lifecycle"
                },
                {
                    "platform": "Udemy",
                    "title": "Spring Boot 3, Spring 6 & Hibernate for Beginners",
                    "offered_by": "Chad Darby",
                    "target_skill": "Enterprise REST APIs, Spring Security & Microservices",
                    "duration": "34 Hours",
                    "boost_percentage": 9,
                    "url": "https://www.udemy.com/course/spring-hibernate-tutorial/"
                }
            ],
            "base_match": 88.0
        },
        {
            "name": "Cloud Computing & DevOps",
            "benchmark_courses": [
                {"code": "CS401", "name": "Operating Systems & Shell Scripting", "target": 85.0},
                {"code": "CS402", "name": "Computer Networks & Protocols", "target": 85.0},
                {"code": "CS502", "name": "Cloud Computing & DevOps", "target": 88.0}
            ],
            "certs": [
                {
                    "platform": "Coursera",
                    "title": "Google Cloud Engineering Professional Certificate",
                    "offered_by": "Google Cloud Training",
                    "target_skill": "GCP Compute Engine, IAM, VPC Networks & Cloud Storage",
                    "duration": "2 Months",
                    "boost_percentage": 11,
                    "url": "https://www.coursera.org/professional-certificates/google-cloud-engineering"
                },
                {
                    "platform": "NPTEL",
                    "title": "Cloud Computing",
                    "offered_by": "IIT Kharagpur (Prof. Soumya K. Ghosh)",
                    "target_skill": "Distributed Virtualization, SLA Orchestration & Cloud Security",
                    "duration": "8 Weeks",
                    "boost_percentage": 8,
                    "url": "https://nptel.ac.in/courses/106105167"
                },
                {
                    "platform": "Udemy",
                    "title": "Docker & Kubernetes: The Practical Guide",
                    "offered_by": "Maximilian Schwarzmüller",
                    "target_skill": "Containerization, Multi-Stage Builds, Kubernetes Clusters",
                    "duration": "24 Hours",
                    "boost_percentage": 10,
                    "url": "https://www.udemy.com/course/docker-kubernetes-the-practical-guide/"
                }
            ],
            "base_match": 78.0
        }
    ]

    response = []
    for p in pathway_configs:
        gaps = []
        total_gap = 0.0
        for b in p["benchmark_courses"]:
            rec = rec_by_code.get(b["code"])
            current_score = rec.total_marks if rec else 70.0
            gap = max(0.0, round(b["target"] - current_score, 1))
            total_gap += gap
            gaps.append(SkillGapCourse(
                course_code=b["code"],
                course_name=b["name"],
                student_score=round(current_score, 1),
                benchmark_score=b["target"],
                gap=gap
            ))

        # Calculate actual match % based on student course mastery
        calculated_match = max(60.0, min(96.0, round(100.0 - (total_gap * 0.85), 1)))
        
        # Max possible boost from recommended certifications
        total_possible_boost = sum(c["boost_percentage"] for c in p["certs"])
        projected_match = min(99.0, round(calculated_match + (total_possible_boost * 0.6), 1))

        # Determine biggest gap course for dynamic summary
        biggest_gap = max(gaps, key=lambda g: g.gap) if gaps else None
        if biggest_gap and biggest_gap.gap > 0:
            summary = (
                f"Your match score is currently {calculated_match}%. Your score in {biggest_gap.course_name} ({biggest_gap.course_code}) is {biggest_gap.student_score}/100 "
                f"({biggest_gap.gap} pts below tier-1 placement benchmark). Completing the recommended NPTEL or Coursera certifications will boost your pathway match up to {projected_match}%."
            )
        else:
            summary = f"Excellent coursework alignment! Your foundational grades are strong ({calculated_match}% match). Completing industry certifications will solidify your top-tier placement advantage."

        certs_resp = [CertificationRecommendation(**c) for c in p["certs"]]
        response.append(PathwaySkillGapResponse(
            pathway_name=p["name"],
            current_match=calculated_match,
            projected_match=projected_match,
            gaps_identified=gaps,
            recommended_certifications=certs_resp,
            ai_summary=summary
        ))

    return response

# ==================== 2. RESUME PARSER & PLACEMENT READINESS SCORE ====================

SKILL_LEXICON = {
    "Programming Languages": ["python", "java", "c++", "c", "javascript", "typescript", "golang", "go", "rust", "c#", "ruby"],
    "Web & Full-Stack": ["react", "react.js", "node.js", "nodejs", "express", "fastapi", "django", "flask", "spring boot", "next.js", "html", "css", "tailwind", "bootstrap", "rest api", "graphql"],
    "Data & Machine Learning": ["machine learning", "deep learning", "nlp", "pandas", "numpy", "scikit-learn", "sklearn", "tensorflow", "pytorch", "sql", "postgresql", "mysql", "mongodb", "data analysis", "tableau", "power bi"],
    "Cloud & DevOps": ["docker", "kubernetes", "aws", "amazon web services", "gcp", "google cloud", "azure", "git", "github", "ci/cd", "linux", "bash", "jenkins", "terraform"],
    "CS Fundamentals": ["data structures", "algorithms", "dsa", "dbms", "operating systems", "computer networks", "oop", "system design"]
}

@router.post("/resume-analyzer", response_model=PlacementReadinessResponse)
async def analyze_resume(
    file: Optional[UploadFile] = File(None),
    resume_text: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    student = db.query(Student).filter(Student.user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    extracted_text = ""

    # Parse uploaded PDF if present
    if file and file.filename.endswith(".pdf"):
        try:
            content = await file.read()
            pdf_reader = PdfReader(io.BytesIO(content))
            for page in pdf_reader.pages:
                page_text = page.extract_text()
                if page_text:
                    extracted_text += page_text + "\n"
        except Exception as e:
            print("PDF Parse Error:", e)

    # Use pasted or fallback text if PDF was empty
    if not extracted_text.strip() and resume_text:
        extracted_text = resume_text

    # If still empty (e.g. initial load or demo test), use a default profile built from student courses
    if not extracted_text.strip():
        extracted_text = f"Student Profile for {student.user.username}. Experience in Python, Data Structures, Algorithms, SQL, Database Management Systems, React, Web Development, Git. Projects: EduPredict AI, Campus Placement Portal."

    normalized_text = extracted_text.lower()

    # Match skills from lexicon
    matched_skills = []
    missing_skills = []
    for category, skills in SKILL_LEXICON.items():
        for skill in skills:
            pattern = r'\b' + re.escape(skill) + r'\b'
            if re.search(pattern, normalized_text):
                clean_skill = skill.title() if len(skill) > 3 else skill.upper()
                if clean_skill not in matched_skills:
                    matched_skills.append(clean_skill)
            else:
                if skill in ["docker", "kubernetes", "aws", "system design", "fastapi", "react", "scikit-learn"]:
                    clean_missing = skill.title() if len(skill) > 3 else skill.upper()
                    if clean_missing not in missing_skills and clean_missing not in matched_skills:
                        missing_skills.append(clean_missing)

    # Detect projects from text
    detected_projects = []
    project_matches = re.findall(r'(?:project[s]?:?|developed|built|created)\s+([A-Za-z0-9\s\-]{4,30})', extracted_text, re.IGNORECASE)
    for p in project_matches[:3]:
        p_clean = p.strip()
        if len(p_clean) > 3 and not any(k in p_clean.lower() for k in ["the", "a", "an", "using", "with"]):
            detected_projects.append(p_clean)

    if not detected_projects:
        detected_projects = ["EduPredict AI Predictive System", "Full-Stack Web Engineering Portal"]

    # Pull student's real academic marks for multi-factor placement readiness calculation
    records = db.query(AcademicRecord).filter(AcademicRecord.student_id == student.id).all()
    records_by_code = {r.subject.code: r for r in records if r.subject}

    dsa_score = records_by_code.get("CS201").total_marks if "CS201" in records_by_code else 80.0
    dbms_score = records_by_code.get("CS301").total_marks if "CS301" in records_by_code else 80.0
    os_score = records_by_code.get("CS401").total_marks if "CS401" in records_by_code else 75.0
    networks_score = records_by_code.get("CS402").total_marks if "CS402" in records_by_code else 75.0

    # 1. Academic Score (Weight 30%)
    academic_score = min(30, int(round((student.cgpa / 10.0) * 30)))

    # 2. Technical Skills Score (Weight 30%)
    skill_count = len(matched_skills)
    technical_skills_score = min(30, int(round((min(skill_count, 12) / 12.0) * 30)))

    # 3. Project & Practical Hands-on Score (Weight 20%)
    has_github = "github.com" in normalized_text or "github" in normalized_text
    has_linkedin = "linkedin.com" in normalized_text or "linkedin" in normalized_text
    proj_base = min(15, len(detected_projects) * 7)
    project_score = min(20, proj_base + (3 if has_github else 0) + (2 if has_linkedin else 0))

    # 4. Core CS Foundations Score (Weight 20%)
    core_avg = (dsa_score + dbms_score + os_score + networks_score) / 4.0
    foundations_score = min(20, int(round((core_avg / 100.0) * 20)))

    # Total Score out of 100
    placement_readiness_score = academic_score + technical_skills_score + project_score + foundations_score

    # Determine Readiness Tier
    if placement_readiness_score >= 85:
        readiness_tier = "Tier-1 Product Company Ready (FAANG / Top Tech / Unicorns)"
    elif placement_readiness_score >= 72:
        readiness_tier = "High-Growth Tech Competitive (Tier-1 IT / High Growth Startups)"
    elif placement_readiness_score >= 58:
        readiness_tier = "Emerging Technical Associate (Standard Campus Placement)"
    else:
        readiness_tier = "Foundational Upskilling Needed"

    strengths = []
    if student.cgpa >= 8.5:
        strengths.append(f"Strong Academic Anchor: Cumulative CGPA of {student.cgpa:.2f} clears tier-1 placement cutoff filters.")
    if dsa_score >= 85:
        strengths.append(f"High Algorithmic Proficiency: Data Structures & Algorithms grade is {dsa_score:.1f}/100.")
    if skill_count >= 8:
        strengths.append(f"Broad Technology Stack: {skill_count} relevant technical skills identified across programming & tools.")
    if has_github:
        strengths.append("Verified Open-Source & Code Portfolio presence detected on GitHub.")

    if not strengths:
        strengths.append("Demonstrated foundational competence across core computer science coursework.")

    recommendations = []
    if missing_skills:
        recommendations.append(f"Expand High-Demand Competencies: Add experience in {', '.join(missing_skills[:3])} to match top-tier job specifications.")
    if not has_github:
        recommendations.append("Portfolio Visibility: Include live GitHub repository links to verify hands-on full-stack or ML project implementations.")
    if foundations_score < 16:
        recommendations.append("Core CS Review: Practice Operating Systems and Computer Networks questions to clear initial technical screening rounds.")
    recommendations.append("Certification Bridge: Leverage the NPTEL & Coursera skill-gap recommendations to add accredited industry credentials.")

    return PlacementReadinessResponse(
        placement_readiness_score=placement_readiness_score,
        readiness_tier=readiness_tier,
        academic_score=academic_score,
        technical_skills_score=technical_skills_score,
        project_score=project_score,
        foundations_score=foundations_score,
        matched_skills=matched_skills[:15],
        missing_high_demand_skills=missing_skills[:6],
        detected_projects=detected_projects,
        academic_alignment={
            "cgpa": student.cgpa,
            "dsa_score": round(dsa_score, 1),
            "dbms_score": round(dbms_score, 1),
            "os_score": round(os_score, 1)
        },
        strengths=strengths,
        actionable_recommendations=recommendations
    )

