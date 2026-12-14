"""저장된 후보, 비교 조건, 결과 영수증을 Part 2 검증기와 연결한다."""
import json
from dataclasses import replace
from hashlib import sha256

from fastapi import HTTPException

from ..database import confirmed, owned, project, uid
from ..schemas.models import Activity, Goal, Claim
from ..schemas.web import Choice
from .evidence_validator import canonical
from .growth_simulator import compare, preferred, plans_for
from .result_validator import Results


def context(db, owner, gid):
    row = owned(db, owner, "goals", gid)
    p = project(db, owner, row["project_id"], row["revision"])
    goal = Goal(target=row["target"], budget_min=row["budget_min"], buffer_pct=row["buffer_pct"])
    return row, p, goal, confirmed(db, p)


def options(db, owner, gid, *, selecting=False):
    row, p, goal, records = context(db, owner, gid)
    rows = db.execute("SELECT * FROM plans WHERE owner=? AND goal_id=? ORDER BY rowid", (owner, gid)).fetchall()
    if not rows or (selecting and any(r["status"] != "draft" for r in rows)):
        raise HTTPException(409, "추천 후보가 없거나 이미 활동을 선택했습니다.")
    activities = [Activity.model_validate_json(r["activity"]) for r in rows]
    # 검토 후 불변인 원문 기록과 동일한 프로젝트 버전에서만 후보를 복원한다.
    plans = [replace(plan, id=r["id"], version=r["version"])
             for plan, r in zip(plans_for(p, goal, activities, records), rows)]
    checks = {c.plan_id: c for c in map(Choice.model_validate, json.loads(row["checks"]))}
    if selecting and (len(checks) != len(rows) or any(
            plan.id not in checks or checks[plan.id].version != plan.version for plan in plans)):
        raise HTTPException(409, "모든 후보의 최신 조건을 확인하세요.")
    old = db.execute("""SELECT activity FROM plans JOIN goals ON goals.id=plans.goal_id
                      WHERE plans.owner=? AND goals.project_id=? AND plans.goal_id!=?
                      AND status IN ('active','recorded')""", (owner, p.id, gid))
    titles = {"".join(json.loads(r[0])["title"].casefold().split()) for r in old}
    duplicates = {plan.id for plan in plans if "".join(plan.activity.title.casefold().split()) in titles}
    return compare(p, goal, plans, records, checks, duplicates), p, goal, records


def recalculate(db, owner, data):
    owned(db, owner, "goals", data.goal_id)
    snapshot = uid()
    db.execute("""UPDATE goals SET budget_min=?, buffer_pct=?, snapshot=?, checks=?
                WHERE owner=? AND id=?""",
               (data.budget_min, data.buffer_pct, snapshot, json.dumps([c.model_dump() for c in data.checks]),
                owner, data.goal_id))
    opts, *_ = options(db, owner, data.goal_id, selecting=True)
    return dict(options=[dict(plan_id=o.plan.id, total_min=o.total_min, reasons=list(o.reasons)) for o in opts],
                recommended_id=preferred(opts), snapshot=snapshot)


def select(db, owner, key, data):
    row = owned(db, owner, "plans", key)
    g = owned(db, owner, "goals", row["goal_id"])
    if g["snapshot"] != data.snapshot or row["version"] != data.version:
        raise HTTPException(409, "비교 조건이 바뀌었습니다. 다시 계산하세요.")
    opts, *_ = options(db, owner, g["id"], selecting=True)
    if not any(o.plan.id == key and not o.reasons for o in opts):
        raise HTTPException(409, "시간과 준비 조건, 중복 여부를 확인하세요.")
    db.execute("UPDATE plans SET status=CASE WHEN id=? THEN 'active' ELSE 'stale' END WHERE goal_id=?",
               (key, g["id"]))
    return dict(id=key, goal_id=g["id"], activity=json.loads(row["activity"]),
                version=row["version"], status="active")


def submit(db, owner, key, data):
    row = owned(db, owner, "plans", key)
    if row["status"] != "active":
        raise HTTPException(409, "진행 중인 활동만 한 번 등록할 수 있습니다.")
    opts, p, goal, records = options(db, owner, row["goal_id"])
    option = next(o for o in opts if o.plan.id == key)
    if option.reasons:
        raise HTTPException(409, "근거 또는 실행 조건을 다시 확인하세요.")
    engine = Results()
    engine.selected[p.scope, goal.target] = option.plan
    receipt = engine.submit(p, goal.target, key, data, records)
    if receipt["missing"]:
        raise HTTPException(422, "보완 필요 · " + ", ".join(receipt["missing"]))
    # 순서를 바꾸거나 앞뒤 공백만 바꾼 동일 증빙의 재사용을 막는다.
    proofs = sorted(tuple(x.strip() for x in (v.artifact, v.command, v.expected, v.observed))
                    for v in data.proofs)
    if len(set(proofs)) != len(proofs):
        raise HTTPException(422, "각 조건에 다른 증빙이 필요합니다.")
    fingerprint = sha256(json.dumps(proofs).encode()).hexdigest()
    rid = receipt["new_record_id"]
    claim = Claim(skill=goal.target, category=canonical(goal.target)[1], actor="self", kind="verify",
                  action=data.summary[:200], quote=data.summary, question=None).model_dump_json()
    db.execute("INSERT INTO records VALUES(?,?,?,?,?,?,'result','confirmed')",
               (rid, *p.scope, claim, claim))
    db.execute("""INSERT INTO history(plan_id,owner,record_id,submission,fingerprint)
                  VALUES(?,?,?,?,?)""", (key, owner, rid, data.model_dump_json(), fingerprint))
    db.execute("UPDATE plans SET status='recorded' WHERE id=? AND owner=?", (key, owner))
    return dict(result_id=key, status="recorded", missing=[], new_record_id=rid, version=data.version)
