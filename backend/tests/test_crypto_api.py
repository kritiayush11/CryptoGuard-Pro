"""
Tests for crypto API endpoints
"""

import base64
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock

from main import app
from app.services.crypto_service import CryptoServiceError, InvalidAlgorithmError, EncryptionError
from app.models.crypto import EncryptionResult, KeyPair


class TestCryptoAPI:
    """Test crypto API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Test client fixture"""
        return TestClient(app)
    
    @pytest.fixture
    def sample_data_b64(self):
        """Sample base64 encoded data"""
        return base64.b64encode(b"Hello, World!").decode('utf-8')
    
    def test_encrypt_endpoint_success(self, client, sample_data_b64):
        """Test successful encryption"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "encrypted_data" in data
        assert "nonce" in data
        assert "tag" in data
        assert data["algorithm"] == "AES-GCM"
        assert data["key_size"] == 256
        assert "timestamp" in data
        assert "key_id" in data
    
    def test_encrypt_endpoint_with_key(self, client, sample_data_b64):
        """Test encryption with provided key"""
        # Generate a valid AES-256 key
        key = base64.b64encode(b"a" * 32).decode('utf-8')  # 32 bytes = 256 bits
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key": key
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "AES-GCM"
    
    def test_encrypt_endpoint_chacha20(self, client, sample_data_b64):
        """Test ChaCha20-Poly1305 encryption"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "ChaCha20-Poly1305",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "ChaCha20-Poly1305"
        assert data["key_size"] == 256
    
    def test_encrypt_endpoint_invalid_algorithm(self, client, sample_data_b64):
        """Test encryption with invalid algorithm"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "INVALID-ALGO",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_encrypt_endpoint_invalid_key_size(self, client, sample_data_b64):
        """Test encryption with invalid key size"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 512  # Invalid for AES
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_encrypt_endpoint_data_too_large(self, client):
        """Test encryption with data too large"""
        # Create data larger than 10MB limit
        large_data = base64.b64encode(b"x" * (11 * 1024 * 1024)).decode('utf-8')
        
        request_data = {
            "data": large_data,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    @patch('app.api.crypto.CryptoService')
    def test_encrypt_endpoint_service_error(self, mock_crypto_service, client, sample_data_b64):
        """Test encryption service error handling"""
        # Mock service to raise an error
        mock_service = AsyncMock()
        mock_service.encrypt_data.side_effect = EncryptionError("Test error")
        mock_crypto_service.return_value = mock_service
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        assert response.status_code == 500
        data = response.json()
        assert data["detail"]["error"] == "ENCRYPTION_FAILED"
    
    def test_decrypt_endpoint_success(self, client):
        """Test successful decryption"""
        # First encrypt some data to get valid encrypted data
        encrypt_data = {
            "data": base64.b64encode(b"Hello, World!").decode('utf-8'),
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        encrypt_response = client.post("/api/crypto/encrypt", json=encrypt_data)
        assert encrypt_response.status_code == 200
        
        encrypted = encrypt_response.json()
        
        # Now test decryption (this will fail because we don't have the key)
        # In a real scenario, the key would be stored or provided
        decrypt_data = {
            "encrypted_data": encrypted["encrypted_data"],
            "algorithm": "AES-GCM",
            "key": base64.b64encode(b"a" * 32).decode('utf-8'),  # Wrong key
            "nonce": encrypted["nonce"],
            "tag": encrypted["tag"]
        }
        
        response = client.post("/api/crypto/decrypt", json=decrypt_data)
        
        # Should fail with wrong key
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "DECRYPTION_FAILED"
    
    def test_decrypt_endpoint_invalid_data(self, client):
        """Test decryption with invalid data"""
        decrypt_data = {
            "encrypted_data": "invalid-base64!@#",
            "algorithm": "AES-GCM",
            "key": base64.b64encode(b"a" * 32).decode('utf-8'),
            "nonce": "MTIzNDU2Nzg5MA==",
            "tag": "dGFnZXhhbXBsZQ=="
        }
        
        response = client.post("/api/crypto/decrypt", json=decrypt_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "DECRYPTION_FAILED"
    
    def test_keygen_endpoint_aes(self, client):
        """Test AES key generation"""
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "AES-GCM"
        assert data["key_size"] == 256
        assert "symmetric_key" in data
        assert "key_id" in data
        assert "created_at" in data
        assert data["public_key"] is None
        assert data["private_key"] is None
        
        # Verify key can be decoded and has correct length
        key_bytes = base64.b64decode(data["symmetric_key"])
        assert len(key_bytes) == 32  # 256 bits = 32 bytes
    
    def test_keygen_endpoint_chacha20(self, client):
        """Test ChaCha20 key generation"""
        request_data = {
            "algorithm": "ChaCha20-Poly1305",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "ChaCha20-Poly1305"
        assert data["key_size"] == 256
        
        # Verify key can be decoded and has correct length
        key_bytes = base64.b64decode(data["symmetric_key"])
        assert len(key_bytes) == 32  # 256 bits = 32 bytes
    
    def test_keygen_endpoint_des(self, client):
        """Test DES key generation"""
        request_data = {
            "algorithm": "DES",
            "key_size": 56
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "DES"
        assert data["key_size"] == 56
        
        # Verify key can be decoded and has correct length
        key_bytes = base64.b64decode(data["symmetric_key"])
        assert len(key_bytes) == 8  # DES uses 8-byte key
    
    def test_keygen_endpoint_invalid_key_size(self, client):
        """Test key generation with invalid key size"""
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 512  # Invalid for AES
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    @patch('app.api.crypto.CryptoService')
    def test_keygen_endpoint_service_error(self, mock_crypto_service, client):
        """Test key generation service error handling"""
        # Mock service to raise an error
        mock_service = AsyncMock()
        mock_service.generate_key.side_effect = CryptoServiceError("Test error")
        mock_crypto_service.return_value = mock_service
        
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 500
        data = response.json()
        assert data["detail"]["error"] == "KEY_GENERATION_FAILED"
    
    def test_get_symmetric_algorithms(self, client):
        """Test get symmetric algorithms endpoint"""
        response = client.get("/api/crypto/algorithms/symmetric")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "algorithms" in data
        assert "recommendations" in data
        
        algorithms = data["algorithms"]
        assert "AES-GCM" in algorithms
        assert "AES-EAX" in algorithms
        assert "ChaCha20-Poly1305" in algorithms
        assert "DES" in algorithms
        assert "3DES" in algorithms
        
        # Check AES-GCM details
        aes_gcm = algorithms["AES-GCM"]
        assert aes_gcm["security_level"] == "high"
        assert aes_gcm["authenticated"] is True
        assert aes_gcm["recommended"] is True
        assert 128 in aes_gcm["key_sizes"]
        assert 192 in aes_gcm["key_sizes"]
        assert 256 in aes_gcm["key_sizes"]
        
        # Check deprecated algorithms
        des = algorithms["DES"]
        assert des["security_level"] == "low"
        assert des["deprecated"] is True
        assert des["recommended"] is False
        
        # Check recommendations
        recommendations = data["recommendations"]
        assert "AES-GCM" in recommendations["preferred"]
        assert "ChaCha20-Poly1305" in recommendations["preferred"]
        assert "DES" in recommendations["deprecated"]
        assert recommendations["default_key_size"] == 256
    
    def test_full_encrypt_decrypt_cycle(self, client):
        """Test full encrypt-decrypt cycle with same key"""
        original_data = "Hello, CryptoGuard Pro!"
        data_b64 = base64.b64encode(original_data.encode()).decode('utf-8')
        
        # Generate a key first
        keygen_request = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        keygen_response = client.post("/api/crypto/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        key_data = keygen_response.json()
        
        # Encrypt with the generated key
        encrypt_request = {
            "data": data_b64,
            "algorithm": "AES-GCM",
            "key": key_data["symmetric_key"]
        }
        
        encrypt_response = client.post("/api/crypto/encrypt", json=encrypt_request)
        assert encrypt_response.status_code == 200
        encrypted_data = encrypt_response.json()
        
        # Decrypt with the same key
        decrypt_request = {
            "encrypted_data": encrypted_data["encrypted_data"],
            "algorithm": "AES-GCM",
            "key": key_data["symmetric_key"],
            "nonce": encrypted_data["nonce"],
            "tag": encrypted_data["tag"]
        }
        
        decrypt_response = client.post("/api/crypto/decrypt", json=decrypt_request)
        assert decrypt_response.status_code == 200
        decrypted_data = decrypt_response.json()
        
        # Verify decrypted data matches original
        decrypted_text = base64.b64decode(decrypted_data["decrypted_data"]).decode('utf-8')
        assert decrypted_text == original_data