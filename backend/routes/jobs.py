from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required

from extensions import db
from models import Job

jobs_bp = Blueprint("jobs", __name__)


def serialize_job(job):
    return {
        "id": job.id,
        "title": job.title,
        "description": job.description,
        "required_skills": job.required_skills or "",
        "recruiter_id": job.recruiter_id,
        "created_at": job.created_at.isoformat() if job.created_at else None
    }


@jobs_bp.route("/jobs", methods=["POST"])
@jwt_required()
def create_job():
    claims = get_jwt()

    if claims.get("role") != "recruiter":
        return jsonify({"message": "Only recruiters can post jobs"}), 403

    data = request.get_json() or {}

    if not data.get("title") or not data.get("description"):
        return jsonify({"message": "Title and description are required"}), 400

    job = Job(
        title=data["title"].strip(),
        description=data["description"].strip(),
        required_skills=(data.get("required_skills") or "").strip(),
        recruiter_id=int(get_jwt_identity())
    )

    db.session.add(job)
    db.session.commit()

    return jsonify({
        "message": "Job created successfully",
        "job": serialize_job(job)
    }), 201


@jobs_bp.route("/jobs", methods=["GET"])
def get_jobs():
    jobs = Job.query.order_by(Job.created_at.desc()).all()
    return jsonify([serialize_job(job) for job in jobs])


@jobs_bp.route("/jobs/<int:job_id>", methods=["GET"])
def get_job(job_id):
    job = db.session.get(Job, job_id)

    if job is None:
        return jsonify({"message": "Job not found"}), 404

    return jsonify(serialize_job(job))


@jobs_bp.route("/jobs/<int:job_id>", methods=["PUT"])
@jwt_required()
def update_job(job_id):
    claims = get_jwt()

    if claims.get("role") != "recruiter":
        return jsonify({"message": "Only recruiters can update jobs"}), 403

    job = db.session.get(Job, job_id)

    if job is None:
        return jsonify({"message": "Job not found"}), 404

    if job.recruiter_id != int(get_jwt_identity()):
        return jsonify({"message": "You can update only your own jobs"}), 403

    data = request.get_json() or {}
    job.title = (data.get("title") or job.title).strip()
    job.description = (data.get("description") or job.description).strip()
    job.required_skills = (data.get("required_skills") or job.required_skills or "").strip()

    db.session.commit()

    return jsonify({"message": "Job updated", "job": serialize_job(job)})


@jobs_bp.route("/jobs/<int:job_id>", methods=["DELETE"])
@jwt_required()
def delete_job(job_id):
    claims = get_jwt()

    if claims.get("role") != "recruiter":
        return jsonify({"message": "Only recruiters can delete jobs"}), 403

    job = db.session.get(Job, job_id)

    if job is None:
        return jsonify({"message": "Job not found"}), 404

    if job.recruiter_id != int(get_jwt_identity()):
        return jsonify({"message": "You can delete only your own jobs"}), 403

    db.session.delete(job)
    db.session.commit()

    return jsonify({"message": "Job deleted"})
