import spacy
from spacy.matcher import PhraseMatcher
import re

SKILLS = [
    # Programming Languages
    "python", "java", "c++", "c#", "go", "golang", "rust", "ruby", "php", "swift", "kotlin", "typescript", "javascript", "scala", "r", "perl", "dart", "html", "css",
    # Frameworks & Libraries
    "spring boot", "spring", "react", "react native", "angular", "vue", "django", "flask", "fastapi", "express", "node.js", "node", "jquery", "laravel", "rails", "next.js", "svelte", "bootstrap", "tailwind", "pandas", "numpy", "scikit-learn", "tensorflow", "pytorch", "keras", "spacy", "nltk",
    # Databases & Storage
    "mysql", "postgresql", "postgres", "sqlite", "mongodb", "redis", "cassandra", "dynamodb", "mariadb", "oracle", "sql server", "firebase", "elasticsearch",
    # Cloud & DevOps
    "aws", "amazon web services", "azure", "gcp", "google cloud", "docker", "kubernetes", "jenkins", "git", "github", "gitlab", "ansible", "terraform", "ci/cd", "circleci", "nginx", "apache", "linux", "unix",
    # NLP & AI/ML
    "machine learning", "deep learning", "natural language processing", "nlp", "computer vision", "data analysis", "data science", "artificial intelligence", "ai",
    # Methodologies & General Tech
    "agile", "scrum", "kanban", "rest api", "graphql", "microservices", "system design", "oop", "object-oriented programming",
    # Business, Design & Soft Skills
    "figma", "ui/ux", "product management", "project management", "communication", "leadership", "teamwork", "problem solving"
]

_nlp = None
_matcher = None

def get_nlp_and_matcher():
    global _nlp, _matcher
    if _nlp is not None:
        return _nlp, _matcher

    try:
        # Load spaCy model without heavy components
        _nlp = spacy.load("en_core_web_sm", disable=["ner", "parser"])
    except OSError:
        try:
            import spacy.cli as spacy_cli
            spacy_cli.download("en_core_web_sm")
            _nlp = spacy.load("en_core_web_sm", disable=["ner", "parser"])
        except Exception:
            _nlp = None

    if _nlp is not None:
        _matcher = PhraseMatcher(_nlp.vocab, attr="LOWER")
        patterns = [_nlp.make_doc(skill) for skill in SKILLS]
        _matcher.add("SKILL", patterns)

    return _nlp, _matcher


def extract_skills(text):
    if not text:
        return []

    nlp, matcher = get_nlp_and_matcher()
    skill_map = {skill.lower(): skill for skill in SKILLS}

    if nlp is None or matcher is None:
        # Fallback method: word-boundary regex matching
        normalized = text.lower()
        found = []
        for skill in SKILLS:
            escaped = re.escape(skill)
            pattern = rf"\b{escaped}\b"
            if skill.endswith("+") or skill.endswith("#"):
                pattern = rf"\b{escaped}"
            if re.search(pattern, normalized):
                found.append(skill)
        return sorted(set(found))

    doc = nlp(text)
    matches = matcher(doc)
    found = []
    for match_id, start, end in matches:
        span = doc[start:end]
        found.append(span.text.lower())

    resolved = [skill_map[f] for f in found if f in skill_map]
    return sorted(set(resolved))

