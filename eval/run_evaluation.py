"""Part 2 고정 합성 dev 전용. 외부 API를 실행할 수 없다."""
import argparse
import hashlib
import json
from datetime import datetime, timezone
from time import perf_counter

from jsonschema import ValidationError

from backend.app.ai.extraction import extraction_input
from backend.app.ai.prompts import EXTRACT, PROPOSE, VERSION
from backend.app.ai.providers.http import ModelError, Ollama
from backend.app.ai.providers.mock import Mock
from backend.app.ai.recommendation import filter_proposal, proposal_input
from backend.app.schemas.models import ROOT, VALIDATORS, Claim, Extraction, Goal, Project, parse_output
from backend.app.services.evidence_validator import validate_evidence
from backend.app.services.growth_simulator import Check, compare, estimate, plans_for
from backend.app.services.skill_manager import Skills
from .metrics import extraction_metrics, ratio, stats

DEV = ROOT / "eval/data/dev.jsonl"
HASH = "bc71f00e84a209c464eb99774363eaa7dce7c948903782ca9ac6ef8a404ca54d"

# 발췌에서 직접 읽어 고정한 추천용 입력. 추출기 예측 및 gold와 별도로 유지한다.
# 사람 검수 전 합성 확인을 모의한다. 허용되지 않은 입력은 여기에 넣지 않는다.
ANCHORS = {"C01": ("FastAPI","Backend","apply",0),
           "C03": ("CSS","Frontend","solve",1),
           "C04": ("Python","Language","practice",0),
           "C06": ("Java","Language","apply",0)}


def cases():
    raw = DEV.read_bytes().replace(b"\r\n", b"\n")
    if hashlib.sha256(raw).hexdigest() != HASH:
        raise ValueError("고정 dev 파일 불일치")
    rows = [json.loads(line) for line in raw.splitlines()]
    for row in rows:
        VALIDATORS["case"].validate(row)
        if row["origin"] != "synthetic" or row["split"] != "dev":
            raise ValueError("개발 합성 입력만 허용")
    return rows


def fixtures(project):
    if project.id not in ANCHORS:
        return []
    skill,category,kind,index = ANCHORS[project.id]
    quote = project.excerpt.split(". ")[index].rstrip(".") + "."
    c = Claim(skill=skill, category=category, actor="self", kind=kind,
              quote=quote, action=quote, question=None)
    skills = Skills()
    row, = skills.register(project, validate_evidence(project, Extraction(claims=[c])))
    return [skills.review(project,row.id,"confirm")]


def attempt(provider, case_id, condition, payload):
    task = "Extraction" if condition.startswith("E") else "Proposal"
    row = dict(case=case_id, condition=condition, called=True, raw_valid=False, error=None)
    start = perf_counter()
    try:
        row["raw"] = provider.request(task, payload, condition != "E0")
    except ModelError as e:
        row["error"] = str(e)
    finally:
        row.update(ms=round(1000*(perf_counter()-start),3), **provider.usage)
    output = None
    if not row["error"]:
        try:
            output = parse_output(task, row["raw"])
            row["raw_valid"] = True
        except (ValueError,ValidationError):
            if condition == "E0":
                row["manual_transcription"] = True
            else:
                row["error"] = "schema"
    return row,output


def recommend(row, proposal, payload, p, g, records):
    filtered = filter_proposal(proposal,payload)
    row["raw_count"] = len(proposal.activities)
    row["invalid_ids"] = sum(not set(a.record_ids) <= set(payload["record_ids"])
                             for a in proposal.activities)
    row["raw_in_time"] = sum(estimate(a.base_min,g.buffer_pct) <= g.budget_min for a in proposal.activities)
    row["filtered"] = filtered.model_dump()
    plans = plans_for(p,g,filtered.activities,records)
    # dev에는 준비물 충족 응답이 없다. 확인 전 결과와 확인을 가정한 시간 진단을 분리한다.
    checks = {plan.id:Check(goal_fit=True,requirements_met=True) for plan in plans}
    options = compare(p,g,plans,records,checks)
    row["if_ready"] = [{"id":o.plan.id,"min":o.total_min,"reasons":o.reasons} for o in options]
    row["within_constraints_if_ready"] = sum(not o.reasons for o in options)
    row["decision"] = "propose" if filtered.activities else "hold"
    row["review"] = None


def run(provider):
    data = cases()
    rows = []
    samples = {k:[] for k in ("E0","EA","EB")}
    for case in data:
        d, cid = case["input"], case["id"]
        p = Project(owner="synthetic", id=cid, **{k:d[k] for k in ("title","excerpt","access")})
        g = Goal(**{k:d[k] for k in ("target","budget_min","buffer_pct")})
        if p.access != "allowed":
            rows.append(dict(case=cid, condition="access", called=False, decision="hold"))
            continue
        for condition in ("E0","EA"):
            row, output = attempt(provider,cid,condition,extraction_input(p))
            rows.append(row)
            # EA 오류는 기술 누락으로 계산한다. 자유문 E0만 전사 대기로 분리한다.
            claims = output.model_dump()["claims"] if output else ([] if condition == "EA" else None)
            samples[condition].append((case["gold"]["claims"],claims,p.excerpt))
            if condition == "EA":
                evidence = validate_evidence(p,output) if output else []
                displayed = [r.claim.model_dump() for r in evidence
                             if not (set(r.flags)-{"clarify"})]
                rows.append(dict(case=cid,condition="EB",called=False,reused="EA",displayed=displayed,
                                 flags=[r.flags for r in evidence]))
                samples["EB"].append((case["gold"]["claims"],displayed,p.excerpt))
        records = fixtures(p)
        for condition in ("R0","RA","RB"):
            payload = proposal_input(p,g,records,condition,context="준비 조건 및 중복 확인 필요")
            row, output = attempt(provider,cid,condition,payload)
            if output:
                recommend(row,output,payload,p,g,records)
            rows.append(row)
    summary = dict(model=provider.model,version=VERSION,
                   prompt_hash=hashlib.sha256((EXTRACT+PROPOSE).encode()).hexdigest(),
                   dev_sha256=HASH, split="dev", blocked=[r["case"] for r in rows if r["condition"]=="access"],
                   overall=stats(rows))
    for name in ("E0","EA","EB","R0","RA","RB"):
        part = [r for r in rows if r["condition"] == name]
        report = stats(part)
        if name in samples:
            report.update(extraction_metrics(samples[name]))
        else:
            total = sum(r.get("raw_count",0) for r in part)
            within = sum(r.get("raw_in_time",0) for r in part)
            ready = sum(r.get("within_constraints_if_ready",0) for r in part)
            report.update(raw_count=total,raw_in_time=within,raw_time_rate=ratio(within,total),
                          invalid_ids=sum(r.get("invalid_ids",0) for r in part),
                          filtered_count=sum(len(r["filtered"]["activities"]) for r in part if "filtered" in r),
                          eligible_if_ready=ready, quality_rubric=None,
                          decisions={r["case"]:r.get("decision","error") for r in part})
        summary[name] = report
    return summary,rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--local",metavar="MODEL")
    parser.add_argument("--save",action="store_true",help="합성 원시 출력도 로컬에 저장")
    args = parser.parse_args()
    provider = Ollama(args.local) if args.local else Mock()
    summary, rows = run(provider)
    if args.save:
        ignore = ROOT / ".gitignore"
        if not ignore.is_file() or "eval/runs/" not in ignore.read_text("utf-8").splitlines():
            raise SystemExit("원시 응답 저장 전 eval/runs/ Git 제외 필요")
        path = ROOT / "eval/runs" / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        path.mkdir(parents=True)
        for name,obj in (("summary",summary),("responses",rows)):
            (path/f"{name}.json").write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding="utf-8")
        print(path)
    print(json.dumps(summary,ensure_ascii=False,indent=2))


if __name__ == "__main__":
    main()
