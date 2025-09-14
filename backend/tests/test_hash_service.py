"""
Tests for HashService
"""

import base64
import pytest
from unittest.mock import patch, AsyncMock

from app.services.hash_service import (
    HashService, HashServiceError, InvalidHashAlgorithmError, HashingError
)
from app.models.crypto import HashRequest, HashAlgorithm


class TestHashService:
    """Test HashService functionality"""
    
    @pytest.fixture
    def hash_service(self):
        """Hash service fixture"""
        return HashService()
    
    @pytest.fixture
    def sample_data(self):
        """Sample data for testing"""
        return base64.b64encode(b"Hello, Hash World!").decode('utf-8')
    
    @pytest.mark.asyncio
    async def test_sha256_hash(self, hash_service, sample_data):
        """Test SHA-256 hashing"""
        request = HashRequest(
            data=sample_data,
            algorithm=HashAlgorithm.SHA256
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "SHA-256"
        assert result.salt is None
        assert result.warning is None
        assert len(result.hash_value) == 64  # SHA-256 produces 64 hex characters
    
    @pytest.mark.asyncio
    async def test_sha256_hash_with_salt(self, hash_service, sample_data):
        """Test SHA-256 hashing with salt"""
        salt = base64.b64encode(b"test_salt").decode('utf-8')
        
        request = HashRequest(
            data=sample_data,
            algorithm=HashAlgorithm.SHA256,
            salt=salt
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "SHA-256"
        assert result.salt == salt
        assert result.warning is None
        assert len(result.hash_value) == 64  # PBKDF2 output as hex
    
    @pytest.mark.asyncio
    async def test_sha512_hash(self, hash_service, sample_data):
        """Test SHA-512 hashing"""
        request = HashRequest(
            data=sample_data,
            algorithm=HashAlgorithm.SHA512
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "SHA-512"
        assert result.salt is None
        assert result.warning is None
        assert len(result.hash_value) == 128  # SHA-512 produces 128 hex characters
    
    @pytest.mark.asyncio
    async def test_blake2b_hash(self, hash_service, sample_data):
        """Test BLAKE2b hashing"""
        request = HashRequest(
            data=sample_data,
            algorithm=HashAlgorithm.BLAKE2B
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "BLAKE2b"
        assert result.salt is None
        assert result.warning is None
        assert len(result.hash_value) == 128  # BLAKE2b-512 produces 128 hex characters
    
    @pytest.mark.asyncio
    async def test_md5_hash_with_warning(self, hash_service, sample_data):
        """Test MD5 hashing (should include security warning)"""
        request = HashRequest(
            data=sample_data,
            algorithm=HashAlgorithm.MD5
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "MD5"
        assert result.salt is None
        assert result.warning is not None
        assert "cryptographically broken" in result.warning
        assert len(result.hash_value) == 32  # MD5 produces 32 hex characters
    
    @pytest.mark.asyncio
    async def test_argon2_hash(self, hash_service):
        """Test Argon2 password hashing"""
        # Argon2 requires UTF-8 text data
        password_data = base64.b64encode("test_password".encode('utf-8')).decode('utf-8')
        
        request = HashRequest(
            data=password_data,
            algorithm=HashAlgorithm.ARGON2
        )
        
        result = await hash_service.hash_data(request)
        
        assert result.hash_value is not None
        assert result.algorithm == "Argon2"
        assert result.warning is None
        # Argon2 hash includes algorithm parameters and salt
        assert result.hash_value.startswith("$argon2")
    
    @pytest.mark.asyncio
    async def test_argon2_password_verification(self, hash_service):
        """Test Argon2 password verification"""
        password = "test_password_123"
        password_data = base64.b64encode(password.encode('utf-8')).decode('utf-8')
        
        # Hash the password
        request = HashRequest(
            data=password_data,
            algorithm=HashAlgorithm.ARGON2
        )
        
        result = await hash_service.hash_data(request)
        hash_value = result.hash_value
        
        # Verify correct password
        is_valid = await hash_service.verify_argon2_password(password, hash_value)
        assert is_valid is True
        
        # Verify incorrect password
        is_valid = await hash_service.verify_argon2_password("wrong_password", hash_value)
        assert is_valid is False
    
    @pytest.mark.asyncio
    async def test_hash_consistency(self, hash_service):
        """Test that same input produces same hash"""
        data = base64.b64encode(b"consistent_data").decode('utf-8')
        
        request = HashRequest(
            data=data,
            algorithm=HashAlgorithm.SHA256
        )
        
        result1 = await hash_service.hash_data(request)
        result2 = await hash_service.hash_data(request)
        
        # Same input should produce same hash
        assert result1.hash_value == result2.hash_value
    
    @pytest.mark.asyncio
    async def test_hash_with_salt_consistency(self, hash_service):
        """Test that same input with same salt produces same hash"""
        data = base64.b64encode(b"consistent_data").decode('utf-8')
        salt = base64.b64encode(b"consistent_salt").decode('utf-8')
        
        request = HashRequest(
            data=data,
            algorithm=HashAlgorithm.SHA256,
            salt=salt
        )
        
        result1 = await hash_service.hash_data(request)
        result2 = await hash_service.hash_data(request)
        
        # Same input with same salt should produce same hash
        assert result1.hash_value == result2.hash_value
    
    @pytest.mark.asyncio
    async def test_different_data_different_hash(self, hash_service):
        """Test that different input produces different hash"""
        data1 = base64.b64encode(b"data_one").decode('utf-8')
        data2 = base64.b64encode(b"data_two").decode('utf-8')
        
        request1 = HashRequest(data=data1, algorithm=HashAlgorithm.SHA256)
        request2 = HashRequest(data=data2, algorithm=HashAlgorithm.SHA256)
        
        result1 = await hash_service.hash_data(request1)
        result2 = await hash_service.hash_data(request2)
        
        # Different input should produce different hash
        assert result1.hash_value != result2.hash_value
    
    @pytest.mark.asyncio
    async def test_streaming_hash(self, hash_service):
        """Test streaming hash for large data"""
        # Create test data chunks
        test_data = b"This is a test for streaming hash functionality. " * 100
        
        async def data_chunks():
            chunk_size = 64
            for i in range(0, len(test_data), chunk_size):
                yield test_data[i:i + chunk_size]
        
        result = await hash_service.hash_stream(data_chunks(), HashAlgorithm.SHA256)
        
        assert result.hash_value is not None
        assert result.algorithm == "SHA-256"
        assert result.salt is None
        
        # Compare with direct hash of same data
        direct_request = HashRequest(
            data=base64.b64encode(test_data).decode('utf-8'),
            algorithm=HashAlgorithm.SHA256
        )
        direct_result = await hash_service.hash_data(direct_request)
        
        # Should produce same hash
        assert result.hash_value == direct_result.hash_value
    
    @pytest.mark.asyncio
    async def test_invalid_algorithm(self, hash_service):
        """Test hashing with invalid algorithm"""
        # This would require modifying the enum, so we'll test the service directly
        with patch.object(hash_service, 'hash_algorithms', {}):
            request = HashRequest(
                data=base64.b64encode(b"test").decode('utf-8'),
                algorithm=HashAlgorithm.SHA256
            )
            
            with pytest.raises(InvalidHashAlgorithmError):
                await hash_service.hash_data(request)
    
    @pytest.mark.asyncio
    async def test_invalid_base64_data(self, hash_service):
        """Test hashing with invalid base64 data"""
        request = HashRequest(
            data="invalid-base64-data!@#$%",
            algorithm=HashAlgorithm.SHA256
        )
        
        with pytest.raises(HashingError):
            await hash_service.hash_data(request)
    
    @pytest.mark.asyncio
    async def test_argon2_non_utf8_data(self, hash_service):
        """Test Argon2 with non-UTF-8 data"""
        # Create invalid UTF-8 data
        invalid_utf8 = base64.b64encode(b'\xff\xfe\xfd').decode('utf-8')
        
        request = HashRequest(
            data=invalid_utf8,
            algorithm=HashAlgorithm.ARGON2
        )
        
        with pytest.raises(HashingError) as exc_info:
            await hash_service.hash_data(request)
        
        assert "UTF-8 encoded text data" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_streaming_unsupported_algorithm(self, hash_service):
        """Test streaming with unsupported algorithm"""
        async def data_chunks():
            yield b"test data"
        
        with pytest.raises(InvalidHashAlgorithmError):
            await hash_service.hash_stream(data_chunks(), HashAlgorithm.ARGON2)
    
    @pytest.mark.asyncio
    async def test_empty_data_hash(self, hash_service):
        """Test hashing empty data"""
        empty_data = base64.b64encode(b"").decode('utf-8')
        
        request = HashRequest(
            data=empty_data,
            algorithm=HashAlgorithm.SHA256
        )
        
        result = await hash_service.hash_data(request)
        
        # Should work - empty data is valid
        assert result.hash_value is not None
        assert len(result.hash_value) == 64
    
    @pytest.mark.asyncio
    async def test_large_data_hash(self, hash_service):
        """Test hashing large data"""
        # Create 1MB of data
        large_data = b"x" * (1024 * 1024)
        large_data_b64 = base64.b64encode(large_data).decode('utf-8')
        
        request = HashRequest(
            data=large_data_b64,
            algorithm=HashAlgorithm.SHA256
        )
        
        result = await hash_service.hash_data(request)
        
        # Should work
        assert result.hash_value is not None
        assert len(result.hash_value) == 64
    
    @pytest.mark.asyncio
    async def test_logging_successful_operation(self, hash_service, sample_data):
        """Test that successful operations are logged"""
        with patch.object(hash_service.logger, 'log_crypto_operation') as mock_log:
            request = HashRequest(
                data=sample_data,
                algorithm=HashAlgorithm.SHA256
            )
            
            await hash_service.hash_data(request)
            
            # Verify logging was called
            mock_log.assert_called_once()
            call_args = mock_log.call_args[1]
            assert call_args['operation'] == 'hash'
            assert call_args['algorithm'] == 'SHA-256'
            assert call_args['success'] is True
    
    @pytest.mark.asyncio
    async def test_logging_failed_operation(self, hash_service):
        """Test that failed operations are logged"""
        with patch.object(hash_service.logger, 'log_crypto_operation') as mock_log:
            # Force an error by patching the hash method
            with patch.object(hash_service, '_sha256_hash', side_effect=Exception("Test error")):
                request = HashRequest(
                    data=base64.b64encode(b"test").decode('utf-8'),
                    algorithm=HashAlgorithm.SHA256
                )
                
                with pytest.raises(HashingError):
                    await hash_service.hash_data(request)
                
                # Verify error logging was called
                mock_log.assert_called_once()
                call_args = mock_log.call_args[1]
                assert call_args['operation'] == 'hash'
                assert call_args['algorithm'] == 'SHA-256'
                assert call_args['success'] is False
    
    def test_get_algorithm_info(self, hash_service):
        """Test algorithm information retrieval"""
        info = hash_service.get_algorithm_info()
        
        assert "algorithms" in info
        assert "recommendations" in info
        
        algorithms = info["algorithms"]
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
        recommendations = info["recommendations"]
        assert "SHA-256" in recommendations["general_purpose"]
        assert "Argon2" in recommendations["password_hashing"]
    
    @pytest.mark.asyncio
    async def test_argon2_verification_error_handling(self, hash_service):
        """Test Argon2 verification error handling"""
        # Test with invalid hash format
        with pytest.raises(HashingError):
            await hash_service.verify_argon2_password("password", "invalid_hash_format")
    
    def test_hash_algorithm_mapping(self, hash_service):
        """Test that all hash algorithms have corresponding methods"""
        # Check that all hash algorithms have methods
        for algorithm in HashAlgorithm:
            assert algorithm in hash_service.hash_algorithms
        
        # Verify methods exist
        assert hasattr(hash_service, '_sha256_hash')
        assert hasattr(hash_service, '_sha512_hash')
        assert hasattr(hash_service, '_blake2b_hash')
        assert hasattr(hash_service, '_md5_hash')
        assert hasattr(hash_service, '_argon2_hash')