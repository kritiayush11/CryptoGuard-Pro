"""
Unit tests for signature service
"""

import base64
import pytest
from datetime import datetime, timedelta
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, ec
from cryptography.x509.oid import NameOID

from app.services.signature_service import (
    SignatureService, SignatureServiceError, InvalidSignatureAlgorithmError,
    InvalidKeyError, SignatureCreationError, SignatureVerificationError,
    CertificateError
)
from app.models.crypto import (
    SignatureRequest, SignatureVerificationRequest, SignatureAlgorithm,
    SignatureFormat, HashAlgorithm
)


class TestSignatureService:
    """Test cases for SignatureService"""
    
    @pytest.fixture
    def signature_service(self):
        """Create signature service instance"""
        return SignatureService()
    
    @pytest.fixture
    def rsa_key_pair(self):
        """Generate RSA key pair for testing"""
        from Crypto.PublicKey import RSA
        
        # Generate RSA key pair
        key = RSA.generate(2048)
        
        # Export keys in PEM format
        private_key_pem = key.export_key('PEM').decode('utf-8')
        public_key_pem = key.publickey().export_key('PEM').decode('utf-8')
        
        return {
            'private_key': base64.b64encode(private_key_pem.encode()).decode('utf-8'),
            'public_key': base64.b64encode(public_key_pem.encode()).decode('utf-8')
        }
    
    @pytest.fixture
    def ecc_key_pair(self):
        """Generate ECC key pair for testing"""
        from Crypto.PublicKey import ECC
        
        # Generate ECC key pair
        key = ECC.generate(curve='P-256')
        
        # Export keys in PEM format
        private_key_pem = key.export_key(format='PEM').decode('utf-8')
        public_key_pem = key.public_key().export_key(format='PEM').decode('utf-8')
        
        return {
            'private_key': base64.b64encode(private_key_pem.encode()).decode('utf-8'),
            'public_key': base64.b64encode(public_key_pem.encode()).decode('utf-8')
        }
    
    @pytest.fixture
    def test_data(self):
        """Test data for signing"""
        return base64.b64encode(b"Hello, World! This is test data for digital signatures.").decode('utf-8')
    
    @pytest.fixture
    def test_certificate(self):
        """Generate test X.509 certificate"""
        # Generate private key
        private_key = rsa.generate_private_key(
            public_exponent=65537,
            key_size=2048
        )
        
        # Create certificate
        subject = issuer = x509.Name([
            x509.NameAttribute(NameOID.COUNTRY_NAME, "US"),
            x509.NameAttribute(NameOID.STATE_OR_PROVINCE_NAME, "CA"),
            x509.NameAttribute(NameOID.LOCALITY_NAME, "San Francisco"),
            x509.NameAttribute(NameOID.ORGANIZATION_NAME, "Test Corp"),
            x509.NameAttribute(NameOID.COMMON_NAME, "test.example.com"),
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
        ).sign(private_key, hashes.SHA256())
        
        # Serialize certificate
        cert_pem = cert.public_bytes(serialization.Encoding.PEM)
        
        return base64.b64encode(cert_pem).decode('utf-8')
    
    @pytest.mark.asyncio
    async def test_rsa_pss_signature_creation_and_verification(self, signature_service, rsa_key_pair, test_data):
        """Test RSA-PSS signature creation and verification"""
        # Create signature request
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        # Create signature
        sign_result = await signature_service.create_signature(sign_request)
        
        # Verify signature structure
        assert sign_result.algorithm == "RSA-PSS"
        assert sign_result.hash_algorithm == "SHA-256"
        assert sign_result.format == "PEM"
        assert sign_result.signature is not None
        assert sign_result.key_id is not None
        assert isinstance(sign_result.timestamp, datetime)
        
        # Verify signature
        verify_request = SignatureVerificationRequest(
            data=test_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PSS,
            public_key=rsa_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        
        # Check verification result
        assert verify_result.valid is True
        assert verify_result.algorithm == "RSA-PSS"
        assert verify_result.hash_algorithm == "SHA-256"
        assert verify_result.message == "Signature verification successful"
    
    @pytest.mark.asyncio
    async def test_rsa_pkcs1v15_signature_creation_and_verification(self, signature_service, rsa_key_pair, test_data):
        """Test RSA PKCS#1 v1.5 signature creation and verification"""
        # Create signature request
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PKCS1V15,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.DER
        )
        
        # Create signature
        sign_result = await signature_service.create_signature(sign_request)
        
        # Verify signature structure
        assert sign_result.algorithm == "RSA-PKCS1v15"
        assert sign_result.format == "DER"
        
        # Verify signature
        verify_request = SignatureVerificationRequest(
            data=test_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PKCS1V15,
            public_key=rsa_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.DER
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is True
    
    @pytest.mark.asyncio
    async def test_ecdsa_signature_creation_and_verification(self, signature_service, ecc_key_pair, test_data):
        """Test ECDSA signature creation and verification"""
        # Create signature request
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.ECDSA,
            private_key=ecc_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        # Create signature
        sign_result = await signature_service.create_signature(sign_request)
        
        # Verify signature structure
        assert sign_result.algorithm == "ECDSA"
        assert sign_result.hash_algorithm == "SHA-256"
        
        # Verify signature
        verify_request = SignatureVerificationRequest(
            data=test_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.ECDSA,
            public_key=ecc_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is True
    
    @pytest.mark.asyncio
    async def test_jws_format_signature(self, signature_service, rsa_key_pair, test_data):
        """Test JWS format signature creation and verification"""
        # Create signature request with JWS format
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.JWS
        )
        
        # Create signature
        sign_result = await signature_service.create_signature(sign_request)
        
        # Verify JWS format (should have 3 parts separated by dots)
        assert sign_result.format == "JWS"
        jws_parts = sign_result.signature.split('.')
        assert len(jws_parts) == 3
        
        # Verify signature
        verify_request = SignatureVerificationRequest(
            data=test_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PSS,
            public_key=rsa_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.JWS
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is True
    
    @pytest.mark.asyncio
    async def test_signature_verification_with_wrong_key(self, signature_service, test_data):
        """Test signature verification with wrong public key"""
        from Crypto.PublicKey import RSA
        
        # Generate two different RSA key pairs
        key1 = RSA.generate(2048)
        key2 = RSA.generate(2048)
        
        private_key1_pem = key1.export_key('PEM').decode('utf-8')
        public_key2_pem = key2.publickey().export_key('PEM').decode('utf-8')
        
        private_key1_b64 = base64.b64encode(private_key1_pem.encode()).decode('utf-8')
        public_key2_b64 = base64.b64encode(public_key2_pem.encode()).decode('utf-8')
        
        # Create signature with key1
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=private_key1_b64,
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        sign_result = await signature_service.create_signature(sign_request)
        
        # Try to verify with key2 (should fail)
        verify_request = SignatureVerificationRequest(
            data=test_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PSS,
            public_key=public_key2_b64,
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is False
        assert verify_result.message == "Signature verification failed"
    
    @pytest.mark.asyncio
    async def test_signature_verification_with_tampered_data(self, signature_service, rsa_key_pair, test_data):
        """Test signature verification with tampered data"""
        # Create signature
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        sign_result = await signature_service.create_signature(sign_request)
        
        # Tamper with data
        tampered_data = base64.b64encode(b"Tampered data").decode('utf-8')
        
        # Try to verify with tampered data (should fail)
        verify_request = SignatureVerificationRequest(
            data=tampered_data,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PSS,
            public_key=rsa_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is False
    
    @pytest.mark.asyncio
    async def test_certificate_parsing(self, signature_service, test_certificate):
        """Test X.509 certificate parsing"""
        cert_info = await signature_service.parse_certificate(test_certificate)
        
        # Verify certificate information
        assert "CN=test.example.com" in cert_info.subject
        assert "O=Test Corp" in cert_info.subject
        assert cert_info.issuer == cert_info.subject  # Self-signed
        assert cert_info.public_key_algorithm == "RSA"
        assert cert_info.key_size == 2048
        assert cert_info.is_valid is True
        assert cert_info.fingerprint.startswith("SHA256:")
        assert isinstance(cert_info.valid_from, datetime)
        assert isinstance(cert_info.valid_to, datetime)
    
    @pytest.mark.asyncio
    async def test_invalid_signature_algorithm(self, signature_service, rsa_key_pair, test_data):
        """Test error handling for invalid signature algorithm"""
        # This test would require modifying the enum, so we'll test the error path differently
        # by testing with an algorithm that doesn't exist in the service
        
        # Create a request with a valid enum but test the service's algorithm mapping
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        # Temporarily remove the algorithm from the service to test error handling
        original_algorithms = signature_service.signature_algorithms.copy()
        del signature_service.signature_algorithms[SignatureAlgorithm.RSA_PSS]
        
        try:
            with pytest.raises(InvalidSignatureAlgorithmError):
                await signature_service.create_signature(sign_request)
        finally:
            # Restore the algorithms
            signature_service.signature_algorithms = original_algorithms
    
    @pytest.mark.asyncio
    async def test_invalid_private_key(self, signature_service, test_data):
        """Test error handling for invalid private key"""
        sign_request = SignatureRequest(
            data=test_data,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=base64.b64encode(b"invalid key data").decode('utf-8'),
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        with pytest.raises(SignatureCreationError):
            await signature_service.create_signature(sign_request)
    
    @pytest.mark.asyncio
    async def test_invalid_certificate_data(self, signature_service):
        """Test error handling for invalid certificate data"""
        invalid_cert_data = base64.b64encode(b"invalid certificate data").decode('utf-8')
        
        with pytest.raises(CertificateError):
            await signature_service.parse_certificate(invalid_cert_data)
    
    @pytest.mark.asyncio
    async def test_different_hash_algorithms(self, signature_service, rsa_key_pair, test_data):
        """Test signature creation with different hash algorithms"""
        hash_algorithms = [HashAlgorithm.SHA256, HashAlgorithm.SHA512]
        
        for hash_alg in hash_algorithms:
            # Create signature
            sign_request = SignatureRequest(
                data=test_data,
                algorithm=SignatureAlgorithm.RSA_PSS,
                private_key=rsa_key_pair['private_key'],
                hash_algorithm=hash_alg,
                format=SignatureFormat.PEM
            )
            
            sign_result = await signature_service.create_signature(sign_request)
            assert sign_result.hash_algorithm == hash_alg.value
            
            # Verify signature
            verify_request = SignatureVerificationRequest(
                data=test_data,
                signature=sign_result.signature,
                algorithm=SignatureAlgorithm.RSA_PSS,
                public_key=rsa_key_pair['public_key'],
                hash_algorithm=hash_alg,
                format=SignatureFormat.PEM
            )
            
            verify_result = await signature_service.verify_signature(verify_request)
            assert verify_result.valid is True
    
    def test_get_algorithm_info(self, signature_service):
        """Test algorithm information retrieval"""
        info = signature_service.get_algorithm_info()
        
        # Verify structure
        assert "algorithms" in info
        assert "formats" in info
        assert "recommendations" in info
        
        # Verify algorithm information
        algorithms = info["algorithms"]
        assert "RSA-PSS" in algorithms
        assert "ECDSA" in algorithms
        assert "RSA-PKCS1v15" in algorithms
        assert "DSA" in algorithms
        
        # Verify format information
        formats = info["formats"]
        assert "PEM" in formats
        assert "DER" in formats
        assert "JWS" in formats
        
        # Verify recommendations
        recommendations = info["recommendations"]
        assert "preferred" in recommendations
        assert "legacy" in recommendations
        assert "RSA-PSS" in recommendations["preferred"]
        assert "ECDSA" in recommendations["preferred"]
    
    @pytest.mark.asyncio
    async def test_large_data_signing(self, signature_service, rsa_key_pair):
        """Test signing large data"""
        # Create 1MB of test data
        large_data = b"A" * (1024 * 1024)
        large_data_b64 = base64.b64encode(large_data).decode('utf-8')
        
        # Create signature
        sign_request = SignatureRequest(
            data=large_data_b64,
            algorithm=SignatureAlgorithm.RSA_PSS,
            private_key=rsa_key_pair['private_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        sign_result = await signature_service.create_signature(sign_request)
        assert sign_result.signature is not None
        
        # Verify signature
        verify_request = SignatureVerificationRequest(
            data=large_data_b64,
            signature=sign_result.signature,
            algorithm=SignatureAlgorithm.RSA_PSS,
            public_key=rsa_key_pair['public_key'],
            hash_algorithm=HashAlgorithm.SHA256,
            format=SignatureFormat.PEM
        )
        
        verify_result = await signature_service.verify_signature(verify_request)
        assert verify_result.valid is True


if __name__ == "__main__":
    pytest.main([__file__])