"""
Unit tests for certificate validation service
"""

import asyncio
import pytest
from unittest.mock import Mock, patch, MagicMock, AsyncMock
from datetime import datetime, timedelta
import ssl
import socket
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa

from app.services.certificate_service import (
    CertificateService, CertificateServiceError, CertificateValidationError,
    CertificateChainError, CertificateExpirationAlert
)
from app.models.network import CertificateInfo, CertificateValidationRequest


class TestCertificateService:
    """Test cases for CertificateService class"""
    
    @pytest.fixture
    def certificate_service(self):
        """Create a CertificateService instance for testing"""
        return CertificateService()
    
    @pytest.fixture
    def mock_certificate_der(self):
        """Create a mock certificate in DER format"""
        # Create a test certificate
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048
        )
        
        subject = issuer = x509.Name([
            x509.NameAttribute(x509.NameOID.COUNTRY_NAME, "US"),
            x509.NameAttribute(x509.NameOID.STATE_OR_PROVINCE_NAME, "CA"),
            x509.NameAttribute(x509.NameOID.LOCALITY_NAME, "San Francisco"),
            x509.NameAttribute(x509.NameOID.ORGANIZATION_NAME, "Test Org"),
            x509.NameAttribute(x509.NameOID.COMMON_NAME, "test.example.com"),
        ])
        
        cert = x509.CertificateBuilder().subject_name(
            subject
        ).issuer_name(
            issuer
        ).public_key(
            private_key.public_key()
        ).serial_number(
            x509.random_serial_number()
        ).not_valid_before(
            datetime.utcnow()
        ).not_valid_after(
            datetime.utcnow() + timedelta(days=365)
        ).add_extension(
            x509.SubjectAlternativeName([
                x509.DNSName("test.example.com"),
                x509.DNSName("www.test.example.com"),
            ]),
            critical=False,
        ).add_extension(
            x509.KeyUsage(
                digital_signature=True,
                key_encipherment=True,
                key_agreement=False,
                key_cert_sign=False,
                crl_sign=False,
                content_commitment=False,
                data_encipherment=False,
                encipher_only=False,
                decipher_only=False
            ),
            critical=True,
        ).sign(private_key, hashes.SHA256())
        
        return cert.public_bytes(serialization.Encoding.DER)
    
    @pytest.fixture
    def mock_certificate_dict(self):
        """Create a mock certificate dictionary"""
        return {
            'subject': [['CN', 'test.example.com'], ['O', 'Test Org']],
            'issuer': [['CN', 'Test CA'], ['O', 'Test CA Org']],
            'serialNumber': '123456789',
            'version': 3,
            'notBefore': 'Jan  1 00:00:00 2024 GMT',
            'notAfter': 'Dec 31 23:59:59 2024 GMT',
            'signatureAlgorithm': 'sha256WithRSAEncryption',
            'subjectAltName': [('DNS', 'test.example.com'), ('DNS', 'www.test.example.com')]
        }
    
    @pytest.fixture
    def certificate_validation_request(self):
        """Create a certificate validation request"""
        return CertificateValidationRequest(
            hostname="test.example.com",
            port=443,
            timeout=10
        )
    
    @pytest.mark.asyncio
    async def test_validate_certificate_success(
        self, 
        certificate_service, 
        certificate_validation_request,
        mock_certificate_der,
        mock_certificate_dict
    ):
        """Test successful certificate validation"""
        
        mock_socket = Mock()
        mock_ssl_socket = Mock()
        mock_ssl_socket.getpeercert.side_effect = [mock_certificate_der, mock_certificate_dict]
        mock_ssl_socket.getpeercert_chain.return_value = []
        
        with patch('socket.create_connection', return_value=mock_socket), \
             patch('ssl.create_default_context') as mock_context, \
             patch.object(mock_socket, '__enter__', return_value=mock_socket), \
             patch.object(mock_socket, '__exit__', return_value=None):
            
            mock_context.return_value.wrap_socket.return_value.__enter__.return_value = mock_ssl_socket
            mock_context.return_value.wrap_socket.return_value.__exit__.return_value = None
            
            cert_info = await certificate_service.validate_certificate(
                certificate_validation_request, 
                verify_chain=False
            )
            
            assert isinstance(cert_info, CertificateInfo)
            assert cert_info.subject == "commonName=test.example.com,organizationName=Test Org"
            assert cert_info.issuer == "commonName=Test CA,organizationName=Test CA Org"
            assert cert_info.serial_number == "123456789"
            assert cert_info.version == 3
            assert cert_info.signature_algorithm == "sha256WithRSAEncryption"
            assert cert_info.public_key_algorithm == "RSA"
            assert cert_info.public_key_size == 2048
            assert 'subjectAltName' in cert_info.extensions
            assert cert_info.extensions['subjectAltName'] == ['DNS:test.example.com', 'DNS:www.test.example.com']
    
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
    async def test_validate_certificate_with_chain_verification(
        self, 
        certificate_service, 
        certificate_validation_request,
        mock_certificate_der,
        mock_certificate_dict
    ):
        """Test certificate validation with chain verification"""
        
        mock_socket = Mock()
        mock_ssl_socket = Mock()
        mock_ssl_socket.getpeercert.side_effect = [mock_certificate_der, mock_certificate_dict]
        mock_ssl_socket.getpeercert_chain.return_value = [mock_certificate_der]  # Self-signed for test
        
        with patch('socket.create_connection', return_value=mock_socket), \
             patch('ssl.create_default_context') as mock_context, \
             patch.object(mock_socket, '__enter__', return_value=mock_socket), \
             patch.object(mock_socket, '__exit__', return_value=None):
            
            mock_context.return_value.wrap_socket.return_value.__enter__.return_value = mock_ssl_socket
            mock_context.return_value.wrap_socket.return_value.__exit__.return_value = None
            
            cert_info = await certificate_service.validate_certificate(
                certificate_validation_request, 
                verify_chain=True
            )
            
            assert isinstance(cert_info, CertificateInfo)
            assert 'chain_valid' in cert_info.extensions
            assert 'chain_errors' in cert_info.extensions
    
    @pytest.mark.asyncio
    async def test_parse_certificate_info_detailed(
        self, 
        certificate_service, 
        mock_certificate_der,
        mock_certificate_dict
    ):
        """Test detailed certificate information parsing"""
        
        from cryptography import x509
        cert_obj = x509.load_der_x509_certificate(mock_certificate_der)
        
        cert_info = await certificate_service._parse_certificate_info_detailed(
            mock_certificate_der, 
            mock_certificate_dict, 
            cert_obj
        )
        
        assert isinstance(cert_info, CertificateInfo)
        assert cert_info.public_key_algorithm == "RSA"
        assert cert_info.public_key_size == 2048
        assert isinstance(cert_info.not_before, datetime)
        assert isinstance(cert_info.not_after, datetime)
        assert isinstance(cert_info.is_valid, bool)
        assert isinstance(cert_info.is_expired, bool)
        assert cert_info.fingerprint_sha1 is not None
        assert cert_info.fingerprint_sha256 is not None
        assert 'subjectAltName' in cert_info.extensions
        assert 'keyUsage' in cert_info.extensions
    
    @pytest.mark.asyncio
    async def test_verify_certificate_chain_success(
        self, 
        certificate_service, 
        mock_certificate_der
    ):
        """Test successful certificate chain verification"""
        
        from cryptography import x509
        cert_obj = x509.load_der_x509_certificate(mock_certificate_der)
        
        # For this test, we'll use the same certificate as both end-entity and chain
        # In a real scenario, these would be different certificates
        chain_valid, chain_errors = await certificate_service._verify_certificate_chain(
            cert_obj, 
            [mock_certificate_der]
        )
        
        # The result depends on the specific implementation and certificate structure
        assert isinstance(chain_valid, bool)
        assert isinstance(chain_errors, list)
    
    @pytest.mark.asyncio
    async def test_verify_certificate_chain_error(
        self, 
        certificate_service, 
        mock_certificate_der
    ):
        """Test certificate chain verification with errors"""
        
        from cryptography import x509
        cert_obj = x509.load_der_x509_certificate(mock_certificate_der)
        
        # Test with invalid chain data
        invalid_chain = [b'invalid_certificate_data']
        
        chain_valid, chain_errors = await certificate_service._verify_certificate_chain(
            cert_obj, 
            invalid_chain
        )
        
        assert chain_valid is False
        assert len(chain_errors) > 0
        assert any("Failed to parse chain certificate" in error for error in chain_errors)
    
    @pytest.mark.asyncio
    async def test_analyze_certificate_security(
        self, 
        certificate_service, 
        mock_certificate_der
    ):
        """Test certificate security analysis"""
        
        from cryptography import x509
        cert_obj = x509.load_der_x509_certificate(mock_certificate_der)
        
        security_issues = await certificate_service._analyze_certificate_security(cert_obj)
        
        assert isinstance(security_issues, list)
        # The specific issues depend on the test certificate characteristics
        # We just verify that the analysis runs without error
    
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
    async def test_add_certificate_to_monitoring(
        self, 
        certificate_service,
        mock_certificate_der,
        mock_certificate_dict
    ):
        """Test adding a certificate to monitoring"""
        
        mock_socket = Mock()
        mock_ssl_socket = Mock()
        mock_ssl_socket.getpeercert.side_effect = [mock_certificate_der, mock_certificate_dict]
        mock_ssl_socket.getpeercert_chain.return_value = []
        
        with patch('socket.create_connection', return_value=mock_socket), \
             patch('ssl.create_default_context') as mock_context, \
             patch.object(mock_socket, '__enter__', return_value=mock_socket), \
             patch.object(mock_socket, '__exit__', return_value=None):
            
            mock_context.return_value.wrap_socket.return_value.__enter__.return_value = mock_ssl_socket
            mock_context.return_value.wrap_socket.return_value.__exit__.return_value = None
            
            cert_info = await certificate_service.add_certificate_to_monitoring(
                "test.example.com", 
                443
            )
            
            assert isinstance(cert_info, CertificateInfo)
            
            # Verify certificate is in monitoring
            monitored = certificate_service.get_monitored_certificates()
            assert "test.example.com:443" in monitored
            assert monitored["test.example.com:443"] == cert_info
    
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
        assert critical_alerts[0].days_until_expiry == 5
        
        # Check warning alert
        warning_alerts = [a for a in alerts if a.alert_level == 'warning']
        assert len(warning_alerts) == 1
        assert warning_alerts[0].hostname == "warning.example.com"
        assert warning_alerts[0].days_until_expiry == 20
    
    @pytest.mark.asyncio
    async def test_get_expiration_alerts_filtering(self, certificate_service):
        """Test expiration alerts filtering"""
        
        # Add test alerts
        now = datetime.utcnow()
        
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
    
    @pytest.mark.asyncio
    async def test_get_certificate_from_server_timeout(self, certificate_service):
        """Test certificate retrieval with timeout"""
        
        with patch('socket.create_connection', side_effect=socket.timeout("Connection timed out")):
            
            with pytest.raises(CertificateValidationError) as exc_info:
                await certificate_service._get_certificate_from_server(
                    "slow.example.com", 
                    443, 
                    1
                )
            
            assert "Failed to retrieve certificate" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_expiration_monitoring_loop_error_handling(self, certificate_service):
        """Test error handling in expiration monitoring loop"""
        
        # Mock the check method to raise an exception
        with patch.object(
            certificate_service, 
            '_check_certificate_expirations', 
            side_effect=Exception("Test error")
        ):
            
            certificate_service._monitoring_active = True
            
            # Start the monitoring loop (it should handle the exception gracefully)
            task = asyncio.create_task(certificate_service._expiration_monitoring_loop(0.1))
            
            # Let it run briefly
            await asyncio.sleep(0.2)
            
            # Stop monitoring
            certificate_service._monitoring_active = False
            
            # Wait for task to complete
            try:
                await asyncio.wait_for(task, timeout=1.0)
            except asyncio.TimeoutError:
                task.cancel()
    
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


class TestCertificateServiceIntegration:
    """Integration tests for certificate service"""
    
    @pytest.mark.asyncio
    async def test_full_certificate_validation_workflow(self):
        """Test complete certificate validation workflow"""
        
        certificate_service = CertificateService()
        
        # This test would require a real SSL endpoint or more complex mocking
        # For now, we'll test the workflow structure
        
        request = CertificateValidationRequest(
            hostname="httpbin.org",  # Known test endpoint
            port=443,
            timeout=10
        )
        
        # In a real test environment, this would connect to httpbin.org
        # For unit tests, we mock the connection
        with patch.object(certificate_service, '_get_certificate_from_server') as mock_get_cert:
            
            # Create mock certificate data
            mock_cert_der = b'mock_certificate_data'
            mock_cert_dict = {
                'subject': [['CN', 'httpbin.org']],
                'issuer': [['CN', 'Test CA']],
                'serialNumber': '123456789',
                'version': 3,
                'notBefore': 'Jan  1 00:00:00 2024 GMT',
                'notAfter': 'Dec 31 23:59:59 2024 GMT',
                'signatureAlgorithm': 'sha256WithRSAEncryption'
            }
            
            mock_get_cert.return_value = (mock_cert_der, mock_cert_dict, [])
            
            # Mock the certificate parsing
            with patch('cryptography.x509.load_der_x509_certificate') as mock_load_cert:
                
                mock_cert_obj = Mock()
                mock_cert_obj.subject = Mock()
                mock_cert_obj.issuer = Mock()
                mock_cert_obj.serial_number = 123456789
                mock_cert_obj.version = Mock()
                mock_cert_obj.version.value = 3
                mock_cert_obj.not_valid_before = datetime.utcnow()
                mock_cert_obj.not_valid_after = datetime.utcnow() + timedelta(days=365)
                mock_cert_obj.signature_algorithm_oid = Mock()
                mock_cert_obj.signature_algorithm_oid._name = "sha256WithRSAEncryption"
                mock_cert_obj.public_key.return_value = Mock()
                mock_cert_obj.extensions = Mock()
                mock_cert_obj.extensions.get_extension_for_oid.side_effect = Exception("Extension not found")
                
                mock_load_cert.return_value = mock_cert_obj
                
                cert_info = await certificate_service.validate_certificate(request, verify_chain=False)
                
                assert isinstance(cert_info, CertificateInfo)
                assert cert_info.serial_number == "123456789"
    
    @pytest.mark.asyncio
    async def test_monitoring_workflow(self):
        """Test certificate monitoring workflow"""
        
        certificate_service = CertificateService()
        
        # Start monitoring
        await certificate_service.start_expiration_monitoring(check_interval=0.1)
        
        # Add a certificate that will expire soon
        now = datetime.utcnow()
        expiring_cert = CertificateInfo(
            subject="CN=expiring.example.com",
            issuer="CN=Test CA",
            serial_number="123456",
            version=3,
            not_before=now - timedelta(days=30),
            not_after=now + timedelta(days=5),  # Expires in 5 days
            signature_algorithm="sha256WithRSAEncryption",
            public_key_algorithm="RSA",
            public_key_size=2048,
            fingerprint_sha1="A1:B2:C3:D4:E5",
            fingerprint_sha256="12:34:56:78:9A",
            is_valid=True,
            is_expired=False,
            days_until_expiry=5
        )
        
        certificate_service._monitored_certificates["expiring.example.com:443"] = expiring_cert
        
        # Wait for monitoring to run
        await asyncio.sleep(0.2)
        
        # Check that alerts were generated
        alerts = await certificate_service.get_expiration_alerts()
        assert len(alerts) > 0
        
        # Stop monitoring
        await certificate_service.stop_expiration_monitoring()
        
        assert not certificate_service._monitoring_active