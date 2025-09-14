"""
CryptoGuard Pro Backend
Main FastAPI application entry point
"""

import asyncio
import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

import uvicorn
from fastapi import FastAPI
import os

from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import get_settings
from app.core.logging import setup_logging
from app.api.routes import api_router
from app.middleware.rate_limiting import RateLimitMiddleware
from app.middleware.security import SecurityHeadersMiddleware, RequestLoggingMiddleware, InputValidationMiddleware
from app.middleware.error_handling import ErrorHandlingMiddleware
from app.models.base import HealthResponse

# Setup logging
setup_logging()
logger = logging.getLogger(__name__)

settings = get_settings()

# Global rate limiter instance for cleanup
rate_limiter = None


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan manager"""
    global rate_limiter
    
    logger.info("Starting CryptoGuard Pro backend...")
    
    # Startup logic
    logger.info("Initializing middleware...")
    
    # Start cleanup task for rate limiter
    # Note: Rate limiter cleanup is handled internally by the middleware
    
    logger.info("Backend startup complete")
    
    yield
    
    # Shutdown logic
    logger.info("Shutting down CryptoGuard Pro backend...")
    
    # Cleanup is handled by middleware internally
    
    logger.info("Backend shutdown complete")


async def cleanup_rate_limiter():
    """Periodic cleanup task for rate limiter"""
    while True:
        try:
            await asyncio.sleep(300)  # Cleanup every 5 minutes
            if rate_limiter:
                rate_limiter.cleanup_old_entries()
                logger.debug("Rate limiter cleanup completed")
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.error(f"Rate limiter cleanup error: {e}")


# Create FastAPI application
app = FastAPI(
    redirect_slashes=False,
    title="CryptoGuard Pro API",
    description="Comprehensive cryptography and network security demonstration API",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    lifespan=lifespan,
    responses={
        400: {"description": "Bad Request"},
        401: {"description": "Unauthorized"},
        403: {"description": "Forbidden"},
        404: {"description": "Not Found"},
        429: {"description": "Too Many Requests"},
        500: {"description": "Internal Server Error"},
    },
)

# Add HTTPS enforcement in production
if os.getenv("ENVIRONMENT") == "production":
    from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
    app.add_middleware(HTTPSRedirectMiddleware)

# Add essential middleware only to avoid recursion issues

# 1. CORS (essential for frontend communication)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# 2. Trusted hosts (basic security)
app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=settings.ALLOWED_HOSTS,
)

# Note: Custom middleware temporarily disabled to resolve recursion issue
# TODO: Re-enable custom middleware after fixing recursion bug

# Include API routes
app.include_router(api_router, prefix="/api")

# Include monitoring routes
from app.api.monitoring import router as monitoring_router
app.include_router(monitoring_router)


@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check():
    """
    Health check endpoint
    
    Returns the current status of the CryptoGuard Pro API service.
    """
    return HealthResponse(
        status="healthy",
        service="cryptoguard-pro",
        version="1.0.0"
    )


@app.get("/", tags=["Root"])
async def root():
    """
    Root endpoint
    
    Returns basic information about the CryptoGuard Pro API.
    """
    return {
        "service": "CryptoGuard Pro API",
        "version": "1.0.0",
        "description": "Comprehensive cryptography and network security demonstration API",
        "docs_url": "/docs" if settings.DEBUG else "Documentation disabled in production",
        "health_url": "/health"
    }


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG,
        log_level="info",
        access_log=True,
    )