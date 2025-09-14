"""
WebSocket API endpoints for CryptoGuard Pro
Provides real-time communication for various operations
"""

import asyncio
import json
import logging
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException, Query
from starlette.status import HTTP_400_BAD_REQUEST

from ..services.websocket_service import (
    WebSocketManager, get_websocket_manager, ConnectionType, MessageType
)
from ..services.crypto_service import CryptoService
from .crypto import get_crypto_service
from ..services.network_service import NetworkMonitor, get_network_service
from ..services.file_service import FileProcessingService, get_file_service
from ..services.batch_service import BatchProcessingService, get_batch_service

router = APIRouter()
logger = logging.getLogger(__name__)


@router.websocket("/general")
async def websocket_general(
    websocket: WebSocket,
    user_id: Optional[str] = Query(None),
    require_auth: bool = Query(False),
    ws_manager: WebSocketManager = Depends(get_websocket_manager)
):
    """
    General purpose WebSocket endpoint for real-time updates
    
    Provides a general WebSocket connection for system-wide notifications,
    status updates, and real-time communication.
    
    **Query Parameters:**
    - **user_id**: Optional user identifier for personalized updates
    - **require_auth**: Whether to require authentication for this connection
    
    **WebSocket Messages:**
    - **ping/pong**: Connection health check
    - **heartbeat**: Server heartbeat with timestamp
    - **status**: Connection and server status
    - **notification**: General notifications
    """
    connection_id = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.GENERAL,
            user_id=user_id,
            require_auth=require_auth
        )
        
        logger.info(f"General WebSocket connected: {connection_id}")
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"General WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in general WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Message processing failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"General WebSocket connection error: {e}")
        if connection_id:
            await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                "error": "Connection error",
                "details": str(e)
            })
    
    finally:
        if connection_id:
            await ws_manager.disconnect(connection_id)


@router.websocket("/crypto/{operation_id}")
async def websocket_crypto_operations(
    websocket: WebSocket,
    operation_id: str,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager),
    crypto_service: CryptoService = Depends(get_crypto_service)
):
    """
    WebSocket endpoint for cryptographic operations progress
    
    Provides real-time updates for long-running cryptographic operations
    such as key generation, large data encryption, and batch crypto operations.
    
    **Path Parameters:**
    - **operation_id**: Unique identifier for the crypto operation to monitor
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **progress**: Operation progress updates
    - **status**: Operation status changes
    - **complete**: Operation completion notification
    - **error**: Error notifications
    """
    connection_id = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.CRYPTO_OPERATIONS,
            resource_id=operation_id,
            user_id=user_id
        )
        
        logger.info(f"Crypto WebSocket connected: {connection_id} for operation {operation_id}")
        
        # Send initial status if operation exists
        # Note: This would integrate with actual crypto operation tracking
        await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
            "operation_id": operation_id,
            "status": "monitoring",
            "message": f"Monitoring crypto operation {operation_id}"
        })
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                
                # Handle crypto-specific commands
                if message == "status":
                    # Get operation status (implement based on your crypto operation tracking)
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "operation_id": operation_id,
                        "status": "active",
                        "timestamp": asyncio.get_event_loop().time()
                    })
                else:
                    await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"Crypto WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in crypto WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Crypto operation monitoring failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"Crypto WebSocket connection error: {e}")
    
    finally:
        if connection_id:
            await ws_manager.disconnect(connection_id)


@router.websocket("/network")
async def websocket_network_monitoring(
    websocket: WebSocket,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager),
    network_service: NetworkMonitor = Depends(get_network_service)
):
    """
    WebSocket endpoint for real-time network monitoring
    
    Provides real-time network statistics, security alerts, and monitoring
    updates from the network monitoring service.
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **network_stats**: Real-time network statistics
    - **security_alert**: Security event notifications
    - **port_scan**: Port scan detection alerts
    - **certificate_alert**: SSL/TLS certificate alerts
    """
    connection_id = None
    monitoring_task = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.NETWORK_MONITORING,
            user_id=user_id
        )
        
        logger.info(f"Network monitoring WebSocket connected: {connection_id}")
        
        # Start network monitoring task
        monitoring_task = asyncio.create_task(
            _network_monitoring_loop(connection_id, ws_manager, network_service)
        )
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                
                # Handle network-specific commands
                if message == "get_stats":
                    stats = await network_service.get_network_stats()
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "type": "network_stats",
                        "data": stats.dict()
                    })
                elif message == "get_connections":
                    connections = await network_service.get_network_connections()
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "type": "active_connections",
                        "data": [conn.dict() for conn in connections]
                    })
                else:
                    await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"Network monitoring WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in network monitoring WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Network monitoring failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"Network monitoring WebSocket connection error: {e}")
    
    finally:
        if monitoring_task:
            monitoring_task.cancel()
        if connection_id:
            await ws_manager.disconnect(connection_id)


@router.websocket("/communication/{room_id}")
async def websocket_secure_communication(
    websocket: WebSocket,
    room_id: str,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager),
    crypto_service: CryptoService = Depends(get_crypto_service)
):
    """
    WebSocket endpoint for secure communication demonstrations
    
    Provides real-time encrypted messaging for educational purposes,
    demonstrating end-to-end encryption, key exchange, and secure protocols.
    
    **Path Parameters:**
    - **room_id**: Unique room identifier for the communication session
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **message**: Encrypted message exchange
    - **key_exchange**: Key exchange demonstration
    - **protocol_info**: Protocol information and status
    - **user_joined**: User join notifications
    - **user_left**: User leave notifications
    """
    connection_id = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.SECURE_COMMUNICATION,
            resource_id=room_id,
            user_id=user_id or f"user_{uuid.uuid4().hex[:8]}"
        )
        
        logger.info(f"Secure communication WebSocket connected: {connection_id} for room {room_id}")
        
        # Notify other users in the room
        await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, {
            "type": "user_joined",
            "user_id": user_id or f"user_{uuid.uuid4().hex[:8]}",
            "room_id": room_id,
            "timestamp": datetime.utcnow().isoformat()
        })
        
        # Send room info to the new user
        room_connections = ws_manager.get_connections_for_resource(room_id)
        await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
            "type": "room_info",
            "room_id": room_id,
            "user_count": len(room_connections),
            "protocol": "AES-256-GCM + ECDH",
            "status": "connected"
        })
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                
                try:
                    data = json.loads(message)
                    message_type = data.get("type")
                    
                    if message_type == "send_message":
                        # Handle encrypted message
                        await _handle_encrypted_message(connection_id, room_id, data, ws_manager, crypto_service)
                    elif message_type == "key_exchange_demo":
                        # Handle key exchange demonstration
                        await _handle_key_exchange_demo(connection_id, room_id, data, ws_manager, crypto_service)
                    elif message_type == "protocol_comparison":
                        # Handle protocol comparison request
                        await _handle_protocol_comparison(connection_id, data, ws_manager)
                    elif message_type == "vpn_simulation":
                        # Handle VPN tunnel simulation
                        await _handle_vpn_simulation(connection_id, room_id, data, ws_manager, crypto_service)
                    else:
                        await ws_manager.handle_message(connection_id, message)
                        
                except json.JSONDecodeError:
                    # Handle plain text messages
                    await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"Secure communication WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in secure communication WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Secure communication failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"Secure communication WebSocket connection error: {e}")
    
    finally:
        if connection_id:
            # Notify other users in the room
            connection = ws_manager.get_connection(connection_id)
            if connection:
                await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, {
                    "type": "user_left",
                    "user_id": connection.user_id,
                    "room_id": room_id,
                    "timestamp": datetime.utcnow().isoformat()
                })
            await ws_manager.disconnect(connection_id)


@router.websocket("/system/metrics")
async def websocket_system_metrics(
    websocket: WebSocket,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager)
):
    """
    WebSocket endpoint for real-time system metrics
    
    Provides real-time system performance metrics, resource usage,
    and application statistics.
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **system_metrics**: CPU, memory, disk usage
    - **application_metrics**: Application-specific metrics
    - **performance_metrics**: Performance statistics
    """
    connection_id = None
    metrics_task = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.SYSTEM_METRICS,
            user_id=user_id
        )
        
        logger.info(f"System metrics WebSocket connected: {connection_id}")
        
        # Start metrics monitoring task
        metrics_task = asyncio.create_task(
            _system_metrics_loop(connection_id, ws_manager)
        )
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"System metrics WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in system metrics WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "System metrics monitoring failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"System metrics WebSocket connection error: {e}")
    
    finally:
        if metrics_task:
            metrics_task.cancel()
        if connection_id:
            await ws_manager.disconnect(connection_id)


# Enhanced file processing WebSocket (replaces the one in files.py)
@router.websocket("/files/{job_id}")
async def websocket_file_processing(
    websocket: WebSocket,
    job_id: str,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager),
    file_service: FileProcessingService = Depends(get_file_service)
):
    """
    Enhanced WebSocket endpoint for file processing operations
    
    Provides real-time updates for file processing jobs with improved
    connection management and security.
    
    **Path Parameters:**
    - **job_id**: Unique job identifier to monitor
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **progress**: File processing progress updates
    - **status**: Job status changes
    - **complete**: Job completion notification
    - **error**: Error notifications
    """
    connection_id = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.FILE_PROCESSING,
            resource_id=job_id,
            user_id=user_id
        )
        
        logger.info(f"File processing WebSocket connected: {connection_id} for job {job_id}")
        
        # Send initial job status
        job = await file_service.get_job_status(job_id)
        if job:
            await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                "job_id": job_id,
                "status": job.status.value,
                "progress": job.progress.dict(),
                "file_info": job.file_info.dict()
            })
        else:
            await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                "error": "Job not found",
                "job_id": job_id
            })
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                
                # Handle file-specific commands
                if message == "get_status":
                    job = await file_service.get_job_status(job_id)
                    if job:
                        await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                            "job_id": job_id,
                            "status": job.status.value,
                            "progress": job.progress.dict()
                        })
                elif message == "cancel":
                    success = await file_service.cancel_job(job_id)
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "job_id": job_id,
                        "action": "cancel",
                        "success": success
                    })
                else:
                    await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"File processing WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in file processing WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "File processing monitoring failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"File processing WebSocket connection error: {e}")
    
    finally:
        if connection_id:
            await ws_manager.disconnect(connection_id)


# Enhanced batch processing WebSocket
@router.websocket("/batch/{batch_id}")
async def websocket_batch_processing(
    websocket: WebSocket,
    batch_id: str,
    user_id: Optional[str] = Query(None),
    ws_manager: WebSocketManager = Depends(get_websocket_manager),
    batch_service: BatchProcessingService = Depends(get_batch_service)
):
    """
    Enhanced WebSocket endpoint for batch processing operations
    
    Provides real-time updates for batch processing jobs with improved
    connection management and detailed progress tracking.
    
    **Path Parameters:**
    - **batch_id**: Unique batch identifier to monitor
    
    **Query Parameters:**
    - **user_id**: Optional user identifier
    
    **WebSocket Messages:**
    - **progress**: Batch processing progress updates
    - **status**: Batch status changes
    - **complete**: Batch completion notification
    - **job_update**: Individual job status updates
    """
    connection_id = None
    
    try:
        connection_id = await ws_manager.connect(
            websocket=websocket,
            connection_type=ConnectionType.BATCH_PROCESSING,
            resource_id=batch_id,
            user_id=user_id
        )
        
        logger.info(f"Batch processing WebSocket connected: {connection_id} for batch {batch_id}")
        
        # Send initial batch status
        batch_job = await batch_service.get_batch_status(batch_id)
        if batch_job:
            await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                "batch_id": batch_id,
                "data": batch_job.to_dict()
            })
        else:
            await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                "error": "Batch not found",
                "batch_id": batch_id
            })
        
        # Keep connection alive and handle messages
        while True:
            try:
                message = await websocket.receive_text()
                
                # Handle batch-specific commands
                if message == "get_status":
                    batch_job = await batch_service.get_batch_status(batch_id)
                    if batch_job:
                        await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                            "batch_id": batch_id,
                            "data": batch_job.to_dict()
                        })
                elif message == "get_metrics":
                    metrics = await batch_service.get_batch_metrics()
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "type": "metrics",
                        "batch_id": batch_id,
                        "data": metrics
                    })
                elif message == "cancel":
                    success = await batch_service.cancel_batch(batch_id)
                    await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                        "batch_id": batch_id,
                        "action": "cancel",
                        "success": success
                    })
                else:
                    await ws_manager.handle_message(connection_id, message)
                
            except WebSocketDisconnect:
                logger.info(f"Batch processing WebSocket disconnected: {connection_id}")
                break
            except Exception as e:
                logger.error(f"Error in batch processing WebSocket {connection_id}: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Batch processing monitoring failed",
                    "details": str(e)
                })
    
    except Exception as e:
        logger.error(f"Batch processing WebSocket connection error: {e}")
    
    finally:
        if connection_id:
            await ws_manager.disconnect(connection_id)


# WebSocket management endpoints
@router.get("/connections/stats")
async def get_websocket_stats(
    ws_manager: WebSocketManager = Depends(get_websocket_manager)
):
    """
    Get WebSocket connection statistics
    
    Returns detailed statistics about active WebSocket connections,
    connection types, and system metrics.
    """
    return ws_manager.get_connection_stats()


@router.post("/connections/{connection_id}/message")
async def send_message_to_connection(
    connection_id: str,
    message_type: MessageType,
    data: dict,
    ws_manager: WebSocketManager = Depends(get_websocket_manager)
):
    """
    Send a message to a specific WebSocket connection
    
    Allows server-side components to send messages to specific
    WebSocket connections for testing or administrative purposes.
    """
    success = await ws_manager.send_to_connection(connection_id, message_type, data)
    
    if not success:
        raise HTTPException(
            status_code=HTTP_400_BAD_REQUEST,
            detail=f"Failed to send message to connection {connection_id}"
        )
    
    return {"success": True, "connection_id": connection_id}


@router.post("/broadcast")
async def broadcast_message(
    message_type: MessageType,
    data: dict,
    connection_type: Optional[ConnectionType] = None,
    ws_manager: WebSocketManager = Depends(get_websocket_manager)
):
    """
    Broadcast a message to WebSocket connections
    
    Sends a message to all connections or connections of a specific type.
    Useful for system-wide notifications and announcements.
    """
    if connection_type:
        sent_count = await ws_manager.send_to_type(connection_type, message_type, data)
    else:
        sent_count = await ws_manager.broadcast(message_type, data)
    
    return {
        "success": True,
        "sent_count": sent_count,
        "message_type": message_type.value,
        "connection_type": connection_type.value if connection_type else "all"
    }


# Background task functions
async def _network_monitoring_loop(
    connection_id: str,
    ws_manager: WebSocketManager,
    network_service: NetworkMonitor
):
    """Background task for network monitoring updates"""
    try:
        while True:
            # Send network stats every 5 seconds
            await asyncio.sleep(5)
            
            try:
                stats = await network_service.get_network_stats()
                await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                    "type": "network_stats",
                    "data": stats.dict(),
                    "timestamp": asyncio.get_event_loop().time()
                })
                
                # Check for security alerts (scan events)
                scan_events = await network_service.get_scan_events()
                if scan_events:
                    await ws_manager.send_to_connection(connection_id, MessageType.NOTIFICATION, {
                        "type": "security_alerts",
                        "data": [event.dict() for event in scan_events]
                    })
                
            except Exception as e:
                logger.error(f"Error in network monitoring loop: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "Network monitoring error",
                    "details": str(e)
                })
                
    except asyncio.CancelledError:
        logger.info(f"Network monitoring loop cancelled for {connection_id}")
    except Exception as e:
        logger.error(f"Network monitoring loop error for {connection_id}: {e}")


async def _system_metrics_loop(connection_id: str, ws_manager: WebSocketManager):
    """Background task for system metrics updates"""
    try:
        import psutil
        
        while True:
            # Send system metrics every 10 seconds
            await asyncio.sleep(10)
            
            try:
                # Collect system metrics
                cpu_percent = psutil.cpu_percent(interval=1)
                memory = psutil.virtual_memory()
                disk = psutil.disk_usage('/')
                
                metrics = {
                    "cpu_percent": cpu_percent,
                    "memory": {
                        "total": memory.total,
                        "available": memory.available,
                        "percent": memory.percent,
                        "used": memory.used
                    },
                    "disk": {
                        "total": disk.total,
                        "used": disk.used,
                        "free": disk.free,
                        "percent": (disk.used / disk.total) * 100
                    },
                    "timestamp": asyncio.get_event_loop().time()
                }
                
                await ws_manager.send_to_connection(connection_id, MessageType.STATUS, {
                    "type": "system_metrics",
                    "data": metrics
                })
                
            except Exception as e:
                logger.error(f"Error in system metrics loop: {e}")
                await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
                    "error": "System metrics error",
                    "details": str(e)
                })
                
    except asyncio.CancelledError:
        logger.info(f"System metrics loop cancelled for {connection_id}")
    except Exception as e:
        logger.error(f"System metrics loop error for {connection_id}: {e}")


# Secure communication helper functions
async def _handle_encrypted_message(
    connection_id: str,
    room_id: str,
    data: dict,
    ws_manager: WebSocketManager,
    crypto_service: CryptoService
):
    """Handle encrypted message exchange"""
    try:
        connection = ws_manager.get_connection(connection_id)
        if not connection:
            return
        
        message_text = data.get("message", "")
        sender_id = connection.user_id
        
        # For demonstration purposes, simulate encryption
        # In a real implementation, this would use proper E2E encryption
        encrypted_message = await crypto_service.encrypt_data(
            message_text.encode(),
            "AES-GCM",
            b"demo_key_32_bytes_for_aes_gcm_mode"  # Demo key
        )
        
        # Broadcast encrypted message to all users in the room
        message_data = {
            "type": "encrypted_message",
            "room_id": room_id,
            "sender_id": sender_id,
            "message": message_text,  # In demo, show both encrypted and decrypted
            "encrypted_data": encrypted_message.encrypted_data.hex(),
            "nonce": encrypted_message.nonce.hex(),
            "algorithm": "AES-256-GCM",
            "timestamp": datetime.utcnow().isoformat()
        }
        
        await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, message_data)
        
    except Exception as e:
        logger.error(f"Error handling encrypted message: {e}")
        await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
            "error": "Failed to process encrypted message",
            "details": str(e)
        })


async def _handle_key_exchange_demo(
    connection_id: str,
    room_id: str,
    data: dict,
    ws_manager: WebSocketManager,
    crypto_service: CryptoService
):
    """Handle key exchange demonstration"""
    try:
        demo_type = data.get("demo_type", "diffie_hellman")
        
        if demo_type == "diffie_hellman":
            # Simulate Diffie-Hellman key exchange
            # Generate demo key pair
            key_pair = await crypto_service.generate_key_pair("ECC", 256)
            
            # Create demonstration data
            demo_data = {
                "type": "key_exchange_demo",
                "demo_type": "diffie_hellman",
                "room_id": room_id,
                "steps": [
                    {
                        "step": 1,
                        "description": "Alice generates private key a and computes public key A = g^a mod p",
                        "public_key_a": key_pair.public_key[:64] + "...",  # Truncated for demo
                        "status": "completed"
                    },
                    {
                        "step": 2,
                        "description": "Bob generates private key b and computes public key B = g^b mod p",
                        "public_key_b": key_pair.public_key[64:128] + "...",  # Truncated for demo
                        "status": "completed"
                    },
                    {
                        "step": 3,
                        "description": "Alice and Bob exchange public keys",
                        "status": "completed"
                    },
                    {
                        "step": 4,
                        "description": "Both compute shared secret: Alice: s = B^a mod p, Bob: s = A^b mod p",
                        "shared_secret": "shared_secret_hash_" + key_pair.public_key[:32],
                        "status": "completed"
                    }
                ],
                "timestamp": datetime.utcnow().isoformat()
            }
            
            # Send to all users in the room
            await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, demo_data)
            
        elif demo_type == "ecdh":
            # Simulate ECDH key exchange
            key_pair = await crypto_service.generate_key_pair("ECC", 256)
            
            demo_data = {
                "type": "key_exchange_demo",
                "demo_type": "ecdh",
                "room_id": room_id,
                "curve": "P-256",
                "alice_public": key_pair.public_key[:64] + "...",
                "bob_public": key_pair.public_key[64:128] + "...",
                "shared_point": "shared_point_" + key_pair.public_key[:32],
                "timestamp": datetime.utcnow().isoformat()
            }
            
            await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, demo_data)
            
    except Exception as e:
        logger.error(f"Error handling key exchange demo: {e}")
        await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
            "error": "Key exchange demo failed",
            "details": str(e)
        })


async def _handle_protocol_comparison(
    connection_id: str,
    data: dict,
    ws_manager: WebSocketManager
):
    """Handle protocol comparison request"""
    try:
        protocols = data.get("protocols", ["TLS", "SSH", "IPSec"])
        
        comparison_data = {
            "type": "protocol_comparison",
            "protocols": {
                "TLS": {
                    "name": "Transport Layer Security",
                    "version": "1.3",
                    "key_exchange": "ECDHE",
                    "encryption": "AES-256-GCM",
                    "authentication": "RSA/ECDSA",
                    "use_cases": ["HTTPS", "Email", "VPN"],
                    "security_level": "High",
                    "performance": "Good"
                },
                "SSH": {
                    "name": "Secure Shell",
                    "version": "2.0",
                    "key_exchange": "Diffie-Hellman",
                    "encryption": "AES-256-CTR",
                    "authentication": "Public Key/Password",
                    "use_cases": ["Remote Access", "File Transfer", "Tunneling"],
                    "security_level": "High",
                    "performance": "Excellent"
                },
                "IPSec": {
                    "name": "Internet Protocol Security",
                    "version": "IKEv2",
                    "key_exchange": "Diffie-Hellman",
                    "encryption": "AES-256-CBC",
                    "authentication": "HMAC-SHA256",
                    "use_cases": ["VPN", "Network Security", "Site-to-Site"],
                    "security_level": "Very High",
                    "performance": "Good"
                }
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
        await ws_manager.send_to_connection(connection_id, MessageType.STATUS, comparison_data)
        
    except Exception as e:
        logger.error(f"Error handling protocol comparison: {e}")
        await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
            "error": "Protocol comparison failed",
            "details": str(e)
        })


async def _handle_vpn_simulation(
    connection_id: str,
    room_id: str,
    data: dict,
    ws_manager: WebSocketManager,
    crypto_service: CryptoService
):
    """Handle VPN tunnel simulation"""
    try:
        simulation_type = data.get("simulation_type", "ipsec")
        
        if simulation_type == "ipsec":
            # Simulate IPSec tunnel establishment
            simulation_data = {
                "type": "vpn_simulation",
                "simulation_type": "ipsec",
                "room_id": room_id,
                "phases": [
                    {
                        "phase": "IKE Phase 1",
                        "description": "Establish secure channel for negotiation",
                        "status": "completed",
                        "details": {
                            "encryption": "AES-256",
                            "authentication": "SHA-256",
                            "dh_group": "Group 14 (2048-bit)"
                        }
                    },
                    {
                        "phase": "IKE Phase 2",
                        "description": "Negotiate IPSec security associations",
                        "status": "completed",
                        "details": {
                            "protocol": "ESP",
                            "encryption": "AES-256-GCM",
                            "authentication": "HMAC-SHA256"
                        }
                    },
                    {
                        "phase": "Tunnel Established",
                        "description": "Secure tunnel ready for data transmission",
                        "status": "active",
                        "details": {
                            "tunnel_mode": "Site-to-Site",
                            "encryption_overhead": "~20 bytes per packet",
                            "throughput": "~95% of original"
                        }
                    }
                ],
                "tunnel_info": {
                    "local_endpoint": "192.168.1.1",
                    "remote_endpoint": "10.0.0.1",
                    "tunnel_ip": "172.16.0.0/24",
                    "mtu": 1436
                },
                "timestamp": datetime.utcnow().isoformat()
            }
            
        elif simulation_type == "openvpn":
            # Simulate OpenVPN connection
            simulation_data = {
                "type": "vpn_simulation",
                "simulation_type": "openvpn",
                "room_id": room_id,
                "connection_steps": [
                    {
                        "step": "Certificate Verification",
                        "status": "completed",
                        "description": "Verify server certificate and CA"
                    },
                    {
                        "step": "TLS Handshake",
                        "status": "completed",
                        "description": "Establish TLS control channel"
                    },
                    {
                        "step": "Authentication",
                        "status": "completed",
                        "description": "Username/password or certificate auth"
                    },
                    {
                        "step": "Key Exchange",
                        "status": "completed",
                        "description": "Generate session keys for data channel"
                    },
                    {
                        "step": "Tunnel Creation",
                        "status": "active",
                        "description": "Create encrypted tunnel interface"
                    }
                ],
                "encryption_info": {
                    "cipher": "AES-256-GCM",
                    "auth": "SHA256",
                    "key_size": 256,
                    "control_channel": "TLS 1.3"
                },
                "timestamp": datetime.utcnow().isoformat()
            }
        
        await ws_manager.send_to_resource(room_id, MessageType.NOTIFICATION, simulation_data)
        
    except Exception as e:
        logger.error(f"Error handling VPN simulation: {e}")
        await ws_manager.send_to_connection(connection_id, MessageType.ERROR, {
            "error": "VPN simulation failed",
            "details": str(e)
        })