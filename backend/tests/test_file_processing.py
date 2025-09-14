"""
Integration tests for file processing endpoints
"""

import asyncio
import io
import json
import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, patch

from main import app
from app.models.files import FileOperation, ProcessingStatus
from app.services.file_service import FileProcessingService, get_file_service


@pytest.fixture
def client():
    """Test client fixture"""
    from app.core.config import get_settings, Settings
    
    # Override settings for testing
    def get_test_settings():
        return Settings(
            DEBUG=True,
            SECRET_KEY="test-secret-key",
            CORS_ORIGINS=["http://localhost:3000"],
            ALLOWED_HOSTS=["localhost", "testserver", "*"],  # Allow all hosts for testing
            RATE_LIMIT_REQUESTS=1000,  # High limit for testing
            RATE_LIMIT_WINDOW=60,
        )
    
    # Override the file service dependency with test mode
    def get_test_file_service():
        return FileProcessingService(test_mode=True)
    
    app.dependency_overrides[get_settings] = get_test_settings
    app.dependency_overrides[get_file_service] = get_test_file_service
    
    client = TestClient(app)
    
    yield client
    
    # Clean up dependency overrides
    app.dependency_overrides.clear()


@pytest.fixture
def sample_file():
    """Sample file for testing"""
    content = b"This is a test file content for encryption testing."
    return ("test.txt", io.BytesIO(content), "text/plain")


@pytest.fixture
def large_sample_file():
    """Large sample file for testing streaming"""
    content = b"A" * (1024 * 1024)  # 1MB file
    return ("large_test.txt", io.BytesIO(content), "text/plain")


class TestFileUpload:
    """Test file upload functionality"""
    
    def test_upload_file_for_encryption(self, client, sample_file):
        """Test uploading a file for encryption"""
        filename, file_content, content_type = sample_file
        
        response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
                "key_size": 256,
                "output_format": "binary"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "job_id" in data
        assert data["status"] == "pending"
        assert "websocket_url" in data
        assert data["websocket_url"].startswith("/api/files/ws/")
        assert "estimated_processing_time" in data
    
    def test_upload_file_for_hashing(self, client, sample_file):
        """Test uploading a file for hashing"""
        filename, file_content, content_type = sample_file
        
        response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "hash",
                "algorithm": "sha256",
                "output_format": "hex"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "job_id" in data
        assert data["status"] == "pending"
        assert "websocket_url" in data
    
    def test_upload_file_with_password(self, client, sample_file):
        """Test uploading a file with password protection"""
        filename, file_content, content_type = sample_file
        
        response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
                "password": "test_password_123",
                "output_format": "base64"
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "job_id" in data
    
    def test_upload_invalid_algorithm(self, client, sample_file):
        """Test uploading with invalid algorithm"""
        filename, file_content, content_type = sample_file
        
        response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "encrypt",
                "algorithm": "invalid_algorithm",
            }
        )
        
        assert response.status_code == 422  # Validation error
    
    def test_upload_no_file(self, client):
        """Test upload without file"""
        response = client.post(
            "/api/files/upload",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
            }
        )
        
        assert response.status_code == 422  # Missing file
    
    def test_upload_large_file(self, client, large_sample_file):
        """Test uploading a large file"""
        filename, file_content, content_type = large_sample_file
        
        response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "hash",
                "algorithm": "sha256",
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "job_id" in data
        assert data["estimated_processing_time"] > 0


class TestBatchProcessing:
    """Test batch file processing functionality"""
    
    def test_batch_upload_multiple_files(self, client):
        """Test batch uploading multiple files"""
        files = [
            ("file1.txt", io.BytesIO(b"Content 1"), "text/plain"),
            ("file2.txt", io.BytesIO(b"Content 2"), "text/plain"),
            ("file3.txt", io.BytesIO(b"Content 3"), "text/plain"),
        ]
        
        response = client.post(
            "/api/files/batch",
            files=[("files", (name, content, ctype)) for name, content, ctype in files],
            data={
                "operation": "hash",
                "algorithm": "sha256",
                "max_concurrent": 2
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "batch_id" in data
        assert "job_ids" in data
        assert len(data["job_ids"]) == 3
        assert data["total_files"] == 3
        assert data["status"] == "processing"
        assert "websocket_url" in data
    
    def test_batch_upload_empty_list(self, client):
        """Test batch upload with no files"""
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
            }
        )
        
        assert response.status_code == 400
        assert "No files provided" in response.json()["detail"]
    
    def test_batch_upload_too_many_files(self, client):
        """Test batch upload with too many files"""
        files = [(f"file{i}.txt", io.BytesIO(b"Content"), "text/plain") for i in range(25)]
        
        response = client.post(
            "/api/files/batch",
            files=[("files", (name, content, ctype)) for name, content, ctype in files],
            data={
                "operation": "hash",
                "algorithm": "sha256",
            }
        )
        
        assert response.status_code == 400
        assert "exceeds maximum" in response.json()["detail"]


class TestJobManagement:
    """Test job status and management functionality"""
    
    @patch('app.services.file_service.FileProcessingService.get_job_status')
    def test_get_job_status(self, mock_get_status, client):
        """Test getting job status"""
        from app.models.files import FileProcessingJob, FileInfo, ProcessingProgress
        from datetime import datetime
        
        # Mock job data
        mock_job = FileProcessingJob(
            job_id="test-job-123",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            status=ProcessingStatus.PROCESSING,
            progress=ProcessingProgress(
                processed_bytes=500,
                total_bytes=1000,
                percentage=50.0
            ),
            file_info=FileInfo(
                filename="test.txt",
                size=1000,
                mime_type="text/plain",
                checksum="abc123"
            ),
            created_at=datetime.utcnow()
        )
        
        mock_get_status.return_value = mock_job
        
        response = client.get("/api/files/job/test-job-123")
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["job_id"] == "test-job-123"
        assert data["status"] == "processing"
        assert data["progress"]["percentage"] == 50.0
        assert data["file_info"]["filename"] == "test.txt"
    
    @patch('app.services.file_service.FileProcessingService.get_job_status')
    def test_get_nonexistent_job(self, mock_get_status, client):
        """Test getting status of non-existent job"""
        mock_get_status.return_value = None
        
        response = client.get("/api/files/job/nonexistent-job")
        
        assert response.status_code == 404
        assert "not found" in response.json()["detail"]
    
    @patch('app.services.file_service.FileProcessingService.cancel_job')
    def test_cancel_job(self, mock_cancel, client):
        """Test cancelling a job"""
        mock_cancel.return_value = True
        
        response = client.delete("/api/files/job/test-job-123")
        
        assert response.status_code == 200
        assert "cancelled successfully" in response.json()["message"]
    
    @patch('app.services.file_service.FileProcessingService.cancel_job')
    def test_cancel_nonexistent_job(self, mock_cancel, client):
        """Test cancelling non-existent job"""
        mock_cancel.return_value = False
        
        response = client.delete("/api/files/job/nonexistent-job")
        
        assert response.status_code == 400
        assert "could not be cancelled" in response.json()["detail"]
    
    @patch('app.services.file_service.FileProcessingService.get_active_jobs')
    def test_list_active_jobs(self, mock_get_jobs, client):
        """Test listing active jobs"""
        from app.models.files import FileProcessingJob, FileInfo, ProcessingProgress
        from datetime import datetime
        
        mock_jobs = [
            FileProcessingJob(
                job_id=f"job-{i}",
                operation=FileOperation.ENCRYPT,
                algorithm="aes-gcm",
                status=ProcessingStatus.PROCESSING,
                progress=ProcessingProgress(
                    processed_bytes=i * 100,
                    total_bytes=1000,
                    percentage=i * 10.0
                ),
                file_info=FileInfo(
                    filename=f"file{i}.txt",
                    size=1000,
                    mime_type="text/plain",
                    checksum=f"hash{i}"
                ),
                created_at=datetime.utcnow()
            )
            for i in range(3)
        ]
        
        mock_get_jobs.return_value = mock_jobs
        
        response = client.get("/api/files/jobs")
        
        assert response.status_code == 200
        data = response.json()
        
        assert len(data) == 3
        assert all("job_id" in job for job in data)


class TestFileDownload:
    """Test file download functionality"""
    
    @patch('app.services.file_service.FileProcessingService.get_job_status')
    @patch('app.services.file_service.FileProcessingService.get_job_result')
    def test_download_completed_file(self, mock_get_result, mock_get_status, client):
        """Test downloading a completed file"""
        from app.models.files import FileProcessingJob, FileInfo, ProcessingProgress
        from datetime import datetime
        
        # Mock completed job
        mock_job = FileProcessingJob(
            job_id="test-job-123",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            status=ProcessingStatus.COMPLETED,
            progress=ProcessingProgress(
                processed_bytes=1000,
                total_bytes=1000,
                percentage=100.0
            ),
            file_info=FileInfo(
                filename="test.txt",
                size=1000,
                mime_type="text/plain",
                checksum="abc123"
            ),
            created_at=datetime.utcnow()
        )
        
        mock_get_status.return_value = mock_job
        mock_get_result.return_value = b"encrypted_file_content"
        
        response = client.get("/api/files/job/test-job-123/download")
        
        assert response.status_code == 200
        assert response.headers["content-type"] == "application/octet-stream"
        assert "test.txt.encrypted" in response.headers["content-disposition"]
        assert response.content == b"encrypted_file_content"
    
    @patch('app.services.file_service.FileProcessingService.get_job_status')
    def test_download_incomplete_job(self, mock_get_status, client):
        """Test downloading from incomplete job"""
        from app.models.files import FileProcessingJob, FileInfo, ProcessingProgress
        from datetime import datetime
        
        mock_job = FileProcessingJob(
            job_id="test-job-123",
            operation=FileOperation.ENCRYPT,
            algorithm="aes-gcm",
            status=ProcessingStatus.PROCESSING,
            progress=ProcessingProgress(
                processed_bytes=500,
                total_bytes=1000,
                percentage=50.0
            ),
            file_info=FileInfo(
                filename="test.txt",
                size=1000,
                mime_type="text/plain",
                checksum="abc123"
            ),
            created_at=datetime.utcnow()
        )
        
        mock_get_status.return_value = mock_job
        
        response = client.get("/api/files/job/test-job-123/download")
        
        assert response.status_code == 400
        assert "not completed" in response.json()["detail"]
    
    @patch('app.services.file_service.FileProcessingService.get_job_status')
    def test_download_nonexistent_job(self, mock_get_status, client):
        """Test downloading from non-existent job"""
        mock_get_status.return_value = None
        
        response = client.get("/api/files/job/nonexistent/download")
        
        assert response.status_code == 404
        assert "not found" in response.json()["detail"]


class TestServiceHealth:
    """Test file service health endpoint"""
    
    @patch('app.services.file_service.FileProcessingService.get_active_jobs')
    def test_file_service_health(self, mock_get_jobs, client):
        """Test file service health check"""
        from app.models.files import FileProcessingJob, FileInfo, ProcessingProgress
        from datetime import datetime
        
        mock_jobs = [
            FileProcessingJob(
                job_id="job-1",
                operation=FileOperation.ENCRYPT,
                algorithm="aes-gcm",
                status=ProcessingStatus.PROCESSING,
                progress=ProcessingProgress(
                    processed_bytes=500,
                    total_bytes=1000,
                    percentage=50.0
                ),
                file_info=FileInfo(
                    filename="file1.txt",
                    size=1000,
                    mime_type="text/plain",
                    checksum="hash1"
                ),
                created_at=datetime.utcnow()
            ),
            FileProcessingJob(
                job_id="job-2",
                operation=FileOperation.HASH,
                algorithm="sha256",
                status=ProcessingStatus.PENDING,
                progress=ProcessingProgress(
                    processed_bytes=0,
                    total_bytes=2000,
                    percentage=0.0
                ),
                file_info=FileInfo(
                    filename="file2.txt",
                    size=2000,
                    mime_type="text/plain",
                    checksum="hash2"
                ),
                created_at=datetime.utcnow()
            )
        ]
        
        mock_get_jobs.return_value = mock_jobs
        
        response = client.get("/api/files/health")
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["status"] == "healthy"
        assert data["service"] == "file-processing"
        assert data["active_jobs"] == 2
        assert data["processing_jobs"] == 1
        assert data["pending_jobs"] == 1


class TestWebSocketIntegration:
    """Test WebSocket functionality for progress updates"""
    
    def test_websocket_connection(self, client):
        """Test WebSocket connection establishment"""
        with client.websocket_connect("/api/files/ws/test-job-123") as websocket:
            # Test ping/pong
            websocket.send_text("ping")
            data = websocket.receive_text()
            assert data == "pong"
            
            # Test status request
            websocket.send_text("status")
            # Note: In real implementation, this would return job status
            # For now, we just test the connection works
    
    def test_batch_websocket_connection(self, client):
        """Test batch WebSocket connection"""
        with client.websocket_connect("/api/files/ws/batch/test-batch-123") as websocket:
            websocket.send_text("ping")
            data = websocket.receive_text()
            assert data == "pong"


# Integration test for complete workflow
class TestCompleteWorkflow:
    """Test complete file processing workflow"""
    
    def test_complete_encryption_workflow(self, client, sample_file):
        """Test complete file encryption workflow"""
        filename, file_content, content_type = sample_file
        
        # 1. Upload file
        upload_response = client.post(
            "/api/files/upload",
            files={"file": (filename, file_content, content_type)},
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
                "key_size": 256
            }
        )
        
        assert upload_response.status_code == 200
        job_id = upload_response.json()["job_id"]
        
        # 2. Check job status
        status_response = client.get(f"/api/files/job/{job_id}")
        assert status_response.status_code == 200
        
        # 3. List active jobs
        jobs_response = client.get("/api/files/jobs")
        assert jobs_response.status_code == 200
        job_ids = [job["job_id"] for job in jobs_response.json()]
        assert job_id in job_ids
        
        # 4. Test health endpoint
        health_response = client.get("/api/files/health")
        assert health_response.status_code == 200
        assert health_response.json()["status"] == "healthy"