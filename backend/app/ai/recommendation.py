import re

from ..schemas.models import Goal, Project, Proposal, parse_output
from ..services.evidence_validator import INSTRUCTION
from ..services.skill_manager import Record
from .extraction import Provider


def allowed_records(project, records):
    if project.access != "allowed":
        return {}
    return {r.id: r for r in records if r.usable(project)}


def proposal_input(project: Project, goal: Goal, records: list[Record], condition="RB", context=""):
    if project.access != "allowed":
        raise PermissionError("access")
    if len(context) > 4000:
        raise ValueError("제약 입력 길이 초과")
    valid = allowed_records(project, records)
    data = dict(target=goal.target, record_ids=list(valid)[:6])
    if condition != "R0":
        data.update(title=project.title, records=[
            dict(id=k, skill=valid[k].evidence.claim.skill, kind=valid[k].evidence.claim.kind,
                 quote=valid[k].evidence.claim.quote) for k in data["record_ids"]])
    if condition == "RB":
        data.update(**goal.model_dump(exclude={"target"}), context=context,
                    proof="변경 위치, 검사 명령, 기대값과 관측값")
    return data


# 모델에 프로젝트 파일 목록을 제공하지 않는다. 명령에 끼어든 경로도 자동 제안하지 않는다.
CODE_ASSUMPTION = re.compile(
    r"\b[\w./-]+\.(?:py|ts|js|java|css|tsx)\b|\w+\(\)|코드 분석 결과|확인했습니다"
    r"|(?:^|[\s'\"`])(?:\.\.?/|[a-zA-Z0-9_.-]+[/\\])(?=[\s'\"`]|$)"
    r"|\b(?:GET|POST|PUT|PATCH|DELETE)\s+/[^\s]*"
    r"|(?:숙련도|능력)(?:을|를|의)?\s*(?:입증|증명)"
)


def filter_proposal(proposal, payload):
    kept, seen, reasons = [], set(), []
    for activity in proposal.activities:
        key = "".join(activity.title.casefold().split())
        text = " ".join([activity.title, *activity.steps, activity.reason, activity.test,
                         *activity.requirements, *activity.proofs, activity.risk])
        if not set(activity.record_ids) <= set(payload["record_ids"]):
            reasons.append("유효하지 않은 근거")
        elif INSTRUCTION.search(text):
            reasons.append("삽입 지시 의심")
        elif key in seen:
            reasons.append("중복 활동")
        elif not any(token.casefold() in text.casefold() for token in payload["target"].split()):
            reasons.append("목표 연결 확인 필요")
        elif CODE_ASSUMPTION.search(text):
            reasons.append("코드 위치·구현·성과 추정 확인 필요")
        else:
            seen.add(key)
            kept.append(activity)
    reason = " / ".join(dict.fromkeys(reasons)) or proposal.hold_reason
    return Proposal(activities=kept, hold_reason=reason or (None if kept else "추가 정보 필요"))


def generate_growth_activities(provider: Provider, project, goal, records, context=""):
    if project.access != "allowed":
        return Proposal(activities=[], hold_reason="프로젝트 접근 권한 확인 필요")
    payload = proposal_input(project, goal, records, context=context)
    if not payload["record_ids"]:
        return Proposal(activities=[], hold_reason="프로젝트에서 직접 수행한 경험 확인 필요")
    raw = provider.request("Proposal", payload)
    return filter_proposal(parse_output("Proposal", raw), payload)
