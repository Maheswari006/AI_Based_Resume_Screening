from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required

from extensions import db
from models import Application, Job, Resume, User
from services.matcher import calculate_match_score

app_bp = Blueprint("applications", __name__)


def serialize_application(application, job=None, candidate=None):
    payload = {
        "id": application.id,
        "job_id": application.job_id,
        "user_id": application.user_id,
        "match_score": application.match_score,
        "status": application.status,
        "created_at": application.created_at.isoformat() if application.created_at else None
    }

    if job is not None:
        payload["job"] = {
            "id": job.id,
            "title": job.title,
            "description": job.description,
            "required_skills": job.required_skills or "",
            "recruiter_id": job.recruiter_id
        }

    if candidate is not None:
        payload["candidate"] = {
            "id": candidate.id,
            "name": candidate.name,
            "email": candidate.email
        }

    return payload


@app_bp.route("/applications", methods=["POST"])
@jwt_required()
def apply_for_job():
    claims = get_jwt()

    if claims.get("role") != "candidate":
        return jsonify({"message": "Only candidates can apply for jobs"}), 403

    data = request.get_json() or {}

    if not data.get("job_id"):
        return jsonify({"message": "job_id is required"}), 400

    job = db.session.get(Job, int(data["job_id"]))

    if job is None:
        return jsonify({"message": "Job not found"}), 404

    user_id = int(get_jwt_identity())
    existing = Application.query.filter_by(job_id=job.id, user_id=user_id).first()

    if existing:
        return jsonify({"message": "You have already applied for this job"}), 409

    resume = Resume.query.filter_by(user_id=user_id).order_by(Resume.uploaded_at.desc()).first()

    if resume is None:
        return jsonify({"message": "Upload a resume before applying"}), 400

    job_text = " ".join([
        job.title or "",
        job.description or "",
        job.required_skills or ""
    ])

    application = Application(
        job_id=job.id,
        user_id=user_id,
        match_score=calculate_match_score(resume.extracted_text or "", job_text),
        status="submitted"
    )

    db.session.add(application)
    db.session.commit()

    return jsonify({
        "message": "Application submitted",
        "application": serialize_application(application, job)
    }), 201


@app_bp.route("/my-applications", methods=["GET"])
@jwt_required()
def my_applications():
    user_id = int(get_jwt_identity())
    applications = Application.query.filter_by(user_id=user_id).order_by(
        Application.created_at.desc()
    ).all()

    result = []

    for application in applications:
        job = db.session.get(Job, application.job_id)
        result.append(serialize_application(application, job))

    return jsonify(result)


@app_bp.route("/jobs/<int:job_id>/applications", methods=["GET"])
@jwt_required()
def job_applications(job_id):
    claims = get_jwt()

    if claims.get("role") != "recruiter":
        return jsonify({"message": "Only recruiters can view job applications"}), 403

    job = db.session.get(Job, job_id)

    if job is None:
        return jsonify({"message": "Job not found"}), 404

    if job.recruiter_id != int(get_jwt_identity()):
        return jsonify({"message": "You can view only your own job applications"}), 403

    applications = Application.query.filter_by(job_id=job_id).order_by(
        Application.match_score.desc()
    ).all()

    result = []

    for application in applications:
        candidate = db.session.get(User, application.user_id)
        result.append(serialize_application(application, job, candidate))

    return jsonify(result)


@app_bp.route("/applications/<int:application_id>/status", methods=["PUT"])
@jwt_required()
def update_application_status(application_id):
    claims = get_jwt()

    if claims.get("role") != "recruiter":
        return jsonify({"message": "Only recruiters can update application status"}), 403

    application = db.session.get(Application, application_id)

    if application is None:
        return jsonify({"message": "Application not found"}), 404

    job = db.session.get(Job, application.job_id)

    if job is None or job.recruiter_id != int(get_jwt_identity()):
        return jsonify({"message": "You can update only applications for your jobs"}), 403

    data = request.get_json() or {}
    status = data.get("status")

    if status not in {"submitted", "reviewed", "shortlisted", "rejected"}:
        return jsonify({"message": "Invalid status"}), 400

    application.status = status
    db.session.commit()

    candidate = db.session.get(User, application.user_id)

    return jsonify({
        "message": "Status updated",
        "application": serialize_application(application, job, candidate)
    })
