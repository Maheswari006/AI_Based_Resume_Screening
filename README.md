# AI Resume Screening

An end-to-end resume screening app with a Flask API and a lightweight browser frontend.

## Features

- Candidate and recruiter registration/login
- Recruiters can create, update, delete, and review jobs
- Candidates can upload PDF/DOCX resumes
- Resume text parsing and skill extraction
- Candidates can apply to jobs
- Applications receive an automatic match score
- Recruiters can review candidates and update application status

## Backend

From `backend`:

```powershell
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

The app now serves both the Flask API and the frontend at `http://127.0.0.1:5000`.

By default the app uses SQLite at `backend/instance/resume_screening.db`. To use MySQL instead, set `DATABASE_URL` before running:

```powershell
$env:DATABASE_URL = "mysql+pymysql://user:password@localhost/resume_screening"
python app.py
```

## Frontend

No separate frontend server is required. Start the backend and open:

```text
http://127.0.0.1:5000
```

You can still open `frontend/index.html` directly for quick static preview, but the recommended way is through Flask so the UI and API share the same origin.

## Main API Routes

- `POST /register`
- `POST /login`
- `GET /me`
- `GET /jobs`
- `POST /jobs`
- `PUT /jobs/<id>`
- `DELETE /jobs/<id>`
- `POST /upload-resume`
- `GET /my-resume`
- `POST /applications`
- `GET /my-applications`
- `GET /jobs/<id>/applications`
- `PUT /applications/<id>/status`
