"""
Rate limiting middleware for CryptoGuard Pro API
"""

import time
from collections import defaultdict, deque
from typing import Dict, Deque, Tuple

from fastapi import Request, Response
from fastapi.exceptions import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware

from ..core.config import get_settings
from ..core.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Rate limiting middleware using sliding window algorithm"""
    
    def __init__(self, app, requests_per_minute: int = None, window_seconds: int = None):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute or settings.RATE_LIMIT_REQUESTS
        self.window_seconds = window_seconds or settings.RATE_LIMIT_WINDOW
        
        # Store request timestamps for each client IP
        self.client_requests: Dict[str, Deque[float]] = defaultdict(deque)
        
        logger.info(
            "Rate limiting initialized",
            requests_per_minute=self.requests_per_minute,
            window_seconds=self.window_seconds
        )
    
    async def dispatch(self, request: Request, call_next) -> Response:
        """Process request with rate limiting"""
        
        # Get client IP
        client_ip = self._get_client_ip(request)
        
        # Check if request should be rate limited
        if self._is_rate_limited(client_ip):
            logger.warning(
                "Rate limit exceeded",
                client_ip=client_ip,
                path=request.url.path,
                method=request.method
            )
            
            raise HTTPException(
                status_code=429,
                detail={
                    "error": "Rate limit exceeded",
                    "message": f"Too many requests. Limit: {self.requests_per_minute} per {self.window_seconds} seconds",
                    "retry_after": self.window_seconds
                },
                headers={"Retry-After": str(self.window_seconds)}
            )
        
        # Record the request
        self._record_request(client_ip)
        
        # Process the request
        response = await call_next(request)
        
        # Add rate limit headers
        remaining_requests = self._get_remaining_requests(client_ip)
        response.headers["X-RateLimit-Limit"] = str(self.requests_per_minute)
        response.headers["X-RateLimit-Remaining"] = str(remaining_requests)
        response.headers["X-RateLimit-Reset"] = str(int(time.time()) + self.window_seconds)
        
        return response
    
    def _get_client_ip(self, request: Request) -> str:
        """Extract client IP from request"""
        # Check for forwarded headers (for reverse proxy setups)
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("X-Real-IP")
        if real_ip:
            return real_ip
        
        # Fallback to direct client IP
        return request.client.host if request.client else "unknown"
    
    def _is_rate_limited(self, client_ip: str) -> bool:
        """Check if client has exceeded rate limit"""
        current_time = time.time()
        window_start = current_time - self.window_seconds
        
        # Get request timestamps for this client
        requests = self.client_requests[client_ip]
        
        # Remove old requests outside the window
        while requests and requests[0] < window_start:
            requests.popleft()
        
        # Check if limit is exceeded
        return len(requests) >= self.requests_per_minute
    
    def _record_request(self, client_ip: str) -> None:
        """Record a new request for the client"""
        current_time = time.time()
        self.client_requests[client_ip].append(current_time)
    
    def _get_remaining_requests(self, client_ip: str) -> int:
        """Get remaining requests for client in current window"""
        requests = self.client_requests[client_ip]
        return max(0, self.requests_per_minute - len(requests))
    
    def cleanup_old_entries(self) -> None:
        """Cleanup old entries to prevent memory leaks"""
        current_time = time.time()
        window_start = current_time - self.window_seconds
        
        # Clean up old entries
        clients_to_remove = []
        for client_ip, requests in self.client_requests.items():
            # Remove old requests
            while requests and requests[0] < window_start:
                requests.popleft()
            
            # If no recent requests, remove client entirely
            if not requests:
                clients_to_remove.append(client_ip)
        
        for client_ip in clients_to_remove:
            del self.client_requests[client_ip]