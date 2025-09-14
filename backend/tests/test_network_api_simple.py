"""
Simple unit tests for network API endpoints
"""

import pytest
from fastapi.testclient import TestClient
from unittest.mock import Mock, patch, AsyncMock

from main import app
from app.models.network import CertificateInfo, NetworkStats
from datetime import datetime, timedelta


class TestNetworkAPISimple:
    """Simple test cases for network API endpoints"""
    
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
        with patch('app.api.network.network_monitor') as mock_monitor:
            mock_monitor.start_certificate_monitoring = AsyncMock(return_value=None)
            
            response = client.post("/api/network/certificate/monitor/start")
            
            assert response.status_code == 200
            data = response.json()
            assert data["success"] is True
            assert "monitoring started" in data["message"]
    
    def test_get_certificate_monitoring_status(self, client):
        """Test get certificate monitoring status endpoint"""
        with patch('app.api.network.network_monitor') as mock_monitor:
            mock_monitor.get_certificate_monitoring_status = Mock(return_value={
                "monitoring_active": True,
                "monitored_certificates_count": 2,
                "expiration_alerts_count": 1,
                "expiration_thresholds": {
                    "critical": 7,
                    "warning": 30,
                    "info": 90
                }
            })
            
            response = client.get("/api/network/certificate/monitor/status")
            
            assert response.status_code == 200
            data = response.json()
            assert data["monitoring_active"] is True
            assert data["monitored_certificates_count"] == 2
            assert data["expiration_alerts_count"] == 1
    
    def test_health_endpoint(self, client):
        """Test the health endpoint"""
        response = client.get("/health")
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "cryptoguard-pro"
    
    def test_root_endpoint(self, client):
        """Test the root endpoint"""
        response = client.get("/")
        
        assert response.status_code == 200
        data = response.json()
        assert data["service"] == "CryptoGuard Pro API"
        assert data["version"] == "1.0.0"