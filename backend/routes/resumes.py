import os
from uuid import uuid4

from flask import Blueprint, current_app, jsonify, request
from flask_jwt_extended import get_jwt, get_jwt_identity, jwt_required
from werkzeug.utils import secure_filename

from extensions import db
from models import Resume
from services.resume_parser import parse_docx, parse_pdf
from services.skill_extractor import extract_skills

resume_bp = Blueprint("resume", __name__)

ALLOWED_EXTENSIONS = {"pdf", "docx"}


def allowed(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


@resume_bp.route("/upload-resume", methods=["POST"])
@jwt_required()
def upload_resume():
    claims = get_jwt()

    if claims.get("role") != "candidate":
        return jsonify({"message": "Only candidates can upload resumes"}), 403

    if "resume" not in request.files:
        return jsonify({"message": "No file uploaded"}), 400

    file = request.files["resume"]

    if file.filename == "":
        return jsonify({"message": "No filename supplied"}), 400

    if not allowed(file.filename):
        return jsonify({"message": "Only PDF and DOCX files are allowed"}), 400

    original_name = secure_filename(file.filename)
    extension = original_name.rsplit(".", 1)[1].lower()
    filename = f"{uuid4().hex}_{original_name}"
    upload_folder = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_folder, exist_ok=True)
    path = os.path.join(upload_folder, filename)

    file.save(path)

    if extension == "pdf":
        text = parse_pdf(path)
    else:
        text = parse_docx(path)

    skills = extract_skills(text)

    resume = Resume(
        user_id=int(get_jwt_identity()),
        file_name=original_name,
        file_path=path,
        extracted_text=text,
        skills=", ".join(skills)
    )

    db.session.add(resume)
    db.session.commit()

    return jsonify({
        "message": "Resume uploaded",
        "resume": {
            "id": resume.id,
            "filename": resume.file_name,
            "skills": skills,
            "uploaded_at": resume.uploaded_at.isoformat() if resume.uploaded_at else None
        }
    }), 201


@resume_bp.route("/my-resume", methods=["GET"])
@jwt_required()
def my_resume():
    resume = Resume.query.filter_by(
        user_id=int(get_jwt_identity())
    ).order_by(Resume.uploaded_at.desc()).first()

    if resume is None:
        return jsonify({"message": "No resume uploaded"}), 404

    return jsonify({
        "id": resume.id,
        "filename": resume.file_name,
        "skills": resume.skills,
        "text": resume.extracted_text,
        "uploaded_at": resume.uploaded_at.isoformat() if resume.uploaded_at else None
    })
