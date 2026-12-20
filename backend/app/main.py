"""로컬 전용 웹 API. 모델 대기 중에는 SQLite 쓰기 잠금을 보유하지 않는다."""
import json
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from hashlib import sha256
from threading import Lock
from urllib.parse import unquote

import httpx
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from jsonschema import ValidationError as SchemaError
from starlette.concurrency import run_in_threadpool

from .ai.extraction import extract_experiences
from .ai.project_import import prepare, summarize
from .schemas.imports import Draft
from .services.project_files import MAX_UPLOAD, UploadError
from .ai.providers.http import ModelError, Ollama
from .ai.recommendation import generate_growth_activities, allowed_records
from .config import LOCAL_MODEL
from .database import DEFAULT_DB, confirmed, connect, initialize, owned, project, to_record, uid, workspace
from .schemas import web
from .schemas.models import Extraction
from .schemas.web import Analyze, Compare, Edit, Generate, GoalInput, ProjectInput, Review, Select
from .services import web_plans
from .services.evidence_validator import validate_evidence
from .services.result_validator import Submit
from .services.skill_manager import Skills

TTL = 180 * 86400
COOKIE = "lst_sid"
ORIGINS = {"http://127.0.0.1:5173", "http://127.0.0.1:8000"}


def error(status, message):
    return JSONResponse(dict(code=f"HTTP_{status}", message=message, request_id=uid()), status_code=status)


def digest(token):
    return sha256(token.encode()).hexdigest()


def create_app(path=DEFAULT_DB, provider=None):
    @asynccontextmanager
    async def lifespan(app):
        initialize(path)
        yield

    app = FastAPI(title="Life Skill Tree", version="0.3.0", lifespan=lifespan, docs_url=None, redoc_url=None)
    api = APIRouter(prefix="/api/v1")
    model = provider or Ollama(LOCAL_MODEL)
    gpu = Lock()

    @app.middleware("http")
    async def guard(request, call_next):
        headers = request.headers
        if headers.get("host") not in {"127.0.0.1:8000", "testserver"}:
            return error(403, "로컬 서버 주소를 확인하세요.")
        if request.method != "GET" and (headers.get("x-life-tree") != "1" or
                headers.get("origin", "http://127.0.0.1:8000") not in ORIGINS or
                headers.get("sec-fetch-site") == "cross-site"):
            return error(403, "같은 서비스 화면에서 요청하세요.")
        limit = MAX_UPLOAD if request.url.path == "/api/v1/import" else 100000
        if int(headers.get("content-length", 0)) > limit or headers.get("transfer-encoding"):
            return error(413, "입력 분량을 줄여 주세요.")
        try:
            response = await call_next(request)
        except Exception:
            return error(500, "처리하지 못했습니다. 저장 상태를 확인한 뒤 다시 시도하세요.")
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(HTTPException)
    async def http_error(request, exc):
        return error(exc.status_code, exc.detail)

    @app.exception_handler(RequestValidationError)
    async def validation(request, exc):
        return error(422, "입력 형식과 필수 항목, 글자 수, 시간 범위를 확인하세요.")

    @app.exception_handler(sqlite3.IntegrityError)
    async def duplicate(request, exc):
        return error(409, "이미 저장된 활동 또는 증빙입니다.")

    @app.exception_handler(ValueError)
    async def invalid(request, exc):
        return error(422, "원문과 주체, 유형, 근거 및 버전을 다시 확인하세요.")

    def find_user(request, db):
        token = request.cookies.get(COOKIE, "")
        return db.execute("SELECT id FROM users WHERE token_hash=? AND expires>?",
                          (digest(token), int(time.time()))).fetchone()

    def user(request: Request):
        with connect(path) as db:
            row = find_user(request, db)
            if not row:
                raise HTTPException(401, "세션이 만료되었습니다. 새로고침하세요.")
            return row[0]

    def infer(owner, task, fn):
        if not gpu.acquire(blocking=False):
            raise HTTPException(429, "다른 분석이 진행 중입니다. 잠시 후 다시 시도하세요.")
        start, ok = time.perf_counter(), False
        try:
            result = fn()
            ok = True
            return result
        except ModelError as exc:
            if str(exc) == "timeout":
                raise HTTPException(504, "모델 응답 시간이 초과됐습니다. 입력을 줄여 다시 시도하세요.")
            if str(exc) in ("incomplete", "response_format"):
                raise HTTPException(502, "모델 응답이 불완전합니다. 입력을 줄여 다시 시도하세요.")
            raise HTTPException(503, "Ollama 연결과 모델 설치 상태를 확인한 뒤 다시 시도하세요.")
        except (SchemaError, ValueError):
            raise HTTPException(502, "AI 응답 형식이 올바르지 않습니다. 다시 시도하세요.")
        finally:
            elapsed = round((time.perf_counter() - start) * 1000)
            gpu.release()
            with connect(path, True) as db:
                db.execute("INSERT INTO calls VALUES(?,?,?,?)", (owner, task, elapsed, ok))

    @api.get("/health")
    def health():
        try:
            response = httpx.get("http://127.0.0.1:11434/api/tags", timeout=2, trust_env=False)
            ready = response.is_success and any(m["name"] == model.model for m in response.json()["models"])
        except (httpx.HTTPError, KeyError, TypeError, ValueError):
            ready = False
        return dict(status="ok" if ready else "degraded", ai_ready=ready, model=model.model)

    @api.post("/session")
    def session(request: Request, response: Response):
        with connect(path, True) as db:
            row = find_user(request, db)
            if not row:
                token = secrets.token_urlsafe(32)
                db.execute("INSERT INTO users VALUES(?,?,?)", (uid(), digest(token), int(time.time())+TTL))
                response.set_cookie(COOKIE, token, max_age=TTL, httponly=True, samesite="strict", path="/api/v1")
        return {"returning": bool(row)}

    @api.delete("/session")
    def logout(response: Response, owner=Depends(user)):
        with connect(path, True) as db:
            db.execute("UPDATE users SET token_hash=NULL, expires=0 WHERE id=?", (owner,))
        response.delete_cookie(COOKIE, path="/api/v1")
        return {"closed": True}

    @api.get("/me")
    def profile(owner=Depends(user)):
        return {"alias": "나", "target_role": ""}

    @api.get("/workspace", response_model=web.Workspace)
    def state(owner=Depends(user)):
        with connect(path) as db:
            return workspace(db, owner)

    @api.post("/import", response_model=Draft)
    async def draft(request: Request, owner=Depends(user)):
        if request.headers.get("x-import-consent") != "1":
            raise HTTPException(403, "자료 활용 권한과 로컬 분석 동의를 확인하세요.")
        if request.headers.get("content-type") != "application/octet-stream":
            raise HTTPException(415, "파일 한 개를 선택하세요.")
        name = unquote(request.headers.get("x-file-name", ""))
        blob = bytearray()
        async for chunk in request.stream():
            if len(blob) + len(chunk) > MAX_UPLOAD:
                raise HTTPException(413, "5 MiB 이하의 자료만 지원합니다.")
            blob.extend(chunk)
        try:
            prepared = await run_in_threadpool(prepare, name, bytes(blob))
        except UploadError as exc:
            raise HTTPException(422, str(exc)) from None
        return await run_in_threadpool(infer, owner, "Import", lambda: summarize(model, *prepared))

    @api.get("/projects", response_model=dict[str, list[web.ProjectView]])
    def projects(owner=Depends(user)):
        return {"projects": state(owner)["projects"]}

    @api.post("/projects", response_model=web.ProjectView)
    def register(data: ProjectInput, owner=Depends(user)):
        key = uid()
        with connect(path, True) as db:
            db.execute("INSERT INTO projects VALUES(?,?,1,?)", (key, owner, data.model_dump_json()))
        return dict(id=key, revision=1, **data.model_dump())

    @api.patch("/projects/{id}", response_model=web.ProjectView)
    def edit(id: str, data: Edit, owner=Depends(user)):
        fields = data.model_dump(exclude={"revision"})
        with connect(path, True) as db:
            project(db, owner, id, data.revision)
            db.execute("UPDATE projects SET data=?,revision=revision+1 WHERE owner=? AND id=?",
                       (json.dumps(fields), owner, id))
            db.execute("""UPDATE plans SET status='stale' WHERE goal_id IN
                        (SELECT id FROM goals WHERE owner=? AND project_id=?) AND status!='recorded'""",
                       (owner, id))
        return dict(id=id, revision=data.revision+1, **fields)

    @api.post("/projects/{id}/analysis", response_model=dict[str, list[web.Entry]])
    def analysis(id: str, data: Analyze, owner=Depends(user)):
        with connect(path) as db:
            p = project(db, owner, id, data.revision)
        if p.access != "allowed" or not data.consent:
            raise HTTPException(403, "프로젝트 사용 권한과 분석 동의를 확인하세요.")
        if data.provider == "manual":
            items = validate_evidence(p, Extraction(claims=data.manual))
        else:
            items = infer(owner, "Extraction", lambda: extract_experiences(model, p))
        candidates = Skills().register(p, items)
        if not candidates:
            raise HTTPException(422, "유효한 인용이 없습니다. 직접 한 일을 한 문장씩 입력하세요.")
        source = "manual" if data.provider == "manual" else "model"
        with connect(path, True) as db:
            project(db, owner, id, data.revision)
            for candidate in candidates:
                claim = candidate.evidence.claim.model_dump_json()
                db.execute("""INSERT INTO records VALUES(?,?,?,?,?,?,?,'pending')
                           ON CONFLICT(owner,project_id,revision,source,original) DO NOTHING""",
                           (uid(), *p.scope, claim, claim, source))
            return {"records": [r for r in workspace(db, owner)["records"] if r["project_id"] == id]}

    @api.patch("/records/{id}", response_model=web.Entry)
    def review(id: str, data: Review, owner=Depends(user)):
        with connect(path, True) as db:
            row = owned(db, owner, "records", id)
            p = project(db, owner, row["project_id"], data.revision)
            if row["status"] != "pending" or row["revision"] != p.revision or p.access != "allowed":
                raise HTTPException(409, "이미 검토했거나 변경된 기록입니다.")
            skills = Skills()
            skills.records[id] = to_record(p, row)
            corrected = data.claim if data.decision == "confirm" else None
            record = skills.review(p, id, data.decision, corrected)
            if corrected and (not record.usable(p) or any(
                    old.evidence.claim.skill.casefold() == corrected.skill.casefold() and
                    old.evidence.claim.quote == corrected.quote for old in confirmed(db, p))):
                raise HTTPException(422, "원문과 일치하는 본인 경험만 한 번 확인할 수 있습니다.")
            db.execute("UPDATE records SET claim=?,status=? WHERE id=? AND owner=?",
                       (record.evidence.claim.model_dump_json(), record.status, id, owner))
            return next(r for r in workspace(db, owner)["records"] if r["id"] == id)

    @api.get("/skills", response_model=dict[str, list[web.Entry]])
    def skills(owner=Depends(user)):
        return {"records": state(owner)["records"]}

    @api.get("/tree")
    def tree(owner=Depends(user)):
        data = state(owner)
        nodes = [dict(id=p["id"], label=p["title"], state="project") for p in data["projects"]]
        edges = []
        for r in data["records"]:
            if r["status"] == "rejected" or r["claim"]["actor"] in ("team", "other"):
                continue
            result = r["source"] == "result"
            nodes.append(dict(id=r["id"], label=r["claim"]["skill"], state="recorded" if result else r["status"]))
            edges.append(dict(source=r["project_id"], target=r["id"], relation="documents" if result else "uses"))
        for g in data["goals"]:
            statuses = {p["status"] for p in data["plans"] if p["goal_id"] == g["id"]}
            if not g["stale"] and "recorded" not in statuses:
                nodes.append(dict(id=g["id"], label=g["target"], state="planned" if "active" in statuses else "goal"))
                edges.append(dict(source=g["project_id"], target=g["id"], relation="targets"))
        return dict(nodes=nodes, edges=edges)

    @api.post("/goals")
    def goal(data: GoalInput, owner=Depends(user)):
        key = uid()
        with connect(path, True) as db:
            p = project(db, owner, data.project_id)
            db.execute("""INSERT INTO goals(id,owner,project_id,revision,target,context,budget_min,buffer_pct)
                        VALUES(?,?,?,?,?,?,?,?)""", (key, *p.scope, data.target, data.context,
                                                     data.budget_min, data.buffer_pct))
        return dict(id=key, **data.model_dump())

    @api.get("/plans", response_model=web.PlanList)
    def plans(goal_id: str | None = None, owner=Depends(user)):
        data = state(owner)
        g = next((g for g in reversed(data["goals"]) if not goal_id or g["id"] == goal_id), None)
        if goal_id and not g:
            raise HTTPException(404, "목표를 찾을 수 없습니다.")
        return dict(goal=g, plans=[p for p in data["plans"] if g and p["goal_id"] == g["id"]],
                    hold_reason=g["hold_reason"] if g else None)

    @api.post("/plans", response_model=web.PlanList)
    def recommend(data: Generate, owner=Depends(user)):
        if not data.consent:
            raise HTTPException(403, "로컬 AI 추천 동의가 필요합니다.")
        gid = data.goal_id
        with connect(path) as db:
            row, p, g, records = web_plans.context(db, owner, gid)
            if db.execute("SELECT 1 FROM plans WHERE goal_id=?", (gid,)).fetchone():
                raise HTTPException(409, "이미 생성된 추천입니다. 저장된 후보를 확인하세요.")

        allowed = allowed_records(p, records)
        if data.focus_record_id is not None and data.focus_record_id not in allowed:
            raise HTTPException(422, "선택한 원문 경험이 유효하지 않습니다. 근거를 다시 선택하세요.")

        def generate():
            return generate_growth_activities(model, p, g, records, context=row["context"],
                                              focus_record_id=data.focus_record_id)

        result = infer(owner, "Proposal", generate) if allowed else generate()
        with connect(path, True) as db:
            project(db, owner, p.id, p.revision)
            if db.execute("SELECT 1 FROM plans WHERE goal_id=?", (gid,)).fetchone():
                raise HTTPException(409, "이미 생성된 추천입니다.")
            db.execute("UPDATE goals SET hold_reason=? WHERE owner=? AND id=?", (result.hold_reason, owner, gid))
            for a in result.activities:
                db.execute("INSERT INTO plans VALUES(?,?,?,?,'draft',1)", (uid(), owner, gid, a.model_dump_json()))
        return plans(gid, owner)

    @api.post("/compare", response_model=web.Comparison)
    def compare(data: Compare, owner=Depends(user)):
        with connect(path, True) as db:
            return web_plans.recalculate(db, owner, data)

    @api.post("/plans/{id}/select", response_model=web.PlanView)
    def select(id: str, data: Select, owner=Depends(user)):
        with connect(path, True) as db:
            return web_plans.select(db, owner, id, data)

    @api.post("/plans/{id}/results", response_model=web.Receipt)
    def results(id: str, data: Submit, owner=Depends(user)):
        with connect(path, True) as db:
            return web_plans.submit(db, owner, id, data)

    app.include_router(api)
    return app


app = create_app()
