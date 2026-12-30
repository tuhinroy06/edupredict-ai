from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .routers import auth, students, faculty, ml, institution

# Create tables
Base.metadata.create_all(bind=engine)

try:
    import os, sys
    sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
    from seed import seed_if_empty
    seed_if_empty()
except Exception as exc:
    print(f"Startup auto-seed skipped: {exc}")

app = FastAPI(title="EduPredict AI", description="Explainable Student Performance Prediction API")

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(students.router, prefix="/api/students", tags=["Students"])
app.include_router(faculty.router, prefix="/api/faculty", tags=["Faculty"])
app.include_router(institution.router, prefix="/api/institution", tags=["Institution"])
app.include_router(ml.router, prefix="/api/ml", tags=["Machine Learning"])

@app.get("/")
@app.get("/api/health")
def read_root():
    return {"message": "Welcome to EduPredict AI API", "status": "ok"}
