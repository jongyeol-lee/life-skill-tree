"""브라우저와 별도로 임시 SQLite + 명시적 Mock/HTTP 모의로 API 경계를 검증한다."""
import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app.ai.providers.http import Ollama
from backend.app.ai.providers.mock import Mock
from backend.app.database import connect
from backend.app.main import create_app

API = "/api/v1"
HEADERS = {"X-Life-Tree": "1"}
PROJECT = dict(title="독서", role="개발", access="allowed", excerpt="나는 FastAPI로 독서 조회 기능을 구현했다.")
AI = dict(provider="local", consent=True)
RESULT = dict(version=1, summary="합성 검사", actual_min=30, self_checked=True,
              proofs=[dict(criterion_index=0, artifact="합성 예제", command="pytest", expected="[]",
                           observed="[]", passed=True)])


def request(c, path, data=None, method="POST", status=200):
    r = c.request(method, API+path, json=data)
    assert r.status_code == status, (path, r.text)
    return r.json()


def state(c):
    return request(c, "/workspace", method="GET")


@pytest.fixture
def web(tmp_path):
    path, model = tmp_path / "web.db", Mock()
    with TestClient(create_app(path, model), headers=HEADERS) as c:
        request(c, "/session")
        yield c, path, model


def analyze(c, **fields):
    p = request(c, "/projects", PROJECT | fields)
    rows = request(c, f"/projects/{p['id']}/analysis", dict(**AI, revision=1))["records"]
    return p, rows


def confirm(c, row, status=200):
    return request(c, "/records/"+row["id"], dict(revision=1, claim=row["claim"], decision="confirm"),
                   "PATCH", status)


def generate(c, p):
    g = request(c, "/goals", dict(project_id=p["id"], target="pytest", budget_min=120))
    return request(c, "/plans", dict(**AI, goal_id=g["id"]))


def flow(c):
    p, rows = analyze(c)
    confirm(c, rows[0])
    out = generate(c, p)
    checks = [dict(plan_id=a["id"], version=1, goal_fit=True, requirements_met=True) for a in out["plans"]]
    compare = dict(goal_id=out["goal"]["id"], budget_min=75, buffer_pct=25, checks=checks)
    return p, compare, "/plans/"+checks[0]["plan_id"]


def active(c):
    p, data, path = flow(c)
    snapshot = request(c, "/compare", data)["snapshot"]
    request(c, path+"/select", dict(version=1, snapshot=snapshot))
    return p, path+"/results"


def test_persistence_isolation(web):
    c, path, model = web
    p, result = active(c)
    request(c, result, RESULT)
    request(c, result, RESULT, status=409)
    with TestClient(create_app(path, model), headers=HEADERS) as other:
        request(other, "/session")
        assert not state(other)["projects"]
        request(other, result, RESULT, status=404)
        request(other, f"/projects/{p['id']}/analysis", dict(**AI, revision=1), status=404)
        confirm(other, state(c)["records"][0], 404)
        other.cookies.clear()
        other.cookies.update(c.cookies)
        assert request(other, "/session")["returning"]
        assert len(state(other)["history"]) == 1
        assert state(other)["skills"][-1]["label"] == "pytest"
    with connect(path) as db:
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
        assert db.execute("PRAGMA foreign_keys").fetchone()[0] == 1


def test_merge_and_team(web):
    c, _, model = web
    for name in ("A", "B"):
        p, rows = analyze(c, title=name, excerpt="팀은 AWS에 배포했다. " + PROJECT["excerpt"])
        confirm(c, rows[0], 422)
        assert not generate(c, p)["plans"]
        confirm(c, rows[1])
    assert [len(s["record_ids"]) for s in state(c)["skills"]] == [2]
    assert len(model.calls) == 2


def test_correct_and_revalidate(web):
    c, *_ = web
    p, rows = analyze(c)
    row = rows[0]
    row["claim"]["quote"] = "다른 문장"
    confirm(c, row, 422)
    row["claim"].update(quote=PROJECT["excerpt"], action="조회 기능을 구현했다.")
    saved = confirm(c, row)
    assert saved["original"] != saved["claim"] and saved["personal"]
    confirm(c, row, 409)


def test_budget_snapshot(web):
    c, _, model = web
    _, data, path = flow(c)
    first = request(c, "/compare", data)
    assert first["options"][0]["total_min"] == 75 and not first["options"][0]["reasons"]
    data["budget_min"] = 74
    assert request(c, "/compare", data)["options"][0]["reasons"] == ["time"]
    request(c, path+"/select", dict(version=1, snapshot=first["snapshot"]), status=409)
    data["checks"][0].update(requirements_met=False, duplicate=True)
    assert set(request(c, "/compare", data)["options"][0]["reasons"]) == {"duplicate", "time", "prerequisite"}
    assert len(model.calls) == 2


def test_stale(web):
    c, *_ = web
    p, result = active(c)
    request(c, "/projects/"+p["id"], dict(**PROJECT, revision=1) | {"access": "blocked"}, "PATCH")
    request(c, result, RESULT, status=409)
    assert not state(c)["skills"]
    assert not generate(c, p)["plans"]


@pytest.mark.parametrize("change", [dict(proofs=[]), dict(self_checked=False), dict(actual_min=0)])
def test_no_partial(web, change):
    c, *_ = web
    _, result = active(c)
    request(c, result, RESULT | change, status=422)
    assert not state(c)["history"] and len(state(c)["records"]) == 1


def test_double_submit(web):
    c, *_ = web
    _, url = active(c)
    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(lambda _: c.post(API+url, json=RESULT).status_code, range(2))) == [200, 409]
    _, url = active(c)
    request(c, url, RESULT, status=409)
    assert len(state(c)["history"]) == 1 and len(state(c)["records"]) == 3


@pytest.mark.parametrize("fault,status", [("timeout", 504), ("connection", 503), ("schema", 502)])
def test_fault(tmp_path, fault, status):
    def handler(request):
        if fault == "timeout":
            raise httpx.ReadTimeout("private")
        if fault == "connection":
            raise httpx.ConnectError("private")
        return httpx.Response(200, json=dict(done=True, done_reason="stop", message=dict(content="{}")))

    with TestClient(create_app(tmp_path/"fault.db", Ollama("qwen3.5:4b", httpx.MockTransport(handler))),
                    headers=HEADERS) as c:
        request(c, "/session")
        p = request(c, "/projects", PROJECT)
        out = request(c, f"/projects/{p['id']}/analysis", dict(**AI, revision=1), status=status)
        assert "private" not in str(out) and not state(c)["records"]


def test_fake_reference(web):
    c, _, model = web
    p, rows = analyze(c)
    confirm(c, rows[0])
    original = model.request

    def fake(*args):
        obj = json.loads(original(*args))
        for a in obj["activities"]:
            a["record_ids"] = ["unknown"]
        return json.dumps(obj)

    model.request = fake
    assert not generate(c, p)["plans"]


def test_security(web):
    c, *_ = web
    assert c.post(API+"/projects", json=PROJECT, headers={"origin":"https://example.org"}).status_code == 403
    request(c, "/projects", PROJECT | {"owner": "unknown"}, status=422)
    request(c, "/session", method="DELETE")
    request(c, "/workspace", method="GET", status=401)


def test_proposal_enum_is_per_request():
    from backend.app.schemas.models import SCHEMAS

    schema = SCHEMAS["Proposal"]
    model = Ollama("qwen3.5:4b")
    for key in ("r1", "r2"):
        _, _, body = model.build("", json.dumps({"record_ids": [key]}), schema, "Proposal")
        fields = body["format"]["properties"]["activities"]["items"]["properties"]
        assert fields["record_ids"]["items"]["enum"] == [key]
    assert "enum" not in schema["properties"]["activities"]["items"]["properties"]["record_ids"]["items"]


def test_version_change_keeps_completed_proofs(web):
    c, *_ = web
    p, result = active(c)
    request(c, result, RESULT)
    patch = dict(**PROJECT, revision=1) | {"excerpt": "나는 Python으로 조회를 구현했다."}
    request(c, "/projects/"+p["id"], patch, "PATCH")
    request(c, "/projects/"+p["id"], patch, "PATCH", 409)
    data = state(c)
    assert data["goals"][0]["stale"] and len(data["history"]) == 1
    assert data["history"][0]["submission"] == RESULT
    assert [s["label"] for s in data["skills"]] == ["pytest"]


def test_no_consent_or_invalid_source(web):
    c, _, model = web
    p = request(c, "/projects", PROJECT)
    path = f"/projects/{p['id']}/analysis"
    request(c, path, dict(provider="local", consent=False, revision=1), status=403)
    assert not model.calls
    model.request = lambda *_: json.dumps({"claims": [dict(skill="AWS", category="DevOps",
        actor="self", kind="apply", action="배포했다", quote="나는 AWS에 배포했다.", question=None)]})
    request(c, path, dict(**AI, revision=1), status=422)
    assert not state(c)["records"]


def test_session_and_tree_contract(web):
    c, path, _ = web
    with TestClient(create_app(path, Mock()), headers=HEADERS) as browser:
        cookie = browser.post(API+"/session").headers["set-cookie"].lower()
        assert "httponly" in cookie and "samesite=strict" in cookie
        assert browser.post(API+"/session", headers={"x-life-tree":""}).status_code == 403
    _, result = active(c)
    tree = request(c, "/tree", method="GET")
    assert {n["state"] for n in tree["nodes"]} == {"project", "confirmed", "planned"}
    request(c, result, RESULT)
    tree = request(c, "/tree", method="GET")
    assert {n["state"] for n in tree["nodes"]} == {"project", "confirmed", "recorded"}
    assert {e["relation"] for e in tree["edges"]} == {"uses", "documents"}
