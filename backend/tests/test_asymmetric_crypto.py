"""
Tests for asymmetric cryptography functionality
"""

import base64
import pytest
from unittest.mock import patch, Mock

from app.services.crypto_service import (
    CryptoService, InvalidAlgorithmError, InvalidKeyError, 
    EncryptionError, DecryptionError
)
from app.models.crypto import (
    EncryptionRequest, DecryptionRequest, KeyGenerationRequest,
    AsymmetricAlgorithm
)


class TestAsymmetricCrypto:
    """Test asymmetric cryptography functionality"""
    
    @pytest.fixture
    def crypto_service(self):
        """Crypto service fixture"""
        return CryptoService()
    
    @pytest.fixture
    def sample_data(self):
        """Sample data for testing"""
        return base64.b64encode(b"Hello, Asymmetric World!").decode('utf-8')
    
    @pytest.mark.asyncio
    async def test_rsa_key_generation(self, crypto_service):
        """Test RSA key pair generation"""
        for key_size in [1024, 2048, 4096]:
            request = KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.RSA,
                key_size=key_size
            )
            
            key_pair = await crypto_service.generate_key(request)
            
            assert key_pair.algorithm == "RSA"
            assert key_pair.key_size == key_size
            assert key_pair.public_key is not None
            assert key_pair.private_key is not None
            assert key_pair.symmetric_key is None
            
            # Verify keys can be decoded
            public_key_pem = base64.b64decode(key_pair.public_key).decode('utf-8')
            private_key_pem = base64.b64decode(key_pair.private_key).decode('utf-8')
            
            assert "BEGIN PUBLIC KEY" in public_key_pem
            assert "BEGIN RSA PRIVATE KEY" in private_key_pem
    
    @pytest.mark.asyncio
    async def test_ecc_key_generation(self, crypto_service):
        """Test ECC key pair generation"""
        for key_size in [256, 384, 521]:
            request = KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.ECC,
                key_size=key_size
            )
            
            key_pair = await crypto_service.generate_key(request)
            
            assert key_pair.algorithm == "ECC"
            assert key_pair.key_size == key_size
            assert key_pair.public_key is not None
            assert key_pair.private_key is not None
            assert key_pair.symmetric_key is None
            
            # Verify keys can be decoded
            public_key_pem = base64.b64decode(key_pair.public_key).decode('utf-8')
            private_key_pem = base64.b64decode(key_pair.private_key).decode('utf-8')
            
            assert "BEGIN PUBLIC KEY" in public_key_pem
            assert "BEGIN PRIVATE KEY" in private_key_pem
    
    @pytest.mark.asyncio
    async def test_dh_key_generation(self, crypto_service):
        """Test Diffie-Hellman key pair generation"""
        for key_size in [1024, 2048, 4096]:
            request = KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
                key_size=key_size
            )
            
            key_pair = await crypto_service.generate_key(request)
            
            assert key_pair.algorithm == "DH"
            assert key_pair.key_size == key_size
            assert key_pair.public_key is not None
            assert key_pair.private_key is not None
            assert key_pair.symmetric_key is None
    
    @pytest.mark.asyncio
    async def test_rsa_encrypt_decrypt_cycle(self, crypto_service):
        """Test complete RSA encrypt-decrypt cycle"""
        # Generate RSA key pair
        keygen_request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.RSA,
            key_size=2048
        )
        
        key_pair = await crypto_service.generate_key(keygen_request)
        
        # Test with small data (RSA has size limitations)
        small_data = base64.b64encode(b"Small test").decode('utf-8')
        
        # Encrypt with public key
        encrypt_request = EncryptionRequest(
            data=small_data,
            algorithm=AsymmetricAlgorithm.RSA,
            key=key_pair.public_key
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.algorithm == "RSA"
        assert result.nonce is None  # RSA doesn't use nonce
        assert result.tag is None    # RSA doesn't use tag
        
        # Decrypt with private key
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=AsymmetricAlgorithm.RSA,
            key=key_pair.private_key,
            nonce=result.nonce,
            tag=result.tag
        )
        
        decrypted_data = await crypto_service.decrypt_data(decrypt_request)
        assert decrypted_data == b"Small test"
    
    @pytest.mark.asyncio
    async def test_ecc_encrypt_decrypt_cycle(self, crypto_service):
        """Test complete ECC encrypt-decrypt cycle"""
        # Generate ECC key pair
        keygen_request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.ECC,
            key_size=256
        )
        
        key_pair = await crypto_service.generate_key(keygen_request)
        
        # Test data
        test_data = base64.b64encode(b"ECC test data").decode('utf-8')
        
        # Encrypt with public key
        encrypt_request = EncryptionRequest(
            data=test_data,
            algorithm=AsymmetricAlgorithm.ECC,
            key=key_pair.public_key
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        assert result.encrypted_data is not None
        assert result.algorithm == "ECC"
        assert result.nonce is not None  # ECC uses ephemeral public key as nonce
        assert result.tag is not None    # ECC uses authentication tag
        
        # Decrypt with private key
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=AsymmetricAlgorithm.ECC,
            key=key_pair.private_key,
            nonce=result.nonce,
            tag=result.tag
        )
        
        decrypted_data = await crypto_service.decrypt_data(decrypt_request)
        assert decrypted_data == b"ECC test data"
    
    @pytest.mark.asyncio
    async def test_dh_key_exchange(self, crypto_service):
        """Test Diffie-Hellman key exchange"""
        # Generate two key pairs (Alice and Bob)
        keygen_request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
            key_size=2048
        )
        
        alice_keys = await crypto_service.generate_key(keygen_request)
        bob_keys = await crypto_service.generate_key(keygen_request)
        
        # Alice computes shared secret using her private key and Bob's public key
        alice_shared = await crypto_service.perform_dh_key_exchange(
            alice_keys.private_key,
            bob_keys.public_key
        )
        
        # Bob computes shared secret using his private key and Alice's public key
        bob_shared = await crypto_service.perform_dh_key_exchange(
            bob_keys.private_key,
            alice_keys.public_key
        )
        
        # Both should get the same shared secret
        assert alice_shared == bob_shared
        
        # Verify shared secret is valid base64
        shared_secret_bytes = base64.b64decode(alice_shared)
        assert len(shared_secret_bytes) > 0
    
    @pytest.mark.asyncio
    async def test_rsa_data_size_limit(self, crypto_service):
        """Test RSA encryption with data too large"""
        # Generate small RSA key for testing
        keygen_request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.RSA,
            key_size=1024
        )
        
        key_pair = await crypto_service.generate_key(keygen_request)
        
        # Create data that's too large for RSA encryption
        large_data = base64.b64encode(b"x" * 200).decode('utf-8')  # Too large for 1024-bit RSA
        
        encrypt_request = EncryptionRequest(
            data=large_data,
            algorithm=AsymmetricAlgorithm.RSA,
            key=key_pair.public_key
        )
        
        with pytest.raises(EncryptionError) as exc_info:
            await crypto_service.encrypt_data(encrypt_request)
        
        assert "Data too large for RSA encryption" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_invalid_rsa_key_size(self, crypto_service):
        """Test RSA key generation with invalid key size"""
        request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.RSA,
            key_size=512  # Invalid size
        )
        
        with pytest.raises(InvalidKeyError) as exc_info:
            await crypto_service.generate_key(request)
        
        assert "RSA key size must be 1024, 2048, or 4096 bits" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_invalid_ecc_key_size(self, crypto_service):
        """Test ECC key generation with invalid key size"""
        request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.ECC,
            key_size=128  # Invalid size
        )
        
        with pytest.raises(InvalidKeyError) as exc_info:
            await crypto_service.generate_key(request)
        
        assert "ECC key size must be 256, 384, or 521 bits" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_invalid_dh_key_size(self, crypto_service):
        """Test DH key generation with invalid key size"""
        request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
            key_size=512  # Invalid size
        )
        
        with pytest.raises(InvalidKeyError) as exc_info:
            await crypto_service.generate_key(request)
        
        assert "Diffie-Hellman key size must be 1024, 2048, or 4096 bits" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_rsa_decrypt_with_wrong_key(self, crypto_service):
        """Test RSA decryption with wrong private key"""
        # Generate two different key pairs
        keygen_request = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.RSA,
            key_size=2048
        )
        
        key_pair1 = await crypto_service.generate_key(keygen_request)
        key_pair2 = await crypto_service.generate_key(keygen_request)
        
        # Encrypt with first public key
        test_data = base64.b64encode(b"Test").decode('utf-8')
        
        encrypt_request = EncryptionRequest(
            data=test_data,
            algorithm=AsymmetricAlgorithm.RSA,
            key=key_pair1.public_key
        )
        
        result = await crypto_service.encrypt_data(encrypt_request)
        
        # Try to decrypt with second private key (wrong key)
        decrypt_request = DecryptionRequest(
            encrypted_data=result.encrypted_data,
            algorithm=AsymmetricAlgorithm.RSA,
            key=key_pair2.private_key,
            nonce=result.nonce,
            tag=result.tag
        )
        
        with pytest.raises(DecryptionError):
            await crypto_service.decrypt_data(decrypt_request)
    
    @pytest.mark.asyncio
    async def test_dh_key_exchange_mismatched_parameters(self, crypto_service):
        """Test DH key exchange with mismatched parameters"""
        # Generate keys with different sizes (should have different parameters)
        keygen_request_1024 = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
            key_size=1024
        )
        
        keygen_request_2048 = KeyGenerationRequest(
            algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
            key_size=2048
        )
        
        alice_keys = await crypto_service.generate_key(keygen_request_1024)
        bob_keys = await crypto_service.generate_key(keygen_request_2048)
        
        # Try key exchange with mismatched parameters
        with pytest.raises(InvalidKeyError) as exc_info:
            await crypto_service.perform_dh_key_exchange(
                alice_keys.private_key,
                bob_keys.public_key
            )
        
        assert "parameters don't match" in str(exc_info.value)
    
    def test_dh_parameter_generation(self, crypto_service):
        """Test Diffie-Hellman parameter generation"""
        # Test parameter generation for different key sizes
        for key_size in [1024, 2048]:
            params = crypto_service._generate_dh_parameters(key_size)
            
            assert 'p' in params
            assert 'g' in params
            assert params['g'] == 2  # Standard generator
            assert params['p'].bit_length() >= key_size
    
    @pytest.mark.asyncio
    async def test_asymmetric_encryption_without_key(self, crypto_service):
        """Test asymmetric encryption without providing a key"""
        encrypt_request = EncryptionRequest(
            data=base64.b64encode(b"test").decode('utf-8'),
            algorithm=AsymmetricAlgorithm.RSA,
            key_size=2048
            # No key provided
        )
        
        with pytest.raises(InvalidKeyError) as exc_info:
            await crypto_service.encrypt_data(encrypt_request)
        
        assert "Public key required for asymmetric encryption" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_logging_asymmetric_operations(self, crypto_service):
        """Test that asymmetric operations are logged"""
        with patch.object(crypto_service.logger, 'log_crypto_operation') as mock_log:
            # Test RSA key generation logging
            request = KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.RSA,
                key_size=2048
            )
            
            await crypto_service.generate_key(request)
            
            # Verify logging was called
            mock_log.assert_called_once()
            call_args = mock_log.call_args[1]
            assert call_args['operation'] == 'key_generation'
            assert call_args['algorithm'] == 'RSA'
            assert call_args['success'] is True
    
    @pytest.mark.asyncio
    async def test_logging_dh_key_exchange(self, crypto_service):
        """Test that DH key exchange is logged"""
        with patch.object(crypto_service.logger, 'log_crypto_operation') as mock_log:
            # Generate key pairs
            keygen_request = KeyGenerationRequest(
                algorithm=AsymmetricAlgorithm.DIFFIE_HELLMAN,
                key_size=2048
            )
            
            alice_keys = await crypto_service.generate_key(keygen_request)
            bob_keys = await crypto_service.generate_key(keygen_request)
            
            # Clear previous calls
            mock_log.reset_mock()
            
            # Perform key exchange
            await crypto_service.perform_dh_key_exchange(
                alice_keys.private_key,
                bob_keys.public_key
            )
            
            # Verify key exchange was logged
            mock_log.assert_called_once()
            call_args = mock_log.call_args[1]
            assert call_args['operation'] == 'dh_key_exchange'
            assert call_args['algorithm'] == 'Diffie-Hellman'
            assert call_args['success'] is True