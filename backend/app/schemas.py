from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str

class TokenData(BaseModel):
    username: Optional[str] = None
    role: Optional[str] = None

class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    role: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    full_name: Optional[str] = None
    department: Optional[str] = None
    role: str
    is_active: bool
    class Config: from_attributes = True

class StudentProfileResponse(BaseModel):
    id: int
    user_id: int
    registration_no: Optional[str] = None
    cohort: Optional[str] = "D1P2512"
    department: str
    current_semester: int
    cgpa: float
    attendance_percentage: float
    user: UserResponse
    class Config: from_attributes = True

class SubjectResponse(BaseModel):
    id: int
    name: str
    code: str
    credits: int
    category: str
    class Config: from_attributes = True

class AcademicRecordResponse(BaseModel):
    id: int
    semester: int
    internal_marks: float
    external_marks: float
    total_marks: float
    grade: str
    attendance: float
    subject: SubjectResponse
    class Config: from_attributes = True

class PredictionResponse(BaseModel):
    predicted_cgpa: float
    dropout_probability: Optional[float] = 0.0
    risk_level: str
    explanation_json: str
    advisory_note: str = "Advisory estimate only — does not replace official university grading or faculty judgement."
    prediction_date: datetime
    class Config: from_attributes = True

class PathwayResponse(BaseModel):
    pathway_name: str
    suitability_score: float
    reasoning: str
    open_roles: Optional[str] = None
    avg_salary: Optional[str] = None
    advisory_note: str = "Exploratory suggestion based on subject strengths — not a guaranteed placement outcome."
    class Config: from_attributes = True

class SimulationRequest(BaseModel):
    attendance_percentage: float = Field(..., ge=0.0, le=100.0, description="Attendance must be between 0 and 100%")
    internal_marks_avg: float = Field(..., ge=0.0, le=30.0, description="Average internal marks must be between 0 and 30")

class SimulationResponse(BaseModel):
    current_cgpa: float
    current_predicted_cgpa: float
    current_risk_level: str
    new_predicted_cgpa: float
    new_risk_level: str
    dropout_probability: float
    improvement_factors: List[str]
    hypothetical_note: str = "Hypothetical scenario only — stored official academic record is not modified."

class InterventionCreate(BaseModel):
    student_id: int
    notes: str = Field(..., min_length=3, max_length=1000)
    status: Optional[str] = Field(default="Open")

class InterventionUpdate(BaseModel):
    status: str = Field(..., min_length=2, max_length=30)
    notes: Optional[str] = Field(default=None, max_length=1000)

class InterventionResponse(BaseModel):
    id: int
    student_id: int
    faculty_id: int
    notes: str
    status: str = "Open"
    date_logged: datetime
    class Config: from_attributes = True

class BenchmarkPoint(BaseModel):
    cgpa: float
    attendance: float
    is_current_user: bool

class CohortBandAggregate(BaseModel):
    band: str
    student_count: Optional[int] = None
    avg_cgpa: Optional[float] = None
    avg_attendance: Optional[float] = None
    suppressed: bool = False
    note: Optional[str] = None

class BenchmarkSummaryResponse(BaseModel):
    total_cohort_size: int
    cohort_mean_cgpa: float
    cohort_mean_attendance: float
    your_cgpa: float
    your_attendance: float
    min_group_size_policy: int = 3
    suppressed_groups_count: int
    bands: List[CohortBandAggregate]
    anonymous_points: List[BenchmarkPoint]

class HistoryResponse(BaseModel):
    semester: int
    cgpa: float

class BadgeResponse(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    unlocked: bool

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    response: str

# Admin & Faculty Management Schemas
class StudentCreateAdmin(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    full_name: Optional[str] = None
    registration_no: Optional[str] = None
    cohort: Optional[str] = "D1P2512"
    password: Optional[str] = "student123"
    department: str = "Computer Science & Engineering"
    current_semester: int = Field(default=5, ge=1, le=8)
    cgpa: float = Field(default=7.5, ge=0.0, le=10.0)
    attendance_percentage: float = Field(default=85.0, ge=0.0, le=100.0)

class StudentUpdateAdmin(BaseModel):
    department: Optional[str] = None
    cohort: Optional[str] = None
    registration_no: Optional[str] = None
    current_semester: Optional[int] = Field(default=None, ge=1, le=8)
    cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    attendance_percentage: Optional[float] = Field(default=None, ge=0.0, le=100.0)
    email: Optional[EmailStr] = None

class SubjectCreateAdmin(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    code: str = Field(..., min_length=2, max_length=20)
    credits: int = Field(..., ge=1, le=10)
    semester: int = Field(..., ge=1, le=8)
    category: str

class SubjectUpdateAdmin(BaseModel):
    name: Optional[str] = None
    code: Optional[str] = None
    credits: Optional[int] = Field(default=None, ge=1, le=10)
    semester: Optional[int] = Field(default=None, ge=1, le=8)
    category: Optional[str] = None

class AcademicRecordCreateAdmin(BaseModel):
    student_id: int
    subject_id: int
    semester: int = Field(..., ge=1, le=8)
    internal_marks: float = Field(..., ge=0.0, le=30.0)
    external_marks: float = Field(..., ge=0.0, le=70.0)
    attendance: float = Field(..., ge=0.0, le=100.0)

class AcademicRecordUpdateAdmin(BaseModel):
    internal_marks: Optional[float] = Field(default=None, ge=0.0, le=30.0)
    external_marks: Optional[float] = Field(default=None, ge=0.0, le=70.0)
    attendance: Optional[float] = Field(default=None, ge=0.0, le=100.0)

class InterventionAdminResponse(BaseModel):
    id: int
    student_id: int
    student_name: str
    faculty_id: int
    faculty_name: str
    notes: str
    status: str = "Open"
    date_logged: datetime
    class Config: from_attributes = True

# Skill-Gap Bridge & Placement Readiness Schemas
class CertificationRecommendation(BaseModel):
    platform: str
    title: str
    offered_by: str
    target_skill: str
    duration: str
    boost_percentage: int
    url: str

class SkillGapCourse(BaseModel):
    course_code: str
    course_name: str
    student_score: float
    benchmark_score: float
    gap: float

class PathwaySkillGapResponse(BaseModel):
    pathway_name: str
    current_match: float
    projected_match: float
    gaps_identified: List[SkillGapCourse]
    recommended_certifications: List[CertificationRecommendation]
    ai_summary: str

class PlacementReadinessResponse(BaseModel):
    placement_readiness_score: int
    readiness_tier: str
    academic_score: int
    technical_skills_score: int
    project_score: int
    foundations_score: int
    matched_skills: List[str]
    missing_high_demand_skills: List[str]
    detected_projects: List[str]
    academic_alignment: Dict[str, Any]
    strengths: List[str]
    actionable_recommendations: List[str]
