import json
import sqlite3

import pytest
from jsonschema import Draft202012Validator

from backend.app.ai.providers.mock import Mock
from backend.app.schemas.models import CONTRACTS, SCHEMAS
from eval.metrics import extraction_metrics, ratio, rubric
from eval.run_evaluation import run


class Capture(Mock):
    def __init__(self):
        super().__init__()
        self.payloads = []

    def request(self, task, data, structured=True):
        self.payloads.append(data)
        return super().request(task, data, structured)


def test_experiment():
    provider = Capture()
    report, rows = run(provider)
    assert report["blocked"] == ["C05"] and report["overall"]["calls"] == 25
    assert report["EB"]["calls"] == 0 and report["E0"]["f1"] is None
    assert len([r for r in rows if r.get("reused") == "EA"]) == 5
    for i in range(0,25,5):
        e0, ea, r0, ra, rb = provider.payloads[i:i+5]
        assert e0 == ea and set(ea) == {"role","excerpt"}
        assert set(r0) == {"target","record_ids"}
        assert ra["record_ids"] == rb["record_ids"] == r0["record_ids"]
        assert "budget_min" not in ra and "budget_min" in rb
    text = json.dumps(provider.payloads,ensure_ascii=False)
    for banned in ("gold","proof_example","required_anchor","hold_condition","배달 경로","SQLite"):
        assert banned not in text


def test_failed_structured_response_counts_as_missing():
    class Broken(Mock):
        def request(self, task, data, structured=True):
            raw = super().request(task, data, structured)
            return "{}" if task == "Extraction" and structured else raw

    report, _ = run(Broken())
    assert report["EA"]["errors"] == 5
    assert report["EA"]["recall"] == report["EB"]["recall"] == 0
    assert report["EA"]["precision"] is None
    assert report["E0"]["recall"] is None


def test_denominators_and_rubric():
    assert ratio(0,0) is None
    assert extraction_metrics([])["quote"] is None
    assert rubric([2,2,2,1,1]) == (8,True)
    assert not rubric([1,2,2,2,2])[1] and not rubric([2]*5,True)[1]
    with pytest.raises(ValueError):
        rubric([3]*5)


def test_contracts():
    for schema in SCHEMAS.values():
        Draft202012Validator.check_schema(schema)
    with sqlite3.connect(":memory:") as db:
        db.executescript((CONTRACTS / "schema.sql").read_text("utf-8"))
        assert not db.execute("PRAGMA foreign_key_check").fetchall()
