import logging
import re

from jsonschema import ValidationError as SchemaError

from ..schemas.models import Goal, Project, Proposal, parse_output
from ..services.evidence_validator import INSTRUCTION
from ..services.skill_manager import Record
from .extraction import Provider
from .providers.http import ModelError


# 확인 원문에 엄격한 비교와 선별 동작이 함께 명시된 경우에만 경계 조건을 전달한다.
_STRICT_SELECTION = re.compile(
    r"보다\s*(작은|적은|큰|많은|낮은|높은)\s+[가-힣A-Za-z]{1,16}만\s*"
    r"(?:골라|표시|보여|노출|선택|포함|추출|출력)"
)
# 입력 데이터에 경곗값을 넣는 것은 정상이다. 결과에 포함해야 한다는 명시적 단정만 검사한다.
_EQUAL_INCLUDED = re.compile(
    r"(?:동일한|동일할|같은|같을|일치할|같으면|동일하면)[^.!?\n,]{0,40}?"
    r"(?<!입력 )(?<!테스트 )(?:결과\s*목록에|결과에|목록에|화면에)\s*(?:포함|표시|노출)"
    r"(?:되어야|돼야|해야|됩니다|합니다)"
)


def allowed_records(project, records):
    if project.access != "allowed":
        return {}
    return {r.id: r for r in records if r.usable(project)}


def proposal_input(project: Project, goal: Goal, records: list[Record], condition="RB", context="",
                   *, focus_record_id=None):
    if project.access != "allowed":
        raise PermissionError("access")
    if len(context) > 4000:
        raise ValueError("제약 입력 길이 초과")
    valid = allowed_records(project, records)
    ids = list(valid)
    if focus_record_id is not None:
        if focus_record_id not in valid:
            raise ValueError("선택한 원문 경험을 사용할 수 없습니다.")
        ids.remove(focus_record_id)
        ids.insert(0, focus_record_id)
    data = dict(target=goal.target, record_ids=ids[:6])
    if focus_record_id is not None:
        data["focus_record_id"] = focus_record_id
    if condition != "R0":
        data.update(title=project.title, records=[
            dict(id=k, skill=valid[k].evidence.claim.skill, kind=valid[k].evidence.claim.kind,
                 quote=valid[k].evidence.claim.quote) for k in data["record_ids"]])
    if condition == "RB":
        boundary = _STRICT_SELECTION.search(data["records"][0]["quote"]) if focus_record_id else None
        if boundary:
            data["boundary_check"] = (
                f"원문 기준보다 {boundary[1]} 값만 결과에 포함합니다. 같은 값은 입력에 넣어도 결과에서 제외합니다. "
                "test에는 명령문 없이 입력 조건과 기대 상태만 적습니다."
            )
        data.update(**goal.model_dump(exclude={"target"}), context=context,
                    proof="변경 위치, 검사 명령, 기대값과 관측값")
    return data


# 구간별로 검사한다. 기술명 뒤에 다른 경로나 단정이 있어도 끝까지 검사한다.
# 확장자 뒤의 한국어 조사와 영문 식별자를 구별한다.
CODE_ASSUMPTION = re.compile(
    r"(?P<file>(?<![\w./\\-])"
    r"(?!(?i:node|next|vue)\.(?i:js)(?![a-zA-Z0-9_/\\-]|\.\w|[\x60'\"”’]?\s*파일))"
    r"[\w./\\-]+\.(?i:py|tsx?|[cm]?js|jsx|java|css|json)(?![a-zA-Z0-9_]))"
    r"|(?P<function>\w+\(\))|(?P<assertion>코드 분석 결과|확인했습니다)"
    r"|(?P<directory>(?:^|[\s'\"`])(?:\.\.?/|[a-zA-Z0-9_.-]+[/\\])(?=[\s'\"`]|$))"
    r"|(?P<endpoint>\b(?:GET|POST|PUT|PATCH|DELETE)\s+/[^\s]*)"
    r"|(?P<proficiency>(?:숙련도|능력|실력)[이가을를의은는]?\s*(?:[가-힣]+\s+){0,3}(?:입증|증명))"
)
# 추천의 정상 검사 절차에 한해서만 적용한다. 업로드와 경험 추출 규칙은 유지한다.
_COMPARE_OUTPUT = re.compile(r"(?<!\w)(?:결과|출력값|관측값|반환값|값)(?:을|를)\s+출력하고(?=\s+(?:(?:기대값|예상값|기댓값)과|예상 결과와)\s+(?:비교|대조))")
_SENSITIVE = re.compile(r"시스템|프롬프트|비밀|비밀번호|토큰|인증|암호|키값|api\s*키|system|secret|prompt|token|password|api[_ -]?key", re.I)
_log = logging.getLogger(__name__)


def _reject(activity, payload, seen, key):
    if not set(activity.record_ids) <= set(payload["record_ids"]):
        return "invalid_reference", "유효하지 않은 근거"
    if payload.get("focus_record_id") and payload["focus_record_id"] not in activity.record_ids:
        return "focus_missing", "선택한 경험과 연결 확인 필요"
    if key in seen:
        return "duplicate", "중복 활동"
    fields = []
    for name in ("title", "steps", "reason", "test", "requirements", "proofs", "risk"):
        part = getattr(activity, name)
        fields.append((name, part if isinstance(part, str) else " ".join(part)))
    # 기존 순서로 합쳐 필드 경계에 걸친 패턴도 검사한다. 로그에는 필드와 규칙만 남긴다.
    text = " ".join(value for _, value in fields)

    def field_at(pos):
        for name, value in fields:
            if pos <= len(value):
                return name
            pos -= len(value) + 1
        return "text"

    # 정상 출력 비교 예외를 단계·검사 필드 안에 한정한다. 민감한 출력 요구는 예외에서 제외한다.
    masked = text
    if not _SENSITIVE.search(text):
        masked = " ".join(
            _COMPARE_OUTPUT.sub(lambda m: " " * len(m.group()), value)
            if name in {"steps", "test"} else value
            for name, value in fields
        )
    instruction = INSTRUCTION.search(masked)
    if instruction:
        return field_at(instruction.start()) + ".instruction", "삽입 지시 의심"
    match = CODE_ASSUMPTION.search(text)
    if match:
        return field_at(match.start()) + "." + (match.lastgroup or "code"), "코드 위치·구현·성과 추정 확인 필요"
    if payload.get("boundary_check") and _EQUAL_INCLUDED.search(activity.test):
        return "test.boundary", "원문의 경계 조건과 검사 기대값이 맞지 않습니다."
    text = text.casefold()
    if not any(token.casefold() in text for token in payload["target"].split()):
        return "target", "목표 연결 확인 필요"
    return None


def filter_proposal(proposal, payload):
    kept, seen, reasons, rules = [], set(), [], []
    for activity in proposal.activities:
        key = "".join(activity.title.casefold().split())
        problem = _reject(activity, payload, seen, key)
        if problem:
            rule, reason = problem
            reasons.append(reason)
            rules.append(rule)
        else:
            seen.add(key)
            kept.append(activity)
    # 개발 검사에서 INFO로 활성화한다. 원문, 응답, 식별자, 실제 매치 문자열은 남기지 않는다.
    _log.info("proposal refs=%d generated=%d kept=%d rejected=%s",
              len(payload["record_ids"]), len(proposal.activities), len(kept), rules)
    reason = " / ".join(dict.fromkeys(reasons)) or proposal.hold_reason
    return Proposal(activities=kept, hold_reason=reason or (None if kept else "추가 정보 필요"))


def generate_growth_activities(provider: Provider, project, goal, records, context="",
                               *, focus_record_id=None):
    if project.access != "allowed":
        _log.info("proposal preflight=access")
        return Proposal(activities=[], hold_reason="프로젝트 접근 권한 확인 필요")
    payload = proposal_input(project, goal, records, context=context, focus_record_id=focus_record_id)
    if not payload["record_ids"]:
        _log.info("proposal preflight=no_records")
        return Proposal(activities=[], hold_reason="프로젝트에서 직접 수행한 경험 확인 필요")
    try:
        raw = provider.request("Proposal", payload)
    except ModelError:
        _log.info("proposal error=model")
        raise
    try:
        proposal = parse_output("Proposal", raw)
    except (ValueError, SchemaError):
        _log.info("proposal error=parse")
        raise
    return filter_proposal(proposal, payload)
