from dataclasses import dataclass, replace
from typing import Literal

from ..schemas.models import Claim, Extraction, Project
from .evidence_validator import PERSONAL, Evidence, canonical, validate_evidence


@dataclass(frozen=True)
class Record:
    id: str
    scope: tuple[str, str, int]
    evidence: Evidence
    status: Literal["pending", "confirmed", "rejected"] = "pending"

    def usable(self, project: Project):
        if self.scope != project.scope or self.status != "confirmed" or not self.evidence.personal:
            return False
        fresh = validate_evidence(project, Extraction(claims=[self.evidence.claim]))
        return fresh == [self.evidence]


class Skills:
    """단일 프로세스용 저장소. 서버에서 발급한 ID와 원문 위치를 유지한다."""

    def __init__(self):
        self.records: dict[str, Record] = {}

    def register(self, project: Project, evidence: list[Evidence]):
        result = []
        for item in evidence:
            if {"invalid_quote", "instruction"} & set(item.flags):
                continue
            old = next((r for r in self.records.values()
                        if r.scope == project.scope and r.evidence == item), None)
            row = old or Record(f"r{len(self.records)+1}", project.scope, item)
            self.records[row.id] = row
            result.append(row)
        return result

    def review(self, project: Project, rid: str, decision: str, corrected: Claim | None = None):
        row = self.records[rid]
        if row.scope != project.scope or project.access != "allowed":
            raise PermissionError("프로젝트 불일치")
        if decision not in {"confirm", "reject"}:
            raise ValueError("검토 결정 필요")
        item = row.evidence
        if corrected is not None:
            item, = validate_evidence(project, Extraction(claims=[corrected]))
        if decision == "confirm":
            current = validate_evidence(project, Extraction(claims=[item.claim]))
            if current != [item] or item.flags or item.claim.kind not in PERSONAL:
                raise ValueError("주체·유형·원문을 다시 확인하세요")
        row = replace(row, status="confirmed" if decision == "confirm" else "rejected", evidence=item)
        self.records[rid] = row
        return row

    def tree(self, owner):
        groups = {}
        for r in self.records.values():
            if r.scope[0] != owner or r.status == "rejected":
                continue
            c = r.evidence.claim
            name, category = canonical(c.skill)
            group = groups.setdefault(name.casefold(), {
                "label": name, "category": category, "records": []})
            if group["category"] == "Other" and r.status == "confirmed":
                group["category"] = c.category
            group["records"].append({"project_id": r.scope[1], "record_id": r.id,
                                     "raw_skill": c.skill, "actor": c.actor, "kind": c.kind,
                                     "quote": c.quote, "status": r.status})
        return list(groups.values())
