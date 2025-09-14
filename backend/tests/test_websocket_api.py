"""
Tests for WebSocket API endpoints
"""

import asyncio
import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient
from fastapi import FastAPI

from app.api.websocket import router as websocket_router
from app.services.websocket_service import WebSocketManager, ConnectionType, MessageType
from app.services.crypto_service import CryptoService
from app.services.network_service import NetworkMonitoringService
from app.services.file_service import FileProcessingService
from app.services.batch_service import BatchProcessingService


# Create test app
test_app = FastAPI()
test_app.include_router(websocket_router, prefix="/ws")


class TestWebSocketEndpoints:
    """Tests for WebSocket API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(test_app)
    
    @pytest.fixture
    def mock_ws_manager(self):
        """Mock WebSocket manager"""
        manager = MagicMock(spec=WebSocketManager)
        manager.connect = AsyncMock(return_value="test_conn_123")
        manager.disconnect = AsyncMock()
        manager.handle_message = AsyncMock(return_value=True)
        manager.send_to_connection = AsyncMock(return_value=True)
        manager.send_to_resource = AsyncMock(return_value=1)
        manager.send_to_type = AsyncMock(return_value=2)
        manager.broadcast = AsyncMock(return_value=3)
        manager.get_connection_stats = MagicMock(return_value={
            "total_connections": 5,
            "connections_by_type": {"general": 2, "file_processing": 3},
            "authenticated_connections": 4,
            "resources_with_connections": 2,
            "uptime": "2024-01-01T12:00:00"
        })
        return manager
    
    def test_websocket_general_connection(self, client, mock_ws_manager):
        """Test general WebSocket connection"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with client.websocket_connect("/ws/general") as websocket:
                # Send ping
                websocket.send_text("ping")
                
                # Verify connection was established
                mock_ws_manager.connect.assert_called_once()
                call_args = mock_ws_manager.connect.call_args
                assert call_args[1]['connection_type'] == ConnectionType.GENERAL
                
                # Verify message handling
                mock_ws_manager.handle_message.assert_called()
    
    def test_websocket_general_with_auth(self, client, mock_ws_manager):
        """Test general WebSocket connection with authentication"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with client.websocket_connect("/ws/general?user_id=user123&require_auth=true") as websocket:
                websocket.send_text("ping")
                
                # Verify connection was established with auth
                mock_ws_manager.connect.assert_called_once()
                call_args = mock_ws_manager.connect.call_args
                assert call_args[1]['user_id'] == "user123"
                assert call_args[1]['require_auth'] is True
    
    def test_websocket_crypto_operations(self, client, mock_ws_manager):
        """Test crypto operations WebSocket connection"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with client.websocket_connect("/ws/crypto/operation_123") as websocket:
                websocket.send_text("status")
                
                # Verify connection was established
                mock_ws_manager.connect.assert_called_once()
                call_args = mock_ws_manager.connect.call_args
                assert call_args[1]['connection_type'] == ConnectionType.CRYPTO_OPERATIONS
                assert call_args[1]['resource_id'] == "operation_123"
                
                # Verify status message was sent
                mock_ws_manager.send_to_connection.assert_called()
    
    def test_websocket_network_monitoring(self, client, mock_ws_manager):
        """Test network monitoring WebSocket connection"""
        mock_network_service = MagicMock(spec=NetworkMonitoringService)
        mock_network_service.get_network_stats = AsyncMock()
        mock_network_service.get_active_connections = AsyncMock(return_value=[])
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with patch('app.api.websocket.get_network_service', return_value=mock_network_service):
                with client.websocket_connect("/ws/network") as websocket:
                    websocket.send_text("get_stats")
                    
                    # Verify connection was established
                    mock_ws_manager.connect.assert_called_once()
                    call_args = mock_ws_manager.connect.call_args
                    assert call_args[1]['connection_type'] == ConnectionType.NETWORK_MONITORING
                    
                    # Verify network stats were requested
                    mock_network_service.get_network_stats.assert_called_once()
    
    def test_websocket_system_metrics(self, client, mock_ws_manager):
        """Test system metrics WebSocket connection"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with client.websocket_connect("/ws/system/metrics") as websocket:
                websocket.send_text("ping")
                
                # Verify connection was established
                mock_ws_manager.connect.assert_called_once()
                call_args = mock_ws_manager.connect.call_args
                assert call_args[1]['connection_type'] == ConnectionType.SYSTEM_METRICS
    
    def test_websocket_file_processing(self, client, mock_ws_manager):
        """Test file processing WebSocket connection"""
        mock_file_service = MagicMock(spec=FileProcessingService)
        mock_job = MagicMock()
        mock_job.status.value = "processing"
        mock_job.progress.dict.return_value = {"percentage": 50}
        mock_job.file_info.dict.return_value = {"filename": "test.txt"}
        mock_file_service.get_job_status = AsyncMock(return_value=mock_job)
        mock_file_service.cancel_job = AsyncMock(return_value=True)
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with patch('app.api.websocket.get_file_service', return_value=mock_file_service):
                with client.websocket_connect("/ws/files/job_123") as websocket:
                    websocket.send_text("get_status")
                    
                    # Verify connection was established
                    mock_ws_manager.connect.assert_called_once()
                    call_args = mock_ws_manager.connect.call_args
                    assert call_args[1]['connection_type'] == ConnectionType.FILE_PROCESSING
                    assert call_args[1]['resource_id'] == "job_123"
                    
                    # Verify job status was requested
                    mock_file_service.get_job_status.assert_called()
    
    def test_websocket_batch_processing(self, client, mock_ws_manager):
        """Test batch processing WebSocket connection"""
        mock_batch_service = MagicMock(spec=BatchProcessingService)
        mock_batch_job = MagicMock()
        mock_batch_job.to_dict.return_value = {"batch_id": "batch_123", "status": "processing"}
        mock_batch_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        mock_batch_service.get_batch_metrics = AsyncMock(return_value={"total_batches": 5})
        mock_batch_service.cancel_batch = AsyncMock(return_value=True)
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with patch('app.api.websocket.get_batch_service', return_value=mock_batch_service):
                with client.websocket_connect("/ws/batch/batch_123") as websocket:
                    websocket.send_text("get_metrics")
                    
                    # Verify connection was established
                    mock_ws_manager.connect.assert_called_once()
                    call_args = mock_ws_manager.connect.call_args
                    assert call_args[1]['connection_type'] == ConnectionType.BATCH_PROCESSING
                    assert call_args[1]['resource_id'] == "batch_123"
                    
                    # Verify batch metrics were requested
                    mock_batch_service.get_batch_metrics.assert_called_once()


class TestWebSocketManagementEndpoints:
    """Tests for WebSocket management endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(test_app)
    
    @pytest.fixture
    def mock_ws_manager(self):
        """Mock WebSocket manager"""
        manager = MagicMock(spec=WebSocketManager)
        manager.get_connection_stats = MagicMock(return_value={
            "total_connections": 10,
            "connections_by_type": {
                "general": 3,
                "file_processing": 4,
                "network_monitoring": 2,
                "crypto_operations": 1
            },
            "authenticated_connections": 8,
            "resources_with_connections": 5,
            "uptime": "2024-01-01T12:00:00"
        })
        manager.send_to_connection = AsyncMock(return_value=True)
        manager.send_to_type = AsyncMock(return_value=3)
        manager.broadcast = AsyncMock(return_value=10)
        return manager
    
    def test_get_websocket_stats(self, client, mock_ws_manager):
        """Test getting WebSocket connection statistics"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            response = client.get("/ws/connections/stats")
            
            assert response.status_code == 200
            data = response.json()
            
            assert data["total_connections"] == 10
            assert data["connections_by_type"]["general"] == 3
            assert data["connections_by_type"]["file_processing"] == 4
            assert data["authenticated_connections"] == 8
            assert data["resources_with_connections"] == 5
            assert "uptime" in data
    
    def test_send_message_to_connection_success(self, client, mock_ws_manager):
        """Test sending message to specific connection - success"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            response = client.post(
                "/ws/connections/test_conn_123/message",
                params={
                    "message_type": "progress",
                    "data": {"progress": 75, "status": "processing"}
                }
            )
            
            assert response.status_code == 200
            data = response.json()
            
            assert data["success"] is True
            assert data["connection_id"] == "test_conn_123"
            
            # Verify manager was called
            mock_ws_manager.send_to_connection.assert_called_once()
            call_args = mock_ws_manager.send_to_connection.call_args
            assert call_args[0][0] == "test_conn_123"
            assert call_args[0][1] == MessageType.PROGRESS
    
    def test_send_message_to_connection_failure(self, client, mock_ws_manager):
        """Test sending message to specific connection - failure"""
        mock_ws_manager.send_to_connection = AsyncMock(return_value=False)
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            response = client.post(
                "/ws/connections/nonexistent_conn/message",
                params={
                    "message_type": "status",
                    "data": {"status": "test"}
                }
            )
            
            assert response.status_code == 400
            assert "Failed to send message" in response.json()["detail"]
    
    def test_broadcast_message_to_all(self, client, mock_ws_manager):
        """Test broadcasting message to all connections"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            response = client.post(
                "/ws/broadcast",
                params={
                    "message_type": "notification",
                    "data": {"message": "System maintenance starting"}
                }
            )
            
            assert response.status_code == 200
            data = response.json()
            
            assert data["success"] is True
            assert data["sent_count"] == 10
            assert data["message_type"] == "notification"
            assert data["connection_type"] == "all"
            
            # Verify broadcast was called
            mock_ws_manager.broadcast.assert_called_once()
    
    def test_broadcast_message_to_type(self, client, mock_ws_manager):
        """Test broadcasting message to specific connection type"""
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            response = client.post(
                "/ws/broadcast",
                params={
                    "message_type": "notification",
                    "connection_type": "file_processing",
                    "data": {"message": "File processing service restarting"}
                }
            )
            
            assert response.status_code == 200
            data = response.json()
            
            assert data["success"] is True
            assert data["sent_count"] == 3
            assert data["message_type"] == "notification"
            assert data["connection_type"] == "file_processing"
            
            # Verify send_to_type was called
            mock_ws_manager.send_to_type.assert_called_once()
            call_args = mock_ws_manager.send_to_type.call_args
            assert call_args[0][0] == ConnectionType.FILE_PROCESSING


class TestWebSocketBackgroundTasks:
    """Tests for WebSocket background tasks"""
    
    @pytest.mark.asyncio
    async def test_network_monitoring_loop(self):
        """Test network monitoring background task"""
        from app.api.websocket import _network_monitoring_loop
        
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.send_to_connection = AsyncMock(return_value=True)
        
        mock_network_service = MagicMock(spec=NetworkMonitoringService)
        mock_stats = MagicMock()
        mock_stats.dict.return_value = {"bytes_sent": 1000, "bytes_received": 2000}
        mock_network_service.get_network_stats = AsyncMock(return_value=mock_stats)
        mock_network_service.get_recent_alerts = AsyncMock(return_value=[])
        
        # Create task and cancel it quickly to avoid infinite loop
        task = asyncio.create_task(
            _network_monitoring_loop("test_conn_123", mock_ws_manager, mock_network_service)
        )
        
        # Let it run briefly
        await asyncio.sleep(0.1)
        task.cancel()
        
        try:
            await task
        except asyncio.CancelledError:
            pass
        
        # Verify network stats were requested
        mock_network_service.get_network_stats.assert_called()
        mock_network_service.get_recent_alerts.assert_called()
    
    @pytest.mark.asyncio
    async def test_system_metrics_loop(self):
        """Test system metrics background task"""
        from app.api.websocket import _system_metrics_loop
        
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.send_to_connection = AsyncMock(return_value=True)
        
        # Mock psutil
        with patch('app.api.websocket.psutil') as mock_psutil:
            mock_psutil.cpu_percent.return_value = 25.5
            mock_psutil.virtual_memory.return_value = MagicMock(
                total=8000000000,
                available=4000000000,
                percent=50.0,
                used=4000000000
            )
            mock_psutil.disk_usage.return_value = MagicMock(
                total=1000000000000,
                used=500000000000,
                free=500000000000
            )
            
            # Create task and cancel it quickly
            task = asyncio.create_task(
                _system_metrics_loop("test_conn_123", mock_ws_manager)
            )
            
            # Let it run briefly
            await asyncio.sleep(0.1)
            task.cancel()
            
            try:
                await task
            except asyncio.CancelledError:
                pass
            
            # Verify system metrics were collected
            mock_psutil.cpu_percent.assert_called()
            mock_psutil.virtual_memory.assert_called()
            mock_psutil.disk_usage.assert_called()


class TestWebSocketErrorHandling:
    """Tests for WebSocket error handling"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(test_app)
    
    def test_websocket_connection_error(self, client):
        """Test WebSocket connection error handling"""
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.connect = AsyncMock(side_effect=Exception("Connection failed"))
        mock_ws_manager.disconnect = AsyncMock()
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            try:
                with client.websocket_connect("/ws/general") as websocket:
                    websocket.send_text("ping")
            except Exception:
                # Connection should fail gracefully
                pass
            
            # Verify disconnect was called for cleanup
            mock_ws_manager.disconnect.assert_called()
    
    def test_websocket_message_handling_error(self, client):
        """Test WebSocket message handling error"""
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.connect = AsyncMock(return_value="test_conn_123")
        mock_ws_manager.handle_message = AsyncMock(side_effect=Exception("Message handling failed"))
        mock_ws_manager.send_to_connection = AsyncMock(return_value=True)
        mock_ws_manager.disconnect = AsyncMock()
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with client.websocket_connect("/ws/general") as websocket:
                websocket.send_text("invalid_message")
                
                # Verify error message was sent
                mock_ws_manager.send_to_connection.assert_called()
                call_args = mock_ws_manager.send_to_connection.call_args
                assert call_args[0][1] == MessageType.ERROR


class TestWebSocketIntegration:
    """Integration tests for WebSocket functionality"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(test_app)
    
    def test_websocket_file_processing_integration(self, client):
        """Test WebSocket integration with file processing"""
        # Mock all dependencies
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.connect = AsyncMock(return_value="file_conn_123")
        mock_ws_manager.disconnect = AsyncMock()
        mock_ws_manager.handle_message = AsyncMock(return_value=True)
        mock_ws_manager.send_to_connection = AsyncMock(return_value=True)
        
        mock_file_service = MagicMock(spec=FileProcessingService)
        mock_job = MagicMock()
        mock_job.status.value = "completed"
        mock_job.progress.dict.return_value = {"percentage": 100}
        mock_job.file_info.dict.return_value = {"filename": "test.txt", "size": 1024}
        mock_file_service.get_job_status = AsyncMock(return_value=mock_job)
        mock_file_service.cancel_job = AsyncMock(return_value=True)
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with patch('app.api.websocket.get_file_service', return_value=mock_file_service):
                with client.websocket_connect("/ws/files/test_job_123") as websocket:
                    # Test status request
                    websocket.send_text("get_status")
                    
                    # Test cancel request
                    websocket.send_text("cancel")
                    
                    # Verify all interactions
                    mock_ws_manager.connect.assert_called_once()
                    mock_file_service.get_job_status.assert_called()
                    mock_file_service.cancel_job.assert_called_with("test_job_123")
    
    def test_websocket_batch_processing_integration(self, client):
        """Test WebSocket integration with batch processing"""
        # Mock all dependencies
        mock_ws_manager = MagicMock(spec=WebSocketManager)
        mock_ws_manager.connect = AsyncMock(return_value="batch_conn_123")
        mock_ws_manager.disconnect = AsyncMock()
        mock_ws_manager.handle_message = AsyncMock(return_value=True)
        mock_ws_manager.send_to_connection = AsyncMock(return_value=True)
        
        mock_batch_service = MagicMock(spec=BatchProcessingService)
        mock_batch_job = MagicMock()
        mock_batch_job.to_dict.return_value = {
            "batch_id": "test_batch_123",
            "status": "processing",
            "progress_percentage": 75.0,
            "total_files": 10,
            "processed_files": 7
        }
        mock_batch_service.get_batch_status = AsyncMock(return_value=mock_batch_job)
        mock_batch_service.get_batch_metrics = AsyncMock(return_value={
            "total_batches_processed": 5,
            "average_batch_time": 120.5,
            "success_rate": 95.0
        })
        mock_batch_service.cancel_batch = AsyncMock(return_value=True)
        
        with patch('app.api.websocket.get_websocket_manager', return_value=mock_ws_manager):
            with patch('app.api.websocket.get_batch_service', return_value=mock_batch_service):
                with client.websocket_connect("/ws/batch/test_batch_123") as websocket:
                    # Test various commands
                    websocket.send_text("get_status")
                    websocket.send_text("get_metrics")
                    websocket.send_text("cancel")
                    
                    # Verify all interactions
                    mock_ws_manager.connect.assert_called_once()
                    mock_batch_service.get_batch_status.assert_called()
                    mock_batch_service.get_batch_metrics.assert_called()
                    mock_batch_service.cancel_batch.assert_called_with("test_batch_123")