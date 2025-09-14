"""
Base models for CryptoGuard Pro API
"""

from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


class BaseResponse(BaseModel):
    """Base response model"""
    success: bool = Field(description="Whether the operation was successful")
    message: str = Field(description="Human-readable message")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Response timestamp")
    request_id: Optional[str] = Field(None, description="Request ID for tracking")


class ErrorResponse(BaseModel):
    """Error response model"""
    error: Dict[str, Any] = Field(description="Error details")
    
    class Config:
        schema_extra = {
            "example": {
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Invalid input data",
                    "status_code": 400,
                    "timestamp": "2024-01-15T10:30:00Z",
                    "request_id": "req_123456"
                }
            }
        }


class HealthResponse(BaseModel):
    """Health check response model"""
    status: str = Field(description="Service status")
    service: str = Field(description="Service name")
    version: str = Field(default="1.0.0", description="Service version")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Check timestamp")
    
    class Config:
        schema_extra = {
            "example": {
                "status": "healthy",
                "service": "cryptoguard-pro",
                "version": "1.0.0",
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }