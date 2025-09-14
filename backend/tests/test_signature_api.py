"""
Integration tests for signature API endpoints
"""

import base64
import pytest
from fastapi.testclient import TestClient
from datetime import datetime, timedelta
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

from app.main import app


class TestSignatureAPI:
    """Test cases for signature API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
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
    
    def test_create_rsa_pss_signature(self, client, rsa_key_pair, test_data):
        """Test RSA-PSS signature creation via API"""
        request_data = {
            "data": test_data,
            "algorithm": "RSA-PSS",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["algorithm"] == "RSA-PSS"
        assert result["hash_algorithm"] == "SHA-256"
        assert result["format"] == "PEM"
        assert "signature" in result
        assert "key_id" in result
        assert "timestamp" in result
    
    def test_create_ecdsa_signature(self, client, ecc_key_pair, test_data):
        """Test ECDSA signature creation via API"""
        request_data = {
            "data": test_data,
            "algorithm": "ECDSA",
            "private_key": ecc_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["algorithm"] == "ECDSA"
        assert result["hash_algorithm"] == "SHA-256"
    
    def test_create_jws_signature(self, client, rsa_key_pair, test_data):
        """Test JWS format signature creation via API"""
        request_data = {
            "data": test_data,
            "algorithm": "RSA-PSS",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "JWS"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 200
        result = response.json()
        
        assert result["format"] == "JWS"
        # JWS should have 3 parts separated by dots
        jws_parts = result["signature"].split('.')
        assert len(jws_parts) == 3
    
    def test_verify_signature(self, client, rsa_key_pair, test_data):
        """Test signature verification via API"""
        # First create a signature
        sign_request = {
            "data": test_data,
            "algorithm": "RSA-PSS",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        sign_response = client.post("/signature/sign", json=sign_request)
        assert sign_response.status_code == 200
        signature_result = sign_response.json()
        
        # Now verify the signature
        verify_request = {
            "data": test_data,
            "signature": signature_result["signature"],
            "algorithm": "RSA-PSS",
            "public_key": rsa_key_pair['public_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        verify_response = client.post("/signature/verify", json=verify_request)
        assert verify_response.status_code == 200
        
        verify_result = verify_response.json()
        assert verify_result["valid"] is True
        assert verify_result["algorithm"] == "RSA-PSS"
        assert verify_result["message"] == "Signature verification successful"
    
    def test_verify_signature_with_wrong_key(self, client, test_data):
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
        sign_request = {
            "data": test_data,
            "algorithm": "RSA-PSS",
            "private_key": private_key1_b64,
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        sign_response = client.post("/signature/sign", json=sign_request)
        assert sign_response.status_code == 200
        signature_result = sign_response.json()
        
        # Try to verify with key2 (should fail)
        verify_request = {
            "data": test_data,
            "signature": signature_result["signature"],
            "algorithm": "RSA-PSS",
            "public_key": public_key2_b64,
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        verify_response = client.post("/signature/verify", json=verify_request)
        assert verify_response.status_code == 200
        
        verify_result = verify_response.json()
        assert verify_result["valid"] is False
        assert verify_result["message"] == "Signature verification failed"
    
    def test_parse_certificate(self, client, test_certificate):
        """Test certificate parsing via API"""
        request_data = {
            "certificate": test_certificate
        }
        
        response = client.post("/signature/certificate/parse", json=request_data)
        
        assert response.status_code == 200
        result = response.json()
        
        assert "CN=test.example.com" in result["subject"]
        assert "O=Test Corp" in result["subject"]
        assert result["public_key_algorithm"] == "RSA"
        assert result["key_size"] == 2048
        assert result["is_valid"] is True
        assert result["fingerprint"].startswith("SHA256:")
    
    def test_get_signature_algorithms(self, client):
        """Test getting signature algorithm information"""
        response = client.get("/signature/algorithms")
        
        assert response.status_code == 200
        result = response.json()
        
        assert "algorithms" in result
        assert "formats" in result
        assert "recommendations" in result
        
        # Check specific algorithms
        algorithms = result["algorithms"]
        assert "RSA-PSS" in algorithms
        assert "ECDSA" in algorithms
        assert "RSA-PKCS1v15" in algorithms
        assert "DSA" in algorithms
        
        # Check algorithm details
        rsa_pss = algorithms["RSA-PSS"]
        assert rsa_pss["security_level"] == "high"
        assert rsa_pss["recommended"] is True
        assert 2048 in rsa_pss["key_sizes"]
    
    def test_get_signature_formats(self, client):
        """Test getting signature format information"""
        response = client.get("/signature/formats")
        
        assert response.status_code == 200
        result = response.json()
        
        assert "formats" in result
        assert "recommendations" in result
        assert "compatibility" in result
        
        # Check specific formats
        formats = result["formats"]
        assert "PEM" in formats
        assert "DER" in formats
        assert "JWS" in formats
        
        # Check format details
        pem_format = formats["PEM"]
        assert pem_format["name"] == "Privacy-Enhanced Mail"
        assert pem_format["file_extension"] == ".pem"
    
    def test_get_security_guidelines(self, client):
        """Test getting security guidelines"""
        response = client.get("/signature/security-guidelines")
        
        assert response.status_code == 200
        result = response.json()
        
        assert "algorithm_recommendations" in result
        assert "key_size_requirements" in result
        assert "hash_algorithm_guidelines" in result
        assert "certificate_validation" in result
        assert "implementation_best_practices" in result
        assert "common_vulnerabilities" in result
        
        # Check algorithm recommendations
        algo_recs = result["algorithm_recommendations"]
        assert "preferred" in algo_recs
        assert "RSA-PSS" in algo_recs["preferred"]["algorithms"]
        assert "ECDSA" in algo_recs["preferred"]["algorithms"]
    
    def test_invalid_signature_algorithm(self, client, rsa_key_pair, test_data):
        """Test error handling for invalid signature algorithm"""
        request_data = {
            "data": test_data,
            "algorithm": "INVALID-ALGORITHM",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 422  # Validation error
    
    def test_invalid_private_key(self, client, test_data):
        """Test error handling for invalid private key"""
        request_data = {
            "data": test_data,
            "algorithm": "RSA-PSS",
            "private_key": base64.b64encode(b"invalid key data").decode('utf-8'),
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 500
        result = response.json()
        assert result["detail"]["error"] == "SIGNATURE_CREATION_FAILED"
    
    def test_missing_certificate_data(self, client):
        """Test error handling for missing certificate data"""
        request_data = {}  # Missing certificate field
        
        response = client.post("/signature/certificate/parse", json=request_data)
        
        assert response.status_code == 400
        result = response.json()
        assert result["detail"]["error"] == "MISSING_CERTIFICATE"
    
    def test_invalid_certificate_data(self, client):
        """Test error handling for invalid certificate data"""
        request_data = {
            "certificate": base64.b64encode(b"invalid certificate data").decode('utf-8')
        }
        
        response = client.post("/signature/certificate/parse", json=request_data)
        
        assert response.status_code == 400
        result = response.json()
        assert result["detail"]["error"] == "CERTIFICATE_PARSING_FAILED"
    
    def test_large_data_signing(self, client, rsa_key_pair):
        """Test signing large data via API"""
        # Create 1MB of test data
        large_data = b"A" * (1024 * 1024)
        large_data_b64 = base64.b64encode(large_data).decode('utf-8')
        
        request_data = {
            "data": large_data_b64,
            "algorithm": "RSA-PSS",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 200
        result = response.json()
        assert "signature" in result
    
    def test_data_size_validation(self, client, rsa_key_pair):
        """Test data size validation"""
        # Create data larger than 50MB limit
        large_data = "A" * (51 * 1024 * 1024)  # 51MB of text
        
        request_data = {
            "data": large_data,
            "algorithm": "RSA-PSS",
            "private_key": rsa_key_pair['private_key'],
            "hash_algorithm": "SHA-256",
            "format": "PEM"
        }
        
        response = client.post("/signature/sign", json=request_data)
        
        assert response.status_code == 422  # Validation error
    
    def test_different_hash_algorithms(self, client, rsa_key_pair, test_data):
        """Test signature creation with different hash algorithms"""
        hash_algorithms = ["SHA-256", "SHA-512"]
        
        for hash_alg in hash_algorithms:
            request_data = {
                "data": test_data,
                "algorithm": "RSA-PSS",
                "private_key": rsa_key_pair['private_key'],
                "hash_algorithm": hash_alg,
                "format": "PEM"
            }
            
            response = client.post("/signature/sign", json=request_data)
            
            assert response.status_code == 200
            result = response.json()
            assert result["hash_algorithm"] == hash_alg
    
    def test_signature_round_trip_different_formats(self, client, rsa_key_pair, test_data):
        """Test signature creation and verification with different formats"""
        formats = ["PEM", "DER", "JWS"]
        
        for format_type in formats:
            # Create signature
            sign_request = {
                "data": test_data,
                "algorithm": "RSA-PSS",
                "private_key": rsa_key_pair['private_key'],
                "hash_algorithm": "SHA-256",
                "format": format_type
            }
            
            sign_response = client.post("/signature/sign", json=sign_request)
            assert sign_response.status_code == 200
            signature_result = sign_response.json()
            assert signature_result["format"] == format_type
            
            # Verify signature
            verify_request = {
                "data": test_data,
                "signature": signature_result["signature"],
                "algorithm": "RSA-PSS",
                "public_key": rsa_key_pair['public_key'],
                "hash_algorithm": "SHA-256",
                "format": format_type
            }
            
            verify_response = client.post("/signature/verify", json=verify_request)
            assert verify_response.status_code == 200
            
            verify_result = verify_response.json()
            assert verify_result["valid"] is True


if __name__ == "__main__":
    pytest.main([__file__])