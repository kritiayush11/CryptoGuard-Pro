"""
Network monitoring service for CryptoGuard Pro
Implements real-time network statistics, connection tracking, and port scan detection
"""

import asyncio
import ssl
import socket
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Set, Tuple, AsyncIterator
import psutil
import logging

from ..core.logging import SecurityLogger
from ..models.network import (
    NetworkStats, NetworkConnection, PortScanEvent, CertificateInfo,
    NetworkAlert, SeverityLevel, ConnectionState, NetworkMonitoringRequest,
    NetworkMonitoringResponse, CertificateValidationRequest
)
from .certificate_service import CertificateService

logger = SecurityLogger(__name__)


class NetworkServiceError(Exception):
    """Base exception for network service errors"""
    pass


class PortScanDetectionError(NetworkServiceError):
    """Raised when port scan detection fails"""
    pass


class CertificateValidationError(NetworkServiceError):
    """Raised when certificate validation fails"""
    pass


class NetworkMonitor:
    """
    Network monitoring service providing real-time network statistics,
    connection tracking, and security event detection
    """
    
    def __init__(self):
        self.logger = logger
        self._monitoring_active = False
        self._scan_detection_active = False
        
        # Port scan detection state
        self._connection_attempts: Dict[str, deque] = defaultdict(lambda: deque(maxlen=1000))
        self._scan_events: List[PortScanEvent] = []
        self._known_scanners: Set[str] = set()
        
        # Network statistics baseline
        self._baseline_stats: Optional[Dict] = None
        self._last_stats_time = time.time()
        
        # Certificate service for enhanced certificate validation
        self.certificate_service = CertificateService()
        
        # Configuration
        self.scan_detection_config = {
            'time_window': 60,  # seconds
            'min_ports_threshold': 5,  # minimum ports to consider a scan
            'max_connection_rate': 10,  # connections per second
            'suspicious_port_ranges': [
                (1, 1024),      # Well-known ports
                (3389, 3389),   # RDP
                (5900, 5900),   # VNC
                (22, 22),       # SSH
            ]
        }
    
    async def get_network_stats(self) -> NetworkStats:
        """
        Get current network statistics
        
        Returns:
            NetworkStats object with current network metrics
        """
        try:
            # Get network I/O statistics
            net_io = psutil.net_io_counters()
            
            # Try to get active connections count, fallback to 0 if permission denied
            active_connections = 0
            try:
                connections = psutil.net_connections()
                active_connections = len([conn for conn in connections if conn.status == 'ESTABLISHED'])
            except (psutil.AccessDenied, PermissionError):
                # On macOS and some systems, this requires elevated permissions
                # We'll set active_connections to 0 and log a warning
                self.logger.log_network_operation(
                    operation="get_connections_count",
                    success=False,
                    metadata={"error": "Permission denied - elevated privileges required"}
                )
            
            stats = NetworkStats(
                bytes_sent=net_io.bytes_sent,
                bytes_recv=net_io.bytes_recv,
                packets_sent=net_io.packets_sent,
                packets_recv=net_io.packets_recv,
                errin=net_io.errin,
                errout=net_io.errout,
                dropin=net_io.dropin,
                dropout=net_io.dropout,
                active_connections=active_connections,
                timestamp=datetime.utcnow()
            )
            
            self.logger.log_network_operation(
                operation="get_stats",
                success=True,
                metadata={
                    "active_connections": active_connections,
                    "bytes_sent": net_io.bytes_sent,
                    "bytes_recv": net_io.bytes_recv,
                    "permission_limited": active_connections == 0
                }
            )
            
            return stats
            
        except Exception as e:
            self.logger.log_network_operation(
                operation="get_stats",
                success=False,
                metadata={"error": str(e)}
            )
            raise NetworkServiceError(f"Failed to get network statistics: {str(e)}")
    
    async def get_network_connections(self, include_processes: bool = True) -> List[NetworkConnection]:
        """
        Get current network connections
        
        Args:
            include_processes: Whether to include process information
            
        Returns:
            List of NetworkConnection objects
        """
        try:
            connections = []
            
            try:
                psutil_connections = psutil.net_connections(kind='inet')
            except (psutil.AccessDenied, PermissionError) as e:
                # On macOS and some systems, this requires elevated permissions
                self.logger.log_network_operation(
                    operation="get_connections",
                    success=False,
                    metadata={"error": f"Permission denied: {str(e)} - elevated privileges required"}
                )
                return connections  # Return empty list instead of raising exception
            
            for conn in psutil_connections:
                try:
                    # Get process information if requested and available
                    process_name = None
                    if include_processes and conn.pid:
                        try:
                            process = psutil.Process(conn.pid)
                            process_name = process.name()
                        except (psutil.NoSuchProcess, psutil.AccessDenied):
                            process_name = "unknown"
                    
                    # Map psutil status to our enum
                    status_map = {
                        'ESTABLISHED': ConnectionState.ESTABLISHED,
                        'LISTEN': ConnectionState.LISTEN,
                        'TIME_WAIT': ConnectionState.TIME_WAIT,
                        'CLOSE_WAIT': ConnectionState.CLOSE_WAIT,
                        'SYN_SENT': ConnectionState.SYN_SENT,
                        'SYN_RECV': ConnectionState.SYN_RECV,
                        'CLOSED': ConnectionState.CLOSED,
                    }
                    
                    status = status_map.get(conn.status, ConnectionState.CLOSED)
                    
                    # Extract address information
                    local_addr = conn.laddr.ip if conn.laddr else "0.0.0.0"
                    local_port = conn.laddr.port if conn.laddr else 0
                    remote_addr = conn.raddr.ip if conn.raddr else None
                    remote_port = conn.raddr.port if conn.raddr else None
                    
                    connection = NetworkConnection(
                        local_address=local_addr,
                        local_port=local_port,
                        remote_address=remote_addr,
                        remote_port=remote_port,
                        status=status,
                        pid=conn.pid,
                        process_name=process_name,
                        timestamp=datetime.utcnow()
                    )
                    
                    connections.append(connection)
                    
                except Exception as conn_error:
                    # Log individual connection errors but continue
                    self.logger.log_network_operation(
                        operation="get_connection",
                        success=False,
                        metadata={"error": str(conn_error), "connection": str(conn)}
                    )
                    continue
            
            self.logger.log_network_operation(
                operation="get_connections",
                success=True,
                metadata={"connection_count": len(connections)}
            )
            
            return connections
            
        except Exception as e:
            self.logger.log_network_operation(
                operation="get_connections",
                success=False,
                metadata={"error": str(e)}
            )
            raise NetworkServiceError(f"Failed to get network connections: {str(e)}")
    
    async def start_port_scan_detection(self) -> None:
        """
        Start port scan detection monitoring
        """
        if self._scan_detection_active:
            return
        
        self._scan_detection_active = True
        self.logger.log_network_operation(
            operation="start_scan_detection",
            success=True,
            metadata={"config": self.scan_detection_config}
        )
        
        # Start background task for scan detection
        asyncio.create_task(self._port_scan_detection_loop())
    
    async def stop_port_scan_detection(self) -> None:
        """
        Stop port scan detection monitoring
        """
        self._scan_detection_active = False
        self.logger.log_network_operation(
            operation="stop_scan_detection",
            success=True,
            metadata={}
        )
    
    async def _port_scan_detection_loop(self) -> None:
        """
        Background loop for port scan detection
        """
        while self._scan_detection_active:
            try:
                await self._analyze_connections_for_scans()
                await asyncio.sleep(5)  # Check every 5 seconds
            except Exception as e:
                self.logger.log_network_operation(
                    operation="scan_detection_loop",
                    success=False,
                    metadata={"error": str(e)}
                )
                await asyncio.sleep(10)  # Wait longer on error
    
    async def _analyze_connections_for_scans(self) -> None:
        """
        Analyze current connections for potential port scans
        """
        try:
            connections = await self.get_network_connections(include_processes=False)
            current_time = time.time()
            
            # Group connections by source IP
            connection_groups: Dict[str, List[NetworkConnection]] = defaultdict(list)
            
            for conn in connections:
                if conn.remote_address and conn.status in [ConnectionState.SYN_SENT, ConnectionState.SYN_RECV]:
                    connection_groups[conn.remote_address].append(conn)
            
            # Analyze each source IP for scanning behavior
            for source_ip, ip_connections in connection_groups.items():
                await self._analyze_ip_for_scanning(source_ip, ip_connections, current_time)
                
        except Exception as e:
            raise PortScanDetectionError(f"Failed to analyze connections for scans: {str(e)}")
    
    async def _analyze_ip_for_scanning(
        self, 
        source_ip: str, 
        connections: List[NetworkConnection], 
        current_time: float
    ) -> None:
        """
        Analyze a specific IP for scanning behavior
        
        Args:
            source_ip: IP address to analyze
            connections: List of connections from this IP
            current_time: Current timestamp
        """
        # Record connection attempts
        connection_times = self._connection_attempts[source_ip]
        
        # Add current connections to the tracking
        for conn in connections:
            connection_times.append({
                'time': current_time,
                'port': conn.local_port,
                'status': conn.status
            })
        
        # Clean old entries (outside time window)
        time_threshold = current_time - self.scan_detection_config['time_window']
        while connection_times and connection_times[0]['time'] < time_threshold:
            connection_times.popleft()
        
        # Analyze for scanning patterns
        if len(connection_times) >= self.scan_detection_config['min_ports_threshold']:
            unique_ports = set(attempt['port'] for attempt in connection_times)
            
            if len(unique_ports) >= self.scan_detection_config['min_ports_threshold']:
                # Calculate scan characteristics
                time_span = current_time - connection_times[0]['time']
                connection_rate = len(connection_times) / max(time_span, 1)
                
                # Determine severity
                severity = self._calculate_scan_severity(
                    len(unique_ports), 
                    connection_rate, 
                    list(unique_ports)
                )
                
                # Create scan event
                scan_event = PortScanEvent(
                    source_ip=source_ip,
                    target_ports=sorted(list(unique_ports)),
                    scan_type="TCP SYN",
                    duration=time_span,
                    packets_count=len(connection_times),
                    severity=severity,
                    timestamp=datetime.utcnow()
                )
                
                # Add to scan events and create alert
                self._scan_events.append(scan_event)
                self._known_scanners.add(source_ip)
                
                # Create network alert
                alert = NetworkAlert(
                    alert_id=str(uuid.uuid4()),
                    alert_type="port_scan",
                    severity=severity,
                    source_ip=source_ip,
                    description=f"Port scan detected from {source_ip} targeting {len(unique_ports)} ports",
                    details={
                        "ports_scanned": sorted(list(unique_ports)),
                        "scan_duration": time_span,
                        "packets_count": len(connection_times),
                        "connection_rate": connection_rate
                    },
                    timestamp=datetime.utcnow()
                )
                
                self.logger.log_security_event(
                    event_type="port_scan_detected",
                    severity=severity.value,
                    source_ip=source_ip,
                    metadata={
                        "ports_count": len(unique_ports),
                        "duration": time_span,
                        "rate": connection_rate
                    }
                )
    
    def _calculate_scan_severity(
        self, 
        port_count: int, 
        connection_rate: float, 
        ports: List[int]
    ) -> SeverityLevel:
        """
        Calculate the severity level of a detected port scan
        
        Args:
            port_count: Number of unique ports scanned
            connection_rate: Rate of connections per second
            ports: List of ports that were scanned
            
        Returns:
            SeverityLevel enum value
        """
        severity_score = 0
        
        # Score based on number of ports
        if port_count >= 100:
            severity_score += 3
        elif port_count >= 50:
            severity_score += 2
        elif port_count >= 10:
            severity_score += 1
        
        # Score based on connection rate
        if connection_rate >= 50:
            severity_score += 3
        elif connection_rate >= 20:
            severity_score += 2
        elif connection_rate >= 10:
            severity_score += 1
        
        # Score based on suspicious ports
        suspicious_ports = set()
        for port_range in self.scan_detection_config['suspicious_port_ranges']:
            start, end = port_range
            suspicious_ports.update(range(start, end + 1))
        
        scanned_suspicious = set(ports) & suspicious_ports
        if len(scanned_suspicious) >= 5:
            severity_score += 2
        elif len(scanned_suspicious) >= 2:
            severity_score += 1
        
        # Map score to severity level
        if severity_score >= 6:
            return SeverityLevel.CRITICAL
        elif severity_score >= 4:
            return SeverityLevel.HIGH
        elif severity_score >= 2:
            return SeverityLevel.MEDIUM
        else:
            return SeverityLevel.LOW
    
    async def get_scan_events(
        self, 
        since: Optional[datetime] = None,
        severity_filter: Optional[SeverityLevel] = None
    ) -> List[PortScanEvent]:
        """
        Get detected port scan events
        
        Args:
            since: Only return events after this timestamp
            severity_filter: Only return events with this severity or higher
            
        Returns:
            List of PortScanEvent objects
        """
        events = self._scan_events.copy()
        
        if since:
            events = [event for event in events if event.timestamp >= since]
        
        if severity_filter:
            severity_levels = {
                SeverityLevel.LOW: 0,
                SeverityLevel.MEDIUM: 1,
                SeverityLevel.HIGH: 2,
                SeverityLevel.CRITICAL: 3
            }
            min_level = severity_levels[severity_filter]
            events = [
                event for event in events 
                if severity_levels[event.severity] >= min_level
            ]
        
        return sorted(events, key=lambda x: x.timestamp, reverse=True)
    
    async def validate_certificate(
        self, 
        request: CertificateValidationRequest,
        verify_chain: bool = True
    ) -> CertificateInfo:
        """
        Validate SSL/TLS certificate for a hostname with enhanced features
        
        Args:
            request: Certificate validation request
            verify_chain: Whether to perform certificate chain verification
            
        Returns:
            CertificateInfo object with comprehensive certificate details
        """
        return await self.certificate_service.validate_certificate(request, verify_chain)
    
    async def start_certificate_monitoring(self, check_interval: int = 3600) -> None:
        """
        Start certificate expiration monitoring
        
        Args:
            check_interval: Check interval in seconds (default: 1 hour)
        """
        await self.certificate_service.start_expiration_monitoring(check_interval)
    
    async def stop_certificate_monitoring(self) -> None:
        """Stop certificate expiration monitoring"""
        await self.certificate_service.stop_expiration_monitoring()
    
    async def add_certificate_to_monitoring(self, hostname: str, port: int = 443) -> CertificateInfo:
        """
        Add a certificate to expiration monitoring
        
        Args:
            hostname: Hostname to monitor
            port: Port number (default: 443)
            
        Returns:
            CertificateInfo object
        """
        return await self.certificate_service.add_certificate_to_monitoring(hostname, port)
    
    async def remove_certificate_from_monitoring(self, hostname: str, port: int = 443) -> bool:
        """
        Remove a certificate from monitoring
        
        Args:
            hostname: Hostname to remove
            port: Port number (default: 443)
            
        Returns:
            True if removed, False if not found
        """
        return await self.certificate_service.remove_certificate_from_monitoring(hostname, port)
    
    async def get_certificate_expiration_alerts(self, severity_filter: Optional[str] = None):
        """
        Get certificate expiration alerts
        
        Args:
            severity_filter: Filter by alert level ('critical', 'warning', 'info')
            
        Returns:
            List of certificate expiration alerts
        """
        return await self.certificate_service.get_expiration_alerts(severity_filter)
    
    def get_monitored_certificates(self):
        """
        Get all monitored certificates
        
        Returns:
            Dictionary of monitored certificates
        """
        return self.certificate_service.get_monitored_certificates()
    
    def get_certificate_monitoring_status(self):
        """
        Get certificate monitoring status
        
        Returns:
            Dictionary with monitoring status information
        """
        return self.certificate_service.get_monitoring_status()
    
    async def start_monitoring(self, request: NetworkMonitoringRequest) -> AsyncIterator[NetworkMonitoringResponse]:
        """
        Start comprehensive network monitoring
        
        Args:
            request: Monitoring configuration request
            
        Yields:
            NetworkMonitoringResponse objects with monitoring data
        """
        self._monitoring_active = True
        
        if request.scan_detection:
            await self.start_port_scan_detection()
        
        try:
            start_time = time.time()
            end_time = start_time + request.duration
            
            while self._monitoring_active and time.time() < end_time:
                # Get current network data
                stats = await self.get_network_stats()
                connections = await self.get_network_connections(request.include_processes)
                scan_events = await self.get_scan_events(
                    since=datetime.utcnow() - timedelta(seconds=request.duration)
                )
                
                response = NetworkMonitoringResponse(
                    stats=stats,
                    connections=connections,
                    scan_events=scan_events,
                    monitoring_duration=int(time.time() - start_time),
                    timestamp=datetime.utcnow()
                )
                
                yield response
                
                # Wait before next iteration
                await asyncio.sleep(5)
                
        finally:
            self._monitoring_active = False
            if request.scan_detection:
                await self.stop_port_scan_detection()
    
    async def stop_monitoring(self) -> None:
        """
        Stop network monitoring
        """
        self._monitoring_active = False
        await self.stop_port_scan_detection()
        
        self.logger.log_network_operation(
            operation="stop_monitoring",
            success=True,
            metadata={}
        )
    
    def get_monitoring_status(self) -> Dict[str, bool]:
        """
        Get current monitoring status
        
        Returns:
            Dictionary with monitoring status flags
        """
        return {
            "monitoring_active": self._monitoring_active,
            "scan_detection_active": self._scan_detection_active,
            "known_scanners_count": len(self._known_scanners),
            "scan_events_count": len(self._scan_events)
        }


# Global service instance
_network_service_instance = None


def get_network_service() -> NetworkMonitor:
    """Get the global network monitoring service instance"""
    global _network_service_instance
    if _network_service_instance is None:
        _network_service_instance = NetworkMonitor()
    return _network_service_instance