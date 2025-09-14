"""
Tests for WebSocket service functionality
"""

import asyncio
import json
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime

from fastapi import WebSocket
from fastapi.testclient import TestClient

from app.services.websocket_service import (
    WebSocketManager, WebSocketConnection, ConnectionType, MessageType,
    WebSocketMessage, get_websocket_manager
)


class MockWebSocket:
    """Mock WebSocket for testing"""
    
    def __init__(self):
        self.messages_sent = []
        self.text_sent = []
        self.closed = False
        self.close_code = None
        self.close_reason = None
    
    async def accept(self):
        pass
    
    async def send_json(self, data):
        self.messages_sent.append(data)
    
    async def send_text(self, text):
        self.text_sent.append(text)
    
    async def receive_text(self):
        # Return a test message
        return "ping"
    
    async def close(self, code=None, reason=None):
        self.closed = True
        self.close_code = code
        self.close_reason = reason


class TestWebSocketMessage:
    """Tests for WebSocketMessage model"""
    
    def test_websocket_message_creation(self):
        """Test WebSocket message creation"""
        message = WebSocketMessage(
            type=MessageType.PROGRESS,
            connection_id="test_conn_123",
            data={"progress": 50}
        )
        
        assert message.type == MessageType.PROGRESS
        assert message.connection_id == "test_conn_123"
        assert message.data == {"progress": 50}
        assert isinstance(message.timestamp, datetime)
    
    def test_websocket_message_with_timestamp(self):
        """Test WebSocket message with custom timestamp"""
        custom_time = datetime(2024, 1, 1, 12, 0, 0)
        message = WebSocketMessage(
            type=MessageType.STATUS,
            connection_id="test_conn_123",
            data={"status": "active"},
            timestamp=custom_time
        )
        
        assert message.timestamp == custom_time


class TestWebSocketConnection:
    """Tests for WebSocketConnection wrapper"""
    
    def test_connection_creation(self):
        """Test WebSocket connection creation"""
        mock_ws = MockWebSocket()
        connection = WebSocketConnection(
            websocket=mock_ws,
            connection_id="test_conn_123",
            connection_type=ConnectionType.FILE_PROCESSING,
            resource_id="job_123",
            user_id="user_456"
        )
        
        assert connection.connection_id == "test_conn_123"
        assert connection.connection_type == ConnectionType.FILE_PROCESSING
        assert connection.resource_id == "job_123"
        assert connection.user_id == "user_456"
        assert not connection.is_authenticated
        assert isinstance(connection.connected_at, datetime)
        assert isinstance(connection.last_heartbeat, datetime)
    
    @pytest.mark.asyncio
    async def test_send_message(self):
        """Test sending message through connection"""
        mock_ws = MockWebSocket()
        connection = WebSocketConnection(
            websocket=mock_ws,
            connection_id="test_conn_123",
            connection_type=ConnectionType.GENERAL
        )
        
        message = WebSocketMessage(
            type=MessageType.PROGRESS,
            connection_id="test_conn_123",
            data={"progress": 75}
        )
        
        success = await connection.send_message(message)
        
        assert success
        assert len(mock_ws.messages_sent) == 1
        assert mock_ws.messages_sent[0]["type"] == "progress"
        assert mock_ws.messages_sent[0]["data"]["progress"] == 75
    
    @pytest.mark.asyncio
    async def test_send_text(self):
        """Test sending text through connection"""
        mock_ws = MockWebSocket()
        connection = WebSocketConnection(
            websocket=mock_ws,
            connection_id="test_conn_123",
            connection_type=ConnectionType.GENERAL
        )
        
        success = await connection.send_text("Hello WebSocket")
        
        assert success
        assert len(mock_ws.text_sent) == 1
        assert mock_ws.text_sent[0] == "Hello WebSocket"
    
    def test_heartbeat_update(self):
        """Test heartbeat update"""
        mock_ws = MockWebSocket()
        connection = WebSocketConnection(
            websocket=mock_ws,
            connection_id="test_conn_123",
            connection_type=ConnectionType.GENERAL
        )
        
        original_heartbeat = connection.last_heartbeat
        connection.update_heartbeat()
        
        assert connection.last_heartbeat > original_heartbeat
    
    def test_is_stale(self):
        """Test stale connection detection"""
        mock_ws = MockWebSocket()
        connection = WebSocketConnection(
            websocket=mock_ws,
            connection_id="test_conn_123",
            connection_type=ConnectionType.GENERAL
        )
        
        # Fresh connection should not be stale
        assert not connection.is_stale(timeout_seconds=300)
        
        # Mock old heartbeat
        connection.last_heartbeat = datetime(2020, 1, 1)
        assert connection.is_stale(timeout_seconds=300)


class TestWebSocketManager:
    """Tests for WebSocketManager"""
    
    @pytest.fixture
    def ws_manager(self):
        """Create a WebSocket manager for testing"""
        manager = WebSocketManager()
        # Stop background tasks for testing
        if manager.cleanup_task:
            manager.cleanup_task.cancel()
        if manager.heartbeat_task:
            manager.heartbeat_task.cancel()
        return manager
    
    @pytest.mark.asyncio
    async def test_connect_websocket(self, ws_manager):
        """Test WebSocket connection"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.FILE_PROCESSING,
            resource_id="job_123",
            user_id="user_456"
        )
        
        assert connection_id.startswith("file_processing_")
        assert connection_id in ws_manager.connections
        assert connection_id in ws_manager.connections_by_type[ConnectionType.FILE_PROCESSING]
        assert connection_id in ws_manager.connections_by_resource["job_123"]
        
        # Check welcome message was sent
        assert len(mock_ws.messages_sent) == 1
        welcome_msg = mock_ws.messages_sent[0]
        assert welcome_msg["type"] == "status"
        assert welcome_msg["data"]["status"] == "connected"
    
    @pytest.mark.asyncio
    async def test_disconnect_websocket(self, ws_manager):
        """Test WebSocket disconnection"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.BATCH_PROCESSING,
            resource_id="batch_123"
        )
        
        await ws_manager.disconnect(connection_id)
        
        assert connection_id not in ws_manager.connections
        assert connection_id not in ws_manager.connections_by_type[ConnectionType.BATCH_PROCESSING]
        assert "batch_123" not in ws_manager.connections_by_resource
    
    @pytest.mark.asyncio
    async def test_send_to_connection(self, ws_manager):
        """Test sending message to specific connection"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.CRYPTO_OPERATIONS
        )
        
        # Clear welcome message
        mock_ws.messages_sent.clear()
        
        success = await ws_manager.send_to_connection(
            connection_id,
            MessageType.PROGRESS,
            {"progress": 50, "operation": "encryption"}
        )
        
        assert success
        assert len(mock_ws.messages_sent) == 1
        message = mock_ws.messages_sent[0]
        assert message["type"] == "progress"
        assert message["data"]["progress"] == 50
        assert message["data"]["operation"] == "encryption"
    
    @pytest.mark.asyncio
    async def test_send_to_resource(self, ws_manager):
        """Test sending message to all connections for a resource"""
        mock_ws1 = MockWebSocket()
        mock_ws2 = MockWebSocket()
        
        # Connect two WebSockets to the same resource
        conn1 = await ws_manager.connect(
            websocket=mock_ws1,
            connection_type=ConnectionType.FILE_PROCESSING,
            resource_id="job_123"
        )
        
        conn2 = await ws_manager.connect(
            websocket=mock_ws2,
            connection_type=ConnectionType.FILE_PROCESSING,
            resource_id="job_123"
        )
        
        # Clear welcome messages
        mock_ws1.messages_sent.clear()
        mock_ws2.messages_sent.clear()
        
        sent_count = await ws_manager.send_to_resource(
            "job_123",
            MessageType.STATUS,
            {"status": "completed"}
        )
        
        assert sent_count == 2
        assert len(mock_ws1.messages_sent) == 1
        assert len(mock_ws2.messages_sent) == 1
        assert mock_ws1.messages_sent[0]["data"]["status"] == "completed"
        assert mock_ws2.messages_sent[0]["data"]["status"] == "completed"
    
    @pytest.mark.asyncio
    async def test_send_to_type(self, ws_manager):
        """Test sending message to all connections of a type"""
        mock_ws1 = MockWebSocket()
        mock_ws2 = MockWebSocket()
        mock_ws3 = MockWebSocket()
        
        # Connect WebSockets of different types
        await ws_manager.connect(
            websocket=mock_ws1,
            connection_type=ConnectionType.NETWORK_MONITORING
        )
        
        await ws_manager.connect(
            websocket=mock_ws2,
            connection_type=ConnectionType.NETWORK_MONITORING
        )
        
        await ws_manager.connect(
            websocket=mock_ws3,
            connection_type=ConnectionType.SYSTEM_METRICS
        )
        
        # Clear welcome messages
        mock_ws1.messages_sent.clear()
        mock_ws2.messages_sent.clear()
        mock_ws3.messages_sent.clear()
        
        sent_count = await ws_manager.send_to_type(
            ConnectionType.NETWORK_MONITORING,
            MessageType.NOTIFICATION,
            {"alert": "Port scan detected"}
        )
        
        assert sent_count == 2
        assert len(mock_ws1.messages_sent) == 1
        assert len(mock_ws2.messages_sent) == 1
        assert len(mock_ws3.messages_sent) == 0  # Different type
        assert mock_ws1.messages_sent[0]["data"]["alert"] == "Port scan detected"
    
    @pytest.mark.asyncio
    async def test_broadcast(self, ws_manager):
        """Test broadcasting message to all connections"""
        mock_ws1 = MockWebSocket()
        mock_ws2 = MockWebSocket()
        mock_ws3 = MockWebSocket()
        
        conn1 = await ws_manager.connect(
            websocket=mock_ws1,
            connection_type=ConnectionType.GENERAL
        )
        
        conn2 = await ws_manager.connect(
            websocket=mock_ws2,
            connection_type=ConnectionType.FILE_PROCESSING
        )
        
        conn3 = await ws_manager.connect(
            websocket=mock_ws3,
            connection_type=ConnectionType.NETWORK_MONITORING
        )
        
        # Clear welcome messages
        mock_ws1.messages_sent.clear()
        mock_ws2.messages_sent.clear()
        mock_ws3.messages_sent.clear()
        
        sent_count = await ws_manager.broadcast(
            MessageType.NOTIFICATION,
            {"message": "System maintenance in 5 minutes"},
            exclude_connections={conn2}  # Exclude one connection
        )
        
        assert sent_count == 2
        assert len(mock_ws1.messages_sent) == 1
        assert len(mock_ws2.messages_sent) == 0  # Excluded
        assert len(mock_ws3.messages_sent) == 1
        assert mock_ws1.messages_sent[0]["data"]["message"] == "System maintenance in 5 minutes"
    
    @pytest.mark.asyncio
    async def test_handle_ping_pong(self, ws_manager):
        """Test ping/pong message handling"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.GENERAL
        )
        
        # Clear welcome message
        mock_ws.text_sent.clear()
        
        success = await ws_manager.handle_message(connection_id, "ping")
        
        assert success
        assert len(mock_ws.text_sent) == 1
        assert mock_ws.text_sent[0] == "pong"
    
    @pytest.mark.asyncio
    async def test_handle_heartbeat(self, ws_manager):
        """Test heartbeat message handling"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.GENERAL
        )
        
        # Clear welcome message
        mock_ws.messages_sent.clear()
        
        success = await ws_manager.handle_message(connection_id, "heartbeat")
        
        assert success
        assert len(mock_ws.messages_sent) == 1
        message = mock_ws.messages_sent[0]
        assert message["type"] == "heartbeat"
        assert "server_time" in message["data"]
    
    @pytest.mark.asyncio
    async def test_handle_json_message(self, ws_manager):
        """Test JSON message handling"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.GENERAL
        )
        
        # Clear welcome message
        mock_ws.messages_sent.clear()
        
        json_message = json.dumps({
            "type": "status_request",
            "data": {}
        })
        
        success = await ws_manager.handle_message(connection_id, json_message)
        
        assert success
        assert len(mock_ws.messages_sent) == 1
        message = mock_ws.messages_sent[0]
        assert message["type"] == "status"
        assert message["data"]["connection_id"] == connection_id
    
    def test_get_connection_stats(self, ws_manager):
        """Test connection statistics"""
        stats = ws_manager.get_connection_stats()
        
        assert "total_connections" in stats
        assert "connections_by_type" in stats
        assert "authenticated_connections" in stats
        assert "resources_with_connections" in stats
        assert "uptime" in stats
        
        assert stats["total_connections"] == 0
        assert all(count == 0 for count in stats["connections_by_type"].values())
    
    @pytest.mark.asyncio
    async def test_connection_limit(self, ws_manager):
        """Test connection limit enforcement"""
        # Set a low limit for testing
        ws_manager.max_connections_per_type = 2
        
        mock_ws1 = MockWebSocket()
        mock_ws2 = MockWebSocket()
        mock_ws3 = MockWebSocket()
        
        # First two connections should succeed
        await ws_manager.connect(
            websocket=mock_ws1,
            connection_type=ConnectionType.GENERAL
        )
        
        await ws_manager.connect(
            websocket=mock_ws2,
            connection_type=ConnectionType.GENERAL
        )
        
        # Third connection should fail
        with pytest.raises(Exception, match="Connection limit exceeded"):
            await ws_manager.connect(
                websocket=mock_ws3,
                connection_type=ConnectionType.GENERAL
            )
        
        assert mock_ws3.closed
        assert mock_ws3.close_code == 1008
    
    @pytest.mark.asyncio
    async def test_subscription_handling(self, ws_manager):
        """Test resource subscription/unsubscription"""
        mock_ws = MockWebSocket()
        
        connection_id = await ws_manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.GENERAL
        )
        
        # Clear welcome message
        mock_ws.messages_sent.clear()
        
        # Test subscription
        subscribe_msg = json.dumps({
            "type": "subscribe",
            "resource_id": "new_resource_123"
        })
        
        await ws_manager.handle_message(connection_id, subscribe_msg)
        
        assert "new_resource_123" in ws_manager.connections_by_resource
        assert connection_id in ws_manager.connections_by_resource["new_resource_123"]
        
        # Check subscription confirmation
        assert len(mock_ws.messages_sent) == 1
        assert mock_ws.messages_sent[0]["data"]["subscribed"] is True
        
        # Clear messages
        mock_ws.messages_sent.clear()
        
        # Test unsubscription
        unsubscribe_msg = json.dumps({
            "type": "unsubscribe",
            "resource_id": "new_resource_123"
        })
        
        await ws_manager.handle_message(connection_id, unsubscribe_msg)
        
        assert "new_resource_123" not in ws_manager.connections_by_resource
        
        # Check unsubscription confirmation
        assert len(mock_ws.messages_sent) == 1
        assert mock_ws.messages_sent[0]["data"]["unsubscribed"] is True


class TestWebSocketManagerSingleton:
    """Tests for WebSocket manager singleton"""
    
    def test_get_websocket_manager_singleton(self):
        """Test that get_websocket_manager returns the same instance"""
        manager1 = get_websocket_manager()
        manager2 = get_websocket_manager()
        
        assert manager1 is manager2
        assert isinstance(manager1, WebSocketManager)


@pytest.mark.asyncio
async def test_websocket_manager_shutdown():
    """Test WebSocket manager shutdown"""
    manager = WebSocketManager()
    
    # Add some mock connections
    mock_ws1 = MockWebSocket()
    mock_ws2 = MockWebSocket()
    
    conn1 = await manager.connect(
        websocket=mock_ws1,
        connection_type=ConnectionType.GENERAL
    )
    
    conn2 = await manager.connect(
        websocket=mock_ws2,
        connection_type=ConnectionType.FILE_PROCESSING
    )
    
    assert len(manager.connections) == 2
    
    # Shutdown manager
    await manager.shutdown()
    
    # Check that connections are cleared
    assert len(manager.connections) == 0
    assert len(manager.connections_by_type[ConnectionType.GENERAL]) == 0
    assert len(manager.connections_by_type[ConnectionType.FILE_PROCESSING]) == 0
    
    # Check that WebSockets were closed
    assert mock_ws1.closed
    assert mock_ws2.closed


class TestWebSocketAuthentication:
    """Tests for WebSocket authentication"""
    
    @pytest.mark.asyncio
    async def test_authentication_not_required(self):
        """Test connection without authentication requirement"""
        manager = WebSocketManager()
        mock_ws = MockWebSocket()
        
        connection_id = await manager.connect(
            websocket=mock_ws,
            connection_type=ConnectionType.GENERAL,
            require_auth=False
        )
        
        connection = manager.get_connection(connection_id)
        assert connection.is_authenticated is True
    
    @pytest.mark.asyncio
    async def test_authentication_with_valid_token(self):
        """Test authentication with valid token"""
        manager = WebSocketManager()
        mock_ws = MockWebSocket()
        
        # Mock the receive_text to return auth message
        async def mock_receive_text():
            return json.dumps({
                "token": "valid_token_123",
                "user_id": "user_456"
            })
        
        mock_ws.receive_text = mock_receive_text
        
        with patch.object(manager, '_validate_auth_token', return_value=True):
            connection_id = await manager.connect(
                websocket=mock_ws,
                connection_type=ConnectionType.CRYPTO_OPERATIONS,
                require_auth=True
            )
            
            connection = manager.get_connection(connection_id)
            assert connection.is_authenticated is True
            assert connection.user_id == "user_456"
    
    @pytest.mark.asyncio
    async def test_authentication_with_invalid_token(self):
        """Test authentication with invalid token"""
        manager = WebSocketManager()
        mock_ws = MockWebSocket()
        
        # Mock the receive_text to return auth message
        async def mock_receive_text():
            return json.dumps({
                "token": "invalid_token",
                "user_id": "user_456"
            })
        
        mock_ws.receive_text = mock_receive_text
        
        with patch.object(manager, '_validate_auth_token', return_value=False):
            with pytest.raises(Exception, match="WebSocket authentication failed"):
                await manager.connect(
                    websocket=mock_ws,
                    connection_type=ConnectionType.CRYPTO_OPERATIONS,
                    require_auth=True
                )
            
            assert mock_ws.closed
            assert mock_ws.close_code == 1008
    
    @pytest.mark.asyncio
    async def test_authentication_timeout(self):
        """Test authentication timeout"""
        manager = WebSocketManager()
        mock_ws = MockWebSocket()
        
        # Mock the receive_text to timeout
        async def mock_receive_text():
            await asyncio.sleep(35)  # Longer than 30s timeout
            return "timeout"
        
        mock_ws.receive_text = mock_receive_text
        
        with pytest.raises(Exception, match="WebSocket authentication failed"):
            await manager.connect(
                websocket=mock_ws,
                connection_type=ConnectionType.CRYPTO_OPERATIONS,
                require_auth=True
            )
        
        assert mock_ws.closed