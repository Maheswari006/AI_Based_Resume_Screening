import os

from flask import Flask, jsonify, send_from_directory

from config import Config
from extensions import db, jwt, cors


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))

    db.init_app(app)
    jwt.init_app(app)
    cors.init_app(app)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    from routes.auth import auth_bp
    from routes.jobs import jobs_bp
    from routes.resumes import resume_bp
    from routes.applications import app_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(jobs_bp)
    app.register_blueprint(resume_bp)
    app.register_blueprint(app_bp)

    @app.route("/health")
    def health():
        return jsonify({"status": "ok"})

    @app.route("/")
    def serve_index():
        return send_from_directory(frontend_dir, "index.html")

    @app.route("/<path:filename>")
    def serve_frontend_asset(filename):
        asset_path = os.path.join(frontend_dir, filename)

        if os.path.isfile(asset_path):
            return send_from_directory(frontend_dir, filename)

        return jsonify({"message": "Not found"}), 404

    with app.app_context():
        db.create_all()

    return app


app = create_app()


if __name__ == "__main__":
    with app.app_context():
        try:
            db.engine.connect()
            print("Database connected successfully.")
        except Exception as exc:
            print("Database connection failed.")
            print(exc)

    app.run(
        host="0.0.0.0",
        port=int(os.getenv("PORT", 5000)),
        debug=os.getenv("FLASK_DEBUG", "true").lower() == "true"
    )
