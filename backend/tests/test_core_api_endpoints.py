"""
Integration tests for core cryptographic API endpoints
Tests the endpoints at /api/encrypt, /api/decrypt, /api/keygen, /api/hash, /api/algorithms
"""

import base64
import pytest
from fastapi.testclient import TestClient
from unittest.mock import patch, AsyncMock

from main import app
from app.services.crypto_service import CryptoServiceError, InvalidAlgorithmError, EncryptionError
from app.services.hash_service import HashServiceError, InvalidHashAlgorithmError, HashingError


class TestCoreAPIEndpoints:
    """Test core API endpoints at root level"""
    
    @pytest.fixture
    def client(self):
        """Test client fixture"""
        return TestClient(app)
    
    @pytest.fixture
    def sample_data_b64(self):
        """Sample base64 encoded data"""
        return base64.b64encode(b"Hello, CryptoGuard Pro!").decode('utf-8')
    
    def test_root_encrypt_endpoint_success(self, client, sample_data_b64):
        """Test POST /api/encrypt endpoint"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        print(f"Response status: {response.status_code}")
        print(f"Response content: {response.text}")
        if response.status_code != 200:
            try:
                error_detail = response.json()
                print(f"Error detail: {error_detail}")
            except:
                print("Could not parse error as JSON")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "encrypted_data" in data
        assert "nonce" in data
        assert "tag" in data
        assert data["algorithm"] == "AES-GCM"
        assert data["key_size"] == 256
        assert "timestamp" in data
        assert "key_id" in data
    
    def test_root_encrypt_endpoint_chacha20(self, client, sample_data_b64):
        """Test POST /api/encrypt with ChaCha20-Poly1305"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "ChaCha20-Poly1305",
            "key_size": 256
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "ChaCha20-Poly1305"
        assert data["key_size"] == 256
    
    def test_root_encrypt_endpoint_with_provided_key(self, client, sample_data_b64):
        """Test POST /api/encrypt with provided key"""
        # Generate a valid AES-256 key
        key = base64.b64encode(b"a" * 32).decode('utf-8')  # 32 bytes = 256 bits
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key": key
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["algorithm"] == "AES-GCM"
    
    def test_root_encrypt_endpoint_invalid_algorithm(self, client, sample_data_b64):
        """Test POST /api/encrypt with invalid algorithm"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "INVALID-ALGO",
            "key_size": 256
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_root_encrypt_endpoint_invalid_key_size(self, client, sample_data_b64):
        """Test POST /api/encrypt with invalid key size"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 512  # Invalid for AES
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_root_decrypt_endpoint_success(self, client):
        """Test POST /api/decrypt endpoint"""
        # First encrypt some data to get valid encrypted data
        encrypt_data = {
            "data": base64.b64encode(b"Hello, Decrypt Test!").decode('utf-8'),
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        encrypt_response = client.post("/api/encrypt", json=encrypt_data)
        assert encrypt_response.status_code == 200
        
        encrypted = encrypt_response.json()
        
        # Test decryption with wrong key (should fail)
        decrypt_data = {
            "encrypted_data": encrypted["encrypted_data"],
            "algorithm": "AES-GCM",
            "key": base64.b64encode(b"wrong_key_32_bytes_long_test").decode('utf-8'),
            "nonce": encrypted["nonce"],
            "tag": encrypted["tag"]
        }
        
        response = client.post("/api/decrypt", json=decrypt_data)
        
        # Should fail with wrong key
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "DECRYPTION_FAILED"
    
    def test_root_decrypt_endpoint_invalid_data(self, client):
        """Test POST /api/decrypt with invalid data"""
        decrypt_data = {
            "encrypted_data": "invalid-base64!@#",
            "algorithm": "AES-GCM",
            "key": base64.b64encode(b"a" * 32).decode('utf-8'),
            "nonce": "MTIzNDU2Nzg5MA==",
            "tag": "dGFnZXhhbXBsZQ=="
        }
        
        response = client.post("/api/decrypt", json=decrypt_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "DECRYPTION_FAILED"
    
    def test_root_keygen_endpoint_aes(self, client):
        """Test POST /api/keygen endpoint for AES"""
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/keygen", json=request_data)
        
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
    
    def test_root_keygen_endpoint_chacha20(self, client):
        """Test POST /api/keygen endpoint for ChaCha20"""
        request_data = {
            "algorithm": "ChaCha20-Poly1305",
            "key_size": 256
        }
        
        response = client.post("/api/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "ChaCha20-Poly1305"
        assert data["key_size"] == 256
        
        # Verify key can be decoded and has correct length
        key_bytes = base64.b64decode(data["symmetric_key"])
        assert len(key_bytes) == 32  # 256 bits = 32 bytes
    
    def test_root_keygen_endpoint_des(self, client):
        """Test POST /api/keygen endpoint for DES"""
        request_data = {
            "algorithm": "DES",
            "key_size": 56
        }
        
        response = client.post("/api/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "DES"
        assert data["key_size"] == 56
        
        # Verify key can be decoded and has correct length
        key_bytes = base64.b64decode(data["symmetric_key"])
        assert len(key_bytes) == 8  # DES uses 8-byte key
    
    def test_root_keygen_endpoint_invalid_key_size(self, client):
        """Test POST /api/keygen with invalid key size"""
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 512  # Invalid for AES
        }
        
        response = client.post("/api/keygen", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_root_hash_endpoint_sha256(self, client, sample_data_b64):
        """Test POST /api/hash endpoint with SHA-256"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "hash_value" in data
        assert data["algorithm"] == "SHA-256"
        assert data["salt"] is None
        assert data["warning"] is None
        assert len(data["hash_value"]) == 64  # SHA-256 hex length
    
    def test_root_hash_endpoint_sha256_with_salt(self, client, sample_data_b64):
        """Test POST /api/hash endpoint with SHA-256 and salt"""
        salt = base64.b64encode(b"test_salt").decode('utf-8')
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256",
            "salt": salt
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "SHA-256"
        assert data["salt"] == salt
        assert len(data["hash_value"]) == 64
    
    def test_root_hash_endpoint_sha512(self, client, sample_data_b64):
        """Test POST /api/hash endpoint with SHA-512"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-512"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "SHA-512"
        assert len(data["hash_value"]) == 128  # SHA-512 hex length
    
    def test_root_hash_endpoint_blake2b(self, client, sample_data_b64):
        """Test POST /api/hash endpoint with BLAKE2b"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "BLAKE2b"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "BLAKE2b"
        assert len(data["hash_value"]) == 128  # BLAKE2b-512 hex length
    
    def test_root_hash_endpoint_md5_with_warning(self, client, sample_data_b64):
        """Test POST /api/hash endpoint with MD5 (should include warning)"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "MD5"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "MD5"
        assert data["warning"] is not None
        assert "cryptographically broken" in data["warning"]
        assert len(data["hash_value"]) == 32  # MD5 hex length
    
    def test_root_hash_endpoint_argon2(self, client):
        """Test POST /api/hash endpoint with Argon2"""
        password_data = base64.b64encode("test_password_123".encode('utf-8')).decode('utf-8')
        
        request_data = {
            "data": password_data,
            "algorithm": "Argon2"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "Argon2"
        assert data["hash_value"].startswith("$argon2")
        assert data["warning"] is None
    
    def test_root_hash_endpoint_invalid_algorithm(self, client, sample_data_b64):
        """Test POST /api/hash with invalid algorithm"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "INVALID-HASH"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_get_algorithms_endpoint(self, client):
        """Test GET /api/algorithms endpoint"""
        response = client.get("/api/algorithms")
        
        assert response.status_code == 200
        data = response.json()
        
        # Should return a list of algorithms
        assert isinstance(data, list)
        assert len(data) > 0
        
        # Check for expected algorithms
        algorithm_ids = [algo["id"] for algo in data]
        assert "aes-gcm" in algorithm_ids
        assert "chacha20-poly1305" in algorithm_ids
        assert "rsa" in algorithm_ids
        assert "sha256" in algorithm_ids
        assert "md5" in algorithm_ids
        
        # Check algorithm structure
        aes_gcm = next(algo for algo in data if algo["id"] == "aes-gcm")
        assert aes_gcm["name"] == "AES-GCM"
        assert aes_gcm["type"] == "symmetric"
        assert aes_gcm["security_level"] == "high"
        assert 128 in aes_gcm["key_sizes"]
        assert 192 in aes_gcm["key_sizes"]
        assert 256 in aes_gcm["key_sizes"]
        assert aes_gcm["deprecated"] is False
        
        # Check deprecated algorithm
        md5 = next(algo for algo in data if algo["id"] == "md5")
        assert md5["deprecated"] is True
        assert md5["security_level"] == "low"
    
    def test_full_encrypt_decrypt_cycle_via_root_endpoints(self, client):
        """Test full encrypt-decrypt cycle using root endpoints"""
        original_data = "Hello, CryptoGuard Pro Root API!"
        data_b64 = base64.b64encode(original_data.encode()).decode('utf-8')
        
        # Generate a key first
        keygen_request = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        keygen_response = client.post("/api/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        key_data = keygen_response.json()
        
        # Encrypt with the generated key
        encrypt_request = {
            "data": data_b64,
            "algorithm": "AES-GCM",
            "key": key_data["symmetric_key"]
        }
        
        encrypt_response = client.post("/api/encrypt", json=encrypt_request)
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
        
        decrypt_response = client.post("/api/decrypt", json=decrypt_request)
        assert decrypt_response.status_code == 200
        decrypted_data = decrypt_response.json()
        
        # Verify decrypted data matches original
        decrypted_text = base64.b64decode(decrypted_data["decrypted_data"]).decode('utf-8')
        assert decrypted_text == original_data
    
    def test_hash_consistency_via_root_endpoint(self, client, sample_data_b64):
        """Test that same input produces same hash via root endpoint"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        response1 = client.post("/api/hash", json=request_data)
        response2 = client.post("/api/hash", json=request_data)
        
        assert response1.status_code == 200
        assert response2.status_code == 200
        
        data1 = response1.json()
        data2 = response2.json()
        
        # Same input should produce same hash
        assert data1["hash_value"] == data2["hash_value"]
    
    def test_algorithm_selection_coverage(self, client, sample_data_b64):
        """Test that all major algorithm types are supported via root endpoints"""
        # Test symmetric encryption algorithms
        symmetric_algorithms = ["AES-GCM", "AES-EAX", "ChaCha20-Poly1305"]
        
        for algorithm in symmetric_algorithms:
            key_size = 256 if algorithm != "DES" else 56
            
            # Test key generation
            keygen_request = {
                "algorithm": algorithm,
                "key_size": key_size
            }
            
            keygen_response = client.post("/api/keygen", json=keygen_request)
            assert keygen_response.status_code == 200, f"Key generation failed for {algorithm}"
            
            # Test encryption
            encrypt_request = {
                "data": sample_data_b64,
                "algorithm": algorithm,
                "key_size": key_size
            }
            
            encrypt_response = client.post("/api/encrypt", json=encrypt_request)
            assert encrypt_response.status_code == 200, f"Encryption failed for {algorithm}"
        
        # Test hash algorithms
        hash_algorithms = ["SHA-256", "SHA-512", "BLAKE2b", "MD5"]
        
        for algorithm in hash_algorithms:
            hash_request = {
                "data": sample_data_b64,
                "algorithm": algorithm
            }
            
            hash_response = client.post("/api/hash", json=hash_request)
            assert hash_response.status_code == 200, f"Hashing failed for {algorithm}"
    
    @patch('app.api.crypto.CryptoService')
    def test_root_encrypt_endpoint_service_error(self, mock_crypto_service, client, sample_data_b64):
        """Test encryption service error handling via root endpoint"""
        # Mock service to raise an error
        mock_service = AsyncMock()
        mock_service.encrypt_data.side_effect = EncryptionError("Test error")
        mock_crypto_service.return_value = mock_service
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/encrypt", json=request_data)
        
        assert response.status_code == 500
        data = response.json()
        assert data["detail"]["error"] == "ENCRYPTION_FAILED"
    
    @patch('app.api.crypto.CryptoService')
    def test_root_keygen_endpoint_service_error(self, mock_crypto_service, client):
        """Test key generation service error handling via root endpoint"""
        # Mock service to raise an error
        mock_service = AsyncMock()
        mock_service.generate_key.side_effect = CryptoServiceError("Test error")
        mock_crypto_service.return_value = mock_service
        
        request_data = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        response = client.post("/api/keygen", json=request_data)
        
        assert response.status_code == 500
        data = response.json()
        assert data["detail"]["error"] == "KEY_GENERATION_FAILED"
    
    @patch('app.api.hash.HashService')
    def test_root_hash_endpoint_service_error(self, mock_hash_service, client, sample_data_b64):
        """Test hash service error handling via root endpoint"""
        # Mock service to raise an error
        mock_service = AsyncMock()
        mock_service.hash_data.side_effect = HashingError("Test error")
        mock_hash_service.return_value = mock_service
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        response = client.post("/api/hash", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "HASHING_FAILED"
    
    def test_endpoint_response_format_consistency(self, client, sample_data_b64):
        """Test that all endpoints return consistent response formats"""
        # Test encryption response format
        encrypt_request = {
            "data": sample_data_b64,
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        encrypt_response = client.post("/api/encrypt", json=encrypt_request)
        assert encrypt_response.status_code == 200
        encrypt_data = encrypt_response.json()
        
        # Check required fields
        required_encrypt_fields = ["encrypted_data", "algorithm", "key_size", "timestamp"]
        for field in required_encrypt_fields:
            assert field in encrypt_data, f"Missing field {field} in encrypt response"
        
        # Test key generation response format
        keygen_request = {
            "algorithm": "AES-GCM",
            "key_size": 256
        }
        
        keygen_response = client.post("/api/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        keygen_data = keygen_response.json()
        
        # Check required fields
        required_keygen_fields = ["key_id", "algorithm", "key_size", "created_at"]
        for field in required_keygen_fields:
            assert field in keygen_data, f"Missing field {field} in keygen response"
        
        # Test hash response format
        hash_request = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        hash_response = client.post("/api/hash", json=hash_request)
        assert hash_response.status_code == 200
        hash_data = hash_response.json()
        
        # Check required fields
        required_hash_fields = ["hash_value", "algorithm", "timestamp"]
        for field in required_hash_fields:
            assert field in hash_data, f"Missing field {field} in hash response"
        
        # Test algorithms response format
        algorithms_response = client.get("/api/algorithms")
        assert algorithms_response.status_code == 200
        algorithms_data = algorithms_response.json()
        
        assert isinstance(algorithms_data, list)
        if len(algorithms_data) > 0:
            # Check first algorithm structure
            algo = algorithms_data[0]
            required_algo_fields = ["id", "name", "type", "key_sizes", "description", "security_level"]
            for field in required_algo_fields:
                assert field in algo, f"Missing field {field} in algorithm response"