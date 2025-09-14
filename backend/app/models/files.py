"""
File processing models for CryptoGuard Pro API
"""

from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, validator


class FileOperation(str, Enum):
    """File operation types"""
    ENCRYPT = "encrypt"
    DECRYPT = "decrypt"
    HASH = "hash"


class ProcessingStatus(str, Enum):
    """File processing status"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"


class FileInfo(BaseModel):
    """File information model"""
    filename: str = Field(description="Original filename")
    size: int = Field(description="File size in bytes")
    mime_type: Optional[str] = Field(None, description="MIME type of the file")
    checksum: Optional[str] = Field(None, description="SHA-256 checksum of original file")


class ProcessingProgress(BaseModel):
    """File processing progress model"""
    processed_bytes: int = Field(description="Number of bytes processed")
    total_bytes: int = Field(description="Total bytes to process")
    percentage: float = Field(description="Processing percentage (0-100)")
    estimated_time_remaining: Optional[int] = Field(None, description="Estimated time remaining in seconds")
    
    @validator('percentage')
    def validate_percentage(cls, v):
        return max(0.0, min(100.0, v))


class FileProcessingJob(BaseModel):
    """File processing job model"""
    job_id: str = Field(description="Unique job identifier")
    operation: FileOperation = Field(description="Type of operation")
    algorithm: str = Field(description="Cryptographic algorithm used")
    status: ProcessingStatus = Field(description="Current processing status")
    progress: ProcessingProgress = Field(description="Processing progress")
    file_info: FileInfo = Field(description="Information about the file being processed")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Job creation timestamp")
    started_at: Optional[datetime] = Field(None, description="Processing start timestamp")
    completed_at: Optional[datetime] = Field(None, description="Processing completion timestamp")
    error_message: Optional[str] = Field(None, description="Error message if processing failed")
    result_url: Optional[str] = Field(None, description="URL to download processed file")
    metadata: Dict[str, Any] = Field(default_factory=dict, description="Additional metadata")


class FileUploadRequest(BaseModel):
    """File upload request model"""
    operation: FileOperation = Field(description="Operation to perform on the file")
    algorithm: str = Field(description="Cryptographic algorithm to use")
    key_size: Optional[int] = Field(None, description="Key size for encryption (if applicable)")
    password: Optional[str] = Field(None, description="Password for key derivation (if applicable)")
    output_format: Optional[str] = Field("binary", description="Output format (binary, base64, hex)")
    
    @validator('algorithm')
    def validate_algorithm(cls, v, values):
        operation = values.get('operation')
        if operation == FileOperation.ENCRYPT:
            valid_algorithms = ['aes-gcm', 'aes-eax', 'chacha20-poly1305', 'rsa', 'ecc']
        elif operation == FileOperation.DECRYPT:
            valid_algorithms = ['aes-gcm', 'aes-eax', 'chacha20-poly1305', 'rsa', 'ecc']
        elif operation == FileOperation.HASH:
            valid_algorithms = ['sha256', 'sha512', 'blake2b', 'md5']
        else:
            raise ValueError(f"Invalid operation: {operation}")
        
        if v not in valid_algorithms:
            raise ValueError(f"Algorithm {v} not supported for operation {operation}")
        return v


class FileUploadResponse(BaseModel):
    """File upload response model"""
    job_id: str = Field(description="Unique job identifier")
    status: ProcessingStatus = Field(description="Initial processing status")
    message: str = Field(description="Response message")
    websocket_url: str = Field(description="WebSocket URL for progress updates")
    estimated_processing_time: Optional[int] = Field(None, description="Estimated processing time in seconds")


class FileDownloadInfo(BaseModel):
    """File download information model"""
    filename: str = Field(description="Filename for download")
    content_type: str = Field(description="Content type for download")
    size: int = Field(description="File size in bytes")
    checksum: str = Field(description="SHA-256 checksum of processed file")


class BatchProcessingRequest(BaseModel):
    """Batch file processing request model"""
    operation: FileOperation = Field(description="Operation to perform on all files")
    algorithm: str = Field(description="Cryptographic algorithm to use")
    key_size: Optional[int] = Field(None, description="Key size for encryption (if applicable)")
    password: Optional[str] = Field(None, description="Password for key derivation (if applicable)")
    output_format: Optional[str] = Field("binary", description="Output format (binary, base64, hex)")
    max_concurrent: int = Field(default=3, description="Maximum concurrent file processing")
    
    @validator('max_concurrent')
    def validate_max_concurrent(cls, v):
        return max(1, min(10, v))  # Limit between 1 and 10


class BatchProcessingResponse(BaseModel):
    """Batch processing response model"""
    batch_id: str = Field(description="Unique batch identifier")
    job_ids: List[str] = Field(description="List of individual job IDs")
    total_files: int = Field(description="Total number of files in batch")
    status: ProcessingStatus = Field(description="Overall batch status")
    websocket_url: str = Field(description="WebSocket URL for batch progress updates")


class WebSocketMessage(BaseModel):
    """WebSocket message model for progress updates"""
    type: str = Field(description="Message type (progress, status, error, complete)")
    job_id: str = Field(description="Job ID this message relates to")
    data: Dict[str, Any] = Field(description="Message data")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Message timestamp")


class FileProcessingError(BaseModel):
    """File processing error model"""
    code: str = Field(description="Error code")
    message: str = Field(description="Error message")
    details: Optional[Dict[str, Any]] = Field(None, description="Additional error details")
    job_id: Optional[str] = Field(None, description="Related job ID")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Error timestamp")