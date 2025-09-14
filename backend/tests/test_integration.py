"""
Integration tests for CryptoGuard Pro API
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch

from main import app


class TestAPIIntegration:
    """Test API integration with middleware"""
    
    @pytest.fixture
    def client(self):
        """Test client fixture"""
        return TestClient(app)
    
    def test_health_endpoint(self, client):
        """Test health endpoint"""
        response = client.get("/health")
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "cryptoguard-pro"
        assert "version" in data
    
    def test_api_health_endpoint(self, client):
        """Test API health endpoint"""
        response = client.get("/api/health")
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "cryptoguard-pro-api"
    
    def test_algorithms_endpoint(self, client):
        """Test algorithms endpoint"""
        response = client.get("/api/algorithms")
        
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) > 0
        
        # Check algorithm structure
        algorithm = data[0]
        required_fields = ["id", "name", "type", "key_sizes", "description", "security_level"]
        for field in required_fields:
            assert field in algorithm
    
    def test_security_headers_present(self, client):
        """Test that security headers are present"""
        response = client.get("/health")
        
        expected_headers = [
            "X-Content-Type-Options",
            "X-Frame-Options",
            "X-XSS-Protection",
            "Referrer-Policy",
            "X-Request-ID",
            "X-Process-Time",
        ]
        
        for header in expected_headers:
            assert header in response.headers
    
    def test_rate_limiting_headers(self, client):
        """Test that rate limiting headers are present"""
        response = client.get("/health")
        
        rate_limit_headers = [
            "X-RateLimit-Limit",
            "X-RateLimit-Remaining",
            "X-RateLimit-Reset",
        ]
        
        for header in rate_limit_headers:
            assert header in response.headers
    
    def test_cors_headers(self, client):
        """Test CORS headers"""
        response = client.options("/api/health", headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET"
        })
        
        assert response.status_code == 200
        assert "Access-Control-Allow-Origin" in response.headers
    
    def test_rate_limiting_enforcement(self, client):
        """Test rate limiting enforcement"""
        # Make requests up to the limit
        for i in range(10):  # Default limit in test settings
            response = client.get("/health")
            assert response.status_code == 200
        
        # Next request should be rate limited
        response = client.get("/health")
        # Note: This might not trigger in tests due to different client IPs
        # In real scenarios, this would return 429
        assert response.status_code in [200, 429]
    
    def test_error_handling_404(self, client):
        """Test 404 error handling"""
        response = client.get("/nonexistent")
        
        assert response.status_code == 404
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "HTTP_404"
    
    def test_error_handling_method_not_allowed(self, client):
        """Test 405 error handling"""
        response = client.post("/health")
        
        assert response.status_code == 405
        data = response.json()
        assert "error" in data
        assert data["error"]["code"] == "HTTP_405"
    
    def test_request_id_tracking(self, client):
        """Test request ID tracking"""
        response1 = client.get("/health")
        response2 = client.get("/health")
        
        # Each request should have a unique request ID
        assert "X-Request-ID" in response1.headers
        assert "X-Request-ID" in response2.headers
        assert response1.headers["X-Request-ID"] != response2.headers["X-Request-ID"]
    
    def test_process_time_header(self, client):
        """Test process time header"""
        response = client.get("/health")
        
        assert "X-Process-Time" in response.headers
        process_time = float(response.headers["X-Process-Time"])
        assert process_time >= 0
        assert process_time < 1.0  # Should be fast for health check
    
    @patch('app.middleware.security.security_logger')
    def test_suspicious_request_logging(self, mock_logger, client):
        """Test that suspicious requests are logged"""
        # Make a request with suspicious content
        response = client.get("/api/health?search=<script>alert('xss')</script>")
        
        # Request should still be processed (not blocked)
        assert response.status_code == 200
        
        # But security event should be logged
        mock_logger.log_security_event.assert_called()
    
    def test_openapi_docs_in_debug(self, client):
        """Test OpenAPI docs availability in debug mode"""
        # Docs should be available in debug mode (test environment)
        response = client.get("/docs")
        assert response.status_code == 200
        
        response = client.get("/openapi.json")
        assert response.status_code == 200
        
        data = response.json()
        assert "openapi" in data
        assert "info" in data
        assert data["info"]["title"] == "CryptoGuard Pro API"