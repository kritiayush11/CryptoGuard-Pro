"""
Unit tests for network API endpoints
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock, patch, AsyncMock

from main import app
from app.models.network import CertificateInfo, NetworkStats
from datetime import datetime, timedelta


class TestNetworkAPI:
    """Test cases for network API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create a test client"""
        return TestClient(app)
    
    def test_get_network_stats(self, client):
        """Test network statistics endpoint"""
        with patch('app.api.network.network_monitor') as mock_monitor:
            mock_stats = NetworkStats(
                bytes_sent=1000,
                bytes_recv=2000,
                packets_sent=10,
                packets_recv=20,
                errin=0,
                errout=0,
                dropin=0,
                dropout=0,
                active_connections=5,
                timestamp=datetime.utcnow()
            )
            mock_monitor.get_network_stats = AsyncMock(return_value=mock_stats)
            
            response = client.get("/api/network/stats")
            
            assert response.status_code == 200
            data = response.json()
            assert data["bytes_sent"] == 1000
            assert data["bytes_recv"] == 2000
            assert data["active_connections"] == 5
    
    def test_get_network_connections(self, client):
        """Test network connections endpoint"""
        with patch('app.api.network.network_monitor') as mock_monitor:
            mock_monitor.get_network_connections = AsyncMock(return_value=[])
            
            response = client.get("/api/network/connections")
            
            assert response.status_code == 200
            data = response.json()
            assert isinstance(data, list)
    
    def test_validate_certificate_simple(self, client):
        """Test simple certificate validation endpoint"""
        with patch('app.api.network.network_monitor') as mock_monitor:
            mock_cert_info = CertificateInfo(
                subject="CN=test.example.com",
                issuer="CN=Test CA",
                serial_number="123456",
                version=3,
                not_before=datetime.utcnow(),
                not_after=datetime.utcnow() + timedelta(days=365),
                signature_algorithm="sha256WithRSAEncryption",
                public_key_algorithm="RSA",
                public_key_size=2048,
                fingerprint_sha1="A1:B2:C3:D4:E5",
                fingerprint_sha256="12:34:56:78:9A",
                is_valid=True,
                is_expired=False,
                days_until_expiry=365
            )
            mock_monitor.validate_certificate = AsyncMock(return_value=mock_cert_info)
            
            response = client.post("/api/network/certificate/validate-simple", json={
                "hostname": "test.example.com",
                "port": 443,
                "timeout": 10
            })
            
            assert response.status_code == 200
            data = response.json()
            assert data["subject"] == "CN=test.example.com"
            assert data["is_valid"] is True
            assert data["public_key_size"] == 2048
    
    def test_start_certificate_monitoring(self, client):
        """Test start certificate monitoring endpoint"""
        with patch('app.api.network.network_monitor.start_certificate_monitoring') as mock_start:
            mock_start.return_value = None
            
            response = client.post("/api/network/certificate/monitor/start")
            
            assert response.status_code == 200
            data = response.json()
            assert data["success"] is True
            assert "monitoring started" in data["message"]
    
    def test_add_certificate_to_monitoring(self, client):
        """Test add certificate to monitoring endpoint"""
        with patch('app.api.network.network_monitor.add_certificate_to_monitoring') as mock_add:
            mock_cert_info = CertificateInfo(
                subject="CN=test.example.com",
                issuer="CN=Test CA",
                serial_number="123456",
                version=3,
                not_before=datetime.utcnow(),
                not_after=datetime.utcnow() + timedelta(days=365),
                signature_algorithm="sha256WithRSAEncryption",
                public_key_algorithm="RSA",
                public_key_size=2048,
                fingerprint_sha1="A1:B2:C3:D4:E5",
                fingerprint_sha256="12:34:56:78:9A",
                is_valid=True,
                is_expired=False,
                days_until_expiry=365
            )
            mock_add.return_value = mock_cert_info
            
            response = client.post("/api/network/certificate/monitor/add", json={
                "hostname": "test.example.com",
                "port": 443
            })
            
            assert response.status_code == 200
            data = response.json()
            assert data["success"] is True
            assert data["certificate_info"]["subject"] == "CN=test.example.com"
    
    def test_get_certificate_monitoring_status(self, client):
        """Test get certificate monitoring status endpoint"""
        with patch('app.api.network.network_monitor.get_certificate_monitoring_status') as mock_status:
            mock_status.return_value = {
                "monitoring_active": True,
                "monitored_certificates_count": 2,
                "expiration_alerts_count": 1,
                "expiration_thresholds": {
                    "critical": 7,
                    "warning": 30,
                    "info": 90
                }
            }
            
            response = client.get("/api/network/certificate/monitor/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["monitoring_active"] is True
            assert data["monitored_certificates_count"] == 2
            assert data["expiration_alerts_count"] == 1
    
    def test_get_certificate_expiration_alerts(self, client):
        """Test get certificate expiration alerts endpoint"""
        with patch('app.api.network.network_monitor.get_certificate_expiration_alerts') as mock_alerts:
            mock_cert_info = Mock()
            mock_cert_info.subject = "CN=test.example.com"
            mock_cert_info.not_after = datetime.utcnow() + timedelta(days=5)
            
            mock_alert = Mock()
            mock_alert.hostname = "test.example.com"
            mock_alert.port = 443
            mock_alert.days_until_expiry = 5
            mock_alert.alert_level = "critical"
            mock_alert.certificate_info = mock_cert_info
            mock_alert.timestamp = datetime.utcnow()
            
            mock_alerts.return_value = [mock_alert]
            
            response = client.get("/api/network/certificate/alerts")
            
            assert response.status_code == 200
            data = response.json()
            assert len(data) == 1
            assert data[0]["hostname"] == "test.example.com"
            assert data[0]["alert_level"] == "critical"
            assert data[0]["days_until_expiry"] == 5
    
    def test_remove_certificate_from_monitoring(self, client):
        """Test remove certificate from monitoring endpoint"""
        with patch('app.api.network.network_monitor.remove_certificate_from_monitoring') as mock_remove:
            mock_remove.return_value = True
            
            response = client.delete("/api/network/certificate/monitor/remove?hostname=test.example.com&port=443")
            
            assert response.status_code == 200
            data = response.json()
            assert data["success"] is True
    
    def test_remove_certificate_not_found(self, client):
        """Test remove certificate that doesn't exist"""
        with patch('app.api.network.network_monitor.remove_certificate_from_monitoring') as mock_remove:
            mock_remove.return_value = False
            
            response = client.delete("/api/network/certificate/monitor/remove?hostname=nonexistent.example.com&port=443")
            
            assert response.status_code == 404
    
    def test_get_network_monitoring_status(self, client):
        """Test get overall network monitoring status endpoint"""
        with patch('app.api.network.network_monitor.get_monitoring_status') as mock_network_status, \
             patch('app.api.network.network_monitor.get_certificate_monitoring_status') as mock_cert_status:
            
            mock_network_status.return_value = {
                "monitoring_active": False,
                "scan_detection_active": False
            }
            
            mock_cert_status.return_value = {
                "monitoring_active": True,
                "monitored_certificates_count": 1
            }
            
            response = client.get("/api/network/status")
            
            assert response.status_code == 200
            data = response.json()
            assert "network_monitoring" in data
            assert "certificate_monitoring" in data
            assert data["overall_status"] == "active"  # Because cert monitoring is active