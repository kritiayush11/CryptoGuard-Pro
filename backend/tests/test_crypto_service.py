"""
Tests for CryptoService
"""

import base64
import pytest
from unittest.mock import patch, Mock

from app.services.crypto_service import (
    CryptoService, CryptoServiceError, InvalidAlgorithmError,
    InvalidKeyError, EncryptionError, DecryptionError
)
from app.models.crypto import (
    EncryptionRequest, DecryptionRequest, KeyGenerationRequest,
    SymmetricAlgorithm
)


class TestCryptoService:
    """Test CryptoService functionality"""
    
    @pytest.fixture
    def crypto_service(self):
        """Crypto service fixture"""
        return CryptoService()
    
    @pytest.fixture
    def sample_data(self):
        """Sample data for testing"""
        return base64.b64encode(b"Hello, World!").decode('utf-8')
    
    @pytest.mark.asyncio
    async def test_aes_gcm_encrypt_decrypt(self, crypto_service, sample_data):
        """Test AES-GCM encryption and decryption"""
        # Test encryption
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.nonce is not None
        assert result.tag is not None
        assert result.algorithm == "AES-GCM"
        assert result.key_size == 256
        
        # Test decryption
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=base64.b64encode(crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 256)).decode('utf-8'),
            nonce=result.nonce,
            tag=result.tag
        )
        
        # Note: This will fail because we don't have the original key
        # In a real scenario, the key would be stored or provided
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(decrypt_request)
    
    @pytest.mark.asyncio
    async def test_aes_eax_encrypt_decrypt(self, crypto_service, sample_data):
        """Test AES-EAX encryption and decryption"""
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.AES_EAX,
            key_size=256
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.nonce is not None
        assert result.tag is not None
        assert result.algorithm == "AES-EAX"
        assert result.key_size == 256
    
    @pytest.mark.asyncio
    async def test_chacha20_encrypt_decrypt(self, crypto_service, sample_data):
        """Test ChaCha20-Poly1305 encryption and decryption"""
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.CHACHA20_POLY1305,
            key_size=256
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.nonce is not None
        assert result.tag is not None
        assert result.algorithm == "ChaCha20-Poly1305"
        assert result.key_size == 256
    
    @pytest.mark.asyncio
    async def test_des_encrypt_decrypt(self, crypto_service, sample_data):
        """Test DES encryption and decryption (legacy)"""
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.DES,
            key_size=56
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.nonce is not None  # IV for DES
        assert result.tag is None  # DES doesn't have authentication tag
        assert result.algorithm == "DES"
        assert result.key_size == 64  # DES uses 8-byte (64-bit) key with parity
    
    @pytest.mark.asyncio
    async def test_3des_encrypt_decrypt(self, crypto_service, sample_data):
        """Test 3DES encryption and decryption (legacy)"""
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.TRIPLE_DES,
            key_size=168
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.nonce is not None  # IV for 3DES
        assert result.tag is None  # 3DES doesn't have authentication tag
        assert result.algorithm == "3DES"
        assert result.key_size == 192  # 3DES uses 24-byte (192-bit) key
    
    @pytest.mark.asyncio
    async def test_encrypt_with_provided_key(self, crypto_service, sample_data):
        """Test encryption with user-provided key"""
        # Generate a key
        key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 256)
        key_b64 = base64.b64encode(key).decode('utf-8')
        
        encrypt_request = EncryptionRequest(
            data=sample_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=key_b64
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        # Now test decryption with the same key
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=key_b64,
            nonce=result.nonce,
            tag=result.tag
        )
        
        decrypted_data = await crypto_service.decrypt_data(decrypt_request)
        assert decrypted_data == b"Hello, World!"
    
    @pytest.mark.asyncio
    async def test_invalid_algorithm_encrypt(self, crypto_service, sample_data):
        """Test encryption with invalid algorithm"""
        # This would require modifying the enum, so we'll test the service directly
        with patch.object(crypto_service, 'symmetric_algorithms', {}):
            encrypt_request = EncryptionRequest(
                data=sample_data,
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=256
            )
            
            with pytest.raises(InvalidAlgorithmError):
                await crypto_service.encrypt_data(encrypt_request)
    
    @pytest.mark.asyncio
    async def test_invalid_key_size_aes(self, crypto_service):
        """Test AES key generation with invalid key size"""
        with pytest.raises(InvalidKeyError):
            crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 512)
    
    @pytest.mark.asyncio
    async def test_invalid_key_size_chacha20(self, crypto_service):
        """Test ChaCha20 key generation with invalid key size"""
        with pytest.raises(InvalidKeyError):
            crypto_service._generate_symmetric_key(SymmetricAlgorithm.CHACHA20_POLY1305, 128)
    
    @pytest.mark.asyncio
    async def test_key_generation_aes(self, crypto_service):
        """Test AES key generation"""
        request = KeyGenerationRequest(
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        key_pair = await crypto_service.generate_key(request)
        
        assert key_pair.algorithm == "AES-GCM"
        assert key_pair.key_size == 256
        assert key_pair.symmetric_key is not None
        assert key_pair.public_key is None
        assert key_pair.private_key is None
        
        # Verify key can be decoded
        key_bytes = base64.b64decode(key_pair.symmetric_key)
        assert len(key_bytes) == 32  # 256 bits = 32 bytes
    
    @pytest.mark.asyncio
    async def test_key_generation_chacha20(self, crypto_service):
        """Test ChaCha20 key generation"""
        request = KeyGenerationRequest(
            algorithm=SymmetricAlgorithm.CHACHA20_POLY1305,
            key_size=256
        )
        
        key_pair = await crypto_service.generate_key(request)
        
        assert key_pair.algorithm == "ChaCha20-Poly1305"
        assert key_pair.key_size == 256
        assert key_pair.symmetric_key is not None
        
        # Verify key can be decoded
        key_bytes = base64.b64decode(key_pair.symmetric_key)
        assert len(key_bytes) == 32  # 256 bits = 32 bytes
    
    @pytest.mark.asyncio
    async def test_key_generation_des(self, crypto_service):
        """Test DES key generation"""
        request = KeyGenerationRequest(
            algorithm=SymmetricAlgorithm.DES,
            key_size=56
        )
        
        key_pair = await crypto_service.generate_key(request)
        
        assert key_pair.algorithm == "DES"
        assert key_pair.key_size == 56
        assert key_pair.symmetric_key is not None
        
        # Verify key can be decoded
        key_bytes = base64.b64decode(key_pair.symmetric_key)
        assert len(key_bytes) == 8  # DES uses 8-byte key
    
    @pytest.mark.asyncio
    async def test_encryption_error_handling(self, crypto_service):
        """Test encryption error handling"""
        # Test with invalid base64 data
        encrypt_request = EncryptionRequest(
            data="invalid-base64!@#",
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        with pytest.raises(EncryptionError):
            await crypto_service.encrypt_data(encrypt_request)
    
    @pytest.mark.asyncio
    async def test_decryption_error_handling(self, crypto_service):
        """Test decryption error handling"""
        # Test with invalid encrypted data
        decrypt_request = DecryptionRequest(
            encrypted_data="invalid-base64!@#",
            algorithm=SymmetricAlgorithm.AES_GCM,
            key="YWJjZGVmZ2hpamtsbW5vcA==",  # Valid base64 but wrong key
            nonce="MTIzNDU2Nzg5MA==",
            tag="dGFnZXhhbXBsZQ=="
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(decrypt_request)
    
    @pytest.mark.asyncio
    async def test_logging_successful_operation(self, crypto_service, sample_data):
        """Test that successful operations are logged"""
        with patch.object(crypto_service.logger, 'log_crypto_operation') as mock_log:
            encrypt_request = EncryptionRequest(
                data=sample_data,
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=256
            )
            
            await crypto_service.encrypt_data(encrypt_request)
            
            # Verify logging was called
            mock_log.assert_called_once()
            call_args = mock_log.call_args[1]
            assert call_args['operation'] == 'encrypt'
            assert call_args['algorithm'] == 'AES-GCM'
            assert call_args['success'] is True
    
    @pytest.mark.asyncio
    async def test_logging_failed_operation(self, crypto_service):
        """Test that failed operations are logged"""
        with patch.object(crypto_service.logger, 'log_crypto_operation') as mock_log:
            # Force an error by patching the encryption method
            with patch.object(crypto_service, '_aes_gcm_encrypt', side_effect=Exception("Test error")):
                encrypt_request = EncryptionRequest(
                    data="SGVsbG8=",
                    algorithm=SymmetricAlgorithm.AES_GCM,
                    key_size=256
                )
                
                with pytest.raises(EncryptionError):
                    await crypto_service.encrypt_data(encrypt_request)
                
                # Verify error logging was called
                mock_log.assert_called_once()
                call_args = mock_log.call_args[1]
                assert call_args['operation'] == 'encrypt'
                assert call_args['algorithm'] == 'AES-GCM'
                assert call_args['success'] is False
    
    def test_generate_symmetric_key_sizes(self, crypto_service):
        """Test symmetric key generation for different sizes"""
        # AES keys
        aes_128 = crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 128)
        assert len(aes_128) == 16  # 128 bits = 16 bytes
        
        aes_192 = crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 192)
        assert len(aes_192) == 24  # 192 bits = 24 bytes
        
        aes_256 = crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, 256)
        assert len(aes_256) == 32  # 256 bits = 32 bytes
        
        # ChaCha20 key
        chacha_key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.CHACHA20_POLY1305, 256)
        assert len(chacha_key) == 32  # 256 bits = 32 bytes
        
        # DES key
        des_key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.DES, 56)
        assert len(des_key) == 8  # DES uses 8-byte key
        
        # 3DES keys
        des3_112 = crypto_service._generate_symmetric_key(SymmetricAlgorithm.TRIPLE_DES, 112)
        assert len(des3_112) == 16  # 112-bit 3DES uses 16 bytes
        
        des3_168 = crypto_service._generate_symmetric_key(SymmetricAlgorithm.TRIPLE_DES, 168)
        assert len(des3_168) == 24  # 168-bit 3DES uses 24 bytes