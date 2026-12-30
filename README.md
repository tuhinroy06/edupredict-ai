# EduPredict AI — Early Warning Academic Trajectory & Career Pathway Engine

EduPredict AI is a full-stack, machine-learning-powered educational analytics platform designed to monitor student performance across consecutive semesters, forecast academic risk, dynamically recalculate GPA using Scikit-Learn regression models, and recommend personalized career pathways.

---

## 📁 Repository Structure

```
├── EduPredict_AI_Project_Report.pdf       # 15-Page IEEE-style Project Report & Annexures
├── EduPredict_AI_Viva_Preparation_Guide.pdf # 7-Page Comprehensive Viva Defense Guide
├── backend/                               # FastAPI + SQLAlchemy + SQLite + Scikit-Learn
│   ├── app/
│   │   ├── main.py                        # FastAPI entry point & CORS configuration
│   │   ├── database.py                    # SQLite connection & session management
│   │   ├── models.py                      # SQLAlchemy ORM schemas
│   │   ├── schemas.py                     # Pydantic request/response schemas
│   │   ├── ml_engine.py                   # RandomForestRegressor & academic predictor
│   │   ├── model.pkl                      # Serialized ML model
│   │   ├── scaler.pkl                     # Serialized StandardScaler
│   │   └── routers/
│   │       ├── auth.py                    # JWT authentication & password hashing
│   │       ├── students.py                # Student portal & telemetry endpoints
│   │       ├── faculty.py                 # Teacher / Admin control panel CRUD
│   │       └── ml.py                      # Model re-training hooks
│   ├── edupredict.db                      # SQLite database with 22 students & courses
│   └── requirements.txt                   # Python dependencies
├── frontend/                              # Vite + React 18 + Tailwind CSS + Recharts
│   ├── src/
│   │   ├── App.jsx                        # Student Portal & Teacher Admin Control Panel
│   │   ├── main.jsx                       # React DOM root
│   │   └── index.css                      # Tailwind imports
│   ├── package.json                       # Node dependencies
│   ├── vite.config.js                     # Vite build configuration
│   └── tailwind.config.js                 # Tailwind styling rules
└── report_generation/                     # LaTeX / ReportLab generation scripts & diagrams
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Python 3.10+**
- **Node.js 18+** & npm

---

### 2. Backend Setup (FastAPI)

```bash
# Navigate to the backend directory
cd backend

# Create and activate a Python virtual environment
python3 -m venv venv
source venv/bin/activate       # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the uvicorn server on port 8000
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
The API documentation is accessible at:
- **Swagger UI:** [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc:** [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

### 3. Frontend Setup (React + Vite)

```bash
# Open a new terminal tab and navigate to the frontend directory
cd frontend

# Install Node dependencies
npm install

# Start the Vite development server
npm run dev
```
Open your browser at:
- **Web Application:** [http://localhost:5173](http://localhost:5173)

---

## 🔑 Login Credentials

| Role | Username | Password | Dashboard Features |
| :--- | :--- | :--- | :--- |
| **Faculty Advisor / Admin** | `prof.smith` | `faculty123` | Student Directory, Gradebook Editor (Live ML Re-prediction), Risk Matrix, Course Catalog, Counseling Ledger |
| **Mentor / Admin** | `wasiur.rehman` | `faculty123` | Full Administrative & Academic Control |
| **System Administrator** | `admin` | `admin123` | Superuser System Access |
| **Student (Lead)** | `tuhin.roy` | `student123` | Student Telemetry, Semester Trajectory, ML What-If Simulator, AI Study Planner, Career Pathways |

---

## 🧠 Core Technical Highlights

1. **Scikit-Learn Machine Learning Engine:**
   - Employs a calibrated `RandomForestRegressor` trained on historical academic telemetry (CGPA, attendance, continuous internal assessments, and backlog counts).
   - Instant re-prediction upon mark updates with feature importance heuristic explanations.
2. **Teacher / Admin Control Panel:**
   - 5 integrated administration tabs: **Student Enrolment & Directory**, **Marks & Gradebook Editor**, **Cohort Analytics & Risk Matrix**, **Curriculum Catalog**, and **Counseling Audit Ledger**.
3. **Interactive Student Dashboard:**
   - Real-time circular metric meters, historical semester trajectory line charts, cohort peer benchmarking scatter plots, dynamic achievement badges, and automated AI study schedules.
