"""
Tests for batch processing functionality
"""

import asyncio
import pytest
from datetime import datetime
from io import BytesIO
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi import UploadFile

from app.models.files import FileOperation, ProcessingStatus
from app.services.batch_service import BatchProcessingService, BatchStatus, BatchJob
from app.services.file_service import FileProcessingService


class TestBatchProcessingService:
    """Test cases for BatchProcessingService"""
    
    @pytest.fixture
    def mock_file_service(self):
        """Create a mock file service"""
        service = MagicMock(spec=FileProcessingService)
        service.create_processing_job = AsyncMock()
        service.process_file = AsyncMock()
        service.get_job_status = AsyncMock()
        service.cancel_job = AsyncMock()
        service.cleanup_job = AsyncMock()
        return service
    
    @pytest.fixture
    def batch_service(self, mock_file_service):
        """Create batch service with mock file service"""
        return BatchProcessingService(file_service=mock_file_service)
    
    @pytest.fixture
    def sample_files(self):
        """Create sample upload files for testing"""
        files = []
        for i in range(3):
            content = f"test content {i}".encode()
            file = UploadFile(
                file=BytesIO(content),
                filename=f"test{i}.txt",
                headers={"content-type": "text/plain"}
            )
            files.append(file)
        return files
    
    async def test_create_batch_job(self, batch_service, sample_files):
        """Test creating a batch processing job"""
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            max_concurrent=2
        )
        
        assert batch_job is not None
        assert batch_job.operation == FileOperation.ENCRYPT
        assert batch_job.algorithm == "aes-gcm"
        assert batch_job.max_concurrent == 2
        assert batch_job.total_files == 3
        assert batch_job.status == BatchStatus.PENDING
        assert batch_job.batch_id in batch_service.active_batches
    
    async def test_create_batch_job_validation(self, batch_service):
        """Test batch job creation validation"""
        # Test empty files
        with pytest.raises(ValueError, match="No files provided"):
            await batch_service.create_batch_job(
                files=[],
                operation=FileOperation.ENCRYPT,
                algorithm="aes-gcm"
            )
        
        # Test too many files
        large_file_list = [MagicMock() for _ in range(51)]
        with pytest.raises(ValueError, match="exceeds maximum of 50 files"):
            await batch_service.create_batch_job(
                files=large_file_list,
                operation=FileOperation.ENCRYPT,
                algorithm="aes-gcm"
            )
    
    async def test_process_batch_success(self, batch_service, sample_files, mock_file_service):
        """Test successful batch processing"""
        # Setup mock responses
        mock_jobs = []
        for i, file in enumerate(sample_files):
            mock_job = MagicMock()
            mock_job.job_id = f"job_{i}"
            mock_job.file_info.size = 100
            mock_jobs.append(mock_job)
        
        mock_file_service.create_processing_job.side_effect = mock_jobs
        
        # Mock successful processing
        async def mock_process_file(job_id, file, password):
            await asyncio.sleep(0.01)  # Simulate processing time
        
        mock_file_service.process_file.side_effect = mock_process_file
        
        # Mock job status as completed
        def mock_get_job_status(job_id):
            mock_status = MagicMock()
            mock_status.status = ProcessingStatus.COMPLETED
            mock_status.file_info.size = 100
            return mock_status
        
        mock_file_service.get_job_status.side_effect = mock_get_job_status
        
        # Create and process batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        await batch_service.process_batch(batch_job.batch_id, sample_files)
        
        # Verify batch completion
        assert batch_job.status == BatchStatus.COMPLETED
        assert len(batch_job.completed_jobs) == 3
        assert len(batch_job.failed_jobs) == 0
        assert batch_job.progress_percentage == 100.0
        assert batch_job.success_rate == 100.0
    
    async def test_process_batch_partial_failure(self, batch_service, sample_files, mock_file_service):
        """Test batch processing with some failures"""
        # Setup mock responses
        mock_jobs = []
        for i, file in enumerate(sample_files):
            mock_job = MagicMock()
            mock_job.job_id = f"job_{i}"
            mock_job.file_info.size = 100
            mock_jobs.append(mock_job)
        
        mock_file_service.create_processing_job.side_effect = mock_jobs
        
        # Mock processing with one failure
        async def mock_process_file(job_id, file, password):
            if job_id == "job_1":
                raise Exception("Processing failed")
            await asyncio.sleep(0.01)
        
        mock_file_service.process_file.side_effect = mock_process_file
        
        # Mock job status
        def mock_get_job_status(job_id):
            mock_status = MagicMock()
            if job_id == "job_1":
                mock_status.status = ProcessingStatus.FAILED
                mock_status.error_message = "Processing failed"
            else:
                mock_status.status = ProcessingStatus.COMPLETED
            mock_status.file_info.size = 100
            return mock_status
        
        mock_file_service.get_job_status.side_effect = mock_get_job_status
        
        # Create and process batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        await batch_service.process_batch(batch_job.batch_id, sample_files)
        
        # Verify partial success
        assert batch_job.status == BatchStatus.PARTIAL_SUCCESS
        assert len(batch_job.completed_jobs) == 2
        assert len(batch_job.failed_jobs) == 1
        assert batch_job.progress_percentage == 100.0
        assert batch_job.success_rate == 66.67  # 2/3 success rate
    
    async def test_cancel_batch(self, batch_service, sample_files, mock_file_service):
        """Test cancelling a batch processing job"""
        # Setup mock
        mock_file_service.cancel_job.return_value = True
        
        # Create batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Add some job IDs
        batch_job.job_ids = ["job_1", "job_2", "job_3"]
        
        # Cancel batch
        success = await batch_service.cancel_batch(batch_job.batch_id)
        
        assert success is True
        assert batch_job.status == BatchStatus.CANCELLED
        assert len(batch_job.cancelled_jobs) == 3
        
        # Verify individual jobs were cancelled
        assert mock_file_service.cancel_job.call_count == 3
    
    async def test_batch_metrics(self, batch_service, sample_files):
        """Test batch processing metrics"""
        # Create a batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Get metrics
        metrics = await batch_service.get_batch_metrics()
        
        assert "total_batches_processed" in metrics
        assert "total_files_processed" in metrics
        assert "average_batch_time" in metrics
        assert "success_rate" in metrics
        assert "active_batches" in metrics
        assert "processing_batches" in metrics
        assert metrics["active_batches"] == 1
    
    async def test_cleanup_batch(self, batch_service, sample_files, mock_file_service):
        """Test cleaning up batch data"""
        # Create batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        batch_id = batch_job.batch_id
        batch_job.job_ids = ["job_1", "job_2"]
        
        # Cleanup batch
        await batch_service.cleanup_batch(batch_id)
        
        # Verify cleanup
        assert batch_id not in batch_service.active_batches
        assert batch_id not in batch_service.batch_semaphores
        assert mock_file_service.cleanup_job.call_count == 2
    
    async def test_websocket_notifications(self, batch_service, sample_files):
        """Test WebSocket notification system"""
        # Create batch
        batch_job = await batch_service.create_batch_job(
            files=sample_files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Mock WebSocket
        mock_websocket = AsyncMock()
        
        # Add WebSocket connection
        await batch_service.add_websocket_connection(batch_job.batch_id, mock_websocket)
        
        # Send notification
        await batch_service._notify_batch_progress(
            batch_job.batch_id,
            "test",
            {"message": "test notification"}
        )
        
        # Verify WebSocket was called
        mock_websocket.send_json.assert_called_once()
        
        # Remove WebSocket connection
        await batch_service.remove_websocket_connection(batch_job.batch_id, mock_websocket)
        
        assert batch_job.batch_id not in batch_service.websocket_connections


class TestBatchJob:
    """Test cases for BatchJob model"""
    
    def test_batch_job_creation(self):
        """Test BatchJob creation and initialization"""
        batch_job = BatchJob(
            batch_id="test_batch",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            max_concurrent=3
        )
        
        assert batch_job.batch_id == "test_batch"
        assert batch_job.operation == FileOperation.ENCRYPT
        assert batch_job.algorithm == "aes-gcm"
        assert batch_job.max_concurrent == 3
        assert batch_job.status == BatchStatus.PENDING
        assert batch_job.total_files == 0
        assert batch_job.processed_files == 0
    
    def test_progress_percentage_calculation(self):
        """Test progress percentage calculation"""
        batch_job = BatchJob(
            batch_id="test_batch",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Test with no files
        assert batch_job.progress_percentage == 0.0
        
        # Test with files
        batch_job.total_files = 10
        batch_job.processed_files = 3
        assert batch_job.progress_percentage == 30.0
        
        # Test completion
        batch_job.processed_files = 10
        assert batch_job.progress_percentage == 100.0
    
    def test_success_rate_calculation(self):
        """Test success rate calculation"""
        batch_job = BatchJob(
            batch_id="test_batch",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Test with no completed jobs
        assert batch_job.success_rate == 0.0
        
        # Test with mixed results
        batch_job.completed_jobs = {"job_1", "job_2", "job_3"}
        batch_job.failed_jobs = {"job_4"}
        assert batch_job.success_rate == 75.0  # 3/4 success rate
        
        # Test with all successful
        batch_job.failed_jobs = set()
        assert batch_job.success_rate == 100.0
    
    def test_to_dict_conversion(self):
        """Test converting BatchJob to dictionary"""
        batch_job = BatchJob(
            batch_id="test_batch",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        batch_job.total_files = 5
        batch_job.processed_files = 3
        batch_job.completed_jobs = {"job_1", "job_2"}
        batch_job.failed_jobs = {"job_3"}
        
        result = batch_job.to_dict()
        
        assert result["batch_id"] == "test_batch"
        assert result["operation"] == "encrypt"
        assert result["algorithm"] == "aes-gcm"
        assert result["status"] == "pending"
        assert result["total_files"] == 5
        assert result["processed_files"] == 3
        assert result["completed_jobs"] == 2
        assert result["failed_jobs"] == 1
        assert result["progress_percentage"] == 60.0


class TestBatchProcessingPerformance:
    """Performance tests for batch processing"""
    
    @pytest.fixture
    def batch_service(self):
        """Create batch service for performance testing"""
        mock_file_service = MagicMock(spec=FileProcessingService)
        mock_file_service.create_processing_job = AsyncMock()
        mock_file_service.process_file = AsyncMock()
        mock_file_service.get_job_status = AsyncMock()
        return BatchProcessingService(file_service=mock_file_service)
    
    async def test_concurrent_processing_limits(self, batch_service):
        """Test that concurrent processing respects limits"""
        # Create files
        files = []
        for i in range(10):
            content = f"test content {i}".encode()
            file = UploadFile(
                file=BytesIO(content),
                filename=f"test{i}.txt",
                headers={"content-type": "text/plain"}
            )
            files.append(file)
        
        # Track concurrent executions
        concurrent_count = 0
        max_concurrent_seen = 0
        
        async def mock_process_file(job_id, file, password):
            nonlocal concurrent_count, max_concurrent_seen
            concurrent_count += 1
            max_concurrent_seen = max(max_concurrent_seen, concurrent_count)
            await asyncio.sleep(0.1)  # Simulate processing time
            concurrent_count -= 1
        
        batch_service.file_service.process_file.side_effect = mock_process_file
        
        # Mock job creation and status
        def mock_create_job(file, operation, algorithm, **kwargs):
            mock_job = MagicMock()
            mock_job.job_id = f"job_{file.filename}"
            mock_job.file_info.size = 100
            return mock_job
        
        batch_service.file_service.create_processing_job.side_effect = mock_create_job
        
        def mock_get_status(job_id):
            mock_status = MagicMock()
            mock_status.status = ProcessingStatus.COMPLETED
            mock_status.file_info.size = 100
            return mock_status
        
        batch_service.file_service.get_job_status.side_effect = mock_get_status
        
        # Create batch with max_concurrent=3
        batch_job = await batch_service.create_batch_job(
            files=files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            max_concurrent=3
        )
        
        # Process batch
        await batch_service.process_batch(batch_job.batch_id, files)
        
        # Verify concurrency was limited
        assert max_concurrent_seen <= 3
        assert batch_job.status == BatchStatus.COMPLETED
    
    async def test_large_batch_processing(self, batch_service):
        """Test processing a large batch of files"""
        # Create a larger batch
        files = []
        for i in range(20):
            content = f"test content {i}".encode()
            file = UploadFile(
                file=BytesIO(content),
                filename=f"test{i}.txt",
                headers={"content-type": "text/plain"}
            )
            files.append(file)
        
        # Mock fast processing
        async def mock_process_file(job_id, file, password):
            await asyncio.sleep(0.01)  # Fast processing
        
        batch_service.file_service.process_file.side_effect = mock_process_file
        
        # Mock job creation and status
        def mock_create_job(file, operation, algorithm, **kwargs):
            mock_job = MagicMock()
            mock_job.job_id = f"job_{file.filename}"
            mock_job.file_info.size = 100
            return mock_job
        
        batch_service.file_service.create_processing_job.side_effect = mock_create_job
        
        def mock_get_status(job_id):
            mock_status = MagicMock()
            mock_status.status = ProcessingStatus.COMPLETED
            mock_status.file_info.size = 100
            return mock_status
        
        batch_service.file_service.get_job_status.side_effect = mock_get_status
        
        # Measure processing time
        start_time = datetime.utcnow()
        
        batch_job = await batch_service.create_batch_job(
            files=files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            max_concurrent=5
        )
        
        await batch_service.process_batch(batch_job.batch_id, files)
        
        end_time = datetime.utcnow()
        processing_time = (end_time - start_time).total_seconds()
        
        # Verify performance
        assert batch_job.status == BatchStatus.COMPLETED
        assert len(batch_job.completed_jobs) == 20
        assert processing_time < 5.0  # Should complete within 5 seconds
        
        # Check throughput
        throughput = 20 / processing_time  # files per second
        assert throughput > 4  # Should process at least 4 files per second


class TestBatchProcessingErrorHandling:
    """Error handling tests for batch processing"""
    
    @pytest.fixture
    def batch_service(self):
        """Create batch service for error testing"""
        mock_file_service = MagicMock(spec=FileProcessingService)
        return BatchProcessingService(file_service=mock_file_service)
    
    async def test_file_processing_errors(self, batch_service):
        """Test handling of file processing errors"""
        files = []
        for i in range(3):
            content = f"test content {i}".encode()
            file = UploadFile(
                file=BytesIO(content),
                filename=f"test{i}.txt",
                headers={"content-type": "text/plain"}
            )
            files.append(file)
        
        # Mock job creation
        def mock_create_job(file, operation, algorithm, **kwargs):
            mock_job = MagicMock()
            mock_job.job_id = f"job_{file.filename}"
            mock_job.file_info.size = 100
            return mock_job
        
        batch_service.file_service.create_processing_job.side_effect = mock_create_job
        
        # Mock processing with errors
        async def mock_process_file(job_id, file, password):
            if "test1" in job_id:
                raise Exception("Network error")
            elif "test2" in job_id:
                raise Exception("Disk full")
            await asyncio.sleep(0.01)
        
        batch_service.file_service.process_file.side_effect = mock_process_file
        
        # Mock job status
        def mock_get_status(job_id):
            mock_status = MagicMock()
            if "test1" in job_id or "test2" in job_id:
                mock_status.status = ProcessingStatus.FAILED
                mock_status.error_message = "Processing failed"
            else:
                mock_status.status = ProcessingStatus.COMPLETED
            mock_status.file_info.size = 100
            return mock_status
        
        batch_service.file_service.get_job_status.side_effect = mock_get_status
        
        # Process batch
        batch_job = await batch_service.create_batch_job(
            files=files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        await batch_service.process_batch(batch_job.batch_id, files)
        
        # Verify error handling
        assert batch_job.status == BatchStatus.PARTIAL_SUCCESS
        assert len(batch_job.completed_jobs) == 1
        assert len(batch_job.failed_jobs) == 2
        assert len(batch_job.error_messages) >= 2
    
    async def test_batch_creation_errors(self, batch_service):
        """Test error handling during batch creation"""
        # Test with invalid parameters
        files = [MagicMock()]
        
        # Mock job creation failure
        batch_service.file_service.create_processing_job.side_effect = Exception("Job creation failed")
        
        # This should not raise an exception but handle it gracefully
        batch_job = await batch_service.create_batch_job(
            files=files,
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm"
        )
        
        # Process should handle job creation failures
        await batch_service.process_batch(batch_job.batch_id, files)
        
        # Verify error was handled
        assert len(batch_job.error_messages) > 0