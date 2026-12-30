from sqlalchemy import Column, Integer, String, Float, ForeignKey, Boolean, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime
from .database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True)
    email = Column(String(100), unique=True, index=True)
    full_name = Column(String(100), nullable=True)
    department = Column(String(80), nullable=True)
    hashed_password = Column(String(255))
    role = Column(String(20))
    is_active = Column(Boolean, default=True)
    student_profile = relationship("Student", back_populates="user", uselist=False)

class Student(Base):
    __tablename__ = "students"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    registration_no = Column(String(30), unique=True, index=True, nullable=True)
    cohort = Column(String(50), default="D1P2512")
    department = Column(String(50))
    current_semester = Column(Integer)
    cgpa = Column(Float, default=0.0)
    attendance_percentage = Column(Float, default=0.0)
    user = relationship("User", back_populates="student_profile")
    academic_records = relationship("AcademicRecord", back_populates="student")
    predictions = relationship("Prediction", back_populates="student")
    interventions = relationship("Intervention", back_populates="student")

class Subject(Base):
    __tablename__ = "subjects"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100))
    code = Column(String(20), unique=True)
    credits = Column(Integer)
    semester = Column(Integer)
    category = Column(String(50))

class AcademicRecord(Base):
    __tablename__ = "academic_records"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    subject_id = Column(Integer, ForeignKey("subjects.id"))
    semester = Column(Integer)
    internal_marks = Column(Float)
    external_marks = Column(Float)
    total_marks = Column(Float)
    grade = Column(String(2))
    attendance = Column(Float)
    student = relationship("Student", back_populates="academic_records")
    subject = relationship("Subject")

class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    predicted_cgpa = Column(Float)
    dropout_probability = Column(Float, default=0.0)
    risk_level = Column(String(20))
    prediction_date = Column(DateTime, default=datetime.utcnow)
    explanation_json = Column(String(1000))
    student = relationship("Student", back_populates="predictions")

class PathwayRecommendation(Base):
    __tablename__ = "pathway_recommendations"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    pathway_name = Column(String(100))
    suitability_score = Column(Float)
    reasoning = Column(String(1000))
    recommended_date = Column(DateTime, default=datetime.utcnow)

class Intervention(Base):
    __tablename__ = "interventions"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"))
    faculty_id = Column(Integer, ForeignKey("users.id"))
    notes = Column(String(1000))
    status = Column(String(30), default="Open")
    date_logged = Column(DateTime, default=datetime.utcnow)
    student = relationship("Student", back_populates="interventions")
