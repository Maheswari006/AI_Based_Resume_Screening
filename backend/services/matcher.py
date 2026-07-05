from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def calculate_match_score(resume_text, job_description):
    resume_text = (resume_text or "").strip()
    job_description = (job_description or "").strip()

    if not resume_text or not job_description:
        return 0

    tfidf = TfidfVectorizer()
    matrix = tfidf.fit_transform([resume_text, job_description])
    score = cosine_similarity(matrix[0], matrix[1])[0][0]

    return round(score * 100, 2)
