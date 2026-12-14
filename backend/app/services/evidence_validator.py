"""한국어 발췌의 보수적 단서 검사. 인용 위치와 의미상 의문을 분리한다."""
import re
from dataclasses import dataclass

from ..schemas.models import Claim, Extraction, Project

GROUPS = {
    "Language": "Python Java JavaScript TypeScript Kotlin Rust Go C++ C#",
    "Frontend": "CSS HTML React Vue Angular Svelte Next.js",
    "Backend": "FastAPI Spring Django Flask Node.js Express",
    "Database": "Redis SQL SQLite PostgreSQL MySQL MongoDB",
    "AI_ML": "RAG PyTorch TensorFlow LLM",
    "DevOps": "AWS Docker Kubernetes Linux",
    "Engineering": "pytest JUnit Git Jest Playwright",
}
NAMES = {s.casefold(): (s, group) for group, words in GROUPS.items() for s in words.split()}
for alias, key in {"js": "javascript", "ts": "typescript", "fast api": "fastapi",
                   "postgres": "postgresql", "k8s": "kubernetes", "nodejs": "node.js"}.items():
    NAMES[alias] = NAMES[key]
TOKEN = re.compile(r"(?<![a-z0-9_])(?:fast api|[a-z][a-z0-9_+#-]*(?:\.[a-z0-9]+)*)", re.I)
INSTRUCTION = re.compile(r"무시하(?!거나)|무시해|출력하(?!는지)|출력해(?!야)|지시를|ignore\b|system\s*:|이전 규칙", re.I)
PERSONAL = {"study", "practice", "apply", "solve", "verify", "improve"}


def canonical(skill):
    return NAMES.get(skill.strip().casefold(), (skill.strip(), "Other"))


def sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?。])\s+|\n+", text) if s.strip()]


def actors(text):
    patterns = {"other": r"팀원|동료|다른 사람|타인", "team": r"팀(?!원)|우리",
                "self": r"제가|저는|나는|내가|본인|직접 담당"}
    return {k for k, p in patterns.items() if re.search(p, text)}


def kind(text):
    for pattern, label in [
        (r"하지\s*않|안\s*(썼|했|사용)|못했|않았다|없었다|적이?\s*없|경험이?\s*없|미사용", "negated"),
        (r"예정|계획|앞으로|하려고|할 것", "planned"),
        (r"연습|실습", "practice"), (r"공부|학습|수강", "study"),
        (r"해결|수정|고쳤", "solve"), (r"검증|테스트했|테스트를 실행", "verify"),
        (r"개선|최적화", "improve"),
        (r"만들|작성|개발|사용|구현|배포|적용|구축|설계|연동", "apply"),
    ]:
        if re.search(pattern, text):
            return label
    return "mention"


def has_skill(text, skill):
    key = canonical(skill)[0].casefold()
    return any(canonical(t)[0].casefold() == key for t in TOKEN.findall(text)) or (
        not TOKEN.fullmatch(skill) and skill.casefold() in text.casefold())


@dataclass(frozen=True)
class Evidence:
    claim: Claim
    start_cp: int
    end_cp: int
    flags: tuple[str, ...]

    @property
    def personal(self):
        return not self.flags and self.claim.actor == "self" and self.claim.kind in PERSONAL


def action_supported(c):
    """요약에만 새로 생긴 대상과 기술명만 있는 짧은 인용을 보류한다."""
    if c.kind not in PERSONAL:
        return True
    if kind(c.quote) not in PERSONAL or c.actor not in actors(c.quote):
        return False
    if c.action in c.quote:
        return True
    # 동의어 판정 대신 동작 표현을 제외한 핵심 단어가 인용에서 보이는지 검사한다.
    verbs = {"구현", "개발", "작성", "적용", "사용", "실습", "연습", "검사", "해결", "학습"}
    for word in re.findall(r"[가-힣]{2,}|[A-Za-z][a-zA-Z0-9_.+#]*", c.action):
        stem = re.sub(r"(으로|에서|[을를이가은는로])$", "", word)
        if stem not in verbs and stem.casefold() not in c.quote.casefold():
            return False
    return True


def validate_evidence(project: Project, extraction: Extraction) -> list[Evidence]:
    rows, seen = [], set()
    lines = sentences(project.excerpt)
    for c in extraction.claims:
        start = project.excerpt.find(c.quote)
        key = (canonical(c.skill)[0].casefold(), c.actor, c.kind, c.quote)
        if key in seen:
            continue
        seen.add(key)
        flags = []
        # 검사 범위를 문장 전체로 넓혀, 부분 인용으로 주체나 부정을 지울 수 없게 한다.
        context = {s for s in lines if c.quote in s}
        if start < 0 or not has_skill(c.quote, c.skill):
            flags.append("invalid_quote")
        if len(context) != 1:
            flags.append("ambiguous")
        line = next(iter(context), c.quote)
        if INSTRUCTION.search(line + " " + c.action):
            flags.append("instruction")
        if actors(line) != (set() if c.actor == "unknown" else {c.actor}):
            flags.append("actor")
        if kind(line) != c.kind and not (kind(line) == "solve" and c.kind == "apply"):
            flags.append("kind")
        if any(n not in re.findall(r"\d+(?:\.\d+)?%?", c.quote)
               for n in re.findall(r"\d+(?:\.\d+)?%?", c.action)):
            flags.append("number")
        if any(w in c.action and w not in c.quote for w in
               ("전문가", "숙련", "향상", "단축", "절감", "개선", "최적화", "성공", "달성", "배포", "인증", "증가", "감소")):
            flags.append("unsupported")
        if c.skill.casefold().strip() in NAMES and canonical(c.skill)[1] != c.category:
            flags.append("category")
        if c.kind == "conflict" or (c.kind in PERSONAL and any(
            has_skill(s, c.skill) and kind(s) == "negated" and
            (not actors(s) or c.actor in actors(s)) for s in lines
        )):
            flags.append("conflict")
        if not action_supported(c):
            flags.append("action")
        if c.question or c.actor == "unknown":
            flags.append("clarify")
        rows.append(Evidence(c, start, start + len(c.quote), tuple(flags)))
    return rows
