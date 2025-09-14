"""
Tests for middleware functionality
"""

import pytest
import time
from unittest.mock import Mock, AsyncMock, patch
from fastapi import HTTPException

from app.middleware.rate_limiting import RateLimitMiddleware
from app.middleware.security import SecurityHeadersMiddleware, RequestLoggingMiddleware, InputValidationMiddleware
from app.middleware.error_handling import ErrorHandlingMiddleware


class TestRateLimitMiddleware:
    """Test rate limiting middleware"""
    
    def test_init(self):
        """Test middleware initialization"""
        app = Mock()
        middleware = RateLimitMiddleware(app, requests_per_minute=100, window_seconds=60)
        
        assert middleware.requests_per_minute == 100
        assert middleware.window_seconds == 60
        assert isinstance(middleware.client_requests, dict)
    
    def test_get_client_ip_forwarded(self):
        """Test client IP extraction with forwarded headers"""
        app = Mock()
        middleware = RateLimitMiddleware(app)
        
        request = Mock()
        request.headers = {"X-Forwarded-For": "192.168.1.1, 10.0.0.1"}
        request.client.host = "127.0.0.1"
        
        ip = middleware._get_client_ip(request)
        assert ip == "192.168.1.1"
    
    def test_get_client_ip_real_ip(self):
        """Test client IP extraction with real IP header"""
        app = Mock()
        middleware = RateLimitMiddleware(app)
        
        request = Mock()
        request.headers = {"X-Real-IP": "192.168.1.1"}
        request.client.host = "127.0.0.1"
        
        ip = middleware._get_client_ip(request)
        assert ip == "192.168.1.1"
    
    def test_get_client_ip_direct(self):
        """Test client IP extraction from direct connection"""
        app = Mock()
        middleware = RateLimitMiddleware(app)
        
        request = Mock()
        request.headers = {}
        request.client.host = "127.0.0.1"
        
        ip = middleware._get_client_ip(request)
        assert ip == "127.0.0.1"
    
    def test_is_rate_limited_within_limit(self):
        """Test rate limiting when within limits"""
        app = Mock()
        middleware = RateLimitMiddleware(app, requests_per_minute=5, window_seconds=60)
        
        # Add some requests within limit
        client_ip = "127.0.0.1"
        current_time = time.time()
        
        for i in range(3):
            middleware.client_requests[client_ip].append(current_time - i)
        
        assert not middleware._is_rate_limited(client_ip)
    
    def test_is_rate_limited_exceeds_limit(self):
        """Test rate limiting when exceeding limits"""
        app = Mock()
        middleware = RateLimitMiddleware(app, requests_per_minute=3, window_seconds=60)
        
        # Add requests that exceed limit
        client_ip = "127.0.0.1"
        current_time = time.time()
        
        for i in range(5):
            middleware.client_requests[client_ip].append(current_time - i)
        
        assert middleware._is_rate_limited(client_ip)
    
    def test_cleanup_old_entries(self):
        """Test cleanup of old entries"""
        app = Mock()
        middleware = RateLimitMiddleware(app, requests_per_minute=5, window_seconds=60)
        
        # Add old requests
        client_ip = "127.0.0.1"
        old_time = time.time() - 120  # 2 minutes ago
        
        middleware.client_requests[client_ip].append(old_time)
        middleware.client_requests["192.168.1.1"].append(old_time)
        
        middleware.cleanup_old_entries()
        
        # Old entries should be removed
        assert client_ip not in middleware.client_requests
        assert "192.168.1.1" not in middleware.client_requests


class TestSecurityHeadersMiddleware:
    """Test security headers middleware"""
    
    @pytest.mark.asyncio
    async def test_adds_security_headers(self):
        """Test that security headers are added"""
        app = Mock()
        middleware = SecurityHeadersMiddleware(app)
        
        request = Mock()
        response = Mock()
        response.headers = {}
        
        call_next = AsyncMock(return_value=response)
        
        result = await middleware.dispatch(request, call_next)
        
        # Check that security headers were added
        expected_headers = [
            "X-Content-Type-Options",
            "X-Frame-Options",
            "X-XSS-Protection",
            "Referrer-Policy",
            "Permissions-Policy",
            "Cache-Control",
            "Pragma",
            "Expires",
        ]
        
        for header in expected_headers:
            assert header in result.headers


class TestRequestLoggingMiddleware:
    """Test request logging middleware"""
    
    @pytest.mark.asyncio
    async def test_logs_request_and_response(self, mock_request, mock_response):
        """Test that requests and responses are logged"""
        app = Mock()
        middleware = RequestLoggingMiddleware(app)
        
        call_next = AsyncMock(return_value=mock_response)
        
        with patch('app.middleware.security.security_logger') as mock_logger:
            result = await middleware.dispatch(mock_request, call_next)
            
            # Check that request was logged
            assert mock_logger.logger.info.call_count >= 2  # Request and response
            
            # Check that request ID was added
            assert "X-Request-ID" in result.headers
            assert "X-Process-Time" in result.headers
    
    @pytest.mark.asyncio
    async def test_logs_error(self, mock_request):
        """Test that errors are logged"""
        app = Mock()
        middleware = RequestLoggingMiddleware(app)
        
        call_next = AsyncMock(side_effect=Exception("Test error"))
        
        with patch('app.middleware.security.security_logger') as mock_logger:
            with pytest.raises(Exception):
                await middleware.dispatch(mock_request, call_next)
            
            # Check that error was logged
            mock_logger.logger.error.assert_called_once()


class TestInputValidationMiddleware:
    """Test input validation middleware"""
    
    @pytest.mark.asyncio
    async def test_detects_suspicious_url(self):
        """Test detection of suspicious URL patterns"""
        app = Mock()
        middleware = InputValidationMiddleware(app)
        
        request = Mock()
        request.url = Mock()
        request.url.__str__ = Mock(return_value="http://example.com/test?id=1' OR '1'='1")
        request.query_params = {}
        request.headers = {}
        request.client.host = "127.0.0.1"
        
        call_next = AsyncMock(return_value=Mock())
        
        with patch('app.middleware.security.security_logger') as mock_logger:
            await middleware.dispatch(request, call_next)
            
            # Should log security event
            mock_logger.log_security_event.assert_called()
    
    @pytest.mark.asyncio
    async def test_detects_suspicious_query_params(self):
        """Test detection of suspicious query parameters"""
        app = Mock()
        middleware = InputValidationMiddleware(app)
        
        request = Mock()
        request.url = Mock()
        request.url.__str__ = Mock(return_value="http://example.com/test")
        request.query_params = {"search": "<script>alert('xss')</script>"}
        request.headers = {}
        request.client.host = "127.0.0.1"
        
        call_next = AsyncMock(return_value=Mock())
        
        with patch('app.middleware.security.security_logger') as mock_logger:
            await middleware.dispatch(request, call_next)
            
            # Should log security event
            mock_logger.log_security_event.assert_called()
    
    def test_contains_suspicious_content(self):
        """Test suspicious content detection"""
        app = Mock()
        middleware = InputValidationMiddleware(app)
        
        # Test SQL injection patterns
        assert middleware._contains_suspicious_content("SELECT * FROM users")
        assert middleware._contains_suspicious_content("'; DROP TABLE users; --")
        
        # Test XSS patterns
        assert middleware._contains_suspicious_content("<script>alert('xss')</script>")
        assert middleware._contains_suspicious_content("javascript:alert('xss')")
        
        # Test path traversal
        assert middleware._contains_suspicious_content("../../../etc/passwd")
        
        # Test command injection
        assert middleware._contains_suspicious_content("test; rm -rf /")
        
        # Test safe content
        assert not middleware._contains_suspicious_content("normal search query")


class TestErrorHandlingMiddleware:
    """Test error handling middleware"""
    
    @pytest.mark.asyncio
    async def test_handles_http_exception(self, mock_request):
        """Test handling of HTTP exceptions"""
        app = Mock()
        middleware = ErrorHandlingMiddleware(app)
        
        http_exc = HTTPException(status_code=404, detail="Not found")
        call_next = AsyncMock(side_effect=http_exc)
        
        with patch('app.middleware.error_handling.security_logger') as mock_logger:
            result = await middleware.dispatch(mock_request, call_next)
            
            assert result.status_code == 404
            assert "error" in result.body.decode()
            mock_logger.logger.warning.assert_called_once()
    
    @pytest.mark.asyncio
    async def test_handles_validation_error(self, mock_request):
        """Test handling of validation errors"""
        app = Mock()
        middleware = ErrorHandlingMiddleware(app)
        
        validation_error = ValueError("Invalid input")
        call_next = AsyncMock(side_effect=validation_error)
        
        with patch('app.middleware.error_handling.security_logger') as mock_logger:
            result = await middleware.dispatch(mock_request, call_next)
            
            assert result.status_code == 400
            mock_logger.logger.warning.assert_called_once()
    
    @pytest.mark.asyncio
    async def test_handles_permission_error(self, mock_request):
        """Test handling of permission errors"""
        app = Mock()
        middleware = ErrorHandlingMiddleware(app)
        
        permission_error = PermissionError("Access denied")
        call_next = AsyncMock(side_effect=permission_error)
        
        with patch('app.middleware.error_handling.security_logger') as mock_logger:
            result = await middleware.dispatch(mock_request, call_next)
            
            assert result.status_code == 403
            mock_logger.log_security_event.assert_called_once()
    
    @pytest.mark.asyncio
    async def test_handles_unexpected_error(self, mock_request):
        """Test handling of unexpected errors"""
        app = Mock()
        middleware = ErrorHandlingMiddleware(app)
        
        unexpected_error = RuntimeError("Unexpected error")
        call_next = AsyncMock(side_effect=unexpected_error)
        
        with patch('app.middleware.error_handling.security_logger') as mock_logger:
            result = await middleware.dispatch(mock_request, call_next)
            
            assert result.status_code == 500
            mock_logger.logger.error.assert_called_once()