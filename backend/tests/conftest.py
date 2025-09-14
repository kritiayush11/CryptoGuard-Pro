"""
Test configuration and fixtures for CryptoGuard Pro
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock

from app.core.config import Settings


@pytest.fixture
def test_settings():
    """Test settings fixture"""
    return Settings(
        DEBUG=True,
        SECRET_KEY="test-secret-key",
        CORS_ORIGINS=["http://localhost:3000"],
        ALLOWED_HOSTS=["localhost", "testserver"],
        RATE_LIMIT_REQUESTS=10,
        RATE_LIMIT_WINDOW=60,
    )


@pytest.fixture
def mock_request():
    """Mock request fixture"""
    request = Mock()
    request.method = "GET"
    request.url.path = "/test"
    request.headers = {"User-Agent": "test-agent"}
    request.query_params = {}
    request.client.host = "127.0.0.1"
    request.state = Mock()
    request.state.request_id = "test-request-id"
    return request


@pytest.fixture
def mock_response():
    """Mock response fixture"""
    response = Mock()
    response.status_code = 200
    response.headers = {}
    return response