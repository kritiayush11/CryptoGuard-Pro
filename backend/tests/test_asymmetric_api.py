"""
Tests for asymmetric crypto API endpoints
"""

import base64
import pytest
from fastapi.testclient import TestClient

from main import app


class TestAsymmetricAPI:
    """Test asymmetric crypto API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Test client fixture"""
        return TestClient(app)
    
    def test_rsa_key_generation(self, client):
        """Test RSA key generation via API"""
        request_data = {
            "algorithm": "RSA",
            "key_size": 2048
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "RSA"
        assert data["key_size"] == 2048
        assert data["public_key"] is not None
        assert data["private_key"] is not None
        assert data["symmetric_key"] is None
        
        # Verify keys can be decoded
        public_key_pem = base64.b64decode(data["public_key"]).decode('utf-8')
        private_key_pem = base64.b64decode(data["private_key"]).decode('utf-8')
        
        assert "BEGIN PUBLIC KEY" in public_key_pem
        assert "BEGIN RSA PRIVATE KEY" in private_key_pem
    
    def test_ecc_key_generation(self, client):
        """Test ECC key generation via API"""
        request_data = {
            "algorithm": "ECC",
            "key_size": 256
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "ECC"
        assert data["key_size"] == 256
        assert data["public_key"] is not None
        assert data["private_key"] is not None
        assert data["symmetric_key"] is None
    
    def test_dh_key_generation(self, client):
        """Test Diffie-Hellman key generation via API"""
        request_data = {
            "algorithm": "DH",
            "key_size": 2048
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "DH"
        assert data["key_size"] == 2048
        assert data["public_key"] is not None
        assert data["private_key"] is not None
        assert data["symmetric_key"] is None
    
    def test_rsa_encrypt_decrypt_cycle(self, client):
        """Test complete RSA encrypt-decrypt cycle via API"""
        # Generate RSA key pair
        keygen_request = {
            "algorithm": "RSA",
            "key_size": 2048
        }
        
        keygen_response = client.post("/api/crypto/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        keys = keygen_response.json()
        
        # Encrypt small data with public key
        original_data = "Small RSA test"
        data_b64 = base64.b64encode(original_data.encode()).decode('utf-8')
        
        encrypt_request = {
            "data": data_b64,
            "algorithm": "RSA",
            "key": keys["public_key"]
        }
        
        encrypt_response = client.post("/api/crypto/encrypt", json=encrypt_request)
        assert encrypt_response.status_code == 200
        encrypted_data = encrypt_response.json()
        
        # Decrypt with private key
        decrypt_request = {
            "encrypted_data": encrypted_data["encrypted_data"],
            "algorithm": "RSA",
            "key": keys["private_key"],
            "nonce": encrypted_data["nonce"],
            "tag": encrypted_data["tag"]
        }
        
        decrypt_response = client.post("/api/crypto/decrypt", json=decrypt_request)
        assert decrypt_response.status_code == 200
        decrypted_data = decrypt_response.json()
        
        # Verify decrypted data matches original
        decrypted_text = base64.b64decode(decrypted_data["decrypted_data"]).decode('utf-8')
        assert decrypted_text == original_data
    
    def test_ecc_encrypt_decrypt_cycle(self, client):
        """Test complete ECC encrypt-decrypt cycle via API"""
        # Generate ECC key pair
        keygen_request = {
            "algorithm": "ECC",
            "key_size": 256
        }
        
        keygen_response = client.post("/api/crypto/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        keys = keygen_response.json()
        
        # Encrypt data with public key
        original_data = "ECC test data"
        data_b64 = base64.b64encode(original_data.encode()).decode('utf-8')
        
        encrypt_request = {
            "data": data_b64,
            "algorithm": "ECC",
            "key": keys["public_key"]
        }
        
        encrypt_response = client.post("/api/crypto/encrypt", json=encrypt_request)
        assert encrypt_response.status_code == 200
        encrypted_data = encrypt_response.json()
        
        # Decrypt with private key
        decrypt_request = {
            "encrypted_data": encrypted_data["encrypted_data"],
            "algorithm": "ECC",
            "key": keys["private_key"],
            "nonce": encrypted_data["nonce"],
            "tag": encrypted_data["tag"]
        }
        
        decrypt_response = client.post("/api/crypto/decrypt", json=decrypt_request)
        assert decrypt_response.status_code == 200
        decrypted_data = decrypt_response.json()
        
        # Verify decrypted data matches original
        decrypted_text = base64.b64decode(decrypted_data["decrypted_data"]).decode('utf-8')
        assert decrypted_text == original_data
    
    def test_dh_key_exchange_api(self, client):
        """Test Diffie-Hellman key exchange via API"""
        # Generate two DH key pairs
        keygen_request = {
            "algorithm": "DH",
            "key_size": 2048
        }
        
        alice_response = client.post("/api/crypto/keygen", json=keygen_request)
        bob_response = client.post("/api/crypto/keygen", json=keygen_request)
        
        assert alice_response.status_code == 200
        assert bob_response.status_code == 200
        
        alice_keys = alice_response.json()
        bob_keys = bob_response.json()
        
        # Alice performs key exchange
        alice_exchange_request = {
            "private_key_data": alice_keys["private_key"],
            "other_public_key_data": bob_keys["public_key"]
        }
        
        alice_exchange_response = client.post("/api/crypto/dh/exchange", json=alice_exchange_request)
        assert alice_exchange_response.status_code == 200
        alice_result = alice_exchange_response.json()
        
        # Bob performs key exchange
        bob_exchange_request = {
            "private_key_data": bob_keys["private_key"],
            "other_public_key_data": alice_keys["public_key"]
        }
        
        bob_exchange_response = client.post("/api/crypto/dh/exchange", json=bob_exchange_request)
        assert bob_exchange_response.status_code == 200
        bob_result = bob_exchange_response.json()
        
        # Both should get the same shared secret
        assert alice_result["shared_secret"] == bob_result["shared_secret"]
        assert alice_result["success"] is True
        assert bob_result["success"] is True
    
    def test_dh_key_exchange_missing_parameters(self, client):
        """Test DH key exchange with missing parameters"""
        request_data = {
            "private_key_data": "some_key"
            # Missing other_public_key_data
        }
        
        response = client.post("/api/crypto/dh/exchange", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "MISSING_PARAMETERS"
    
    def test_rsa_encrypt_without_key(self, client):
        """Test RSA encryption without providing public key"""
        request_data = {
            "data": base64.b64encode(b"test").decode('utf-8'),
            "algorithm": "RSA",
            "key_size": 2048
            # No key provided
        }
        
        response = client.post("/api/crypto/encrypt", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "INVALID_KEY"
    
    def test_rsa_invalid_key_size(self, client):
        """Test RSA key generation with invalid key size"""
        request_data = {
            "algorithm": "RSA",
            "key_size": 512  # Invalid
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        # Should fail at Pydantic validation level
        assert response.status_code == 422
    
    def test_ecc_invalid_key_size(self, client):
        """Test ECC key generation with invalid key size"""
        request_data = {
            "algorithm": "ECC",
            "key_size": 128  # Invalid
        }
        
        response = client.post("/api/crypto/keygen", json=request_data)
        
        # Should fail at Pydantic validation level
        assert response.status_code == 422
    
    def test_get_asymmetric_algorithms(self, client):
        """Test get asymmetric algorithms endpoint"""
        response = client.get("/api/crypto/algorithms/asymmetric")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "algorithms" in data
        assert "recommendations" in data
        
        algorithms = data["algorithms"]
        assert "RSA" in algorithms
        assert "ECC" in algorithms
        assert "DH" in algorithms
        
        # Check RSA details
        rsa = algorithms["RSA"]
        assert rsa["security_level"] == "high"
        assert rsa["recommended"] is True
        assert 1024 in rsa["key_sizes"]
        assert 2048 in rsa["key_sizes"]
        assert 4096 in rsa["key_sizes"]
        
        # Check recommendations
        recommendations = data["recommendations"]
        assert "RSA" in recommendations["preferred"]
        assert "ECC" in recommendations["preferred"]
        assert "DH" in recommendations["key_exchange"]
    
    def test_get_algorithm_comparison(self, client):
        """Test algorithm comparison endpoint"""
        response = client.get("/api/crypto/algorithms/comparison")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "symmetric_vs_asymmetric" in data
        assert "security_levels" in data
        assert "performance_characteristics" in data
        assert "use_case_recommendations" in data
        
        # Check symmetric vs asymmetric comparison
        comparison = data["symmetric_vs_asymmetric"]
        assert "symmetric" in comparison
        assert "asymmetric" in comparison
        
        # Check security levels
        security_levels = data["security_levels"]
        assert "high" in security_levels
        assert "medium" in security_levels
        assert "low" in security_levels
        
        # Check use case recommendations
        use_cases = data["use_case_recommendations"]
        assert "file_encryption" in use_cases
        assert "secure_messaging" in use_cases
        assert "key_exchange" in use_cases
        assert "digital_signatures" in use_cases
    
    def test_rsa_large_data_error(self, client):
        """Test RSA encryption with data too large"""
        # Generate small RSA key
        keygen_request = {
            "algorithm": "RSA",
            "key_size": 1024
        }
        
        keygen_response = client.post("/api/crypto/keygen", json=keygen_request)
        assert keygen_response.status_code == 200
        keys = keygen_response.json()
        
        # Try to encrypt large data
        large_data = base64.b64encode(b"x" * 200).decode('utf-8')
        
        encrypt_request = {
            "data": large_data,
            "algorithm": "RSA",
            "key": keys["public_key"]
        }
        
        response = client.post("/api/crypto/encrypt", json=encrypt_request)
        
        assert response.status_code == 500
        data = response.json()
        assert data["detail"]["error"] == "ENCRYPTION_FAILED"
    
    def test_asymmetric_decrypt_wrong_key(self, client):
        """Test asymmetric decryption with wrong key"""
        # Generate two RSA key pairs
        keygen_request = {
            "algorithm": "RSA",
            "key_size": 2048
        }
        
        keys1_response = client.post("/api/crypto/keygen", json=keygen_request)
        keys2_response = client.post("/api/crypto/keygen", json=keygen_request)
        
        keys1 = keys1_response.json()
        keys2 = keys2_response.json()
        
        # Encrypt with first public key
        data_b64 = base64.b64encode(b"test").decode('utf-8')
        
        encrypt_request = {
            "data": data_b64,
            "algorithm": "RSA",
            "key": keys1["public_key"]
        }
        
        encrypt_response = client.post("/api/crypto/encrypt", json=encrypt_request)
        encrypted_data = encrypt_response.json()
        
        # Try to decrypt with second private key
        decrypt_request = {
            "encrypted_data": encrypted_data["encrypted_data"],
            "algorithm": "RSA",
            "key": keys2["private_key"],
            "nonce": encrypted_data["nonce"],
            "tag": encrypted_data["tag"]
        }
        
        response = client.post("/api/crypto/decrypt", json=decrypt_request)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "DECRYPTION_FAILED"