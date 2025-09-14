"""
Tests for crypto service input validation and error handling
"""

import base64
import pytest
from unittest.mock import patch

from app.services.crypto_service import (
    CryptoService, InvalidAlgorithmError, InvalidKeyError, 
    EncryptionError, DecryptionError
)
from app.models.crypto import (
    EncryptionRequest, DecryptionRequest, KeyGenerationRequest,
    SymmetricAlgorithm
)


class TestCryptoValidation:
    """Test crypto service validation and error handling"""
    
    @pytest.fixture
    def crypto_service(self):
        """Crypto service fixture"""
        return CryptoService()
    
    def test_generate_symmetric_key_validation(self, crypto_service):
        """Test symmetric key generation validation"""
        
        # Valid AES key sizes
        for size in [128, 192, 256]:
            key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, size)
            assert len(key) == size // 8
        
        # Invalid AES key sizes
        for size in [64, 512, 1024]:
            with pytest.raises(InvalidKeyError):
                crypto_service._generate_symmetric_key(SymmetricAlgorithm.AES_GCM, size)
        
        # Valid ChaCha20 key size
        key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.CHACHA20_POLY1305, 256)
        assert len(key) == 32
        
        # Invalid ChaCha20 key sizes
        for size in [128, 192, 512]:
            with pytest.raises(InvalidKeyError):
                crypto_service._generate_symmetric_key(SymmetricAlgorithm.CHACHA20_POLY1305, size)
        
        # Valid DES key size
        key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.DES, 56)
        assert len(key) == 8
        
        # Invalid DES key sizes
        for size in [64, 128, 256]:
            with pytest.raises(InvalidKeyError):
                crypto_service._generate_symmetric_key(SymmetricAlgorithm.DES, size)
        
        # Valid 3DES key sizes
        for size in [112, 168]:
            key = crypto_service._generate_symmetric_key(SymmetricAlgorithm.TRIPLE_DES, size)
            expected_length = 16 if size == 112 else 24
            assert len(key) == expected_length
        
        # Invalid 3DES key sizes
        for size in [56, 256, 512]:
            with pytest.raises(InvalidKeyError):
                crypto_service._generate_symmetric_key(SymmetricAlgorithm.TRIPLE_DES, size)
    
    @pytest.mark.asyncio
    async def test_encrypt_invalid_base64_data(self, crypto_service):
        """Test encryption with invalid base64 data"""
        request = EncryptionRequest(
            data="invalid-base64-data!@#$%",
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        with pytest.raises(EncryptionError):
            await crypto_service.encrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_encrypt_invalid_key_base64(self, crypto_service):
        """Test encryption with invalid base64 key"""
        request = EncryptionRequest(
            data=base64.b64encode(b"test data").decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key="invalid-base64-key!@#$%"
        )
        
        with pytest.raises(EncryptionError):
            await crypto_service.encrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_encrypt_wrong_key_length(self, crypto_service):
        """Test encryption with wrong key length"""
        # AES-256 requires 32-byte key, but provide 16-byte key
        short_key = base64.b64encode(b"a" * 16).decode('utf-8')
        
        request = EncryptionRequest(
            data=base64.b64encode(b"test data").decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=short_key
        )
        
        with pytest.raises(EncryptionError):
            await crypto_service.encrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_decrypt_invalid_base64_data(self, crypto_service):
        """Test decryption with invalid base64 encrypted data"""
        request = DecryptionRequest(
            encrypted_data="invalid-base64-data!@#$%",
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=base64.b64encode(b"a" * 32).decode('utf-8'),
            nonce=base64.b64encode(b"n" * 12).decode('utf-8'),
            tag=base64.b64encode(b"t" * 16).decode('utf-8')
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_decrypt_invalid_key(self, crypto_service):
        """Test decryption with invalid key"""
        request = DecryptionRequest(
            encrypted_data=base64.b64encode(b"encrypted").decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key="invalid-base64-key!@#$%",
            nonce=base64.b64encode(b"n" * 12).decode('utf-8'),
            tag=base64.b64encode(b"t" * 16).decode('utf-8')
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_decrypt_wrong_key(self, crypto_service):
        """Test decryption with wrong key (but valid format)"""
        # First encrypt some data
        encrypt_request = EncryptionRequest(
            data=base64.b64encode(b"test data").decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        # Try to decrypt with wrong key
        wrong_key = base64.b64encode(b"w" * 32).decode('utf-8')
        
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=wrong_key,
            nonce=result.nonce,
            tag=result.tag
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(decrypt_request)
    
    @pytest.mark.asyncio
    async def test_decrypt_corrupted_tag(self, crypto_service):
        """Test decryption with corrupted authentication tag"""
        # First encrypt some data
        key = base64.b64encode(b"k" * 32).decode('utf-8')
        
        encrypt_request = EncryptionRequest(
            data=base64.b64encode(b"test data").decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=key
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        # Corrupt the tag
        corrupted_tag = base64.b64encode(b"x" * 16).decode('utf-8')
        
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=SymmetricAlgorithm.AES_GCM,
            key=key,
            nonce=result.nonce,
            tag=corrupted_tag
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(decrypt_request)
    
    @pytest.mark.asyncio
    async def test_encrypt_empty_data(self, crypto_service):
        """Test encryption with empty data"""
        request = EncryptionRequest(
            data=base64.b64encode(b"").decode('utf-8'),  # Empty data
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        # Should work - empty data is valid
        result = await crypto_service.encrypt_data(request)
        assert result.encrypted_data is not None
    
    @pytest.mark.asyncio
    async def test_encrypt_large_data(self, crypto_service):
        """Test encryption with large data (within limits)"""
        # Create 1MB of data (within 10MB limit)
        large_data = b"x" * (1024 * 1024)
        
        request = EncryptionRequest(
            data=base64.b64encode(large_data).decode('utf-8'),
            algorithm=SymmetricAlgorithm.AES_GCM,
            key_size=256
        )
        
        # Should work
        result = await crypto_service.encrypt_data(request)
        assert result.encrypted_data is not None
    
    @pytest.mark.asyncio
    async def test_key_generation_unsupported_algorithm(self, crypto_service):
        """Test key generation with unsupported algorithm"""
        # Mock an unsupported algorithm by patching
        with patch.object(crypto_service, '_generate_symmetric_key', side_effect=InvalidAlgorithmError("Unsupported")):
            request = KeyGenerationRequest(
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=256
            )
            
            with pytest.raises(InvalidAlgorithmError):
                await crypto_service.generate_key(request)
    
    def test_algorithm_method_mapping(self, crypto_service):
        """Test that all algorithms have corresponding methods"""
        # Check that all symmetric algorithms have encrypt methods
        for algorithm in SymmetricAlgorithm:
            assert algorithm in crypto_service.symmetric_algorithms
            assert algorithm in crypto_service.symmetric_decrypt_algorithms
        
        # Verify methods exist
        assert hasattr(crypto_service, '_aes_gcm_encrypt')
        assert hasattr(crypto_service, '_aes_gcm_decrypt')
        assert hasattr(crypto_service, '_aes_eax_encrypt')
        assert hasattr(crypto_service, '_aes_eax_decrypt')
        assert hasattr(crypto_service, '_chacha20_encrypt')
        assert hasattr(crypto_service, '_chacha20_decrypt')
        assert hasattr(crypto_service, '_des_encrypt')
        assert hasattr(crypto_service, '_des_decrypt')
        assert hasattr(crypto_service, '_3des_encrypt')
        assert hasattr(crypto_service, '_3des_decrypt')
    
    @pytest.mark.asyncio
    async def test_encryption_method_failure(self, crypto_service):
        """Test handling of encryption method failures"""
        # Mock AES-GCM encrypt to fail
        with patch.object(crypto_service, '_aes_gcm_encrypt', side_effect=Exception("Crypto library error")):
            request = EncryptionRequest(
                data=base64.b64encode(b"test").decode('utf-8'),
                algorithm=SymmetricAlgorithm.AES_GCM,
                key_size=256
            )
            
            with pytest.raises(EncryptionError):
                await crypto_service.encrypt_data(request)
    
    @pytest.mark.asyncio
    async def test_decryption_method_failure(self, crypto_service):
        """Test handling of decryption method failures"""
        # Mock AES-GCM decrypt to fail
        with patch.object(crypto_service, '_aes_gcm_decrypt', side_effect=Exception("Crypto library error")):
            request = DecryptionRequest(
                encrypted_data=base64.b64encode(b"encrypted").decode('utf-8'),
                algorithm=SymmetricAlgorithm.AES_GCM,
                key=base64.b64encode(b"k" * 32).decode('utf-8'),
                nonce=base64.b64encode(b"n" * 12).decode('utf-8'),
                tag=base64.b64encode(b"t" * 16).decode('utf-8')
            )
            
            with pytest.raises(DecryptionError):
                await crypto_service.decrypt_data(request)
    
    def test_des_padding_requirements(self, crypto_service):
        """Test DES padding requirements"""
        # DES requires data to be padded to 8-byte blocks
        # Test with data that's not a multiple of 8 bytes
        data = b"test"  # 4 bytes, needs padding
        key = b"a" * 8  # 8-byte DES key
        
        encrypted_data, iv, tag = crypto_service._des_encrypt(data, key)
        
        # Should be able to decrypt
        decrypted_data = crypto_service._des_decrypt(encrypted_data, key, iv, tag)
        assert decrypted_data == data
    
    def test_3des_padding_requirements(self, crypto_service):
        """Test 3DES padding requirements"""
        # 3DES also requires data to be padded to 8-byte blocks
        data = b"test data"  # 9 bytes, needs padding
        key = b"a" * 24  # 24-byte 3DES key
        
        encrypted_data, iv, tag = crypto_service._3des_encrypt(data, key)
        
        # Should be able to decrypt
        decrypted_data = crypto_service._3des_decrypt(encrypted_data, key, iv, tag)
        assert decrypted_data == data