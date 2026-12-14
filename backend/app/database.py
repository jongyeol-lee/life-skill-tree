"""파일 DB. 연결별 외래 키, 소유권 범위와 동시 쓰기를 한 곳에서 관리한다."""
import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from secrets import token_hex

from fastapi import HTTPException

from .schemas.models import ROOT, Project, Claim, Extraction
from .services.evidence_validator import validate_evidence, canonical
from .services.skill_manager import Record

DEFAULT_DB = ROOT / "data" / "workspace.sqlite3"
DDL = """
CREATE TABLE users(id TEXT PRIMARY KEY, token_hash TEXT UNIQUE, expires INTEGER NOT NULL);
CREATE TABLE projects(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES users, revision INTEGER NOT NULL, data TEXT NOT NULL,
 UNIQUE(owner,id)
);
CREATE TABLE records(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, project_id TEXT NOT NULL, revision INTEGER NOT NULL,
 original TEXT NOT NULL, claim TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL,
 FOREIGN KEY(owner,project_id) REFERENCES projects(owner,id),
 UNIQUE(owner,project_id,revision,source,original)
);
CREATE TABLE goals(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, project_id TEXT NOT NULL, revision INTEGER NOT NULL,
 target TEXT NOT NULL, context TEXT NOT NULL, budget_min INTEGER NOT NULL, buffer_pct INTEGER NOT NULL,
 hold_reason TEXT, snapshot TEXT, checks TEXT NOT NULL DEFAULT '[]',
 FOREIGN KEY(owner,project_id) REFERENCES projects(owner,id), UNIQUE(owner,id)
);
CREATE TABLE plans(
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, goal_id TEXT NOT NULL,
 activity TEXT NOT NULL, status TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 FOREIGN KEY(owner,goal_id) REFERENCES goals(owner,id), UNIQUE(owner,id)
);
CREATE UNIQUE INDEX active_one ON plans(goal_id) WHERE status='active';
CREATE TABLE history(
 plan_id TEXT PRIMARY KEY, owner TEXT NOT NULL, record_id TEXT UNIQUE NOT NULL REFERENCES records,
 submission TEXT NOT NULL, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(owner,plan_id) REFERENCES plans(owner,id), UNIQUE(owner,fingerprint)
);
CREATE TABLE calls(owner TEXT NOT NULL REFERENCES users, task TEXT, elapsed_ms INTEGER, success INTEGER);
PRAGMA user_version=1;
"""


def uid():
    return token_hex(12)


@contextmanager
def connect(path, write=False):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys=ON")
        with db:
            db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield db
    finally:
        db.close()


def initialize(path=DEFAULT_DB):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with connect(path) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version == 0 and not db.execute("SELECT 1 FROM sqlite_master LIMIT 1").fetchone():
            db.executescript("BEGIN IMMEDIATE;\n" + DDL + "COMMIT;")
        elif version != 1 or db.execute("PRAGMA table_info(users)").fetchall() == []:
            raise RuntimeError("기존 DB를 변경하지 않았습니다. DB 버전을 확인하세요.")


def owned(db, owner, table, key):
    if table not in {"projects", "records", "goals", "plans"}:
        raise ValueError(table)
    row = db.execute(f"SELECT * FROM {table} WHERE owner=? AND id=?", (owner, key)).fetchone()
    if not row:
        raise HTTPException(404, "이 작업 공간에서 해당 항목을 찾을 수 없습니다.")
    return row


def project(db, owner, key, revision=None):
    row = owned(db, owner, "projects", key)
    if revision is not None and row["revision"] != revision:
        raise HTTPException(409, "프로젝트가 변경됐습니다. 새로고침 후 근거를 다시 확인하세요.")
    fields = json.loads(row["data"])
    return Project(owner=owner, id=key, revision=row["revision"],
                   **{k: fields[k] for k in ("title", "role", "excerpt", "access")})


def to_record(p, row):
    claim = Claim.model_validate_json(row["claim"])
    evidence, = validate_evidence(p, Extraction(claims=[claim]))
    return Record(row["id"], p.scope, evidence, row["status"])


def confirmed(db, p):
    # 검토 완료된 원문은 이후 수정하지 않는다. 결과 증빙은 원문 인용과 분리한다.
    return [to_record(p, row) for row in db.execute(
        """SELECT * FROM records WHERE owner=? AND project_id=? AND revision=?
           AND status='confirmed' AND source!='result' ORDER BY rowid""", p.scope)]


def workspace(db, owner):
    def rows(table):
        return db.execute(f"SELECT * FROM {table} WHERE owner=? ORDER BY rowid", (owner,))

    projects = [dict(id=r["id"], revision=r["revision"], **json.loads(r["data"])) for r in rows("projects")]
    current = {p["id"]: project(db, owner, p["id"]) for p in projects}
    records, groups = [], {}
    for r in rows("records"):
        p = current[r["project_id"]]
        result = r["source"] == "result"
        if not result and p.revision != r["revision"]:
            continue
        e = None if result else to_record(p, r).evidence
        claim = json.loads(r["claim"])
        entry = dict(id=r["id"], project_id=p.id, revision=r["revision"], status=r["status"],
                     source=r["source"], claim=claim, original=json.loads(r["original"]),
                     start_cp=e.start_cp if e else None, flags=list(e.flags) if e else [],
                     personal=result or (r["status"] == "confirmed" and e.personal),
                     evidence_ids=[r["id"]])
        records.append(entry)
        if r["status"] != "rejected" and (entry["personal"] or claim["actor"] in ("self", "unknown")):
            name, category = canonical(claim["skill"])
            group = groups.setdefault(name.casefold(), dict(label=name, category=category, record_ids=[]))
            if group["category"] == "Other":
                group["category"] = claim["category"]
            group["record_ids"].append(r["id"])
    goals = [dict({k: r[k] for k in ("id", "project_id", "target", "context", "budget_min",
                                      "buffer_pct", "hold_reason", "snapshot")},
                  checks=json.loads(r["checks"]), stale=r["revision"] != current[r["project_id"]].revision)
             for r in rows("goals")]
    plans = [dict(id=r["id"], goal_id=r["goal_id"], status=r["status"],
                  activity=json.loads(r["activity"]), version=r["version"]) for r in rows("plans")]
    history = [dict(plan_id=r["plan_id"], record_id=r["record_id"], project_id=r["project_id"],
                    target=r["target"], submission=json.loads(r["submission"]), created_at=r["created_at"])
               for r in db.execute("""SELECT h.*, g.project_id, g.target FROM history h
                 JOIN plans p ON p.id=h.plan_id JOIN goals g ON p.goal_id=g.id
                 WHERE h.owner=? ORDER BY h.rowid""", (owner,))]
    calls = [dict(task=r["task"], elapsed_ms=r["elapsed_ms"], success=bool(r["success"])) for r in rows("calls")]
    return dict(projects=projects, records=records, goals=goals, plans=plans, skills=list(groups.values()),
                history=history, calls=calls)


if __name__ == "__main__":
    initialize()
    print("SQLite 준비 완료")
