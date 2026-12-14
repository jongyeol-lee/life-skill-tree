from typing import Annotated

from pydantic import Field

from ..schemas.models import Minutes, Strict, Text
from .growth_simulator import compare

Short = Annotated[Text, Field(max_length=240)]


class Proof(Strict):
    criterion_index: int = Field(ge=0, le=3)
    artifact: Short
    command: Short
    expected: Short
    observed: Short
    passed: bool


class Submit(Strict):
    version: int = Field(ge=1, le=999999)
    summary: Text = Field(max_length=300)
    actual_min: Minutes
    proofs: list[Proof] = Field(max_length=4)
    self_checked: bool


class Results:
    def __init__(self):
        self.selected = {}
        self.history = {}

    def select(self, plan_id, project, goal, plans, records, checks):
        options = compare(project, goal, plans, records, checks, self.history)
        for option in options:
            if option.plan.id == plan_id and not option.reasons:
                self.selected[project.scope, goal.target] = option.plan
                return
        raise ValueError("선택할 수 없는 계획")

    def submit(self, project, target, plan_id, data: Submit, records):
        plan = self.selected.get((project.scope, target))
        if not plan or plan.id != plan_id or project.access != "allowed":
            raise PermissionError("선택한 프로젝트와 계획 확인 필요")
        valid = {r.id: r for r in records if r.usable(project)}
        if data.version != plan.version or tuple(valid.get(i) for i in plan.activity.record_ids) != plan.sources:
            raise ValueError("근거 또는 버전 변경")
        if plan.id in self.history:
            saved = self.history[plan.id]
            if saved["submission"] != data:
                raise ValueError("이미 완료된 활동")
            return saved
        missing = []
        proofs = {p.criterion_index: p for p in data.proofs}
        if len(proofs) != len(data.proofs) or set(proofs) != set(range(len(plan.activity.proofs))):
            missing.append("완료 조건별 증빙")
        if len({(p.artifact, p.command, p.expected, p.observed) for p in data.proofs}) != len(data.proofs):
            missing.append("중복되지 않은 증빙")
        if not data.self_checked or any(not p.passed for p in data.proofs):
            missing.append("검사 통과 및 본인 확인")
        if missing:
            return {"status": "submitted", "missing": missing, "new_record_id": None}
        for old in self.history.values():
            if old["scope"][0] == project.owner and old["submission"].proofs == data.proofs:
                raise ValueError("기존 결과와 동일한 증빙")
        # 명령과 위치는 실행하거나 열지 않는 본인 진술이다. DB 전환 시 UNIQUE와 트랜잭션 필요.
        receipt = dict(status="recorded", new_record_id="result-" + plan.id, missing=[],
                       scope=project.scope, target=target, plan_id=plan.id,
                       source="본인 확인 · 제출 증빙", submission=data)
        self.history[plan.id] = receipt
        return receipt
