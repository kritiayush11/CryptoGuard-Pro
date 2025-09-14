"""
Simple unit tests for certificate validation service
"""

import pytest
from unittest.mock import Mock, patch, AsyncMock
from datetime import datetime, timedelta

from app.services.certificate_service import (
    CertificateService, CertificateServiceError, CertificateValidationError,
    CertificateExpirationAlert
)
from app.models.network import CertificateInfo, CertificateValidationRequest


class TestCertificateServiceBasic:
    """Basic test cases for CertificateService class"""
    
    @pytest.fixture
    def certificate_service(self):
        """Create a CertificateService instance for testing"""
        return CertificateService()
    
    @pytest.fixture
    def certificate_validation_request(self):
        """Create a certificate validation request"""
        return CertificateValidationRequest(
            hostname="test.example.com",
            port=443,
            timeout=10
        )
    
    def test_certificate_service_initialization(self, certificate_service):
        """Test certificate service initialization"""
        assert certificate_service is not None
        assert not certificate_service._monitoring_active
        assert len(certificate_service._monitored_certificates) == 0
        assert len(certificate_service._expiration_alerts) == 0
        assert certificate_service.expiration_thresholds['critical'] == 7
        assert certificate_service.expiration_thresholds['warning'] == 30
        assert certificate_service.expiration_thresholds['info'] == 90
    
    @pytest.mark.asyncio
    async def test_start_stop_expiration_monitoring(self, certificate_service):
        """Test starting and stopping expiration monitoring"""
        assert not certificate_service._monitoring_active
        
        # Start monitoring
        await certificate_service.start_expiration_monitoring(check_interval=1)
        assert certificate_service._monitoring_active
        
        # Starting again should not cause issues
        await certificate_service.start_expiration_monitoring(check_interval=1)
        assert certificate_service._monitoring_active
        
        # Stop monitoring
        await certificate_service.stop_expiration_monitoring()
        assert not certificate_service._monitoring_active
    
    @pytest.mark.asyncio
    async def test_remove_certificate_from_monitoring(self, certificate_service):
        """Test removing a certificate from monitoring"""
        
        # Add a mock certificate to monitoring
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
        
        certificate_service._monitored_certificates["test.example.com:443"] = mock_cert_info
        
        # Remove the certificate
        result = await certificate_service.remove_certificate_from_monitoring(
            "test.example.com", 
            443
        )
        
        assert result is True
        assert "test.example.com:443" not in certificate_service._monitored_certificates
        
        # Try to remove non-existent certificate
        result = await certificate_service.remove_certificate_from_monitoring(
            "nonexistent.example.com", 
            443
        )
        
        assert result is False
    
    @pytest.mark.asyncio
    async def test_get_expiration_alerts_filtering(self, certificate_service):
        """Test expiration alerts filtering"""
        
        # Add test alerts
        critical_alert = CertificateExpirationAlert(
            hostname="critical.example.com",
            port=443,
            certificate_info=Mock(),
            days_until_expiry=5,
            alert_level="critical"
        )
        
        warning_alert = CertificateExpirationAlert(
            hostname="warning.example.com",
            port=443,
            certificate_info=Mock(),
            days_until_expiry=20,
            alert_level="warning"
        )
        
        certificate_service._expiration_alerts = [critical_alert, warning_alert]
        
        # Test no filtering
        all_alerts = await certificate_service.get_expiration_alerts()
        assert len(all_alerts) == 2
        
        # Test filtering by severity
        critical_alerts = await certificate_service.get_expiration_alerts(severity_filter="critical")
        assert len(critical_alerts) == 1
        assert critical_alerts[0].alert_level == "critical"
        
        warning_alerts = await certificate_service.get_expiration_alerts(severity_filter="warning")
        assert len(warning_alerts) == 1
        assert warning_alerts[0].alert_level == "warning"
    
    def test_get_monitored_certificates(self, certificate_service):
        """Test getting monitored certificates"""
        
        # Add a mock certificate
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
        
        certificate_service._monitored_certificates["test.example.com:443"] = mock_cert_info
        
        monitored = certificate_service.get_monitored_certificates()
        
        assert len(monitored) == 1
        assert "test.example.com:443" in monitored
        assert monitored["test.example.com:443"] == mock_cert_info
    
    def test_get_monitoring_status(self, certificate_service):
        """Test getting monitoring status"""
        
        # Initial status
        status = certificate_service.get_monitoring_status()
        assert not status["monitoring_active"]
        assert status["monitored_certificates_count"] == 0
        assert status["expiration_alerts_count"] == 0
        assert "expiration_thresholds" in status
        
        # Add some test data
        certificate_service._monitoring_active = True
        certificate_service._monitored_certificates["test.example.com:443"] = Mock()
        certificate_service._expiration_alerts.append(Mock())
        
        status = certificate_service.get_monitoring_status()
        assert status["monitoring_active"]
        assert status["monitored_certificates_count"] == 1
        assert status["expiration_alerts_count"] == 1
    
    def test_certificate_expiration_alert_creation(self):
        """Test CertificateExpirationAlert creation"""
        
        mock_cert_info = Mock()
        
        alert = CertificateExpirationAlert(
            hostname="test.example.com",
            port=443,
            certificate_info=mock_cert_info,
            days_until_expiry=10,
            alert_level="warning"
        )
        
        assert alert.hostname == "test.example.com"
        assert alert.port == 443
        assert alert.certificate_info == mock_cert_info
        assert alert.days_until_expiry == 10
        assert alert.alert_level == "warning"
        assert isinstance(alert.timestamp, datetime)
    
    @pytest.mark.asyncio
    async def test_validate_certificate_connection_error(
        self, 
        certificate_service, 
        certificate_validation_request
    ):
        """Test certificate validation with connection error"""
        
        with patch('socket.create_connection', side_effect=ConnectionError("Connection failed")):
            
            with pytest.raises(CertificateValidationError) as exc_info:
                await certificate_service.validate_certificate(certificate_validation_request)
            
            assert "Certificate validation failed" in str(exc_info.value)
            assert "test.example.com:443" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_check_certificate_expirations(self, certificate_service):
        """Test certificate expiration checking"""
        
        # Add certificates with different expiration times
        now = datetime.utcnow()
        
        # Certificate expiring in 5 days (critical)
        critical_cert = CertificateInfo(
            subject="CN=critical.example.com",
            issuer="CN=Test CA",
            serial_number="123456",
            version=3,
            not_before=now - timedelta(days=30),
            not_after=now + timedelta(days=5),
            signature_algorithm="sha256WithRSAEncryption",
            public_key_algorithm="RSA",
            public_key_size=2048,
            fingerprint_sha1="A1:B2:C3:D4:E5",
            fingerprint_sha256="12:34:56:78:9A",
            is_valid=True,
            is_expired=False,
            days_until_expiry=5
        )
        
        # Certificate expiring in 20 days (warning)
        warning_cert = CertificateInfo(
            subject="CN=warning.example.com",
            issuer="CN=Test CA",
            serial_number="789012",
            version=3,
            not_before=now - timedelta(days=30),
            not_after=now + timedelta(days=20),
            signature_algorithm="sha256WithRSAEncryption",
            public_key_algorithm="RSA",
            public_key_size=2048,
            fingerprint_sha1="B1:C2:D3:E4:F5",
            fingerprint_sha256="23:45:67:89:AB",
            is_valid=True,
            is_expired=False,
            days_until_expiry=20
        )
        
        certificate_service._monitored_certificates["critical.example.com:443"] = critical_cert
        certificate_service._monitored_certificates["warning.example.com:443"] = warning_cert
        
        # Check for expirations
        await certificate_service._check_certificate_expirations()
        
        # Verify alerts were created
        alerts = await certificate_service.get_expiration_alerts()
        assert len(alerts) == 2
        
        # Check critical alert
        critical_alerts = [a for a in alerts if a.alert_level == 'critical']
        assert len(critical_alerts) == 1
        assert critical_alerts[0].hostname == "critical.example.com"
        assert critical_alerts[0].days_until_expiry <= 5  # Allow for timing differences
        
        # Check warning alert
        warning_alerts = [a for a in alerts if a.alert_level == 'warning']
        assert len(warning_alerts) == 1
        assert warning_alerts[0].hostname == "warning.example.com"
        assert warning_alerts[0].days_until_expiry <= 20  # Allow for timing differences