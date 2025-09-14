"""
Error handling middleware for CryptoGuard Pro API
"""

import traceback
from typing import Dict, Any

from fastapi import Request, Response, HTTPException
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from ..core.logging import SecurityLogger
from ..core.config import get_settings

settings = get_settings()
security_logger = SecurityLogger(__name__)


class ErrorHandlingMiddleware(BaseHTTPMiddleware):
    """Global error handling middleware"""
    
    async def dispatch(self, request: Request, call_next) -> Response:
        """Handle errors and return appropriate responses"""
        try:
            response = await call_next(request)
            return response
            
        except HTTPException as e:
            # Handle FastAPI HTTP exceptions
            return await self._handle_http_exception(request, e)
            
        except ValueError as e:
            # Handle validation errors
            return await self._handle_validation_error(request, e)
            
        except PermissionError as e:
            # Handle permission errors
            return await self._handle_permission_error(request, e)
            
        except Exception as e:
            # Handle unexpected errors
            return await self._handle_unexpected_error(request, e)
    
    async def _handle_http_exception(self, request: Request, exc: HTTPException) -> JSONResponse:
        """Handle FastAPI HTTP exceptions"""
        
        # Log the exception
        security_logger.logger.warning(
            "HTTP exception",
            status_code=exc.status_code,
            detail=str(exc.detail),
            path=request.url.path,
            method=request.method,
            client_ip=self._get_client_ip(request),
        )
        
        # Return structured error response
        error_response = {
            "error": {
                "code": f"HTTP_{exc.status_code}",
                "message": str(exc.detail) if isinstance(exc.detail, str) else "HTTP error",
                "status_code": exc.status_code,
                "timestamp": self._get_timestamp(),
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        }
        
        # Add details if available and in debug mode
        if settings.DEBUG and isinstance(exc.detail, dict):
            error_response["error"]["details"] = exc.detail
        
        return JSONResponse(
            status_code=exc.status_code,
            content=error_response,
            headers=getattr(exc, "headers", None),
        )
    
    async def _handle_validation_error(self, request: Request, exc: ValueError) -> JSONResponse:
        """Handle validation errors"""
        
        security_logger.logger.warning(
            "Validation error",
            error=str(exc),
            path=request.url.path,
            method=request.method,
            client_ip=self._get_client_ip(request),
        )
        
        error_response = {
            "error": {
                "code": "VALIDATION_ERROR",
                "message": "Invalid input data",
                "status_code": 400,
                "timestamp": self._get_timestamp(),
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        }
        
        # Add details in debug mode
        if settings.DEBUG:
            error_response["error"]["details"] = str(exc)
        
        return JSONResponse(status_code=400, content=error_response)
    
    async def _handle_permission_error(self, request: Request, exc: PermissionError) -> JSONResponse:
        """Handle permission errors"""
        
        security_logger.log_security_event(
            "permission_denied",
            "medium",
            {
                "path": request.url.path,
                "method": request.method,
                "client_ip": self._get_client_ip(request),
                "error": str(exc),
            }
        )
        
        error_response = {
            "error": {
                "code": "PERMISSION_DENIED",
                "message": "Access denied",
                "status_code": 403,
                "timestamp": self._get_timestamp(),
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        }
        
        return JSONResponse(status_code=403, content=error_response)
    
    async def _handle_unexpected_error(self, request: Request, exc: Exception) -> JSONResponse:
        """Handle unexpected errors"""
        
        # Log the full error with traceback
        security_logger.logger.error(
            "Unexpected error",
            error=str(exc),
            error_type=type(exc).__name__,
            path=request.url.path,
            method=request.method,
            client_ip=self._get_client_ip(request),
            traceback=traceback.format_exc() if settings.DEBUG else None,
        )
        
        error_response = {
            "error": {
                "code": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected error occurred",
                "status_code": 500,
                "timestamp": self._get_timestamp(),
                "request_id": getattr(request.state, "request_id", "unknown"),
            }
        }
        
        # Add error details in debug mode
        if settings.DEBUG:
            error_response["error"]["details"] = {
                "error_type": type(exc).__name__,
                "error_message": str(exc),
                "traceback": traceback.format_exc(),
            }
        
        return JSONResponse(status_code=500, content=error_response)
    
    def _get_client_ip(self, request: Request) -> str:
        """Extract client IP from request"""
        forwarded_for = request.headers.get("X-Forwarded-For")
        if forwarded_for:
            return forwarded_for.split(",")[0].strip()
        
        real_ip = request.headers.get("X-Real-IP")
        if real_ip:
            return real_ip
        
        return request.client.host if request.client else "unknown"
    
    def _get_timestamp(self) -> str:
        """Get current timestamp in ISO format"""
        from datetime import datetime
        return datetime.utcnow().isoformat() + "Z"