"""
Tests for Pydantic models
"""

import pytest
from datetime import datetime
from pydantic import ValidationError

from app.models.base import BaseResponse, ErrorResponse, HealthResponse
from app.models.crypto import (
    Algorithm, EncryptionRequest, EncryptionResult, DecryptionRequest,
    HashRequest, HashResult, KeyGenerationRequest, KeyPair,
    AlgorithmType, SecurityLevel, SymmetricAlgorithm, AsymmetricAlgorithm, HashAlgorithm
)


class TestBaseModels:
    """Test base models"""
    
    def test_base_response(self):
        """Test BaseResponse model"""
        response = BaseResponse(
            success=True,
            message="Operation successful"
        )
        
        assert response.success is True
        assert response.message == "Operation successful"
        assert isinstance(response.timestamp, datetime)
    
    def test_error_response(self):
        """Test ErrorResponse model"""
        error_data = {
            "code": "VALIDATION_ERROR",
            "message": "Invalid input",
            "status_code": 400
        }
        
        response = ErrorResponse(error=error_data)
        assert response.error == error_data
    
    def test_health_response(self):
        """Test HealthResponse model"""
        response = HealthResponse(
            status="healthy",
            service="test-service"
        )
        
        assert response.status == "healthy"
        assert response.service == "test-service"
        assert response.version == "1.0.0"
        assert isinstance(response.timestamp, datetime)


class TestCryptoModels:
    """Test cryptographic models"""
    
    def test_algorithm_model(self):
        """Test Algorithm model"""
        algorithm = Algorithm(
            id="aes-gcm",
            name="AES-GCM",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[128, 192, 256],
            description="Advanced Encryption Standard with Galois/Counter Mode",
            security_level=SecurityLevel.HIGH
        )
        
        assert algorithm.id == "aes-gcm"
        assert algorithm.type == AlgorithmType.SYMMETRIC
        assert algorithm.security_level == SecurityLevel.HIGH
        assert algorithm.deprecated is False
    
    def test_encryption_request_valid(self):
        """Test valid EncryptionRequest"""
        request = EncryptionRequest(
            data="SGVsbG8gV29ybGQ=",  # "Hello World" in base64
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        assert request.data == "SGVsbG8gV29ybGQ="
        assert request.algorithm == SymmetricAlgorithm.AES_GCM
        assert request.key_size == 256
        assert request.mode == "GCM"
    
    def test_encryption_request_invalid_key_size(self):
        """Test EncryptionRequest with invalid key size"""
        with pytest.raises(ValidationError) as exc_info:
            EncryptionRequest(
                data="SGVsbG8gV29ybGQ=",
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=512  # Invalid for AES
            )
        
        assert "AES key size must be 128, 192, or 256 bits" in str(exc_info.value)
    
    def test_encryption_request_data_too_large(self):
        """Test EncryptionRequest with data too large"""
        large_data = "x" * (11 * 1024 * 1024)  # 11MB
        
        with pytest.raises(ValidationError) as exc_info:
            EncryptionRequest(
                data=large_data,
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=256
            )
        
        assert "Data size exceeds 10MB limit" in str(exc_info.value)
    
    def test_encryption_result(self):
        """Test EncryptionResult model"""
        result = EncryptionResult(
            encrypted_data="YWJjZGVmZ2hpams=",
            nonce="MTIzNDU2Nzg5MA==",
            tag="dGFnZXhhbXBsZQ==",
            algorithm="AES-GCM",
            key_size=256
        )
        
        assert result.encrypted_data == "YWJjZGVmZ2hpams="
        assert result.algorithm == "AES-GCM"
        assert result.key_size == 256
        assert isinstance(result.timestamp, datetime)
    
    def test_decryption_request(self):
        """Test DecryptionRequest model"""
        request = DecryptionRequest(
            encrypted_data="YWJjZGVmZ2hpams=",
            algorithm=SymmetricAlgorithm.AES_GCM,
            key="a2V5ZXhhbXBsZQ==",
            nonce="MTIzNDU2Nzg5MA==",
            tag="dGFnZXhhbXBsZQ=="
        )
        
        assert request.encrypted_data == "YWJjZGVmZ2hpams="
        assert request.algorithm == SymmetricAlgorithm.AES_GCM
        assert request.key == "a2V5ZXhhbXBsZQ=="
    
    def test_hash_request_valid(self):
        """Test valid HashRequest"""
        request = HashRequest(
            data="SGVsbG8gV29ybGQ=",
            algorithm=HashAlgorithm.SHA256
        )
        
        assert request.data == "SGVsbG8gV29ybGQ="
        assert request.algorithm == HashAlgorithm.SHA256
    
    def test_hash_request_data_too_large(self):
        """Test HashRequest with data too large"""
        large_data = "x" * (101 * 1024 * 1024)  # 101MB
        
        with pytest.raises(ValidationError) as exc_info:
            HashRequest(
                data=large_data,
                algorithm=HashAlgorithm.SHA256
            )
        
        assert "Data size exceeds 100MB limit" in str(exc_info.value)
    
    def test_hash_result(self):
        """Test HashResult model"""
        result = HashResult(
            hash_value="a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3",
            algorithm="SHA-256"
        )
        
        assert result.hash_value == "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3"
        assert result.algorithm == "SHA-256"
        assert isinstance(result.timestamp, datetime)
    
    def test_key_generation_request_valid(self):
        """Test valid KeyGenerationRequest"""
        request = KeyGenerationRequest(
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        assert request.algorithm == SymmetricAlgorithm.AES_GCM
        assert request.key_size == 256
    
    def test_key_generation_request_invalid_rsa_size(self):
        """Test KeyGenerationRequest with invalid RSA key size"""
        with pytest.raises(ValidationError) as exc_info:
            KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.RSA,
                key_size=512  # Invalid for RSA
            )
        
        assert "RSA key size must be 1024, 2048, or 4096 bits" in str(exc_info.value)
    
    def test_key_generation_request_too_large(self):
        """Test KeyGenerationRequest with key size too large"""
        with pytest.raises(ValidationError) as exc_info:
            KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.RSA,
                key_size=8192  # Too large
            )
        
        assert "Key size cannot exceed 4096 bits" in str(exc_info.value)
    
    def test_key_pair_symmetric(self):
        """Test KeyPair model for symmetric key"""
        key_pair = KeyPair(
            key_id="key_123456",
            algorithm="AES-GCM",
            key_size=256,
            symmetric_key="a2V5ZXhhbXBsZQ=="
        )
        
        assert key_pair.key_id == "key_123456"
        assert key_pair.algorithm == "AES-GCM"
        assert key_pair.symmetric_key == "a2V5ZXhhbXBsZQ=="
        assert key_pair.public_key is None
        assert key_pair.private_key is None
    
    def test_key_pair_asymmetric(self):
        """Test KeyPair model for asymmetric keys"""
        key_pair = KeyPair(
            key_id="key_789012",
            algorithm="RSA",
            key_size=2048,
            public_key="LS0tLS1CRUdJTi4uLg==",
            private_key="LS0tLS1CRUdJTi4uLg=="
        )
        
        assert key_pair.key_id == "key_789012"
        assert key_pair.algorithm == "RSA"
        assert key_pair.public_key == "LS0tLS1CRUdJTi4uLg=="
        assert key_pair.private_key == "LS0tLS1CRUdJTi4uLg=="
        assert key_pair.symmetric_key is None


class TestEnumValues:
    """Test enum values"""
    
    def test_algorithm_type_enum(self):
        """Test AlgorithmType enum"""
        assert AlgorithmType.SYMMETRIC == "symmetric"
        assert AlgorithmType.ASYMMETRIC == "asymmetric"
        assert AlgorithmType.HASH == "hash"
    
    def test_security_level_enum(self):
        """Test SecurityLevel enum"""
        assert SecurityLevel.LOW == "low"
        assert SecurityLevel.MEDIUM == "medium"
        assert SecurityLevel.HIGH == "high"
    
    def test_symmetric_algorithm_enum(self):
        """Test SymmetricAlgorithm enum"""
        assert SymmetricAlgorithm.AES_GCM == "AES-GCM"
        assert SymmetricAlgorithm.AES_EAX == "AES-EAX"
        assert SymmetricAlgorithm.CHACHA20_POLY1305 == "ChaCha20-Poly1305"
    
    def test_asymmetric_algorithm_enum(self):
        """Test AsymmetricAlgorithm enum"""
        assert AsymmetricAlgorithm.RSA == "RSA"
        assert AsymmetricAlgorithm.ECC == "ECC"
        assert AsymmetricAlgorithm.DIFFIE_HELLMAN == "DH"
    
    def test_hash_algorithm_enum(self):
        """Test HashAlgorithm enum"""
        assert HashAlgorithm.SHA256 == "SHA-256"
        assert HashAlgorithm.SHA512 == "SHA-512"
        assert HashAlgorithm.MD5 == "MD5"
        assert HashAlgorithm.BLAKE2B == "BLAKE2b"
        assert HashAlgorithm.ARGON2 == "Argon2"