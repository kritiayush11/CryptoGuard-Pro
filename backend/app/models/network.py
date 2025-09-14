"""
Network monitoring models for CryptoGuard Pro
"""

from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from enum import Enum


class SeverityLevel(str, Enum):
    """Security event severity levels"""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class ConnectionState(str, Enum):
    """Network connection states"""
    ESTABLISHED = "established"
    LISTEN = "listen"
    TIME_WAIT = "time_wait"
    CLOSE_WAIT = "close_wait"
    SYN_SENT = "syn_sent"
    SYN_RECV = "syn_recv"
    CLOSED = "closed"


class NetworkStats(BaseModel):
    """Network statistics model"""
    bytes_sent: int = Field(description="Total bytes sent")
    bytes_recv: int = Field(description="Total bytes received")
    packets_sent: int = Field(description="Total packets sent")
    packets_recv: int = Field(description="Total packets received")
    errin: int = Field(description="Total input errors")
    errout: int = Field(description="Total output errors")
    dropin: int = Field(description="Total input packets dropped")
    dropout: int = Field(description="Total output packets dropped")
    active_connections: int = Field(description="Number of active connections")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Statistics timestamp")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "bytes_sent": 1024000,
                "bytes_recv": 2048000,
                "packets_sent": 1500,
                "packets_recv": 2000,
                "errin": 0,
                "errout": 0,
                "dropin": 0,
                "dropout": 0,
                "active_connections": 25,
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }
    }


class NetworkConnection(BaseModel):
    """Network connection model"""
    local_address: str = Field(description="Local IP address")
    local_port: int = Field(description="Local port number")
    remote_address: Optional[str] = Field(None, description="Remote IP address")
    remote_port: Optional[int] = Field(None, description="Remote port number")
    status: ConnectionState = Field(description="Connection status")
    pid: Optional[int] = Field(None, description="Process ID")
    process_name: Optional[str] = Field(None, description="Process name")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Connection timestamp")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "local_address": "192.168.1.100",
                "local_port": 8080,
                "remote_address": "203.0.113.1",
                "remote_port": 443,
                "status": "established",
                "pid": 1234,
                "process_name": "python",
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }
    }


class PortScanEvent(BaseModel):
    """Port scan detection event model"""
    source_ip: str = Field(description="Source IP address of the scan")
    target_ports: List[int] = Field(description="List of ports that were scanned")
    scan_type: str = Field(description="Type of scan detected (e.g., 'TCP SYN', 'UDP')")
    duration: float = Field(description="Duration of the scan in seconds")
    packets_count: int = Field(description="Number of packets in the scan")
    severity: SeverityLevel = Field(description="Severity level of the scan")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Detection timestamp")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "source_ip": "203.0.113.50",
                "target_ports": [22, 80, 443, 8080],
                "scan_type": "TCP SYN",
                "duration": 2.5,
                "packets_count": 100,
                "severity": "medium",
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }
    }


class CertificateInfo(BaseModel):
    """SSL/TLS certificate information model"""
    subject: str = Field(description="Certificate subject")
    issuer: str = Field(description="Certificate issuer")
    serial_number: str = Field(description="Certificate serial number")
    version: int = Field(description="Certificate version")
    not_before: datetime = Field(description="Certificate valid from date")
    not_after: datetime = Field(description="Certificate valid until date")
    signature_algorithm: str = Field(description="Signature algorithm used")
    public_key_algorithm: str = Field(description="Public key algorithm")
    public_key_size: int = Field(description="Public key size in bits")
    fingerprint_sha1: str = Field(description="SHA-1 fingerprint")
    fingerprint_sha256: str = Field(description="SHA-256 fingerprint")
    is_valid: bool = Field(description="Whether the certificate is currently valid")
    is_expired: bool = Field(description="Whether the certificate has expired")
    days_until_expiry: Optional[int] = Field(None, description="Days until certificate expires")
    extensions: Dict[str, Any] = Field(default_factory=dict, description="Certificate extensions")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "subject": "CN=example.com,O=Example Corp,C=US",
                "issuer": "CN=Let's Encrypt Authority X3,O=Let's Encrypt,C=US",
                "serial_number": "03:4E:9B:F4:12:34:56:78",
                "version": 3,
                "not_before": "2024-01-01T00:00:00Z",
                "not_after": "2024-04-01T00:00:00Z",
                "signature_algorithm": "sha256WithRSAEncryption",
                "public_key_algorithm": "RSA",
                "public_key_size": 2048,
                "fingerprint_sha1": "A1:B2:C3:D4:E5:F6:07:08:09:0A",
                "fingerprint_sha256": "12:34:56:78:9A:BC:DE:F0:11:22:33:44:55:66:77:88",
                "is_valid": True,
                "is_expired": False,
                "days_until_expiry": 89,
                "extensions": {
                    "subjectAltName": ["DNS:example.com", "DNS:www.example.com"],
                    "keyUsage": ["digitalSignature", "keyEncipherment"]
                }
            }
        }
    }


class NetworkMonitoringRequest(BaseModel):
    """Network monitoring request model"""
    duration: Optional[int] = Field(60, description="Monitoring duration in seconds")
    include_processes: bool = Field(True, description="Include process information")
    scan_detection: bool = Field(True, description="Enable port scan detection")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "duration": 300,
                "include_processes": True,
                "scan_detection": True
            }
        }
    }


class NetworkMonitoringResponse(BaseModel):
    """Network monitoring response model"""
    stats: NetworkStats = Field(description="Current network statistics")
    connections: List[NetworkConnection] = Field(description="Active network connections")
    scan_events: List[PortScanEvent] = Field(description="Detected port scan events")
    monitoring_duration: int = Field(description="Actual monitoring duration in seconds")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Response timestamp")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "stats": {
                    "bytes_sent": 1024000,
                    "bytes_recv": 2048000,
                    "packets_sent": 1500,
                    "packets_recv": 2000,
                    "errin": 0,
                    "errout": 0,
                    "dropin": 0,
                    "dropout": 0,
                    "active_connections": 25,
                    "timestamp": "2024-01-15T10:30:00Z"
                },
                "connections": [],
                "scan_events": [],
                "monitoring_duration": 60,
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }
    }


class CertificateValidationRequest(BaseModel):
    """Certificate validation request model"""
    hostname: str = Field(description="Hostname to validate certificate for")
    port: int = Field(443, description="Port number (default: 443)")
    timeout: int = Field(10, description="Connection timeout in seconds")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "hostname": "example.com",
                "port": 443,
                "timeout": 10
            }
        }
    }


class NetworkAlert(BaseModel):
    """Network security alert model"""
    alert_id: str = Field(description="Unique alert identifier")
    alert_type: str = Field(description="Type of alert (e.g., 'port_scan', 'suspicious_connection')")
    severity: SeverityLevel = Field(description="Alert severity level")
    source_ip: str = Field(description="Source IP address")
    target_ip: Optional[str] = Field(None, description="Target IP address")
    description: str = Field(description="Human-readable alert description")
    details: Dict[str, Any] = Field(default_factory=dict, description="Additional alert details")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Alert timestamp")
    acknowledged: bool = Field(False, description="Whether the alert has been acknowledged")
    
    model_config = {
        "json_schema_extra": {
            "example": {
                "alert_id": "alert_123456",
                "alert_type": "port_scan",
                "severity": "medium",
                "source_ip": "203.0.113.50",
                "target_ip": "192.168.1.100",
                "description": "Port scan detected from external IP",
                "details": {
                    "ports_scanned": [22, 80, 443],
                    "scan_duration": 2.5,
                    "packets_count": 100
                },
                "timestamp": "2024-01-15T10:30:00Z",
                "acknowledged": False
            }
        }
    }