from __future__ import annotations

import pytest

from src.backend.app import personalization
from src.backend.app.integrations import hltb, steam, youtube


@pytest.fixture(autouse=True)
def _clear_integration_caches() -> None:
    """Keep process-wide request caches from leaking between tests."""
    steam._STORE_DETAILS_CACHE.clear()
    steam._SEARCH_CACHE.clear()
    steam._SUGGEST_CACHE.clear()
    steam._TOP_LIST_CACHE.clear()
    steam._STEAMSPY_INDEX_CACHE = None
    hltb._HLTB_CACHE.clear()
    youtube._TRAILER_CACHE.clear()
    personalization._tv_episode_cache.clear()
    personalization._rec_cache.clear()
    yield
