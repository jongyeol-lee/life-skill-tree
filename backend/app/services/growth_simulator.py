"""모델 호출 없이 동일 계획 집합의 시간을 다시 계산한다."""
from dataclasses import dataclass
from hashlib import sha256

from ..schemas.models import Activity, Goal, Project, Strict


class Check(Strict):
    requirements_met: bool = False
    cost_ok: bool = False
    duplicate: bool = False
    goal_fit: bool = False


@dataclass(frozen=True)
class Plan:
    id: str
    scope: tuple[str, str, int]
    target: str
    activity: Activity
    sources: tuple
    version: int = 1


def plans_for(project, goal, activities, records):
    rows = {r.id: r for r in records if r.usable(project)}
    plans = []
    for a in activities:
        # ID에 더해 소유자·프로젝트·버전과 당시 근거를 고정한다.
        digest = sha256(repr((project.scope, goal.target, a)).encode()).hexdigest()[:20]
        plans.append(Plan(digest, project.scope, goal.target, a,
                          tuple(rows.get(k) for k in a.record_ids)))
    return plans


def estimate(base_min, buffer_pct):
    return (base_min * (100 + buffer_pct) + 99) // 100


@dataclass(frozen=True)
class Option:
    plan: Plan
    total_min: int
    over_min: int
    reasons: tuple[str, ...]


def compare(project: Project, goal: Goal, plans, records, checks, completed=()):
    valid = {r.id: r for r in records if r.usable(project)}
    result = []
    seen = set()
    for plan in plans:
        a = plan.activity
        check = checks.get(plan.id, Check())
        total = estimate(a.base_min, goal.buffer_pct)
        issues = []
        if project.access != "allowed":
            issues.append("access")
        if plan.scope != project.scope or plan.target != goal.target:
            issues.append("stale")
        sources = tuple(valid.get(k) for k in a.record_ids)
        if None in sources or sources != plan.sources:
            issues.append("unconfirmed")
        key = "".join(a.title.casefold().split())
        if plan.id in completed or check.duplicate or key in seen:
            issues.append("duplicate")
        seen.add(key)
        if not check.goal_fit or (a.requirements and not check.requirements_met):
            issues.append("prerequisite")
        if a.cost == "unknown" or (a.cost == "paid" and not check.cost_ok):
            issues.append("cost")
        if total > goal.budget_min:
            issues.append("time")
        result.append(Option(plan, total, max(0, total - goal.budget_min), tuple(issues)))
    return result


def preferred(options, *, equivalent=False):
    """서로 다른 목표 범위·증빙을 자동으로 같은 가치로 간주하지 않는다."""
    eligible = [o for o in options if not o.reasons]
    if not eligible or (len(eligible) > 1 and not equivalent):
        return None
    return min(eligible, key=lambda o: (o.total_min, o.plan.id)).plan.id
