"""브라우저 회귀 검사 전용. 합성 작업 공간과 로컬 추론 또는 결정적 모형만 사용한다."""
import json
import logging
import sys
import threading
from pathlib import Path

import httpx
import uvicorn

from backend.app.ai.providers.mock import Mock, propose
from backend.app.database import connect
from backend.app.main import LOCAL_MODEL, Ollama, create_app


class Cases(Mock):
    def request(self, task, data, structured=True):
        if task == "Import":
            self.usage = {}
            return json.dumps(dict(title=1, purpose=2, problem=0, features=[], experience=[],
                                   ai=0, database=0, deployment=0))
        if task == "Proposal":
            result = propose(data)
            for a, minutes in zip(result["activities"], (20, 40)):
                a["base_min"] = minutes
            if data["target"] == "부분":
                result["activities"][1]["risk"] = "존재하지 않는 src/example.js를 수정"
            if data["target"] == "보류":
                result = dict(activities=[], hold_reason="추가 정보 필요")
            if data["target"] in ("단일", "비용"):
                result["activities"] = result["activities"][:1]
                if data["target"] == "비용":
                    result["activities"][0]["cost"] = "unknown"
            return json.dumps(result, ensure_ascii=False)
        return super().request(task, data, structured)


class Trace:
    def __init__(self, provider, path):
        self.provider = provider
        self.model = provider.model
        self.path = path

    def request(self, task, data, structured=True):
        if task == "Proposal":
            # 첫 ID로 범위를 찾고, 같은 이름의 프로젝트까지 전부 합쳐지지 않도록 한다.
            with connect(self.path) as db:
                refs = db.execute("""SELECT r.id, r.source FROM records r JOIN projects p
                    ON r.project_id=p.id AND r.owner=p.owner AND r.revision=p.revision
                    JOIN records first ON first.owner=p.owner AND first.project_id=p.id
                    AND first.revision=p.revision
                    WHERE first.id=? AND json_extract(p.data, '$.title')=? AND r.status='confirmed'
                    ORDER BY r.rowid""", (data["record_ids"][0], data["title"])).fetchall()
            originals = [r["id"] for r in refs if r["source"] != "result"]
            focus = data.get("focus_record_id")
            if focus:
                assert focus in originals
                originals.remove(focus)
                originals.insert(0, focus)
            assert data["record_ids"] == originals[:6]
            assert [r["id"] for r in data["records"]] == originals[:6]
            print("Proposal", "focused", bool(focus), "originals", len(originals), "results excluded",
                  len(refs) - len(originals), flush=True)
        raw = self.provider.request(task, data, structured)
        self.usage = self.provider.usage
        return raw


def offline(request):
    raise httpx.ConnectError("test offline")


if __name__ == "__main__":
    db_path, mode = Path(sys.argv[1]), sys.argv[2]
    assert db_path.parent.name.startswith("lst-browser-") and db_path.name == "synthetic.sqlite3"
    assert mode in ("offline", "mock", "real")
    logger = logging.getLogger("backend.app.ai.recommendation")
    logger.setLevel(logging.INFO)
    logger.addHandler(logging.StreamHandler(sys.stdout))
    logger.propagate = False
    provider = Cases() if mode == "mock" else Ollama(
        LOCAL_MODEL, httpx.MockTransport(offline) if mode == "offline" else None)
    app = create_app(db_path, Trace(provider, db_path))
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=18431,
                                          access_log=False, log_level="warning"))

    def shutdown():
        sys.stdin.read()
        server.should_exit = True

    threading.Thread(target=shutdown, daemon=True).start()
    server.run()
