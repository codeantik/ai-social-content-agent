import json
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.routes import content, facebook, linkedin, transcribe

client = TestClient(app, follow_redirects=False)


@pytest.mark.parametrize("provider", ["facebook", "linkedin"])
def test_cancelled_login_returns_to_the_app(provider):
    r = client.get(f"/auth/{provider}/callback?error=access_denied&error_description=User+cancelled")
    assert r.status_code == 307
    assert f"/auth/{provider}#error=" in r.headers["location"]


@pytest.mark.parametrize("module,provider", [(facebook, "facebook"), (linkedin, "linkedin")])
def test_token_is_returned_in_the_fragment(monkeypatch, module, provider):
    monkeypatch.setattr(module, "exchange_code_for_token", lambda *a: "TOKEN")
    if provider == "facebook":
        monkeypatch.setattr(module, "get_long_lived_token", lambda *a: "TOKEN")
        monkeypatch.setattr(module, "get_pages", lambda t: [])
    location = client.get(f"/auth/{provider}/callback?code=x").headers["location"]
    assert "#token=TOKEN" in location and "?" not in location


def test_transcribe_keeps_safari_extension(monkeypatch):
    seen = {}

    def create(model, file):
        seen["name"] = file[0]
        return SimpleNamespace(text=" hi ")
    fake = SimpleNamespace(audio=SimpleNamespace(transcriptions=SimpleNamespace(create=create)))
    monkeypatch.setattr(transcribe, "_get_client", lambda: fake)
    r = client.post("/transcribe", files={"audio": ("recording.mp4", b"x", "audio/mp4;codecs=mp4a.40.2")})
    assert r.json() == {"text": "hi"}
    assert seen["name"].endswith(".mp4")


def test_failed_edit_is_an_error(monkeypatch):
    def boom(*a):
        raise RuntimeError("no quota")
    monkeypatch.setattr(content, "apply_edit", boom)
    assert client.post("/content/edit", json={"content": "a", "instruction": "b"}).status_code == 502


def test_generate_streams_final_event(monkeypatch):
    from agent import nodes
    monkeypatch.setattr(nodes, "_main", lambda: SimpleNamespace(invoke=lambda m: SimpleNamespace(content="Post")))
    monkeypatch.setattr(content, "record_generation", lambda u: None)
    monkeypatch.setattr("rag.retriever._search", lambda *a: [])
    monkeypatch.setattr("rag.ingestion.ingest_conversation_turn", lambda **k: 0)
    monkeypatch.setattr("rag.ingestion.ingest_generated_content", lambda **k: 0)
    r = client.post("/content/generate", data={"brief": "b", "session_id": "s"})
    final = r.text.replace("\r\n", "\n").split("event: final\ndata: ")[1].split("\n")[0]
    assert json.loads(final)["content"] == "Post"
