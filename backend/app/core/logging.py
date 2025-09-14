"""
Logging configuration for CryptoGuard Pro
"""

import logging
import sys
from typing import Any, Dict

import structlog
from structlog.stdlib import LoggerFactory

from .config import get_settings

settings = get_settings()


def setup_logging() -> None:
    """Configure structured logging"""
    
    # Configure structlog
    structlog.configure(
        processors=[
            structlog.stdlib.filter_by_level,
            structlog.stdlib.add_logger_name,
            structlog.stdlib.add_log_level,
            structlog.stdlib.PositionalArgumentsFormatter(),
            structlog.processors.TimeStamper(fmt="iso"),
            structlog.processors.StackInfoRenderer(),
            structlog.processors.format_exc_info,
            structlog.processors.UnicodeDecoder(),
            structlog.processors.JSONRenderer() if not settings.DEBUG else structlog.dev.ConsoleRenderer(),
        ],
        context_class=dict,
        logger_factory=LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )
    
    # Configure standard library logging
    logging.basicConfig(
        format=settings.LOG_FORMAT,
        stream=sys.stdout,
        level=getattr(logging, settings.LOG_LEVEL.upper()),
    )
    
    # Set specific logger levels
    logging.getLogger("uvicorn").setLevel(logging.INFO)
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)


def get_logger(name: str) -> structlog.stdlib.BoundLogger:
    """Get a structured logger instance"""
    return structlog.get_logger(name)


class SecurityLogger:
    """Security-focused logger that sanitizes sensitive data"""
    
    def __init__(self, name: str):
        self.logger = get_logger(name)
    
    def log_crypto_operation(
        self,
        operation: str,
        algorithm: str,
        success: bool,
        user_id: str = None,
        metadata: Dict[str, Any] = None,
    ) -> None:
        """Log cryptographic operations without exposing sensitive data"""
        sanitized_metadata = self._sanitize_metadata(metadata or {})
        
        self.logger.info(
            "Crypto operation",
            operation=operation,
            algorithm=algorithm,
            success=success,
            user_id=self._hash_user_id(user_id) if user_id else None,
            **sanitized_metadata,
        )
    
    def log_security_event(
        self,
        event_type: str,
        severity: str,
        source_ip: str = None,
        details: Dict[str, Any] = None,
    ) -> None:
        """Log security events"""
        sanitized_details = self._sanitize_metadata(details or {})
        
        self.logger.warning(
            "Security event",
            event_type=event_type,
            severity=severity,
            source_ip=source_ip,
            **sanitized_details,
        )
    
    def log_network_operation(
        self,
        operation: str,
        success: bool,
        metadata: Dict[str, Any] = None,
    ) -> None:
        """Log network monitoring operations"""
        sanitized_metadata = self._sanitize_metadata(metadata or {})
        
        log_level = "info" if success else "error"
        getattr(self.logger, log_level)(
            "Network operation",
            operation=operation,
            success=success,
            **sanitized_metadata,
        )
    
    def log_certificate_operation(
        self,
        operation: str,
        success: bool,
        metadata: Dict[str, Any] = None,
    ) -> None:
        """Log certificate validation and monitoring operations"""
        sanitized_metadata = self._sanitize_metadata(metadata or {})
        
        log_level = "info" if success else "error"
        getattr(self.logger, log_level)(
            "Certificate operation",
            operation=operation,
            success=success,
            **sanitized_metadata,
        )
    
    def _sanitize_metadata(self, metadata: Dict[str, Any]) -> Dict[str, Any]:
        """Remove sensitive information from metadata"""
        sensitive_keys = {
            'key', 'private_key', 'secret', 'password', 'token',
            'nonce', 'salt', 'signature', 'encrypted_data'
        }
        
        sanitized = {}
        for key, value in metadata.items():
            if any(sensitive in key.lower() for sensitive in sensitive_keys):
                sanitized[key] = "[REDACTED]"
            elif isinstance(value, (str, bytes)) and len(str(value)) > 100:
                sanitized[key] = f"[DATA:{len(str(value))} chars]"
            else:
                sanitized[key] = value
        
        return sanitized
    
    def _hash_user_id(self, user_id: str) -> str:
        """Hash user ID for privacy"""
        import hashlib
        return hashlib.sha256(user_id.encode()).hexdigest()[:16]