"""
WebSocket service for CryptoGuard Pro
Handles real-time communication for long-running operations
"""

import asyncio
import json
import logging
import uuid
from datetime import datetime
from typing import Dict, List, Optional, Set, Any, Callable
from enum import Enum

from fastapi import WebSocket, WebSocketDisconnect
from pydantic import BaseModel


class ConnectionType(str, Enum):
    """WebSocket connection types"""
    FILE_PROCESSING = "file_processing"
    BATCH_PROCESSING = "batch_processing"
    NETWORK_MONITORING = "network_monitoring"
    CRYPTO_OPERATIONS = "crypto_operations"
    SYSTEM_METRICS = "system_metrics"
    SECURE_COMMUNICATION = "secure_communication"
    GENERAL = "general"


class MessageType(str, Enum):
    """WebSocket message types"""
    PROGRESS = "progress"
    STATUS = "status"
    ERROR = "error"
    COMPLETE = "complete"
    NOTIFICATION = "notification"
    HEARTBEAT = "heartbeat"
    AUTH_REQUEST = "auth_request"
    AUTH_RESPONSE = "auth_response"


class WebSocketMessage(BaseModel):
    """WebSocket message model"""
    type: MessageType
    connection_id: str
    data: Dict[str, Any]
    timestamp: datetime = None
    
    def __init__(self, **data):
        if data.get('timestamp') is None:
            data['timestamp'] = datetime.utcnow()
        super().__init__(**data)


class WebSocketConnection:
    """WebSocket connection wrapper with metadata"""
    
    def __init__(
        self,
        websocket: WebSocket,
        connection_id: str,
        connection_type: ConnectionType,
        resource_id: Optional[str] = None,
        user_id: Optional[str] = None
    ):
        self.websocket = websocket
        self.connection_id = connection_id
        self.connection_type = connection_type
        self.resource_id = resource_id  # e.g., job_id, batch_id
        self.user_id = user_id
        self.connected_at = datetime.utcnow()
        self.last_heartbeat = datetime.utcnow()
        self.is_authenticated = False
        self.metadata: Dict[str, Any] = {}
    
    async def send_message(self, message: WebSocketMessage) -> bool:
        """Send a message to the WebSocket connection"""
        try:
            await self.websocket.send_json(message.dict())
            return True
        except Exception as e:
            logging.getLogger(__name__).warning(f"Failed to send message to {self.connection_id}: {e}")
            return False
    
    async def send_text(self, text: str) -> bool:
        """Send text message to the WebSocket connection"""
        try:
            await self.websocket.send_text(text)
            return True
        except Exception as e:
            logging.getLogger(__name__).warning(f"Failed to send text to {self.connection_id}: {e}")
            return False
    
    def update_heartbeat(self):
        """Update the last heartbeat timestamp"""
        self.last_heartbeat = datetime.utcnow()
    
    def is_stale(self, timeout_seconds: int = 300) -> bool:
        """Check if connection is stale (no heartbeat for timeout_seconds)"""
        return (datetime.utcnow() - self.last_heartbeat).total_seconds() > timeout_seconds


class WebSocketManager:
    """Centralized WebSocket connection manager"""
    
    def __init__(self):
        self.logger = logging.getLogger(__name__)
        
        # Connection storage
        self.connections: Dict[str, WebSocketConnection] = {}
        self.connections_by_type: Dict[ConnectionType, Set[str]] = {
            conn_type: set() for conn_type in ConnectionType
        }
        self.connections_by_resource: Dict[str, Set[str]] = {}
        
        # Message handlers
        self.message_handlers: Dict[MessageType, List[Callable]] = {}
        
        # Background tasks
        self.cleanup_task: Optional[asyncio.Task] = None
        self.heartbeat_task: Optional[asyncio.Task] = None
        
        # Configuration
        self.heartbeat_interval = 30  # seconds
        self.connection_timeout = 300  # seconds
        self.max_connections_per_type = 100
        
        # Start background tasks
        self._start_background_tasks()
    
    def _start_background_tasks(self):
        """Start background maintenance tasks"""
        if not self.cleanup_task or self.cleanup_task.done():
            self.cleanup_task = asyncio.create_task(self._cleanup_stale_connections())
        
        if not self.heartbeat_task or self.heartbeat_task.done():
            self.heartbeat_task = asyncio.create_task(self._send_heartbeats())
    
    async def connect(
        self,
        websocket: WebSocket,
        connection_type: ConnectionType,
        resource_id: Optional[str] = None,
        user_id: Optional[str] = None,
        require_auth: bool = False
    ) -> str:
        """
        Accept a new WebSocket connection
        
        Args:
            websocket: FastAPI WebSocket instance
            connection_type: Type of connection
            resource_id: Optional resource identifier (job_id, batch_id, etc.)
            user_id: Optional user identifier
            require_auth: Whether authentication is required
            
        Returns:
            Connection ID
        """
        await websocket.accept()
        
        # Generate unique connection ID
        connection_id = f"{connection_type.value}_{uuid.uuid4().hex[:8]}"
        
        # Check connection limits
        if len(self.connections_by_type[connection_type]) >= self.max_connections_per_type:
            await websocket.close(code=1008, reason="Connection limit exceeded")
            raise Exception(f"Connection limit exceeded for type {connection_type}")
        
        # Create connection wrapper
        connection = WebSocketConnection(
            websocket=websocket,
            connection_id=connection_id,
            connection_type=connection_type,
            resource_id=resource_id,
            user_id=user_id
        )
        
        # Handle authentication if required
        if require_auth:
            if not await self._authenticate_connection(connection):
                await websocket.close(code=1008, reason="Authentication failed")
                raise Exception("WebSocket authentication failed")
        else:
            connection.is_authenticated = True
        
        # Store connection
        self.connections[connection_id] = connection
        self.connections_by_type[connection_type].add(connection_id)
        
        if resource_id:
            if resource_id not in self.connections_by_resource:
                self.connections_by_resource[resource_id] = set()
            self.connections_by_resource[resource_id].add(connection_id)
        
        self.logger.info(f"WebSocket connected: {connection_id} ({connection_type.value})")
        
        # Send welcome message
        await self.send_to_connection(connection_id, MessageType.STATUS, {
            "status": "connected",
            "connection_id": connection_id,
            "connection_type": connection_type.value,
            "server_time": datetime.utcnow().isoformat()
        })
        
        return connection_id
    
    async def disconnect(self, connection_id: str):
        """Disconnect and clean up a WebSocket connection"""
        if connection_id not in self.connections:
            return
        
        connection = self.connections[connection_id]
        
        # Remove from all tracking structures
        self.connections_by_type[connection.connection_type].discard(connection_id)
        
        if connection.resource_id:
            if connection.resource_id in self.connections_by_resource:
                self.connections_by_resource[connection.resource_id].discard(connection_id)
                if not self.connections_by_resource[connection.resource_id]:
                    del self.connections_by_resource[connection.resource_id]
        
        del self.connections[connection_id]
        
        self.logger.info(f"WebSocket disconnected: {connection_id}")
    
    async def send_to_connection(
        self,
        connection_id: str,
        message_type: MessageType,
        data: Dict[str, Any]
    ) -> bool:
        """Send a message to a specific connection"""
        if connection_id not in self.connections:
            return False
        
        connection = self.connections[connection_id]
        message = WebSocketMessage(
            type=message_type,
            connection_id=connection_id,
            data=data
        )
        
        return await connection.send_message(message)
    
    async def send_to_resource(
        self,
        resource_id: str,
        message_type: MessageType,
        data: Dict[str, Any]
    ) -> int:
        """Send a message to all connections for a specific resource"""
        if resource_id not in self.connections_by_resource:
            return 0
        
        sent_count = 0
        connection_ids = self.connections_by_resource[resource_id].copy()
        
        for connection_id in connection_ids:
            if await self.send_to_connection(connection_id, message_type, data):
                sent_count += 1
        
        return sent_count
    
    async def send_to_type(
        self,
        connection_type: ConnectionType,
        message_type: MessageType,
        data: Dict[str, Any]
    ) -> int:
        """Send a message to all connections of a specific type"""
        sent_count = 0
        connection_ids = self.connections_by_type[connection_type].copy()
        
        for connection_id in connection_ids:
            if await self.send_to_connection(connection_id, message_type, data):
                sent_count += 1
        
        return sent_count
    
    async def broadcast(
        self,
        message_type: MessageType,
        data: Dict[str, Any],
        exclude_connections: Optional[Set[str]] = None
    ) -> int:
        """Broadcast a message to all connections"""
        sent_count = 0
        exclude_connections = exclude_connections or set()
        
        for connection_id in list(self.connections.keys()):
            if connection_id not in exclude_connections:
                if await self.send_to_connection(connection_id, message_type, data):
                    sent_count += 1
        
        return sent_count
    
    def get_connection(self, connection_id: str) -> Optional[WebSocketConnection]:
        """Get a connection by ID"""
        return self.connections.get(connection_id)
    
    def get_connections_for_resource(self, resource_id: str) -> List[WebSocketConnection]:
        """Get all connections for a specific resource"""
        if resource_id not in self.connections_by_resource:
            return []
        
        return [
            self.connections[conn_id]
            for conn_id in self.connections_by_resource[resource_id]
            if conn_id in self.connections
        ]
    
    def get_connections_by_type(self, connection_type: ConnectionType) -> List[WebSocketConnection]:
        """Get all connections of a specific type"""
        return [
            self.connections[conn_id]
            for conn_id in self.connections_by_type[connection_type]
            if conn_id in self.connections
        ]
    
    def get_connection_stats(self) -> Dict[str, Any]:
        """Get connection statistics"""
        stats = {
            "total_connections": len(self.connections),
            "connections_by_type": {
                conn_type.value: len(conn_ids)
                for conn_type, conn_ids in self.connections_by_type.items()
            },
            "authenticated_connections": len([
                conn for conn in self.connections.values()
                if conn.is_authenticated
            ]),
            "resources_with_connections": len(self.connections_by_resource),
            "uptime": datetime.utcnow().isoformat()
        }
        
        return stats
    
    async def handle_message(
        self,
        connection_id: str,
        message: str
    ) -> bool:
        """Handle incoming WebSocket message"""
        connection = self.connections.get(connection_id)
        if not connection:
            return False
        
        try:
            # Handle simple text messages
            if message == "ping":
                await connection.send_text("pong")
                connection.update_heartbeat()
                return True
            elif message == "heartbeat":
                connection.update_heartbeat()
                await self.send_to_connection(connection_id, MessageType.HEARTBEAT, {
                    "server_time": datetime.utcnow().isoformat()
                })
                return True
            
            # Try to parse as JSON for complex messages
            try:
                data = json.loads(message)
                message_type = data.get("type")
                
                # Handle different message types
                if message_type == "status_request":
                    await self._handle_status_request(connection, data)
                elif message_type == "subscribe":
                    await self._handle_subscription(connection, data)
                elif message_type == "unsubscribe":
                    await self._handle_unsubscription(connection, data)
                else:
                    # Call registered message handlers
                    await self._call_message_handlers(connection, message_type, data)
                
                connection.update_heartbeat()
                return True
                
            except json.JSONDecodeError:
                # Handle as plain text command
                await self._handle_text_command(connection, message)
                connection.update_heartbeat()
                return True
        
        except Exception as e:
            self.logger.error(f"Error handling message from {connection_id}: {e}")
            await self.send_to_connection(connection_id, MessageType.ERROR, {
                "error": "Message handling failed",
                "details": str(e)
            })
            return False
    
    def register_message_handler(
        self,
        message_type: MessageType,
        handler: Callable[[WebSocketConnection, Dict[str, Any]], None]
    ):
        """Register a message handler for a specific message type"""
        if message_type not in self.message_handlers:
            self.message_handlers[message_type] = []
        self.message_handlers[message_type].append(handler)
    
    async def _authenticate_connection(self, connection: WebSocketConnection) -> bool:
        """Authenticate a WebSocket connection"""
        try:
            # Send authentication request
            await connection.send_message(WebSocketMessage(
                type=MessageType.AUTH_REQUEST,
                connection_id=connection.connection_id,
                data={"message": "Authentication required"}
            ))
            
            # Wait for authentication response (with timeout)
            try:
                message = await asyncio.wait_for(
                    connection.websocket.receive_text(),
                    timeout=30.0
                )
                
                # Parse authentication message
                auth_data = json.loads(message)
                
                # Simple token-based authentication (extend as needed)
                token = auth_data.get("token")
                if token and self._validate_auth_token(token):
                    connection.is_authenticated = True
                    connection.user_id = auth_data.get("user_id")
                    
                    await connection.send_message(WebSocketMessage(
                        type=MessageType.AUTH_RESPONSE,
                        connection_id=connection.connection_id,
                        data={"status": "authenticated"}
                    ))
                    
                    return True
                else:
                    await connection.send_message(WebSocketMessage(
                        type=MessageType.AUTH_RESPONSE,
                        connection_id=connection.connection_id,
                        data={"status": "authentication_failed", "error": "Invalid token"}
                    ))
                    return False
                    
            except asyncio.TimeoutError:
                await connection.send_message(WebSocketMessage(
                    type=MessageType.AUTH_RESPONSE,
                    connection_id=connection.connection_id,
                    data={"status": "authentication_timeout"}
                ))
                return False
                
        except Exception as e:
            self.logger.error(f"Authentication error for {connection.connection_id}: {e}")
            return False
    
    def _validate_auth_token(self, token: str) -> bool:
        """Validate authentication token (implement your auth logic here)"""
        # For demo purposes, accept any non-empty token
        # In production, implement proper JWT validation or similar
        return bool(token and len(token) > 0)
    
    async def _handle_status_request(self, connection: WebSocketConnection, data: Dict[str, Any]):
        """Handle status request message"""
        status_data = {
            "connection_id": connection.connection_id,
            "connection_type": connection.connection_type.value,
            "connected_at": connection.connected_at.isoformat(),
            "is_authenticated": connection.is_authenticated,
            "resource_id": connection.resource_id,
            "server_stats": self.get_connection_stats()
        }
        
        await self.send_to_connection(connection.connection_id, MessageType.STATUS, status_data)
    
    async def _handle_subscription(self, connection: WebSocketConnection, data: Dict[str, Any]):
        """Handle subscription request"""
        # Implementation for subscribing to specific events/resources
        resource_id = data.get("resource_id")
        if resource_id:
            if resource_id not in self.connections_by_resource:
                self.connections_by_resource[resource_id] = set()
            self.connections_by_resource[resource_id].add(connection.connection_id)
            connection.resource_id = resource_id
            
            await self.send_to_connection(connection.connection_id, MessageType.STATUS, {
                "subscribed": True,
                "resource_id": resource_id
            })
    
    async def _handle_unsubscription(self, connection: WebSocketConnection, data: Dict[str, Any]):
        """Handle unsubscription request"""
        resource_id = data.get("resource_id") or connection.resource_id
        if resource_id and resource_id in self.connections_by_resource:
            self.connections_by_resource[resource_id].discard(connection.connection_id)
            if not self.connections_by_resource[resource_id]:
                del self.connections_by_resource[resource_id]
            
            if connection.resource_id == resource_id:
                connection.resource_id = None
            
            await self.send_to_connection(connection.connection_id, MessageType.STATUS, {
                "unsubscribed": True,
                "resource_id": resource_id
            })
    
    async def _handle_text_command(self, connection: WebSocketConnection, message: str):
        """Handle simple text commands"""
        if message == "status":
            await self._handle_status_request(connection, {})
        elif message == "stats":
            stats = self.get_connection_stats()
            await self.send_to_connection(connection.connection_id, MessageType.STATUS, stats)
        else:
            await self.send_to_connection(connection.connection_id, MessageType.ERROR, {
                "error": "Unknown command",
                "message": message
            })
    
    async def _call_message_handlers(
        self,
        connection: WebSocketConnection,
        message_type: str,
        data: Dict[str, Any]
    ):
        """Call registered message handlers"""
        try:
            msg_type = MessageType(message_type)
            if msg_type in self.message_handlers:
                for handler in self.message_handlers[msg_type]:
                    try:
                        await handler(connection, data)
                    except Exception as e:
                        self.logger.error(f"Message handler error: {e}")
        except ValueError:
            # Unknown message type
            await self.send_to_connection(connection.connection_id, MessageType.ERROR, {
                "error": "Unknown message type",
                "message_type": message_type
            })
    
    async def _cleanup_stale_connections(self):
        """Background task to clean up stale connections"""
        while True:
            try:
                await asyncio.sleep(60)  # Check every minute
                
                stale_connections = []
                for connection_id, connection in self.connections.items():
                    if connection.is_stale(self.connection_timeout):
                        stale_connections.append(connection_id)
                
                for connection_id in stale_connections:
                    self.logger.info(f"Cleaning up stale connection: {connection_id}")
                    await self.disconnect(connection_id)
                    
            except Exception as e:
                self.logger.error(f"Error in cleanup task: {e}")
    
    async def _send_heartbeats(self):
        """Background task to send heartbeat messages"""
        while True:
            try:
                await asyncio.sleep(self.heartbeat_interval)
                
                # Send heartbeat to all connections
                heartbeat_data = {
                    "server_time": datetime.utcnow().isoformat(),
                    "active_connections": len(self.connections)
                }
                
                await self.broadcast(MessageType.HEARTBEAT, heartbeat_data)
                
            except Exception as e:
                self.logger.error(f"Error in heartbeat task: {e}")
    
    async def shutdown(self):
        """Shutdown the WebSocket manager"""
        # Cancel background tasks
        if self.cleanup_task:
            self.cleanup_task.cancel()
        if self.heartbeat_task:
            self.heartbeat_task.cancel()
        
        # Close all connections
        for connection_id in list(self.connections.keys()):
            try:
                connection = self.connections[connection_id]
                await connection.websocket.close()
            except Exception as e:
                self.logger.warning(f"Error closing connection {connection_id}: {e}")
        
        self.connections.clear()
        self.connections_by_type.clear()
        self.connections_by_resource.clear()


# Global WebSocket manager instance
_websocket_manager = None


def get_websocket_manager() -> WebSocketManager:
    """Get the global WebSocket manager instance"""
    global _websocket_manager
    if _websocket_manager is None:
        _websocket_manager = WebSocketManager()
    return _websocket_manager