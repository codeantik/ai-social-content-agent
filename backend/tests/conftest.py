import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))


@pytest.fixture(autouse=True)
def _isolated(monkeypatch, tmp_path):
    """Never touch real data, keys or the production database from a test."""
    monkeypatch.chdir(tmp_path)
    for k in ("SQL_DB_HOST", "SQL_DB_NAME", "SQL_DB_USER", "SQL_DB_PASSWORD", "SQL_COMMUNITY_ID", "TAVILY_API_KEY"):
        monkeypatch.setenv(k, "")
    monkeypatch.setenv("OPENAI_API_KEY", "test")
    monkeypatch.setenv("LANGCHAIN_TRACING_V2", "false")
