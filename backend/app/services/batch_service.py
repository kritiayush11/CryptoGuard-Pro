"""
Batch processing service for CryptoGuard Pro
"""

import asyncio
import logging
import uuid
from datetime import datetime
from typing import Dict, List, Optional, Set
from enum import Enum

from fastapi import UploadFile

from ..models.files import (
    FileOperation, FileProcessingJob, ProcessingStatus, 
    ProcessingProgress, FileInfo
)
from ..services.file_service import FileProcessingService
from ..services.websocket_service import get_websocket_manager, MessageType, ConnectionType


class BatchStatus(str, Enum):
    """Batch processing status"""
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"
    CANCELLED = "cancelled"
    PARTIAL_SUCCESS = "partial_success"


class BatchJob:
    """Batch processing job model"""
    
    def __init__(
        self,
        batch_id: str,
        operation: FileOperation,
        algorithm: str,
        max_concurrent: int = 3,
        key_size: Optional[int] = None,
        password: Optional[str] = None,
        output_format: str = "binary"
    ):
        self.batch_id = batch_id
        self.operation = operation
        self.algorithm = algorithm
        self.max_concurrent = max_concurrent
        self.key_size = key_size
        self.password = password
        self.output_format = output_format
        
        self.status = BatchStatus.PENDING
        self.job_ids: List[str] = []
        self.completed_jobs: Set[str] = set()
        self.failed_jobs: Set[str] = set()
        self.cancelled_jobs: Set[str] = set()
        
        self.created_at = datetime.utcnow()
        self.started_at: Optional[datetime] = None
        self.completed_at: Optional[datetime] = None
        
        self.total_files = 0
        self.processed_files = 0
        self.total_bytes = 0
        self.processed_bytes = 0
        
        self.error_messages: List[str] = []
        self.metadata: Dict = {}
    
    @property
    def progress_percentage(self) -> float:
        """Calculate overall batch progress percentage"""
        if self.total_files == 0:
            return 0.0
        return (self.processed_files / self.total_files) * 100.0
    
    @property
    def success_rate(self) -> float:
        """Calculate success rate of completed jobs"""
        completed = len(self.completed_jobs)
        failed = len(self.failed_jobs)
        total_processed = completed + failed
        
        if total_processed == 0:
            return 0.0
        return (completed / total_processed) * 100.0
    
    def to_dict(self) -> Dict:
        """Convert batch job to dictionary"""
        return {
            "batch_id": self.batch_id,
            "operation": self.operation.value,
            "algorithm": self.algorithm,
            "status": self.status.value,
            "job_ids": self.job_ids,
            "total_files": self.total_files,
            "processed_files": self.processed_files,
            "progress_percentage": self.progress_percentage,
            "success_rate": self.success_rate,
            "completed_jobs": len(self.completed_jobs),
            "failed_jobs": len(self.failed_jobs),
            "cancelled_jobs": len(self.cancelled_jobs),
            "created_at": self.created_at.isoformat(),
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "error_messages": self.error_messages,
            "metadata": self.metadata
        }


class BatchProcessingService:
    """Service for handling batch file processing operations"""
    
    def __init__(self, file_service: Optional[FileProcessingService] = None):
        self.logger = logging.getLogger(__name__)
        self.file_service = file_service or FileProcessingService()
        
        # Batch job storage
        self.active_batches: Dict[str, BatchJob] = {}
        self.batch_semaphores: Dict[str, asyncio.Semaphore] = {}
        
        # Job queue management
        self.job_queue: asyncio.Queue = asyncio.Queue()
        self.processing_tasks: Dict[str, asyncio.Task] = {}
        
        # WebSocket connections for batch updates
        self.websocket_connections: Dict[str, List] = {}
        
        # Performance metrics
        self.metrics = {
            "total_batches_processed": 0,
            "total_files_processed": 0,
            "average_batch_time": 0.0,
            "success_rate": 0.0
        }
    
    async def create_batch_job(
        self,
        files: List[UploadFile],
        operation: FileOperation,
        algorithm: str,
        max_concurrent: int = 3,
        key_size: Optional[int] = None,
        password: Optional[str] = None,
        output_format: str = "binary"
    ) -> BatchJob:
        """Create a new batch processing job"""
        
        # Generate unique batch ID
        batch_id = f"batch_{uuid.uuid4().hex[:8]}_{operation.value}_{algorithm}"
        
        # Validate inputs
        if not files:
            raise ValueError("No files provided for batch processing")
        
        if len(files) > 50:  # Reasonable limit for batch size
            raise ValueError("Batch size exceeds maximum of 50 files")
        
        if max_concurrent < 1 or max_concurrent > 10:
            max_concurrent = min(10, max(1, max_concurrent))
        
        # Create batch job
        batch_job = BatchJob(
            batch_id=batch_id,
            operation=operation,
            algorithm=algorithm,
            max_concurrent=max_concurrent,
            key_size=key_size,
            password=password,
            output_format=output_format
        )
        
        # Calculate total files and estimated size
        batch_job.total_files = len(files)
        
        # Store batch job
        self.active_batches[batch_id] = batch_job
        self.batch_semaphores[batch_id] = asyncio.Semaphore(max_concurrent)
        
        self.logger.info(f"Created batch job {batch_id} with {len(files)} files")
        
        return batch_job
    
    async def process_batch(
        self,
        batch_id: str,
        files: List[UploadFile]
    ) -> None:
        """Process a batch of files concurrently"""
        
        if batch_id not in self.active_batches:
            raise ValueError(f"Batch {batch_id} not found")
        
        batch_job = self.active_batches[batch_id]
        
        try:
            # Update batch status
            batch_job.status = BatchStatus.PROCESSING
            batch_job.started_at = datetime.utcnow()
            
            await self._notify_batch_progress(batch_id, "status", {
                "status": batch_job.status.value,
                "message": "Batch processing started"
            })
            
            # Create individual file processing jobs
            job_tasks = []
            
            for i, file in enumerate(files):
                if not file.filename:
                    self.logger.warning(f"Skipping file {i} in batch {batch_id}: no filename")
                    continue
                
                # Create individual file processing job
                try:
                    file_job = await self.file_service.create_processing_job(
                        file=file,
                        operation=batch_job.operation,
                        algorithm=batch_job.algorithm,
                        key_size=batch_job.key_size,
                        password=batch_job.password,
                        output_format=batch_job.output_format
                    )
                    
                    batch_job.job_ids.append(file_job.job_id)
                    batch_job.total_bytes += file_job.file_info.size
                    
                    # Create processing task with semaphore control
                    task = asyncio.create_task(
                        self._process_single_file_in_batch(
                            batch_id, file_job.job_id, file, batch_job.password
                        )
                    )
                    job_tasks.append(task)
                    
                except Exception as e:
                    self.logger.error(f"Failed to create job for file {file.filename}: {e}")
                    batch_job.error_messages.append(f"Failed to create job for {file.filename}: {str(e)}")
            
            # Wait for all tasks to complete
            if job_tasks:
                results = await asyncio.gather(*job_tasks, return_exceptions=True)
                
                # Process results and update batch status
                for i, result in enumerate(results):
                    if isinstance(result, Exception):
                        self.logger.error(f"Batch {batch_id} task {i} failed: {result}")
                        batch_job.error_messages.append(f"Task {i} failed: {str(result)}")
            
            # Determine final batch status
            await self._finalize_batch_status(batch_id)
            
        except Exception as e:
            # Handle batch processing error
            batch_job.status = BatchStatus.FAILED
            batch_job.completed_at = datetime.utcnow()
            batch_job.error_messages.append(f"Batch processing failed: {str(e)}")
            
            await self._notify_batch_progress(batch_id, "error", {
                "status": batch_job.status.value,
                "error": str(e)
            })
            
            self.logger.error(f"Batch {batch_id} processing failed: {e}")
            raise
    
    async def _process_single_file_in_batch(
        self,
        batch_id: str,
        job_id: str,
        file: UploadFile,
        password: Optional[str]
    ) -> None:
        """Process a single file within a batch with concurrency control"""
        
        batch_job = self.active_batches[batch_id]
        semaphore = self.batch_semaphores[batch_id]
        
        async with semaphore:
            try:
                # Process the file
                await self.file_service.process_file(job_id, file, password)
                
                # Check job status
                file_job = await self.file_service.get_job_status(job_id)
                
                if file_job and file_job.status == ProcessingStatus.COMPLETED:
                    batch_job.completed_jobs.add(job_id)
                    batch_job.processed_bytes += file_job.file_info.size
                elif file_job and file_job.status == ProcessingStatus.FAILED:
                    batch_job.failed_jobs.add(job_id)
                    if file_job.error_message:
                        batch_job.error_messages.append(f"Job {job_id}: {file_job.error_message}")
                elif file_job and file_job.status == ProcessingStatus.CANCELLED:
                    batch_job.cancelled_jobs.add(job_id)
                
                # Update processed files count
                batch_job.processed_files = len(batch_job.completed_jobs) + len(batch_job.failed_jobs) + len(batch_job.cancelled_jobs)
                
                # Notify progress
                await self._notify_batch_progress(batch_id, "progress", {
                    "processed_files": batch_job.processed_files,
                    "total_files": batch_job.total_files,
                    "progress_percentage": batch_job.progress_percentage,
                    "job_id": job_id,
                    "job_status": file_job.status.value if file_job else "unknown"
                })
                
            except Exception as e:
                batch_job.failed_jobs.add(job_id)
                batch_job.processed_files += 1
                batch_job.error_messages.append(f"Job {job_id} failed: {str(e)}")
                
                self.logger.error(f"Failed to process file in batch {batch_id}, job {job_id}: {e}")
    
    async def _finalize_batch_status(self, batch_id: str) -> None:
        """Finalize the batch status based on individual job results"""
        
        batch_job = self.active_batches[batch_id]
        batch_job.completed_at = datetime.utcnow()
        
        total_jobs = len(batch_job.job_ids)
        completed = len(batch_job.completed_jobs)
        failed = len(batch_job.failed_jobs)
        cancelled = len(batch_job.cancelled_jobs)
        
        # Determine final status
        if cancelled > 0 and completed == 0 and failed == 0:
            batch_job.status = BatchStatus.CANCELLED
        elif completed == total_jobs:
            batch_job.status = BatchStatus.COMPLETED
        elif failed == total_jobs:
            batch_job.status = BatchStatus.FAILED
        elif completed > 0:
            batch_job.status = BatchStatus.PARTIAL_SUCCESS
        else:
            batch_job.status = BatchStatus.FAILED
        
        # Update metrics
        self.metrics["total_batches_processed"] += 1
        self.metrics["total_files_processed"] += completed
        
        # Calculate processing time
        if batch_job.started_at:
            processing_time = (batch_job.completed_at - batch_job.started_at).total_seconds()
            # Update average batch time (simple moving average)
            current_avg = self.metrics["average_batch_time"]
            total_batches = self.metrics["total_batches_processed"]
            self.metrics["average_batch_time"] = ((current_avg * (total_batches - 1)) + processing_time) / total_batches
        
        # Update success rate
        if self.metrics["total_files_processed"] > 0:
            self.metrics["success_rate"] = (completed / self.metrics["total_files_processed"]) * 100.0
        
        # Notify completion
        await self._notify_batch_progress(batch_id, "complete", {
            "status": batch_job.status.value,
            "completed_jobs": completed,
            "failed_jobs": failed,
            "cancelled_jobs": cancelled,
            "success_rate": batch_job.success_rate,
            "processing_time": processing_time if batch_job.started_at else 0
        })
        
        self.logger.info(f"Batch {batch_id} completed with status {batch_job.status.value}")
    
    async def get_batch_status(self, batch_id: str) -> Optional[BatchJob]:
        """Get the status of a batch processing job"""
        return self.active_batches.get(batch_id)
    
    async def cancel_batch(self, batch_id: str) -> bool:
        """Cancel a batch processing job"""
        
        if batch_id not in self.active_batches:
            return False
        
        batch_job = self.active_batches[batch_id]
        
        if batch_job.status not in [BatchStatus.PENDING, BatchStatus.PROCESSING]:
            return False
        
        try:
            # Cancel all individual jobs
            cancelled_count = 0
            for job_id in batch_job.job_ids:
                if await self.file_service.cancel_job(job_id):
                    batch_job.cancelled_jobs.add(job_id)
                    cancelled_count += 1
            
            # Update batch status
            batch_job.status = BatchStatus.CANCELLED
            batch_job.completed_at = datetime.utcnow()
            
            await self._notify_batch_progress(batch_id, "status", {
                "status": batch_job.status.value,
                "cancelled_jobs": cancelled_count,
                "message": f"Batch cancelled, {cancelled_count} jobs cancelled"
            })
            
            self.logger.info(f"Cancelled batch {batch_id}, {cancelled_count} jobs cancelled")
            return True
            
        except Exception as e:
            self.logger.error(f"Failed to cancel batch {batch_id}: {e}")
            return False
    
    async def cleanup_batch(self, batch_id: str) -> None:
        """Clean up batch data and associated jobs"""
        
        if batch_id in self.active_batches:
            batch_job = self.active_batches[batch_id]
            
            # Clean up individual jobs
            for job_id in batch_job.job_ids:
                try:
                    await self.file_service.cleanup_job(job_id)
                except Exception as e:
                    self.logger.warning(f"Failed to cleanup job {job_id}: {e}")
            
            # Remove batch data
            del self.active_batches[batch_id]
            
            if batch_id in self.batch_semaphores:
                del self.batch_semaphores[batch_id]
            
            if batch_id in self.websocket_connections:
                del self.websocket_connections[batch_id]
            
            self.logger.info(f"Cleaned up batch {batch_id}")
    
    async def get_active_batches(self) -> List[BatchJob]:
        """Get all active batch processing jobs"""
        return list(self.active_batches.values())
    
    async def get_batch_metrics(self) -> Dict:
        """Get batch processing performance metrics"""
        active_batches = len(self.active_batches)
        processing_batches = len([b for b in self.active_batches.values() if b.status == BatchStatus.PROCESSING])
        
        return {
            **self.metrics,
            "active_batches": active_batches,
            "processing_batches": processing_batches,
            "timestamp": datetime.utcnow().isoformat()
        }
    
    async def add_websocket_connection(self, batch_id: str, websocket) -> None:
        """Add a WebSocket connection for batch progress updates"""
        if batch_id not in self.websocket_connections:
            self.websocket_connections[batch_id] = []
        self.websocket_connections[batch_id].append(websocket)
    
    async def remove_websocket_connection(self, batch_id: str, websocket) -> None:
        """Remove a WebSocket connection"""
        if batch_id in self.websocket_connections:
            try:
                self.websocket_connections[batch_id].remove(websocket)
                if not self.websocket_connections[batch_id]:
                    del self.websocket_connections[batch_id]
            except ValueError:
                pass  # Connection not in list
    
    async def _notify_batch_progress(self, batch_id: str, message_type: str, data: Dict) -> None:
        """Send batch progress update to WebSocket connections"""
        
        # Use the centralized WebSocket manager
        ws_manager = get_websocket_manager()
        
        # Convert message type to MessageType enum
        try:
            msg_type = MessageType(message_type)
        except ValueError:
            msg_type = MessageType.NOTIFICATION
        
        # Send to all connections monitoring this batch
        sent_count = await ws_manager.send_to_resource(batch_id, msg_type, {
            "batch_id": batch_id,
            **data
        })
        
        # Also send to legacy WebSocket connections for backward compatibility
        if batch_id in self.websocket_connections:
            message = {
                "type": message_type,
                "batch_id": batch_id,
                "data": data,
                "timestamp": datetime.utcnow().isoformat()
            }
            
            connections = self.websocket_connections[batch_id].copy()
            for websocket in connections:
                try:
                    await websocket.send_json(message)
                except Exception as e:
                    self.logger.warning(f"Failed to send batch WebSocket message: {e}")
                    # Remove failed connection
                    await self.remove_websocket_connection(batch_id, websocket)


# Global service instance
_batch_service_instance = None


def get_batch_service() -> BatchProcessingService:
    """Get the global batch processing service instance"""
    global _batch_service_instance
    if _batch_service_instance is None:
        _batch_service_instance = BatchProcessingService()
    return _batch_service_instance