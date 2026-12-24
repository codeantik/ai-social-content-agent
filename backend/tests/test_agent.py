import io
from types import SimpleNamespace

import httpx
import pytest
from langchain_core.embeddings import Embeddings
from PIL import Image

from agent import chat, facebook, linkedin, nodes
from agent.state import AgentState
from rag import retriever, vector_store
from scraper import scraper


def _mock_http(monkeypatch, module, handler):
    real = httpx.Client
    monkeypatch.setattr(
        module.httpx, "Client",
        lambda **kw: real(transport=httpx.MockTransport(handler), **kw),
    )


# ---- text ----

def test_strip_markdown_keeps_urls_hashtags_and_paragraphs():
    text = "**Join** us at https://x.org/a_b_c #food_drive_2026\n\n- one\n- two\n\n_really_ *good*"
    assert nodes._strip_markdown(text) == (
        "Join us at https://x.org/a_b_c #food_drive_2026\n\none\ntwo\n\nreally good"
    )


def test_strip_markdown_keeps_literal_asterisks():
    assert nodes._strip_markdown("A 5* day.\n\nT&Cs apply*") == "A 5* day.\n\nT&Cs apply*"


def test_apply_edit_surfaces_failure(monkeypatch):
    def boom():
        raise RuntimeError("no quota")
    monkeypatch.setattr(chat, "_get_llm", boom)
    with pytest.raises(RuntimeError):
        chat.apply_edit("post", "shorter")


# ---- image ----

def test_optimize_image_puts_transparency_on_white():
    buf = io.BytesIO()
    Image.new("RGBA", (10, 10), (0, 0, 0, 0)).save(buf, "PNG")
    out = nodes.optimize_image(AgentState(uploaded_image_bytes=buf.getvalue()))
    assert Image.open(io.BytesIO(out.image_bytes)).getpixel((5, 5)) == (255, 255, 255)


def test_optimize_image_applies_phone_rotation():
    exif = Image.Exif()
    exif[0x0112] = 6  # rotate 90
    buf = io.BytesIO()
    Image.new("RGB", (40, 20)).save(buf, "JPEG", exif=exif)
    out = nodes.optimize_image(AgentState(uploaded_image_bytes=buf.getvalue()))
    assert Image.open(io.BytesIO(out.image_bytes)).size == (20, 40)


# ---- publishing ----

def test_facebook_errors_never_contain_the_app_secret(monkeypatch):
    _mock_http(monkeypatch, facebook, lambda r: httpx.Response(400, json={"error": {"message": "bad code"}}))
    for call in (
        lambda: facebook.exchange_code_for_token("c", "id", "S3CRET", "http://cb"),
        lambda: facebook.get_long_lived_token("t", "id", "S3CRET"),
        lambda: facebook.get_pages("S3CRET"),
    ):
        with pytest.raises(Exception) as e:
            call()
        assert "S3CRET" not in str(e.value)
        assert "bad code" in str(e.value)


def test_linkedin_escapes_reserved_characters(monkeypatch):
    import json
    sent = {}

    def handler(r):
        sent.update(json.loads(r.content))
        return httpx.Response(201, headers={"x-restli-id": "urn:li:share:1"})
    _mock_http(monkeypatch, linkedin, handler)
    linkedin.post_to_organization("urn:li:organization:1", "t", "Join us (free) @ 5 #Give")
    assert sent["commentary"] == r"Join us \(free\) \@ 5 #Give"


# ---- scraper ----

def test_scraper_follows_links_after_www_redirect(monkeypatch):
    def handler(r):
        if r.url.host == "x.org":
            return httpx.Response(301, headers={"location": f"https://www.x.org{r.url.path}"})
        body = '<a href="https://www.x.org/about">about</a>' + "word " * 40
        return httpx.Response(200, html=body)
    _mock_http(monkeypatch, scraper, handler)
    assert len(scraper.scrape_website("https://x.org")) == 2


# ---- vector store ----

class _Emb(Embeddings):
    """Unit vectors: 'query' has cosine 0.5 with every document."""
    fail = False

    def embed_documents(self, texts):
        if self.fail:
            raise RuntimeError("embedding down")
        return [[1.0, 0.0] for _ in texts]

    def embed_query(self, text):
        return [0.5, 0.75 ** 0.5]


@pytest.fixture
def emb(monkeypatch):
    e = _Emb()
    monkeypatch.setattr("rag.embeddings.get_embeddings", lambda: e)
    return e


def _doc(text):
    return vector_store.Document(page_content=text)


def test_faiss_score_is_cosine_similarity(emb, tmp_path):
    vs = vector_store.FAISSVectorStoreProvider(str(tmp_path))
    vs.add_documents("website", "o", [_doc("a")])
    [(_, score)] = vs.similarity_search("website", "o", "query", score_threshold=0.45)
    assert score == pytest.approx(0.5, abs=1e-4)


def test_faiss_dedupes_after_restart(emb, tmp_path):
    vector_store.FAISSVectorStoreProvider(str(tmp_path)).add_documents("website", "o", [_doc("a")])
    restarted = vector_store.FAISSVectorStoreProvider(str(tmp_path))
    assert restarted.add_documents("website", "o", [_doc("a"), _doc("b")]) == 1
    assert restarted.add_documents("website", "o", [_doc("b")]) == 0


def test_faiss_retries_docs_whose_embedding_failed(emb, tmp_path):
    vs = vector_store.FAISSVectorStoreProvider(str(tmp_path))
    vs.add_documents("website", "o", [_doc("a")])
    emb.fail = True
    with pytest.raises(RuntimeError):
        vs.add_documents("website", "o", [_doc("b")])
    emb.fail = False
    assert vs.add_documents("website", "o", [_doc("b")]) == 1


# ---- pipeline ----

@pytest.fixture
def pipeline(emb, monkeypatch, tmp_path):
    from agent.graph import build_graph
    from db.store import DBStore

    prompts = []

    class LLM:
        def invoke(self, messages):
            prompts.append(messages[0].content)
            return SimpleNamespace(content="PRIVATE-DRAFT")
    monkeypatch.setattr(nodes, "_main", LLM)
    monkeypatch.setattr(nodes, "tavily_search", lambda *a, **k: "")
    monkeypatch.setattr(nodes, "tavily_search_structured", lambda *a, **k: [
        {"title": "web", "url": "https://w.org", "snippet": "web snippet"}])
    monkeypatch.setattr(nodes, "_scrape_and_index", lambda *a: None)
    monkeypatch.setattr(nodes, "scrape_org_website", lambda *a: "ORG-PAGE-TEXT")
    monkeypatch.setattr(vector_store, "_provider", vector_store.FAISSVectorStoreProvider(str(tmp_path / "f")))
    return build_graph(DBStore(tmp_path / "a.db")), prompts


def test_visitors_without_an_org_do_not_see_each_others_posts(pipeline):
    graph, prompts = pipeline
    graph.invoke(AgentState(original_query="secret merger", session_id="s1", user_id="u1"))
    graph.invoke(AgentState(original_query="hello", session_id="s2", user_id="u2"))
    assert "secret merger" not in prompts[1]
    assert "PRIVATE-DRAFT" not in prompts[1]


def test_same_org_still_reuses_past_posts(pipeline):
    graph, prompts = pipeline
    graph.invoke(AgentState(original_query="q1", session_id="s1", user_id="u1", org_id="org"))
    graph.invoke(AgentState(original_query="q2", session_id="s2", user_id="u1", org_id="org"))
    assert "PRIVATE-DRAFT" in prompts[1]


def test_org_page_is_used_before_indexing_finishes(pipeline):
    graph, prompts = pipeline
    graph.invoke(AgentState(original_query="q", session_id="s", user_id="u", org_id="org", org_website="https://x.org"))
    assert "ORG-PAGE-TEXT" in prompts[0]


def test_reindexing_the_website_keeps_uploaded_documents(emb, monkeypatch, tmp_path):
    from db.store import DBStore
    from rag.ingestion import ingest_plain_text
    vs = vector_store.FAISSVectorStoreProvider(str(tmp_path / "f"))
    monkeypatch.setattr(vector_store, "_provider", vs)
    db = DBStore(tmp_path / "a.db")
    ingest_plain_text("our brand voice", "org", db_store=db)
    assert not db.website_indexed("org")  # an upload must not block website indexing
    vs.delete_collection("website", "org")
    db.clear_website_sources("org")
    assert "our brand voice" in retriever.retrieve_all_context("q", "org")[0]
    assert db.get_knowledge_source_count("org") == 1
