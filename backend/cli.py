"""합성 예시 또는 로컬 입력 한 건을 처리한다. 실제 명령 실행과 DB 저장은 없다."""
import argparse
import json

from jsonschema import ValidationError

from .app.ai.extraction import extract_experiences
from .app.ai.providers.http import ModelError, Ollama, OpenAI
from .app.ai.providers.mock import Mock
from .app.ai.recommendation import generate_growth_activities
from .app.config import settings
from .app.schemas.models import Goal, Project
from .app.services.growth_simulator import Check, compare, plans_for, preferred
from .app.services.result_validator import Proof, Results, Submit
from .app.services.skill_manager import Skills


def demo():
    return Project(owner="demo", id="books", title="독서 기록", access="allowed",
                   excerpt="저는 FastAPI로 독서 기록 조회 API를 만들었습니다.")


def smoke(provider):
    rows = extract_experiences(provider, demo())
    print(provider.model, provider.usage)
    for item in rows:
        print(item.claim.model_dump(), item.flags)
    return any(row.personal for row in rows)


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--local", metavar="MODEL")
    mode.add_argument("--openai-smoke", action="store_true")
    parser.add_argument("--interactive", action="store_true")
    parser.add_argument("--smoke", action="store_true")
    args = parser.parse_args()
    if args.openai_smoke:
        return smoke(OpenAI(**settings()))
    provider = Ollama(args.local) if args.local else Mock()
    if args.smoke:
        return smoke(provider)
    interactive = args.interactive
    print("모델", provider.model, "직접 입력" if interactive else "합성 예시 · 확인 단계 모의")
    project = demo()
    if interactive:
        project = Project(owner="demo", id="custom", title=input("프로젝트명 > "),
                          role=input("역할 > "), excerpt=input("허용된 발췌 한 줄 > "),
                          access=input("접근 권한 allowed/unknown/blocked > "))
    if project.access != "allowed":
        print("보류 · 접근 권한 확인 필요")
        return True
    skills = Skills()
    evidence = extract_experiences(provider, project)
    for item in evidence:
        print(item.claim.model_dump(), [item.start_cp, item.end_cp], item.flags or "pending")
    for r in skills.register(project, evidence):
        if not r.evidence.personal:
            continue
        if interactive:
            decision = input(f"{r.id} {r.evidence.claim.quote} 본인 확인 y / 제외 n / 보류 Enter > ")
        else:
            decision = "y" if isinstance(provider, Mock) else ""
        if decision in ("y", "n"):
            skills.review(project, r.id, "confirm" if decision == "y" else "reject")
    print("분야별 기술", json.dumps(skills.tree(project.owner), ensure_ascii=False))
    records = list(skills.records.values())
    target = input("목표 > ") if interactive else "pytest"
    budgets = [int(s) for s in input("가용 시간(분, 공백 구분) > ").split()] if interactive else [74, 75, 120, 150]
    if not budgets:
        raise ValueError("시간 필요")
    goal = Goal(target=target, budget_min=budgets[0] if interactive else 120)
    context = input("구현·테스트 현황 및 제약 > ") if interactive else "기존 검사 중복을 먼저 확인"
    proposal = generate_growth_activities(provider, project, goal, records, context)
    if proposal.hold_reason:
        print("보류", proposal.hold_reason)
    plans = plans_for(project, goal, proposal.activities, records)
    checks = {}
    for p in plans:
        print(project.title, p.id, json.dumps(p.activity.model_dump(), ensure_ascii=False))
        if interactive:
            checks[p.id] = Check(goal_fit=input("목표에 부합 y > ") == "y",
                                 requirements_met=input("준비 완료 y > ") == "y",
                                 duplicate=input("기존 작업과 중복 없음 y > ") != "y",
                                 cost_ok=p.activity.cost == "paid" and input("비용 승인 y > ") == "y")
        else:
            checks[p.id] = Check(goal_fit=True, requirements_met=True)
    before = len(provider.calls)
    for budget in budgets:
        goal = Goal(target=target, budget_min=budget)
        options = compare(project, goal, plans, records, checks)
        for o in options:
            print(budget, "분", o.plan.activity.title, o.total_min, "분 필요", o.reasons or "가능",
                  "초과", o.over_min, "분")
        print("단일 추천", preferred(options) or "없음 · 가능 안의 범위와 증빙을 비교하세요")
    print("시간 변경 추가 호출", len(provider.calls) - before)
    if not interactive and plans and isinstance(provider, Mock):
        results = Results()
        p = plans[0]
        results.select(p.id, project, goal, plans, records, checks)
        data = Submit(version=1, summary=p.activity.title, actual_min=68, proofs=[], self_checked=True)
        print("증빙 누락", results.submit(project, target, p.id, data, records))
        proof = Proof(criterion_index=0, artifact="합성 검사 기록", command="pytest -q",
                      expected="빈 목록 []", observed="빈 목록 []", passed=True)
        receipt = results.submit(project, target, p.id, data.model_copy(update={"proofs": [proof]}), records)
        print("합성 결과", receipt["status"], receipt["source"])
    return True


if __name__ == "__main__":
    try:
        raise SystemExit(0 if main() else 1)
    except ModelError as exc:
        raise SystemExit(f"모델 요청 보류 · {exc}") from None
    except (ValueError, ValidationError, PermissionError) as exc:
        raise SystemExit(f"입력 또는 응답 확인 필요 · {type(exc).__name__}") from None
