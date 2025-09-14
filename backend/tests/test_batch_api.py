"""
Integration tests for batch processing API endpoints
"""

import asyncio
import pytest
from io import BytesIO
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from fastapi import UploadFile

from app.main import app
from app.models.files import FileOperation, ProcessingStatus
from app.services.batch_service import BatchProcessingService, BatchStatus


class TestBatchProcessingAPI:
    """Integration tests for batch processing API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @pytest.fixture
    def sample_files(self):
        """Create sample files for testing"""
        files = []
        for i in range(3):
            content = f"test content {i}".encode()
            files.append(("files", (f"test{i}.txt", BytesIO(content), "text/plain")))
        return files
    
    @patch('app.services.batch_service.get_batch_service')
    def test_batch_upload_success(self, mock_get_service, client, sample_files):
        """Test successful batch file upload"""
        # Mock batch service
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock batch job creation
        mock_batch_job = MagicMock()
        mock_batch_job.batch_id = "test_batch_123"
        mock_batch_job.job_ids = ["job_1", "job_2", "job_3"]
        mock_batch_job.total_files = 3
        mock_service.create_batch_job = AsyncMock(return_value=mock_batch_job)
        
        # Make request
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
                "max_concurrent": "2"
            },
            files=sample_files
        )
        
        # Verify response
        assert response.status_code == 200
        data = response.json()
        assert data["batch_id"] == "test_batch_123"
        assert data["total_files"] == 3
        assert len(data["job_ids"]) == 3
        assert "websocket_url" in data
        
        # Verify service was called correctly
        mock_service.create_batch_job.assert_called_once()
    
    @patch('app.services.batch_service.get_batch_service')
    def test_batch_upload_validation_errors(self, mock_get_service, client):
        """Test batch upload validation errors"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Test no files
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm"
            },
            files=[]
        )
        assert response.status_code == 400
        
        # Test invalid operation
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "invalid_op",
                "algorithm": "aes-gcm"
            },
            files=[("files", ("test.txt", BytesIO(b"test"), "text/plain"))]
        )
        assert response.status_code == 422  # Validation error
    
    @patch('app.services.batch_service.get_batch_service')
    def test_batch_upload_service_error(self, mock_get_service, client, sample_files):
        """Test batch upload with service error"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock service error
        mock_service.create_batch_job = AsyncMock(side_effect=ValueError("Invalid batch parameters"))
        
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm"
            },
            files=sample_files
        )
        
        assert response.status_code == 400
        assert "Invalid batch parameters" in response.json()["detail"]
    
    @patch('app.services.batch_service.get_batch_service')
    def test_get_batch_status(self, mock_get_service, client):
        """Test getting batch status"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock batch job
        mock_batch_job = MagicMock()
        mock_batch_job.to_dict.return_value = {
            "batch_id": "test_batch_123",
            "status": "processing",
            "total_files": 3,
            "processed_files": 1,
            "progress_percentage": 33.33
        }
        mock_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        
        response = client.get("/api/files/batch/test_batch_123")
        
        assert response.status_code == 200
        data = response.json()
        assert data["batch_id"] == "test_batch_123"
        assert data["status"] == "processing"
        assert data["total_files"] == 3
    
    @patch('app.services.batch_service.get_batch_service')
    def test_get_batch_status_not_found(self, mock_get_service, client):
        """Test getting status of non-existent batch"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        mock_service.get_batch_status = AsyncMock(return_value=None)
        
        response = client.get("/api/files/batch/nonexistent_batch")
        
        assert response.status_code == 404
        assert "not found" in response.json()["detail"]
    
    @patch('app.services.batch_service.get_batch_service')
    def test_cancel_batch(self, mock_get_service, client):
        """Test cancelling a batch"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        mock_service.cancel_batch = AsyncMock(return_value=True)
        
        response = client.delete("/api/files/batch/test_batch_123")
        
        assert response.status_code == 200
        assert "cancelled successfully" in response.json()["message"]
        mock_service.cancel_batch.assert_called_once_with("test_batch_123")
    
    @patch('app.services.batch_service.get_batch_service')
    def test_cancel_batch_failure(self, mock_get_service, client):
        """Test cancelling a batch that cannot be cancelled"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        mock_service.cancel_batch = AsyncMock(return_value=False)
        
        response = client.delete("/api/files/batch/test_batch_123")
        
        assert response.status_code == 400
        assert "could not be cancelled" in response.json()["detail"]
    
    @patch('app.services.batch_service.get_batch_service')
    def test_list_active_batches(self, mock_get_service, client):
        """Test listing active batches"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock active batches
        mock_batch1 = MagicMock()
        mock_batch1.to_dict.return_value = {"batch_id": "batch_1", "status": "processing"}
        mock_batch2 = MagicMock()
        mock_batch2.to_dict.return_value = {"batch_id": "batch_2", "status": "completed"}
        
        mock_service.get_active_batches = AsyncMock(return_value=[mock_batch1, mock_batch2])
        
        response = client.get("/api/files/batches")
        
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert data[0]["batch_id"] == "batch_1"
        assert data[1]["batch_id"] == "batch_2"
    
    @patch('app.services.batch_service.get_batch_service')
    def test_get_batch_metrics(self, mock_get_service, client):
        """Test getting batch metrics"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock batch job
        mock_batch_job = MagicMock()
        mock_batch_job.started_at = None
        mock_batch_job.completed_at = None
        mock_batch_job.processed_files = 5
        mock_batch_job.success_rate = 80.0
        mock_batch_job.total_files = 10
        mock_batch_job.completed_jobs = {"job_1", "job_2", "job_3", "job_4"}
        mock_batch_job.failed_jobs = {"job_5"}
        mock_batch_job.cancelled_jobs = set()
        mock_batch_job.total_bytes = 1000
        mock_batch_job.processed_bytes = 800
        mock_batch_job.error_messages = ["Error 1"]
        mock_batch_job.status = BatchStatus.PROCESSING
        
        mock_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        
        response = client.get("/api/files/batch/test_batch_123/metrics")
        
        assert response.status_code == 200
        data = response.json()
        assert data["batch_id"] == "test_batch_123"
        assert data["success_rate"] == 80.0
        assert data["total_files"] == 10
        assert data["completed_files"] == 4
        assert data["failed_files"] == 1
        assert data["error_count"] == 1
    
    @patch('app.services.batch_service.get_batch_service')
    def test_get_processing_metrics(self, mock_get_service, client):
        """Test getting overall processing metrics"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        mock_metrics = {
            "total_batches_processed": 10,
            "total_files_processed": 100,
            "average_batch_time": 45.5,
            "success_rate": 95.0,
            "active_batches": 2,
            "processing_batches": 1
        }
        mock_service.get_batch_metrics = AsyncMock(return_value=mock_metrics)
        
        response = client.get("/api/files/metrics")
        
        assert response.status_code == 200
        data = response.json()
        assert data["total_batches_processed"] == 10
        assert data["success_rate"] == 95.0
        assert data["active_batches"] == 2
    
    @patch('app.services.batch_service.get_batch_service')
    @patch('app.services.file_service.get_file_service')
    def test_health_check_with_batch_service(self, mock_get_file_service, mock_get_batch_service, client):
        """Test health check endpoint with batch service"""
        # Mock file service
        mock_file_service = MagicMock()
        mock_file_service.get_active_jobs = AsyncMock(return_value=[
            MagicMock(status=ProcessingStatus.PROCESSING),
            MagicMock(status=ProcessingStatus.PENDING)
        ])
        mock_get_file_service.return_value = mock_file_service
        
        # Mock batch service
        mock_batch_service = MagicMock()
        mock_batch_service.get_active_batches = AsyncMock(return_value=[
            MagicMock(status=BatchStatus.PROCESSING),
            MagicMock(status=BatchStatus.COMPLETED)
        ])
        mock_get_batch_service.return_value = mock_batch_service
        
        response = client.get("/api/files/health")
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["active_jobs"] == 2
        assert data["active_batches"] == 2
        assert data["processing_batches"] == 1


class TestBatchWebSocketAPI:
    """Tests for batch WebSocket functionality"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @patch('app.services.batch_service.get_batch_service')
    def test_websocket_batch_progress(self, mock_get_service, client):
        """Test WebSocket batch progress updates"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock batch job
        mock_batch_job = MagicMock()
        mock_batch_job.to_dict.return_value = {
            "batch_id": "test_batch_123",
            "status": "processing",
            "progress_percentage": 50.0
        }
        mock_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        mock_service.add_websocket_connection = AsyncMock()
        mock_service.remove_websocket_connection = AsyncMock()
        
        # Test WebSocket connection
        with client.websocket_connect("/api/files/ws/batch/test_batch_123") as websocket:
            # Send ping
            websocket.send_text("ping")
            data = websocket.receive_text()
            assert data == "pong"
            
            # Request status
            websocket.send_text("status")
            data = websocket.receive_json()
            assert data["type"] == "status"
            assert data["batch_id"] == "test_batch_123"
        
        # Verify service calls
        mock_service.add_websocket_connection.assert_called_once()
        mock_service.remove_websocket_connection.assert_called_once()
    
    @patch('app.services.batch_service.get_batch_service')
    def test_websocket_batch_metrics(self, mock_get_service, client):
        """Test WebSocket batch metrics request"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Mock batch job and metrics
        mock_batch_job = MagicMock()
        mock_batch_job.to_dict.return_value = {"batch_id": "test_batch_123"}
        mock_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        
        mock_metrics = {
            "total_batches_processed": 5,
            "active_batches": 1
        }
        mock_service.get_batch_metrics = AsyncMock(return_value=mock_metrics)
        mock_service.add_websocket_connection = AsyncMock()
        mock_service.remove_websocket_connection = AsyncMock()
        
        with client.websocket_connect("/api/files/ws/batch/test_batch_123") as websocket:
            # Request metrics
            websocket.send_text("metrics")
            data = websocket.receive_json()
            assert data["type"] == "metrics"
            assert data["data"]["total_batches_processed"] == 5
    
    @patch('app.services.batch_service.get_batch_service')
    def test_websocket_nonexistent_batch(self, mock_get_service, client):
        """Test WebSocket connection for non-existent batch"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        mock_service.get_batch_status = AsyncMock(return_value=None)
        mock_service.add_websocket_connection = AsyncMock()
        mock_service.remove_websocket_connection = AsyncMock()
        
        with client.websocket_connect("/api/files/ws/batch/nonexistent_batch") as websocket:
            # Should still connect but not send initial status
            websocket.send_text("ping")
            data = websocket.receive_text()
            assert data == "pong"


class TestBatchProcessingIntegration:
    """End-to-end integration tests for batch processing"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @patch('app.services.file_service.FileProcessingService')
    @patch('app.services.batch_service.BatchProcessingService')
    def test_complete_batch_workflow(self, mock_batch_service_class, mock_file_service_class, client):
        """Test complete batch processing workflow"""
        # Setup mocks
        mock_file_service = MagicMock()
        mock_file_service_class.return_value = mock_file_service
        
        mock_batch_service = MagicMock()
        mock_batch_service_class.return_value = mock_batch_service
        
        # Mock batch job creation
        mock_batch_job = MagicMock()
        mock_batch_job.batch_id = "integration_test_batch"
        mock_batch_job.job_ids = ["job_1", "job_2"]
        mock_batch_job.total_files = 2
        mock_batch_service.create_batch_job = AsyncMock(return_value=mock_batch_job)
        
        # Mock batch processing
        mock_batch_service.process_batch = AsyncMock()
        
        # Mock status updates
        mock_batch_job.to_dict.return_value = {
            "batch_id": "integration_test_batch",
            "status": "completed",
            "total_files": 2,
            "processed_files": 2,
            "progress_percentage": 100.0,
            "success_rate": 100.0
        }
        mock_batch_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        
        # Create test files
        files = [
            ("files", ("test1.txt", BytesIO(b"test content 1"), "text/plain")),
            ("files", ("test2.txt", BytesIO(b"test content 2"), "text/plain"))
        ]
        
        # Step 1: Upload batch
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm",
                "max_concurrent": "2"
            },
            files=files
        )
        
        assert response.status_code == 200
        batch_data = response.json()
        batch_id = batch_data["batch_id"]
        
        # Step 2: Check batch status
        response = client.get(f"/api/files/batch/{batch_id}")
        assert response.status_code == 200
        status_data = response.json()
        assert status_data["batch_id"] == batch_id
        
        # Step 3: Get batch metrics
        response = client.get(f"/api/files/batch/{batch_id}/metrics")
        assert response.status_code == 200
        metrics_data = response.json()
        assert metrics_data["batch_id"] == batch_id
        
        # Step 4: List active batches
        mock_batch_service.get_active_batches = AsyncMock(return_value=[mock_batch_job])
        response = client.get("/api/files/batches")
        assert response.status_code == 200
        batches_data = response.json()
        assert len(batches_data) == 1
        
        # Verify all service calls were made
        mock_batch_service.create_batch_job.assert_called_once()
        mock_batch_service.process_batch.assert_called_once()
    
    @patch('app.services.batch_service.get_batch_service')
    def test_batch_error_handling_integration(self, mock_get_service, client):
        """Test error handling in batch processing integration"""
        mock_service = MagicMock(spec=BatchProcessingService)
        mock_get_service.return_value = mock_service
        
        # Test service exception during batch creation
        mock_service.create_batch_job = AsyncMock(side_effect=Exception("Service unavailable"))
        
        files = [("files", ("test.txt", BytesIO(b"test"), "text/plain"))]
        
        response = client.post(
            "/api/files/batch",
            data={
                "operation": "encrypt",
                "algorithm": "aes-gcm"
            },
            files=files
        )
        
        assert response.status_code == 500
        assert "Service unavailable" in response.json()["detail"]