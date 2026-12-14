import json

import httpx
import pytest

from backend.app.ai.extraction import extract_experiences
from backend.app.ai.providers.http import ModelError, Ollama, OpenAI
from backend.app.ai.providers.mock import Mock
from backend.cli import demo


def provider(handler, **overrides):
    return OpenAI(**({"key":"fixture", "limit":1, "allow":True,
                      "transport":httpx.MockTransport(handler)} | overrides))


@pytest.mark.parametrize("change,error", [
    ({"key":""}, "missing_key"), ({"allow":False}, "external_disabled"),
    ({"limit":0}, "cost_limit"), ({"limit":float("nan")}, "cost_limit"),
    ({"model":"unknown"}, "single_smoke_only"),
])
def test_gate(change,error):
    m = provider(lambda req: pytest.fail("network"), **change)
    with pytest.raises(ModelError, match=error):
        extract_experiences(m,demo())
    assert not m.calls


@pytest.mark.parametrize("status,data,error", [
    (429, {}, "rate_limit"), (500, {}, "http_500"), (200, {}, "response_format"),
    (200, {"status":"incomplete"}, "incomplete"),
    (200, {"status":"completed","output":[{"type":"message","content":[{"type":"refusal"}]}]}, "refusal"),
    (200, {"status":"completed","output":[]}, "incomplete"),
    (0, httpx.ConnectError("test"), "connection"), (0, httpx.ReadTimeout("test"), "timeout"),
])
def test_error(status,data,error):
    def handler(req):
        if status == 0:
            raise data
        return httpx.Response(status,json=data)
    m = provider(handler)
    with pytest.raises(ModelError, match=error):
        extract_experiences(m,demo())
    assert len(m.calls) == 1


@pytest.mark.parametrize("local", [True,False])
def test_response(local):
    def handler(req):
        body = json.loads(req.content)
        raw = Mock().request("Extraction", {"excerpt":demo().excerpt})
        if local:
            assert req.url.host == "127.0.0.1" and body["format"]["additionalProperties"] is False
            return httpx.Response(200,json={"done":True,"done_reason":"stop","message":{"content":raw}})
        assert body["text"]["format"]["strict"] and not body["store"]
        return httpx.Response(200,json={"status":"completed","usage":{"input_tokens":10,"output_tokens":5},
                        "output":[{"type":"message","content":[{"type":"output_text","text":raw}]}]})
    m = Ollama("qwen3.5:4b",httpx.MockTransport(handler)) if local else provider(handler)
    assert extract_experiences(m,demo())[0].personal
    if not local:
        with pytest.raises(ModelError,match="single_smoke_only"):
            extract_experiences(m,demo())


def test_quote_candidates_are_isolated_to_structured_requests():
    from backend.app.schemas.models import SCHEMAS
    requests = []

    def capture(request):
        requests.append(json.loads(request.content))
        return httpx.Response(200, json={"done": True, "done_reason": "stop",
                                       "message": {"content": '{"claims":[]}'}})

    m = Ollama("qwen3.5:4b", httpx.MockTransport(capture))
    for excerpt, structured in [("나는 Go로 만들었다. 팀은 배포했다.", True),
                                ("다른 원문.", True), ("가" * 301, True), ("자유문.", False)]:
        m.request("Extraction", {"excerpt": excerpt}, structured)

    def quote(schema):
        return schema["properties"]["claims"]["items"]["properties"]["quote"]

    assert quote(requests[0]["format"])["enum"] == ["나는 Go로 만들었다.", "팀은 배포했다."]
    assert quote(requests[1]["format"])["enum"] == ["다른 원문."]
    assert "enum" not in quote(requests[2]["format"])
    assert "format" not in requests[3]
    assert "enum" not in quote(SCHEMAS["Extraction"])


def test_no_partial():
    m = Mock()
    m.request = lambda *a: '{"claims":['
    with pytest.raises(ValueError):
        extract_experiences(m,demo())
