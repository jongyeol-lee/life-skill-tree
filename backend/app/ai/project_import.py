"""Python의 정적 단서와 모델이 선택한 원문을 구분한다."""
import json
import re
from pathlib import PurePosixPath

from jsonschema import Draft202012Validator

from .providers.http import IMPORT
from ..schemas.imports import Draft, Outline, Technology
from ..services.evidence_validator import TOKEN, actors, canonical, kind
from ..services.project_files import LANG, fragments, select_files

SCHEMA = Draft202012Validator(Outline.model_json_schema())
ALIASES = {"sqlite3": "SQLite", "torch": "PyTorch", "pandas": "pandas", "numpy": "NumPy",
           "sklearn": "scikit-learn", "tensorflow": "TensorFlow", "react-dom": "React"}


def prepare(filename, blob):
    files, excluded = select_files(filename, blob)
    # 4096 중 출력 1600, 채팅 템플릿 등 296을 예약하고 나머지는 UTF-8 바이트로 상한 계산.
    refs, partial = fragments(files, excluded, 2200 - len(IMPORT.encode()) - 16)
    return refs, excluded, partial


def static_clues(refs):
    tech, declarations, tests, mentioned = {}, [], [], {}
    for n, path, line in refs:
        file = PurePosixPath(path.lower())
        if file.name in {"requirements.txt", "pyproject.toml", "package.json"}:
            declarations.append(n)
            continue
        if file.suffix not in LANG:
            if (file.suffix in {"", ".md", ".txt"} and kind(line) in {"apply", "solve", "improve", "verify"}
                    and not re.search("예정|계획|않|아니|미사용|못했|설치만", line)):
                for token in TOKEN.findall(line):
                    name, category = canonical(ALIASES.get(token.lower(), token))
                    if token.lower() in {"pandas", "numpy", "sklearn"}:
                        category = "AI_ML"
                    if category != "Other":
                        mentioned.setdefault(name, Technology(name=name, category=category, line=n, basis="문서 언급"))
            continue
        if re.search(r"(^|[/_.-])(tests?|spec)([./_-]|$)", str(file)):
            tests.append(n)
        if line.startswith(("#", "//", "/*")):
            continue
        lang = LANG[file.suffix]
        tech.setdefault(lang, Technology(name=lang, category="Language", line=n, basis="소스 확장자"))
        pattern = (r"^(?:from|import)\s+([\w-]+)" if lang == "Python" else
                   r"""(?:^import\s+.*?\bfrom\s*|^import\s*|require\(\s*)['"]([\w-]+)""")
        match = re.search(pattern, line)
        if match:
            package = match[1].lower()
            name, category = canonical(ALIASES.get(package, package))
            if package in {"pandas", "numpy", "sklearn"}:
                category = "AI_ML"
            if category != "Other":
                tech.setdefault(name, Technology(name=name, category=category, line=n, basis="import"))
    for name, item in mentioned.items():
        tech.setdefault(name, item)
    return list(tech.values()), declarations, tests


def summarize(model, refs, excluded, partial):
    raw = model.request("Import", refs)
    data = json.loads(raw)
    SCHEMA.validate(data)
    outline = Outline.model_validate(data)
    technologies, declarations, tests = static_clues(refs)
    lines = {n: text for n, _, text in refs}
    facts, warnings = {}, []
    if declarations:
        facts["의존성 설정 · 사용 미확정"] = declarations
    if tests:
        facts["테스트 소스 · 통과 미확인"] = tests
    if partial or excluded:
        warnings.append("일부 파일이나 문장이 제외됐습니다. 아래 전송 범위를 확인하세요.")

    def choose(label, index, pattern=None):
        if (index in lines and index not in declarations and index not in tests and
                (not pattern or re.search(pattern, lines[index], re.I))):
            facts[label] = [index]
            return lines[index]
        if index:
            warnings.append(f"{label} 근거를 확인할 수 없어 제외했습니다.")
        return ""

    # 명시적인 문서 제목은 누락되기 쉽다. 한 개일 때만 우선하고 코드 주석은 제외한다.
    docs = {n: line for n, path, line in refs if PurePosixPath(path).suffix.lower() in {"", ".md", ".txt"}
            and n not in declarations}
    headings = [n for n, line in docs.items() if line.startswith("# ")]
    title_line = headings[0] if len(headings) == 1 else outline.title
    title = choose("이름", title_line if title_line in docs else 0).lstrip("# ").strip()
    intro = next((n for n, line in docs.items() if re.search(
        r"(서비스|도구|앱|시스템|프로그램|플랫폼|프로젝트)입니다[.!]?$", line)), 0)
    purpose = outline.purpose if outline.purpose in docs and outline.purpose not in headings else 0
    description = choose("목적", purpose or intro)
    choose("해결할 문제", outline.problem, r"문제|어렵|어려|불편|부족|과도|줄이|쉽게|도록|누락|분산|해결")
    choose("AI 기능", outline.ai, r"\bAI|LLM|모델|추론|학습|인공지능|머신러닝|예측")
    choose("데이터베이스", outline.database, r"데이터베이스|\bDB|sql|mongo|redis|postgres")
    choose("배포", outline.deployment, r"배포|deploy|호스팅")
    features = []
    for feature in dict.fromkeys(outline.features):
        found = [n for n, text in lines.items() if feature.strip() and feature in text
                 and kind(text) not in ("planned", "negated") and n not in declarations]
        if found and len(", ".join(features+[feature])) <= 300:
            features.append(feature)
            facts["기능 · "+feature] = found
        else:
            warnings.append("원문과 일치하지 않거나 범위를 벗어난 기능을 제외했습니다.")
    candidates = []
    explicit = {n for n, line in lines.items() if actors(line) and kind(line) != "mention"}
    for n in sorted(set(outline.experience) | explicit):
        if (n in lines and actors(lines[n]) and kind(lines[n]) not in {"mention", "planned", "negated"}
                and n not in declarations and n not in tests and len(candidates) < 10):
            candidates.append(n)
    for item in technologies:
        facts.setdefault(item.category, []).append(item.line)
    paths = list(dict.fromkeys(path for _, path, _ in refs))
    structure = " · ".join(paths)
    if len(structure) > 300:
        structure = ""
        warnings.append("구조가 길어 자동 입력하지 않았습니다. 파일 목록을 참고하세요.")
    if len(title) > 80:
        title = ""
        warnings.append("제목을 80자 이내로 입력하세요.")
    if len({x[2] for x in refs if x[2].startswith("# ")}) > 1 or all(
            any(word in s for s in lines.values()) for word in ("개인 프로젝트", "팀 프로젝트")):
        warnings.append("제목이나 진행 방식이 서로 다를 수 있습니다. 원문을 대조하세요.")
    if len(technologies) > 24 or len(", ".join(t.name for t in technologies)) > 200:
        warnings.append("기술 목록이 길어 자동 입력을 보류했습니다.")
        technologies = []
    return Draft(title=title, description=description, features=", ".join(features), structure=structure,
                 tests="테스트 파일 있음 · 통과 여부 미확인" if tests else "", facts=facts, refs=refs,
                 warnings=warnings, partial=partial, excluded=excluded, technologies=technologies,
                 candidates=candidates, input_tokens=model.usage.get("input_tokens"),
                 output_tokens=model.usage.get("output_tokens"))
