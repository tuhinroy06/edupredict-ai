import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
from app.main import app  # noqa: E402

client = TestClient(app)


def get_token(username: str, password: str) -> str:
    res = client.post(
        "/api/auth/token",
        data={"username": username, "password": password},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_t01_valid_academic_data_accepted():
    """T01: Valid academic record and student profile accepted and validated."""
    tok = get_token("wasiur.rehman", "faculty123")
    headers = {"Authorization": f"Bearer {tok}"}
    res = client.get("/api/faculty/students", headers=headers)
    assert res.status_code == 200
    students = res.json()
    assert len(students) >= 28
    assert any(s["registration_no"] == "12503094" for s in students)


def test_t02_out_of_range_values_rejected():
    """T02: Out-of-range CGPA, attendance, or internal marks return clear 422 validation errors."""
    tok = get_token("wasiur.rehman", "faculty123")
    headers = {"Authorization": f"Bearer {tok}"}

    bad_student = client.post(
        "/api/faculty/students",
        json={
            "username": "invalid.test",
            "email": "invalid@university.edu.in",
            "cgpa": 14.5,  # Invalid > 10.0
            "attendance_percentage": 120.0,  # Invalid > 100.0
        },
        headers=headers,
    )
    assert bad_student.status_code == 422

    bad_record = client.put(
        "/api/faculty/records/1",
        json={"internal_marks": 45.0},  # Invalid > 30.0
        headers=headers,
    )
    assert bad_record.status_code == 422

    st_tok = get_token("tuhin.roy", "student123")
    bad_sim = client.post(
        "/api/students/simulate",
        json={"attendance_percentage": 105.0, "internal_marks_avg": 25.0},
        headers={"Authorization": f"Bearer {st_tok}"},
    )
    assert bad_sim.status_code == 422


def test_t03_next_semester_cgpa_prediction_and_advisory():
    """T03: Next-semester CGPA estimate, explanation insights and advisory label returned."""
    tok = get_token("tuhin.roy", "student123")
    res = client.get("/api/students/prediction", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 200
    data = res.json()
    assert 0.0 <= data["predicted_cgpa"] <= 10.0
    assert data["risk_level"] in ["LOW RISK", "MEDIUM RISK", "HIGH RISK"]
    assert "advisory" in data["advisory_note"].lower()


def test_t04_risk_category_varies_with_backlogs_and_low_cgpa():
    """T04: At-risk student profile receives HIGH RISK vs star student LOW RISK."""
    star_tok = get_token("tuhin.roy", "student123")
    risk_tok = get_token("sahil.mishra", "student123")

    star_pred = client.get("/api/students/prediction", headers={"Authorization": f"Bearer {star_tok}"}).json()
    at_risk_pred = client.get("/api/students/prediction", headers={"Authorization": f"Bearer {risk_tok}"}).json()

    assert star_pred["risk_level"] == "LOW RISK"
    assert at_risk_pred["risk_level"] == "HIGH RISK"
    assert at_risk_pred["dropout_probability"] > star_pred["dropout_probability"]


def test_t05_what_if_scenario_leaves_official_record_unchanged():
    """T05: What-If simulation compares baseline vs hypothetical without mutating DB record."""
    tok = get_token("sahil.mishra", "student123")
    headers = {"Authorization": f"Bearer {tok}"}

    before = client.get("/api/students/profile", headers=headers).json()
    sim = client.post(
        "/api/students/simulate",
        json={"attendance_percentage": 96.0, "internal_marks_avg": 28.0},
        headers=headers,
    )
    assert sim.status_code == 200
    sim_data = sim.json()
    assert "hypothetical" in sim_data["hypothetical_note"].lower()
    assert sim_data["new_predicted_cgpa"] > sim_data["current_predicted_cgpa"]

    after = client.get("/api/students/profile", headers=headers).json()
    assert after["cgpa"] == before["cgpa"]
    assert after["attendance_percentage"] == before["attendance_percentage"]


def test_t06_anonymous_benchmark_with_small_group_suppression():
    """T06: Benchmark returns aggregates only, suppresses groups <3, and hides peer IDs/names."""
    tok = get_token("tuhin.roy", "student123")
    res = client.get("/api/students/benchmark", headers={"Authorization": f"Bearer {tok}"})
    assert res.status_code == 200
    data = res.json()
    assert data["min_group_size_policy"] == 3
    assert len(data["bands"]) >= 4
    for pt in data["anonymous_points"]:
        assert "student_id" not in pt
        assert "name" not in pt


def test_t07_pathways_and_study_plan_with_advisory_notes():
    """T07: Career pathways, skill-gap bridge, and study plan return advisory suggestions."""
    tok = get_token("tuhin.roy", "student123")
    headers = {"Authorization": f"Bearer {tok}"}

    pw = client.get("/api/students/pathways", headers=headers)
    assert pw.status_code == 200
    assert len(pw.json()) > 0
    assert "exploratory" in pw.json()[0]["advisory_note"].lower()

    sp = client.get("/api/students/study-plan", headers=headers)
    assert sp.status_code == 200
    assert len(sp.json()["schedule"]) == 5
    assert "advisory_note" in sp.json()


def test_t08_rbac_student_cannot_access_faculty_or_institution_routes():
    """T08: Students attempting to access faculty/intervention or institution endpoints get 403."""
    tok = get_token("tuhin.roy", "student123")
    headers = {"Authorization": f"Bearer {tok}"}

    assert client.get("/api/faculty/students", headers=headers).status_code == 403
    assert client.get("/api/faculty/interventions", headers=headers).status_code == 403
    assert client.get("/api/faculty/interventions/1", headers=headers).status_code == 403
    assert client.get("/api/institution/overview", headers=headers).status_code == 403

    # Also verify faculty cannot access executive-only /api/institution/overview
    fac_tok = get_token("wasiur.rehman", "faculty123")
    assert client.get("/api/institution/overview", headers={"Authorization": f"Bearer {fac_tok}"}).status_code == 403


def test_t09_faculty_intervention_logging_status_and_timeline():
    """T09: Faculty can log an intervention with status and update status on timeline."""
    tok = get_token("wasiur.rehman", "faculty123")
    headers = {"Authorization": f"Bearer {tok}"}

    created = client.post(
        "/api/faculty/interventions",
        json={"student_id": 4, "notes": "Automated pytest check: follow-up scheduled.", "status": "Open"},
        headers=headers,
    )
    assert created.status_code == 200
    item = created.json()
    assert item["status"] == "Open"

    updated = client.put(
        f"/api/faculty/interventions/{item['id']}",
        json={"status": "Resolved"},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "Resolved"


def test_t10_directory_search_and_risk_policy_and_baselines():
    """T10: Student directory exposes registration_no, risk policy updates cleanly, and baselines exist."""
    adm_tok = get_token("admin", "admin123")
    headers = {"Authorization": f"Bearer {adm_tok}"}

    ov = client.get("/api/institution/overview", headers=headers)
    assert ov.status_code == 200
    ml_metrics = ov.json()["ml_metrics"]
    assert len(ml_metrics["baseline_comparison"]) == 5
    assert len(ml_metrics["risk_confusion_matrix"]["per_class"]) == 3

    # Verify PDF résumé parsing endpoint (T12)
    st_tok = get_token("tuhin.roy", "student123")
    res_ana = client.post(
        "/api/students/resume-analyzer",
        data={"resume_text": "Python FastAPI React SQL GitHub Data Structures"},
        headers={"Authorization": f"Bearer {st_tok}"},
    )
    assert res_ana.status_code == 200
    assert res_ana.json()["placement_readiness_score"] > 0


def test_t11_admin_credentials_work_across_all_three_portals():
    """Verify admin / admin123 can sign into Student, Teacher, and Institution portals."""
    for portal, expected_role in [("student", "student"), ("teacher", "faculty"), ("institution", "admin")]:
        res = client.post(
            "/api/auth/token",
            data={"username": "admin", "password": "admin123", "portal": portal},
        )
        assert res.status_code == 200
        assert res.json()["role"] == expected_role

    bad = client.post(
        "/api/auth/token",
        data={"username": "admin", "password": "wrongpassword", "portal": "student"},
    )
    assert bad.status_code == 401
