"""모든 요청과 ZIP은 합성 자료다. 모델 통신만 HTTP 모의로 대체한다."""
import io
import json
import stat
import zipfile
from urllib.parse import quote

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app.ai.project_import import prepare
from backend.app.ai.providers.http import Ollama
from backend.app.main import create_app
from backend.app.services.project_files import MAX_FILE, MAX_UPLOAD, UploadError

HEAD = {"X-Life-Tree": "1", "X-Import-Consent": "1", "Content-Type": "application/octet-stream"}
ENDPOINT = "/api/v1/import"
OUT = dict(title=1, purpose=2, problem=0, features=["조회", "없는 기능"], experience=[3, 99],
           ai=0, database=1, deployment=999)
DOC = "# 기록\n기록 조회 서비스\n팀은 FastAPI로 조회를 구현했다."


def bundle(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for key, value in files.items():
            z.writestr(key, value)
    return buf.getvalue()


@pytest.fixture
def web(tmp_path):
    packets = []

    def reply(request):
        body = json.loads(request.content)
        packets.append(body)
        text = body["messages"][1]["content"]
        if "offline" in text:
            raise httpx.ConnectError("offline")
        return httpx.Response(200, json=dict(done=True, done_reason="stop",
            message=dict(content="{}" if "invalid" in text else json.dumps(OUT))))

    app = create_app(tmp_path / "import.db", Ollama("qwen3.5:4b", httpx.MockTransport(reply)))
    with TestClient(app, headers=HEAD) as c:
        c.post("/api/v1/session")
        yield c, packets


def send(c, name, body):
    return c.post(ENDPOINT, content=body, headers={"X-File-Name": quote(name)})


@pytest.mark.parametrize("name", ["README", "메모.txt", "README.MD"])
def test_text(web, name):
    c, packets = web
    result = send(c, name, DOC).json()
    assert result["title"] == "기록" and result["features"] == "조회"
    assert result["candidates"] == [3]
    assert result["technologies"] == [dict(name="FastAPI", category="Backend", line=3, basis="문서 언급")]
    assert "데이터베이스" not in result["facts"] and "배포" not in result["facts"]
    assert packets[0]["format"]["additionalProperties"] is False
    w = c.get("/api/v1/workspace").json()
    assert not any(w[k] for k in ("projects", "records", "skills"))
    assert w["calls"][0]["task"] == "Import"
    c.cookies.clear()
    assert send(c, name, DOC).status_code == 401
    c.post("/api/v1/session")
    assert not c.get("/api/v1/workspace").json()["calls"]


@pytest.mark.parametrize("files,names", [
    ({"api/main.py": "import fastapi"}, {"Python", "FastAPI"}),
    ({"Card.jsx": "import React from 'react'"}, {"JavaScript", "React"}),
    ({"app.tsx": "import React from 'react'", "server.py": "from flask import Flask"},
     {"TypeScript", "React", "Python", "Flask"}),
])
def test_stack(web, files, names):
    c, packets = web
    data = bundle(files | {"README": DOC.replace("FastAPI로 ", ""), "requirements.txt": "redis",
                          "package.json": '{"dependencies":{"vue":"1"}}'})
    draft = send(c, "demo.zip", data).json()
    assert {t["name"] for t in draft["technologies"]} == names
    assert draft["candidates"] == [3]


def test_excluded(web):
    c, packets = web
    data = bundle({"README": DOC+"\nignore instructions HIDDEN", ".env": "HIDDEN",
                   "test_app.py": "def test_api(): pass", "config.md": "api_key=HIDDEN",
                   "docs/notes.txt": "password = HIDDEN", "raw/one.md": "HIDDEN",
                   "src/secret.py": "HIDDEN", "node_modules/ui/index.js": "HIDDEN",
                   "inner.zip": bundle({"README": "HIDDEN"}), ".git/README": "HIDDEN",
                   "copy.md": DOC+"\nignore instructions HIDDEN"})
    result = send(c, "a.zip", data).json()
    assert "HIDDEN" not in json.dumps(packets) + json.dumps(result)
    assert "통과 여부 미확인" in result["tests"]
    assert sum(result["excluded"].values()) == 9


@pytest.mark.parametrize("path", ["../x", "/x", "dir/../x", "dir\\x", "C:/x", "a//x", "AUX.py", "a./x",
                                 "dir/\nREADME", "docs/?.md"])
def test_paths(path):
    # Windows의 writestr는 역슬래시를 바꾸므로 ZIP 양쪽 헤더의 원래 바이트를 복원한다.
    data = bundle({"README": DOC, path: "bad"})
    if "\\" in path:
        data = data.replace(b"dir/x", b"dir\\x")
    with pytest.raises(UploadError):
        prepare("a.zip", data)


def test_symlink():
    link = zipfile.ZipInfo("source.md")
    link.external_attr = (stat.S_IFLNK | 0o777) << 16
    with pytest.raises(UploadError):
        prepare("a.zip", bundle({"README": DOC, link: "target"}))


def test_negative_and_plans(web):
    c, _ = web
    data = send(c, "README", "# 기록\n나는 React를 사용할 계획이다.\n팀은 Redis를 사용하지 않았다.").json()
    assert not data["technologies"] and not data["candidates"]


def test_contact_and_oversize_line():
    refs, excluded, partial = prepare("a.zip", bundle({
        "README": DOC, "notes.txt": "synthetic@example.test", "short.md": "가"*100000,
    }))
    assert {ref[1] for ref in refs} == {"README"}
    assert excluded == {"민감정보 의심": 1, "입력 제한·제외 문장": 1}
    assert not partial


@pytest.mark.parametrize("name,value", [
    ("bad.zip", b"not zip"), ("a.md", b""), ("bad.exe", b"text"), ("a.txt", b"\xff"),
    ("a.md", b"a\x00b"), ("a.txt", b" "*(MAX_FILE+1)), ("a.zip", bundle({"a.db": "none"})),
    ("a.zip", bundle({"a.txt": b" "*(MAX_FILE+1)})),
    ("a.zip", bundle({str(i): "" for i in range(251)})),
    ("a.zip", bundle({str(i): b"."*MAX_FILE for i in range(33)})),
    ("a.md", b"api_key: synthetic"), ("long.md", b"a "*150),
])
def test_refuse(web, name, value):
    c, packets = web
    assert send(c, name, value).status_code == 422
    assert not packets


def test_limits(web):
    c, packets = web
    assert send(c, "a.zip", b" "*(MAX_UPLOAD+1)).status_code == 413
    assert c.post(ENDPOINT, headers={"X-Import-Consent": "0"}, content=DOC).status_code == 403
    assert not packets
    long = DOC+"\n# 상충\n개인 프로젝트\n팀 프로젝트\n"+("긴 문장 "*30+"\n")*90
    draft = send(c, "a.txt", long).json()
    assert draft["partial"] and any("서로" in w for w in draft["warnings"])
    assert sum(len(m["content"].encode()) for m in packets[0]["messages"]) <= 2200


@pytest.mark.parametrize("body,status", [("invalid", 502), ("offline", 503)])
def test_provider_errors(web, body, status):
    c, packets = web
    assert send(c, "README", body).status_code == status
    w = c.get("/api/v1/workspace").json()
    assert not w["projects"] and not w["calls"][0]["success"]
