"""
Tests for hash API endpoints
"""

import base64
import pytest
from fastapi.testclient import TestClient
from io import BytesIO

from main import app


class TestHashAPI:
    """Test hash API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Test client fixture"""
        return TestClient(app)
    
    @pytest.fixture
    def sample_data_b64(self):
        """Sample base64 encoded data"""
        return base64.b64encode(b"Hello, Hash API!").decode('utf-8')
    
    def test_sha256_hash(self, client, sample_data_b64):
        """Test SHA-256 hashing via API"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "hash_value" in data
        assert data["algorithm"] == "SHA-256"
        assert data["salt"] is None
        assert data["warning"] is None
        assert len(data["hash_value"]) == 64  # SHA-256 hex length
    
    def test_sha256_hash_with_salt(self, client, sample_data_b64):
        """Test SHA-256 hashing with salt"""
        salt = base64.b64encode(b"test_salt").decode('utf-8')
        
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256",
            "salt": salt
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "SHA-256"
        assert data["salt"] == salt
        assert len(data["hash_value"]) == 64
    
    def test_sha512_hash(self, client, sample_data_b64):
        """Test SHA-512 hashing via API"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-512"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "SHA-512"
        assert len(data["hash_value"]) == 128  # SHA-512 hex length
    
    def test_blake2b_hash(self, client, sample_data_b64):
        """Test BLAKE2b hashing via API"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "BLAKE2b"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "BLAKE2b"
        assert len(data["hash_value"]) == 128  # BLAKE2b-512 hex length
    
    def test_md5_hash_with_warning(self, client, sample_data_b64):
        """Test MD5 hashing (should include warning)"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "MD5"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "MD5"
        assert data["warning"] is not None
        assert "cryptographically broken" in data["warning"]
        assert len(data["hash_value"]) == 32  # MD5 hex length
    
    def test_argon2_hash(self, client):
        """Test Argon2 password hashing"""
        password_data = base64.b64encode("test_password_123".encode('utf-8')).decode('utf-8')
        
        request_data = {
            "data": password_data,
            "algorithm": "Argon2"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "Argon2"
        assert data["hash_value"].startswith("$argon2")
        assert data["warning"] is None
    
    def test_argon2_password_verification(self, client):
        """Test Argon2 password verification"""
        password = "test_password_verification"
        password_data = base64.b64encode(password.encode('utf-8')).decode('utf-8')
        
        # First, hash the password
        hash_request = {
            "data": password_data,
            "algorithm": "Argon2"
        }
        
        hash_response = client.post("/api/hash/hash", json=hash_request)
        assert hash_response.status_code == 200
        hash_data = hash_response.json()
        
        # Verify correct password
        verify_request = {
            "password": password,
            "hash": hash_data["hash_value"]
        }
        
        verify_response = client.post("/api/hash/verify/argon2", json=verify_request)
        assert verify_response.status_code == 200
        verify_data = verify_response.json()
        
        assert verify_data["success"] is True
        assert verify_data["valid"] is True
        assert verify_data["algorithm"] == "Argon2"
        
        # Verify incorrect password
        wrong_verify_request = {
            "password": "wrong_password",
            "hash": hash_data["hash_value"]
        }
        
        wrong_verify_response = client.post("/api/hash/verify/argon2", json=wrong_verify_request)
        assert wrong_verify_response.status_code == 200
        wrong_verify_data = wrong_verify_response.json()
        
        assert wrong_verify_data["success"] is True
        assert wrong_verify_data["valid"] is False
    
    def test_file_hash(self, client):
        """Test file hashing"""
        # Create a test file
        file_content = b"This is a test file for hashing."
        file_data = BytesIO(file_content)
        
        response = client.post(
            "/api/hash/hash/file",
            files={"file": ("test.txt", file_data, "text/plain")},
            params={"algorithm": "SHA-256"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["algorithm"] == "SHA-256"
        assert "hash_value" in data
        assert len(data["hash_value"]) == 64
    
    def test_file_hash_argon2_not_supported(self, client):
        """Test that Argon2 is not supported for file hashing"""
        file_content = b"Test file content"
        file_data = BytesIO(file_content)
        
        response = client.post(
            "/api/hash/hash/file",
            files={"file": ("test.txt", file_data, "text/plain")},
            params={"algorithm": "Argon2"}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "INVALID_ALGORITHM"
        assert "not supported for file hashing" in data["detail"]["message"]
    
    def test_hash_comparison(self, client, sample_data_b64):
        """Test hash comparison endpoint"""
        request_data = {
            "data": sample_data_b64,
            "algorithms": ["SHA-256", "SHA-512", "BLAKE2b", "MD5"]
        }
        
        response = client.post("/api/hash/compare", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["success"] is True
        assert "results" in data
        
        results = data["results"]
        assert "SHA-256" in results
        assert "SHA-512" in results
        assert "BLAKE2b" in results
        assert "MD5" in results
        
        # Check that each algorithm produced a hash
        for algo in ["SHA-256", "SHA-512", "BLAKE2b", "MD5"]:
            assert "hash_value" in results[algo]
            assert "algorithm" in results[algo]
        
        # Check that MD5 has a warning
        assert results["MD5"]["warning"] is not None
        
        # Check that all hashes are different
        hash_values = [results[algo]["hash_value"] for algo in results if "hash_value" in results[algo]]
        assert len(set(hash_values)) == len(hash_values)  # All unique
    
    def test_hash_comparison_with_salt(self, client, sample_data_b64):
        """Test hash comparison with salt"""
        salt = base64.b64encode(b"comparison_salt").decode('utf-8')
        
        request_data = {
            "data": sample_data_b64,
            "algorithms": ["SHA-256", "SHA-512"],
            "salt": salt
        }
        
        response = client.post("/api/hash/compare", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["has_salt"] is True
        results = data["results"]
        
        # Both algorithms should have produced hashes
        assert "hash_value" in results["SHA-256"]
        assert "hash_value" in results["SHA-512"]
    
    def test_get_hash_algorithms(self, client):
        """Test get hash algorithms endpoint"""
        response = client.get("/api/hash/algorithms")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "algorithms" in data
        assert "recommendations" in data
        
        algorithms = data["algorithms"]
        assert "SHA-256" in algorithms
        assert "SHA-512" in algorithms
        assert "BLAKE2b" in algorithms
        assert "Argon2" in algorithms
        assert "MD5" in algorithms
        
        # Check SHA-256 details
        sha256 = algorithms["SHA-256"]
        assert sha256["security_level"] == "high"
        assert sha256["recommended"] is True
        assert sha256["output_size"] == 256
        
        # Check MD5 details (should be deprecated)
        md5 = algorithms["MD5"]
        assert md5["security_level"] == "low"
        assert md5["recommended"] is False
        assert md5["deprecated"] is True
        
        # Check recommendations
        recommendations = data["recommendations"]
        assert "SHA-256" in recommendations["general_purpose"]
        assert "Argon2" in recommendations["password_hashing"]
    
    def test_hash_performance_benchmark(self, client):
        """Test hash performance benchmark endpoint"""
        response = client.get("/api/hash/performance")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "performance_ranking" in data
        assert "security_ranking" in data
        assert "use_case_recommendations" in data
        assert "output_sizes" in data
        
        # Check performance ranking
        performance = data["performance_ranking"]
        assert "fastest" in performance
        assert "BLAKE2b" in performance["fastest"]
        
        # Check security ranking
        security = data["security_ranking"]
        assert "highest" in security
        assert "SHA-512" in security["highest"]
        
        # Check use case recommendations
        use_cases = data["use_case_recommendations"]
        assert "password_storage" in use_cases
        assert "Argon2" in use_cases["password_storage"]["recommended"]
    
    def test_invalid_algorithm(self, client, sample_data_b64):
        """Test hashing with invalid algorithm"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "INVALID-ALGO"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        # Should fail validation at Pydantic level
        assert response.status_code == 422
    
    def test_invalid_base64_data(self, client):
        """Test hashing with invalid base64 data"""
        request_data = {
            "data": "invalid-base64-data!@#$%",
            "algorithm": "SHA-256"
        }
        
        response = client.post("/api/hash/hash", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "HASHING_FAILED"
    
    def test_argon2_verification_missing_parameters(self, client):
        """Test Argon2 verification with missing parameters"""
        request_data = {
            "password": "test_password"
            # Missing hash parameter
        }
        
        response = client.post("/api/hash/verify/argon2", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "MISSING_PARAMETERS"
    
    def test_argon2_verification_invalid_hash(self, client):
        """Test Argon2 verification with invalid hash"""
        request_data = {
            "password": "test_password",
            "hash": "invalid_argon2_hash_format"
        }
        
        response = client.post("/api/hash/verify/argon2", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "VERIFICATION_FAILED"
    
    def test_hash_comparison_missing_data(self, client):
        """Test hash comparison with missing data"""
        request_data = {
            "algorithms": ["SHA-256", "SHA-512"]
            # Missing data parameter
        }
        
        response = client.post("/api/hash/compare", json=request_data)
        
        assert response.status_code == 400
        data = response.json()
        assert data["detail"]["error"] == "MISSING_DATA"
    
    def test_hash_comparison_argon2_handling(self, client, sample_data_b64):
        """Test that Argon2 is handled properly in comparison"""
        request_data = {
            "data": sample_data_b64,
            "algorithms": ["SHA-256", "Argon2"]
        }
        
        response = client.post("/api/hash/compare", json=request_data)
        
        assert response.status_code == 200
        data = response.json()
        
        results = data["results"]
        assert "SHA-256" in results
        assert "Argon2" in results
        
        # SHA-256 should have hash_value
        assert "hash_value" in results["SHA-256"]
        
        # Argon2 should have error message
        assert "error" in results["Argon2"]
        assert "UTF-8 text input" in results["Argon2"]["error"]
    
    def test_hash_consistency(self, client, sample_data_b64):
        """Test that same input produces same hash"""
        request_data = {
            "data": sample_data_b64,
            "algorithm": "SHA-256"
        }
        
        response1 = client.post("/api/hash/hash", json=request_data)
        response2 = client.post("/api/hash/hash", json=request_data)
        
        assert response1.status_code == 200
        assert response2.status_code == 200
        
        data1 = response1.json()
        data2 = response2.json()
        
        # Same input should produce same hash
        assert data1["hash_value"] == data2["hash_value"]