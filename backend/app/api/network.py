"""
Network security and certificate validation API endpoints
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel

from ..services.network_service import NetworkMonitor, NetworkServiceError, CertificateValidationError
from ..models.network import (
    NetworkStats, NetworkConnection, PortScanEvent, CertificateInfo,
    NetworkAlert, SeverityLevel, NetworkMonitoringRequest, NetworkMonitoringResponse,
    CertificateValidationRequest
)

router = APIRouter()

# Global network monitor instance
network_monitor = NetworkMonitor()


class CertificateMonitoringRequest(BaseModel):
    """Request model for adding certificates to monitoring"""
    hostname: str
    port: int = 443


class CertificateMonitoringResponse(BaseModel):
    """Response model for certificate monitoring operations"""
    success: bool
    message: str
    certificate_info: Optional[CertificateInfo] = None


class CertificateExpirationAlertResponse(BaseModel):
    """Response model for certificate expiration alerts"""
    hostname: str
    port: int
    days_until_expiry: int
    alert_level: str
    certificate_subject: str
    certificate_expires_at: str
    timestamp: str


@router.get("/stats", response_model=NetworkStats, summary="Get network statistics")
async def get_network_stats():
    """
    Get current network statistics
    
    Returns real-time network I/O statistics including bytes sent/received,
    packet counts, error counts, and active connections.
    """
    try:
        return await network_monitor.get_network_stats()
    except NetworkServiceError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/connections", response_model=List[NetworkConnection], summary="Get network connections")
async def get_network_connections(include_processes: bool = True):
    """
    Get current network connections
    
    Args:
        include_processes: Whether to include process information for each connection
        
    Returns list of active network connections with optional process details.
    """
    try:
        return await network_monitor.get_network_connections(include_processes)
    except NetworkServiceError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/scan-events", response_model=List[PortScanEvent], summary="Get port scan events")
async def get_scan_events(
    severity_filter: Optional[SeverityLevel] = None,
    hours_back: int = 24
):
    """
    Get detected port scan events
    
    Args:
        severity_filter: Filter events by severity level
        hours_back: Number of hours to look back for events (default: 24)
        
    Returns list of detected port scan events.
    """
    try:
        from datetime import datetime, timedelta
        since = datetime.utcnow() - timedelta(hours=hours_back)
        return await network_monitor.get_scan_events(since, severity_filter)
    except NetworkServiceError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/scan-detection/start", summary="Start port scan detection")
async def start_scan_detection():
    """
    Start port scan detection monitoring
    
    Begins monitoring network connections for potential port scanning activity.
    """
    try:
        await network_monitor.start_port_scan_detection()
        return {"message": "Port scan detection started", "success": True}
    except NetworkServiceError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/scan-detection/stop", summary="Stop port scan detection")
async def stop_scan_detection():
    """
    Stop port scan detection monitoring
    
    Stops monitoring network connections for port scanning activity.
    """
    try:
        await network_monitor.stop_port_scan_detection()
        return {"message": "Port scan detection stopped", "success": True}
    except NetworkServiceError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/certificate/validate", response_model=CertificateInfo, summary="Validate SSL/TLS certificate")
async def validate_certificate(request: CertificateValidationRequest):
    """
    Validate SSL/TLS certificate for a hostname
    
    Performs comprehensive certificate validation including:
    - Certificate chain verification
    - Expiration date checking
    - Security analysis (key size, signature algorithm, etc.)
    - Extension parsing (SAN, key usage, etc.)
    
    Args:
        request: Certificate validation request with hostname, port, and timeout
        
    Returns detailed certificate information and validation results.
    """
    try:
        return await network_monitor.validate_certificate(request, verify_chain=True)
    except CertificateValidationError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Certificate validation failed: {str(e)}")


@router.post("/certificate/validate-simple", response_model=CertificateInfo, summary="Simple certificate validation")
async def validate_certificate_simple(request: CertificateValidationRequest):
    """
    Validate SSL/TLS certificate without chain verification
    
    Performs basic certificate validation without chain verification for faster results.
    
    Args:
        request: Certificate validation request with hostname, port, and timeout
        
    Returns basic certificate information.
    """
    try:
        return await network_monitor.validate_certificate(request, verify_chain=False)
    except CertificateValidationError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Certificate validation failed: {str(e)}")


@router.post("/certificate/monitor/start", summary="Start certificate expiration monitoring")
async def start_certificate_monitoring(check_interval: int = 3600):
    """
    Start certificate expiration monitoring
    
    Args:
        check_interval: Check interval in seconds (default: 1 hour)
        
    Begins monitoring all tracked certificates for expiration and generates alerts.
    """
    try:
        await network_monitor.start_certificate_monitoring(check_interval)
        return {"message": "Certificate expiration monitoring started", "success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/certificate/monitor/stop", summary="Stop certificate expiration monitoring")
async def stop_certificate_monitoring():
    """
    Stop certificate expiration monitoring
    
    Stops monitoring certificates for expiration.
    """
    try:
        await network_monitor.stop_certificate_monitoring()
        return {"message": "Certificate expiration monitoring stopped", "success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/certificate/monitor/add", response_model=CertificateMonitoringResponse, summary="Add certificate to monitoring")
async def add_certificate_to_monitoring(request: CertificateMonitoringRequest):
    """
    Add a certificate to expiration monitoring
    
    Args:
        request: Certificate monitoring request with hostname and port
        
    Validates the certificate and adds it to the monitoring list for expiration alerts.
    """
    try:
        cert_info = await network_monitor.add_certificate_to_monitoring(
            request.hostname, 
            request.port
        )
        return CertificateMonitoringResponse(
            success=True,
            message=f"Certificate for {request.hostname}:{request.port} added to monitoring",
            certificate_info=cert_info
        )
    except CertificateValidationError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/certificate/monitor/remove", summary="Remove certificate from monitoring")
async def remove_certificate_from_monitoring(hostname: str, port: int = 443):
    """
    Remove a certificate from expiration monitoring
    
    Args:
        hostname: Hostname to remove from monitoring
        port: Port number (default: 443)
        
    Removes the certificate from the monitoring list.
    """
    try:
        removed = await network_monitor.remove_certificate_from_monitoring(hostname, port)
        if removed:
            return {"message": f"Certificate for {hostname}:{port} removed from monitoring", "success": True}
        else:
            raise HTTPException(status_code=404, detail=f"Certificate for {hostname}:{port} not found in monitoring")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/certificate/monitor/list", summary="Get monitored certificates")
async def get_monitored_certificates():
    """
    Get all monitored certificates
    
    Returns a list of all certificates currently being monitored for expiration.
    """
    try:
        monitored = network_monitor.get_monitored_certificates()
        return {
            "certificates": monitored,
            "count": len(monitored)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/certificate/alerts", response_model=List[CertificateExpirationAlertResponse], summary="Get certificate expiration alerts")
async def get_certificate_expiration_alerts(severity_filter: Optional[str] = None):
    """
    Get certificate expiration alerts
    
    Args:
        severity_filter: Filter by alert level ('critical', 'warning', 'info')
        
    Returns list of certificate expiration alerts sorted by urgency.
    """
    try:
        alerts = await network_monitor.get_certificate_expiration_alerts(severity_filter)
        
        # Convert alerts to response format
        response_alerts = []
        for alert in alerts:
            response_alerts.append(CertificateExpirationAlertResponse(
                hostname=alert.hostname,
                port=alert.port,
                days_until_expiry=alert.days_until_expiry,
                alert_level=alert.alert_level,
                certificate_subject=alert.certificate_info.subject,
                certificate_expires_at=alert.certificate_info.not_after.isoformat(),
                timestamp=alert.timestamp.isoformat()
            ))
        
        return response_alerts
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/certificate/monitor/status", summary="Get certificate monitoring status")
async def get_certificate_monitoring_status():
    """
    Get certificate monitoring status
    
    Returns current status of certificate monitoring including active monitoring,
    number of monitored certificates, and alert counts.
    """
    try:
        status = network_monitor.get_certificate_monitoring_status()
        return status
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status", summary="Get network monitoring status")
async def get_network_monitoring_status():
    """
    Get overall network monitoring status
    
    Returns status of all network monitoring components including port scan detection
    and certificate monitoring.
    """
    try:
        network_status = network_monitor.get_monitoring_status()
        cert_status = network_monitor.get_certificate_monitoring_status()
        
        return {
            "network_monitoring": network_status,
            "certificate_monitoring": cert_status,
            "overall_status": "active" if (
                network_status.get("monitoring_active", False) or 
                cert_status.get("monitoring_active", False)
            ) else "inactive"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/monitor/start", summary="Start comprehensive network monitoring")
async def start_network_monitoring(request: NetworkMonitoringRequest, background_tasks: BackgroundTasks):
    """
    Start comprehensive network monitoring
    
    Args:
        request: Network monitoring configuration
        background_tasks: FastAPI background tasks for long-running operations
        
    Starts comprehensive network monitoring including statistics collection,
    connection tracking, and optional port scan detection.
    """
    try:
        # Start monitoring in background
        async def monitoring_task():
            async for response in network_monitor.start_monitoring(request):
                # In a real implementation, you might want to store these responses
                # or send them via WebSocket to connected clients
                pass
        
        background_tasks.add_task(monitoring_task)
        
        return {
            "message": "Network monitoring started",
            "success": True,
            "duration": request.duration,
            "scan_detection": request.scan_detection
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/monitor/stop", summary="Stop network monitoring")
async def stop_network_monitoring():
    """
    Stop all network monitoring
    
    Stops all active network monitoring including statistics collection,
    port scan detection, and certificate monitoring.
    """
    try:
        await network_monitor.stop_monitoring()
        return {"message": "Network monitoring stopped", "success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))