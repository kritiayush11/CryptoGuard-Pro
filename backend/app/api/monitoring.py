"""
Monitoring API endpoints for performance metrics, error tracking, and alerting
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
from typing import List, Dict, Any, Optional
import time
import json
import asyncio
from datetime import datetime, timedelta
import logging

from ..models.base import BaseResponse
from ..services.monitoring_service import MonitoringService

router = APIRouter(prefix="/api", tags=["monitoring"])
monitoring_service = None

def get_monitoring_service():
    """Get monitoring service instance, creating it if needed"""
    global monitoring_service
    if monitoring_service is None:
        monitoring_service = MonitoringService()
        get_monitoring_service().start_background_tasks()
    return monitoring_service

# Request/Response Models
class PerformanceMetric(BaseModel):
    name: str
    value: float
    timestamp: int
    tags: Optional[Dict[str, str]] = {}
    unit: Optional[str] = None

class MetricsRequest(BaseModel):
    metrics: List[PerformanceMetric]
    timestamp: int
    userAgent: str
    url: str

class ErrorReport(BaseModel):
    id: str
    timestamp: int
    type: str
    message: str
    stack: Optional[str] = None
    filename: Optional[str] = None
    lineno: Optional[int] = None
    colno: Optional[int] = None
    userAgent: str
    url: str
    userId: Optional[str] = None
    sessionId: str
    breadcrumbs: List[Dict[str, Any]] = []
    context: Dict[str, Any] = {}
    severity: str
    fingerprint: str

class ErrorsRequest(BaseModel):
    errors: List[ErrorReport]
    timestamp: int

class Alert(BaseModel):
    id: str
    timestamp: int
    type: str
    severity: str
    title: str
    message: str
    metric: Optional[str] = None
    value: Optional[float] = None
    threshold: Optional[float] = None
    context: Dict[str, Any] = {}
    acknowledged: bool = False

class LogEntry(BaseModel):
    id: str
    timestamp: int
    level: str
    message: str
    category: str
    source: str
    userId: Optional[str] = None
    sessionId: str
    url: Optional[str] = None
    userAgent: Optional[str] = None
    context: Dict[str, Any] = {}
    tags: List[str] = []
    fingerprint: str

class LogsRequest(BaseModel):
    logs: List[LogEntry]
    timestamp: int

class BackupData(BaseModel):
    id: str
    timestamp: int
    version: str
    type: str
    size: int
    checksum: str
    data: Dict[str, Any]
    metadata: Dict[str, Any]

# Performance Metrics Endpoints
@router.post("/metrics/performance")
async def submit_performance_metrics(
    request: MetricsRequest,
    background_tasks: BackgroundTasks
) -> BaseResponse:
    """Submit performance metrics from frontend"""
    try:
        # Process metrics in background
        background_tasks.add_task(
            get_monitoring_service().process_performance_metrics,
            request.metrics,
            request.userAgent,
            request.url
        )
        
        return BaseResponse(
            success=True,
            message="Performance metrics submitted successfully"
        )
    except Exception as e:
        logging.error(f"Failed to submit performance metrics: {e}")
        raise HTTPException(status_code=500, detail="Failed to submit metrics")

@router.get("/metrics/performance")
async def get_performance_metrics(
    timeRange: Optional[str] = "1h",
    metric: Optional[str] = None
) -> Dict[str, Any]:
    """Get performance metrics"""
    try:
        metrics = await get_monitoring_service().get_performance_metrics(timeRange, metric)
        return {
            "success": True,
            "data": metrics
        }
    except Exception as e:
        logging.error(f"Failed to get performance metrics: {e}")
        raise HTTPException(status_code=500, detail="Failed to get metrics")

@router.get("/metrics/performance/summary")
async def get_performance_summary() -> Dict[str, Any]:
    """Get performance metrics summary"""
    try:
        summary = await get_monitoring_service().get_performance_summary()
        return {
            "success": True,
            "data": summary
        }
    except Exception as e:
        logging.error(f"Failed to get performance summary: {e}")
        raise HTTPException(status_code=500, detail="Failed to get summary")

# Error Tracking Endpoints
@router.post("/errors")
async def submit_errors(
    request: ErrorsRequest,
    background_tasks: BackgroundTasks
) -> BaseResponse:
    """Submit error reports from frontend"""
    try:
        # Process errors in background
        background_tasks.add_task(
            get_monitoring_service().process_errors,
            request.errors
        )
        
        return BaseResponse(
            success=True,
            message="Error reports submitted successfully"
        )
    except Exception as e:
        logging.error(f"Failed to submit error reports: {e}")
        raise HTTPException(status_code=500, detail="Failed to submit errors")

@router.get("/errors")
async def get_errors(
    timeRange: Optional[str] = "1h",
    severity: Optional[str] = None,
    type: Optional[str] = None,
    limit: Optional[int] = 100
) -> Dict[str, Any]:
    """Get error reports"""
    try:
        errors = await get_monitoring_service().get_errors(timeRange, severity, type, limit)
        return {
            "success": True,
            "data": errors
        }
    except Exception as e:
        logging.error(f"Failed to get errors: {e}")
        raise HTTPException(status_code=500, detail="Failed to get errors")

@router.get("/errors/summary")
async def get_error_summary() -> Dict[str, Any]:
    """Get error summary and statistics"""
    try:
        summary = await get_monitoring_service().get_error_summary()
        return {
            "success": True,
            "data": summary
        }
    except Exception as e:
        logging.error(f"Failed to get error summary: {e}")
        raise HTTPException(status_code=500, detail="Failed to get error summary")

@router.get("/metrics/errors")
async def get_error_metrics() -> Dict[str, Any]:
    """Get error rate metrics"""
    try:
        metrics = await get_monitoring_service().get_error_metrics()
        return {
            "success": True,
            "data": metrics
        }
    except Exception as e:
        logging.error(f"Failed to get error metrics: {e}")
        raise HTTPException(status_code=500, detail="Failed to get error metrics")

# Alerting Endpoints
@router.post("/alerts")
async def submit_alert(alert: Alert) -> BaseResponse:
    """Submit an alert"""
    try:
        await get_monitoring_service().process_alert(alert)
        return BaseResponse(
            success=True,
            message="Alert submitted successfully"
        )
    except Exception as e:
        logging.error(f"Failed to submit alert: {e}")
        raise HTTPException(status_code=500, detail="Failed to submit alert")

@router.get("/alerts")
async def get_alerts(
    severity: Optional[str] = None,
    acknowledged: Optional[bool] = None,
    limit: Optional[int] = 50
) -> Dict[str, Any]:
    """Get alerts"""
    try:
        alerts = await get_monitoring_service().get_alerts(severity, acknowledged, limit)
        return {
            "success": True,
            "data": alerts
        }
    except Exception as e:
        logging.error(f"Failed to get alerts: {e}")
        raise HTTPException(status_code=500, detail="Failed to get alerts")

@router.patch("/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str) -> BaseResponse:
    """Acknowledge an alert"""
    try:
        await get_monitoring_service().acknowledge_alert(alert_id)
        return BaseResponse(
            success=True,
            message="Alert acknowledged successfully"
        )
    except Exception as e:
        logging.error(f"Failed to acknowledge alert: {e}")
        raise HTTPException(status_code=500, detail="Failed to acknowledge alert")

# Logging Endpoints
@router.post("/logs")
async def submit_logs(
    request: LogsRequest,
    background_tasks: BackgroundTasks
) -> BaseResponse:
    """Submit log entries from frontend"""
    try:
        # Process logs in background
        background_tasks.add_task(
            get_monitoring_service().process_logs,
            request.logs
        )
        
        return BaseResponse(
            success=True,
            message="Log entries submitted successfully"
        )
    except Exception as e:
        logging.error(f"Failed to submit log entries: {e}")
        raise HTTPException(status_code=500, detail="Failed to submit logs")

@router.get("/logs")
async def get_logs(
    level: Optional[str] = None,
    category: Optional[str] = None,
    timeRange: Optional[str] = "1h",
    search: Optional[str] = None,
    limit: Optional[int] = 100
) -> Dict[str, Any]:
    """Get log entries"""
    try:
        logs = await get_monitoring_service().get_logs(level, category, timeRange, search, limit)
        return {
            "success": True,
            "data": logs
        }
    except Exception as e:
        logging.error(f"Failed to get logs: {e}")
        raise HTTPException(status_code=500, detail="Failed to get logs")

@router.get("/logs/analyze")
async def analyze_logs(
    groupBy: Optional[str] = "level",
    timeRange: Optional[str] = "1h"
) -> Dict[str, Any]:
    """Analyze log patterns"""
    try:
        analysis = await get_monitoring_service().analyze_logs(groupBy, timeRange)
        return {
            "success": True,
            "data": analysis
        }
    except Exception as e:
        logging.error(f"Failed to analyze logs: {e}")
        raise HTTPException(status_code=500, detail="Failed to analyze logs")

# System Health Endpoints
@router.get("/health")
async def health_check() -> Dict[str, Any]:
    """System health check"""
    try:
        health = await get_monitoring_service().get_system_health()
        return {
            "success": True,
            "data": health,
            "timestamp": int(time.time())
        }
    except Exception as e:
        logging.error(f"Health check failed: {e}")
        raise HTTPException(status_code=503, detail="Service unhealthy")

@router.get("/health/database")
async def database_health() -> Dict[str, Any]:
    """Database health check"""
    try:
        health = await get_monitoring_service().check_database_health()
        return {
            "success": True,
            "data": health
        }
    except Exception as e:
        logging.error(f"Database health check failed: {e}")
        raise HTTPException(status_code=503, detail="Database unhealthy")

# Backup Endpoints
@router.post("/backup/sync")
async def sync_backup(backup: BackupData) -> BaseResponse:
    """Sync backup to server"""
    try:
        await get_monitoring_service().store_backup(backup)
        return BaseResponse(
            success=True,
            message="Backup synced successfully"
        )
    except Exception as e:
        logging.error(f"Failed to sync backup: {e}")
        raise HTTPException(status_code=500, detail="Failed to sync backup")

@router.get("/backup/list")
async def list_backups(userId: Optional[str] = None) -> Dict[str, Any]:
    """List available backups"""
    try:
        backups = await get_monitoring_service().list_backups(userId)
        return {
            "success": True,
            "data": backups
        }
    except Exception as e:
        logging.error(f"Failed to list backups: {e}")
        raise HTTPException(status_code=500, detail="Failed to list backups")

@router.get("/backup/{backup_id}")
async def get_backup(backup_id: str) -> Dict[str, Any]:
    """Get specific backup"""
    try:
        backup = await get_monitoring_service().get_backup(backup_id)
        if not backup:
            raise HTTPException(status_code=404, detail="Backup not found")
        
        return {
            "success": True,
            "data": backup
        }
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Failed to get backup: {e}")
        raise HTTPException(status_code=500, detail="Failed to get backup")

# Maintenance Endpoints
@router.post("/maintenance/enable")
async def enable_maintenance_mode() -> BaseResponse:
    """Enable maintenance mode"""
    try:
        await get_monitoring_service().enable_maintenance_mode()
        return BaseResponse(
            success=True,
            message="Maintenance mode enabled"
        )
    except Exception as e:
        logging.error(f"Failed to enable maintenance mode: {e}")
        raise HTTPException(status_code=500, detail="Failed to enable maintenance mode")

@router.post("/maintenance/disable")
async def disable_maintenance_mode() -> BaseResponse:
    """Disable maintenance mode"""
    try:
        await get_monitoring_service().disable_maintenance_mode()
        return BaseResponse(
            success=True,
            message="Maintenance mode disabled"
        )
    except Exception as e:
        logging.error(f"Failed to disable maintenance mode: {e}")
        raise HTTPException(status_code=500, detail="Failed to disable maintenance mode")

@router.get("/maintenance/status")
async def get_maintenance_status() -> Dict[str, Any]:
    """Get maintenance mode status"""
    try:
        status = await get_monitoring_service().get_maintenance_status()
        return {
            "success": True,
            "data": status
        }
    except Exception as e:
        logging.error(f"Failed to get maintenance status: {e}")
        raise HTTPException(status_code=500, detail="Failed to get maintenance status")

# WebSocket endpoint for real-time monitoring
@router.websocket("/ws/monitoring")
async def monitoring_websocket(websocket):
    """WebSocket endpoint for real-time monitoring updates"""
    await get_monitoring_service().handle_websocket_connection(websocket)