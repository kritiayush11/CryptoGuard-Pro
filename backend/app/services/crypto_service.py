"""
Cryptographic service for CryptoGuard Pro
Implements symmetric and asymmetric encryption, hashing, and key management
"""

import asyncio
import base64
import json
import secrets
import uuid
from datetime import datetime
from typing import AsyncIterator, Dict, Optional, Tuple, Union

from Crypto.Cipher import AES, ChaCha20_Poly1305, DES, DES3, PKCS1_OAEP
from Crypto.PublicKey import RSA, ECC, DSA
from Crypto.Random import get_random_bytes
from Crypto.Util.Padding import pad, unpad
from Crypto.Hash import SHA256
from Crypto.Signature import DSS, pss
from Crypto.Protocol.KDF import PBKDF2
from Crypto.Util.number import getPrime, inverse, GCD
import hashlib

from ..core.logging import SecurityLogger
from ..models.crypto import (
    EncryptionRequest, EncryptionResult, DecryptionRequest,
    KeyGenerationRequest, KeyPair, SymmetricAlgorithm, AsymmetricAlgorithm
)

security_logger = SecurityLogger(__name__)


class CryptoServiceError(Exception):
    """Base exception for crypto service errors"""
    pass


class InvalidAlgorithmError(CryptoServiceError):
    """Raised when an unsupported algorithm is requested"""
    pass


class InvalidKeyError(CryptoServiceError):
    """Raised when an invalid key is provided"""
    pass


class EncryptionError(CryptoServiceError):
    """Raised when encryption fails"""
    pass


class DecryptionError(CryptoServiceError):
    """Raised when decryption fails"""
    pass


class CryptoService:
    """
    Cryptographic service providing encryption, decryption, and key management
    """
    
    def __init__(self):
        self.logger = security_logger
        
        # Supported symmetric algorithms
        self.symmetric_algorithms = {
            SymmetricAlgorithm.AES_GCM: self._aes_gcm_encrypt,
            SymmetricAlgorithm.AES_EAX: self._aes_eax_encrypt,
            SymmetricAlgorithm.CHACHA20_POLY1305: self._chacha20_encrypt,
            SymmetricAlgorithm.DES: self._des_encrypt,
            SymmetricAlgorithm.TRIPLE_DES: self._3des_encrypt,
        }
        
        self.symmetric_decrypt_algorithms = {
            SymmetricAlgorithm.AES_GCM: self._aes_gcm_decrypt,
            SymmetricAlgorithm.AES_EAX: self._aes_eax_decrypt,
            SymmetricAlgorithm.CHACHA20_POLY1305: self._chacha20_decrypt,
            SymmetricAlgorithm.DES: self._des_decrypt,
            SymmetricAlgorithm.TRIPLE_DES: self._3des_decrypt,
        }
        
        # Supported asymmetric algorithms
        self.asymmetric_algorithms = {
            AsymmetricAlgorithm.RSA: self._rsa_encrypt,
            AsymmetricAlgorithm.ECC: self._ecc_encrypt,
        }
        
        self.asymmetric_decrypt_algorithms = {
            AsymmetricAlgorithm.RSA: self._rsa_decrypt,
            AsymmetricAlgorithm.ECC: self._ecc_decrypt,
        }
    
    async def encrypt_data(
        self,
        request: EncryptionRequest
    ) -> EncryptionResult:
        """
        Encrypt data using the specified algorithm
        
        Args:
            request: Encryption request containing data, algorithm, and parameters
            
        Returns:
            EncryptionResult with encrypted data and metadata
            
        Raises:
            InvalidAlgorithmError: If algorithm is not supported
            EncryptionError: If encryption fails
        """
        try:
            # Decode input data
            data = base64.b64decode(request.data)
            
            # Generate or decode key
            if request.key:
                key = base64.b64decode(request.key)
            else:
                key = self._generate_symmetric_key(request.algorithm, request.key_size or 256)
            
            # Check if it's symmetric or asymmetric algorithm
            if request.algorithm in self.symmetric_algorithms:
                # Perform symmetric encryption
                encrypt_func = self.symmetric_algorithms[request.algorithm]
                encrypted_data, nonce, tag = encrypt_func(data, key)
            elif request.algorithm in self.asymmetric_algorithms:
                # For asymmetric encryption, key should be public key
                if not request.key:
                    raise InvalidKeyError("Public key required for asymmetric encryption")
                
                # Perform asymmetric encryption
                encrypt_func = self.asymmetric_algorithms[request.algorithm]
                encrypted_data, nonce, tag = encrypt_func(data, key)
            else:
                raise InvalidAlgorithmError(f"Unsupported algorithm: {request.algorithm}")
            
            # Create result
            result = EncryptionResult(
                encrypted_data=base64.b64encode(encrypted_data).decode('utf-8'),
                nonce=base64.b64encode(nonce).decode('utf-8') if nonce else None,
                tag=base64.b64encode(tag).decode('utf-8') if tag else None,
                algorithm=request.algorithm.value,
                key_id=str(uuid.uuid4()),
                key_size=len(key) * 8,
                timestamp=datetime.utcnow()
            )
            
            # Log successful encryption
            self.logger.log_crypto_operation(
                operation="encrypt",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "key_size": len(key) * 8,
                    "data_size": len(data),
                    "mode": request.mode
                }
            )
            
            return result
            
        except Exception as e:
            # Log failed encryption
            self.logger.log_crypto_operation(
                operation="encrypt",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, CryptoServiceError):
                raise
            else:
                raise EncryptionError(f"Encryption failed: {str(e)}")
    
    async def decrypt_data(
        self,
        request: DecryptionRequest
    ) -> bytes:
        """
        Decrypt data using the specified algorithm
        
        Args:
            request: Decryption request containing encrypted data, algorithm, and parameters
            
        Returns:
            Decrypted data as bytes
            
        Raises:
            InvalidAlgorithmError: If algorithm is not supported
            DecryptionError: If decryption fails
        """
        try:
            # Decode input data
            encrypted_data = base64.b64decode(request.encrypted_data)
            key = base64.b64decode(request.key)
            nonce = base64.b64decode(request.nonce) if request.nonce else None
            tag = base64.b64decode(request.tag) if request.tag else None
            
            # Check if it's symmetric or asymmetric algorithm
            if request.algorithm in self.symmetric_decrypt_algorithms:
                # Perform symmetric decryption
                decrypt_func = self.symmetric_decrypt_algorithms[request.algorithm]
                decrypted_data = decrypt_func(encrypted_data, key, nonce, tag)
            elif request.algorithm in self.asymmetric_decrypt_algorithms:
                # For asymmetric decryption, key should be private key
                decrypt_func = self.asymmetric_decrypt_algorithms[request.algorithm]
                decrypted_data = decrypt_func(encrypted_data, key, nonce, tag)
            else:
                raise InvalidAlgorithmError(f"Unsupported algorithm: {request.algorithm}")
            
            # Log successful decryption
            self.logger.log_crypto_operation(
                operation="decrypt",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "key_size": len(key) * 8,
                    "data_size": len(encrypted_data),
                    "mode": request.mode
                }
            )
            
            return decrypted_data
            
        except Exception as e:
            # Log failed decryption
            self.logger.log_crypto_operation(
                operation="decrypt",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, CryptoServiceError):
                raise
            else:
                raise DecryptionError(f"Decryption failed: {str(e)}")
    
    async def generate_key(
        self,
        request: KeyGenerationRequest
    ) -> KeyPair:
        """
        Generate a cryptographic key
        
        Args:
            request: Key generation request
            
        Returns:
            KeyPair containing the generated key(s)
        """
        try:
            key_id = str(uuid.uuid4())
            
            if request.algorithm in [SymmetricAlgorithm.AES_GCM, SymmetricAlgorithm.AES_EAX, 
                                   SymmetricAlgorithm.CHACHA20_POLY1305, SymmetricAlgorithm.DES, 
                                   SymmetricAlgorithm.TRIPLE_DES]:
                # Generate symmetric key
                key = self._generate_symmetric_key(request.algorithm, request.key_size)
                
                key_pair = KeyPair(
                    key_id=key_id,
                    algorithm=request.algorithm.value,
                    key_size=request.key_size,
                    symmetric_key=base64.b64encode(key).decode('utf-8'),
                    created_at=datetime.utcnow()
                )
            elif request.algorithm in [AsymmetricAlgorithm.RSA, AsymmetricAlgorithm.ECC, AsymmetricAlgorithm.DIFFIE_HELLMAN]:
                # Generate asymmetric key pair
                public_key, private_key = self._generate_asymmetric_key_pair(request.algorithm, request.key_size)
                
                key_pair = KeyPair(
                    key_id=key_id,
                    algorithm=request.algorithm.value,
                    key_size=request.key_size,
                    public_key=public_key,
                    private_key=private_key,
                    created_at=datetime.utcnow()
                )
            else:
                raise InvalidAlgorithmError(f"Key generation not supported for algorithm: {request.algorithm}")
            
            # Log key generation
            self.logger.log_crypto_operation(
                operation="key_generation",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "key_size": request.key_size,
                    "key_id": key_id
                }
            )
            
            return key_pair
            
        except Exception as e:
            # Log failed key generation
            self.logger.log_crypto_operation(
                operation="key_generation",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, CryptoServiceError):
                raise
            else:
                raise CryptoServiceError(f"Key generation failed: {str(e)}")
    
    def _generate_symmetric_key(self, algorithm: SymmetricAlgorithm, key_size: int) -> bytes:
        """Generate a symmetric key for the specified algorithm"""
        if algorithm in [SymmetricAlgorithm.AES_GCM, SymmetricAlgorithm.AES_EAX]:
            if key_size not in [128, 192, 256]:
                raise InvalidKeyError("AES key size must be 128, 192, or 256 bits")
            return get_random_bytes(key_size // 8)
        
        elif algorithm == SymmetricAlgorithm.CHACHA20_POLY1305:
            if key_size != 256:
                raise InvalidKeyError("ChaCha20 key size must be 256 bits")
            return get_random_bytes(32)
        
        elif algorithm == SymmetricAlgorithm.DES:
            if key_size != 56:
                raise InvalidKeyError("DES key size must be 56 bits")
            return get_random_bytes(8)
        
        elif algorithm == SymmetricAlgorithm.TRIPLE_DES:
            if key_size not in [112, 168]:
                raise InvalidKeyError("3DES key size must be 112 or 168 bits")
            return get_random_bytes(24 if key_size == 168 else 16)
        
        else:
            raise InvalidAlgorithmError(f"Unsupported algorithm for key generation: {algorithm}")
    
    def _generate_asymmetric_key_pair(self, algorithm: AsymmetricAlgorithm, key_size: int) -> Tuple[str, str]:
        """Generate an asymmetric key pair for the specified algorithm"""
        if algorithm == AsymmetricAlgorithm.RSA:
            if key_size not in [1024, 2048, 4096]:
                raise InvalidKeyError("RSA key size must be 1024, 2048, or 4096 bits")
            
            # Generate RSA key pair
            key = RSA.generate(key_size)
            
            # Export keys in PEM format
            private_key_pem = key.export_key('PEM').decode('utf-8')
            public_key_pem = key.publickey().export_key('PEM').decode('utf-8')
            
            return (
                base64.b64encode(public_key_pem.encode()).decode('utf-8'),
                base64.b64encode(private_key_pem.encode()).decode('utf-8')
            )
        
        elif algorithm == AsymmetricAlgorithm.ECC:
            if key_size not in [256, 384, 521]:
                raise InvalidKeyError("ECC key size must be 256, 384, or 521 bits")
            
            # Map key sizes to curve names
            curve_map = {
                256: 'P-256',
                384: 'P-384', 
                521: 'P-521'
            }
            
            # Generate ECC key pair
            key = ECC.generate(curve=curve_map[key_size])
            
            # Export keys in PEM format
            private_key_pem = key.export_key(format='PEM').decode('utf-8')
            public_key_pem = key.public_key().export_key(format='PEM').decode('utf-8')
            
            return (
                base64.b64encode(public_key_pem.encode()).decode('utf-8'),
                base64.b64encode(private_key_pem.encode()).decode('utf-8')
            )
        
        elif algorithm == AsymmetricAlgorithm.DIFFIE_HELLMAN:
            if key_size not in [1024, 2048, 4096]:
                raise InvalidKeyError("Diffie-Hellman key size must be 1024, 2048, or 4096 bits")
            
            # Generate Diffie-Hellman parameters and key pair
            dh_params = self._generate_dh_parameters(key_size)
            private_key = secrets.randbelow(dh_params['p'] - 2) + 1
            public_key = pow(dh_params['g'], private_key, dh_params['p'])
            
            # Create key pair data
            public_key_data = {
                'p': dh_params['p'],
                'g': dh_params['g'],
                'public_key': public_key
            }
            
            private_key_data = {
                'p': dh_params['p'],
                'g': dh_params['g'],
                'private_key': private_key,
                'public_key': public_key
            }
            
            return (
                base64.b64encode(str(public_key_data).encode()).decode('utf-8'),
                base64.b64encode(str(private_key_data).encode()).decode('utf-8')
            )
        
        else:
            raise InvalidAlgorithmError(f"Unsupported algorithm for key pair generation: {algorithm}")
    
    def _generate_dh_parameters(self, key_size: int) -> Dict[str, int]:
        """Generate Diffie-Hellman parameters (p, g)"""
        # For simplicity, use well-known safe primes
        # In production, you might want to use RFC 3526 groups
        
        if key_size == 1024:
            # 1024-bit MODP Group (RFC 2409)
            p = int("FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1"
                   "29024E088A67CC74020BBEA63B139B22514A08798E3404DD"
                   "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245"
                   "E485B576625E7EC6F44C42E9A63A3620FFFFFFFFFFFFFFFF", 16)
            g = 2
        elif key_size == 2048:
            # 2048-bit MODP Group (RFC 3526)
            p = int("FFFFFFFFFFFFFFFFC90FDAA22168C234C4C6628B80DC1CD1"
                   "29024E088A67CC74020BBEA63B139B22514A08798E3404DD"
                   "EF9519B3CD3A431B302B0A6DF25F14374FE1356D6D51C245"
                   "E485B576625E7EC6F44C42E9A637ED6B0BFF5CB6F406B7ED"
                   "EE386BFB5A899FA5AE9F24117C4B1FE649286651ECE45B3D"
                   "C2007CB8A163BF0598DA48361C55D39A69163FA8FD24CF5F"
                   "83655D23DCA3AD961C62F356208552BB9ED529077096966D"
                   "670C354E4ABC9804F1746C08CA18217C32905E462E36CE3B"
                   "E39E772C180E86039B2783A2EC07A28FB5C55DF06F4C52C9"
                   "DE2BCBF6955817183995497CEA956AE515D2261898FA0510"
                   "15728E5A8AACAA68FFFFFFFFFFFFFFFF", 16)
            g = 2
        else:  # 4096
            # Use a larger safe prime for 4096-bit
            p = getPrime(key_size)
            g = 2
        
        return {'p': p, 'g': g}
    
    # AES-GCM Implementation
    def _aes_gcm_encrypt(self, data: bytes, key: bytes) -> Tuple[bytes, bytes, bytes]:
        """Encrypt data using AES-GCM"""
        cipher = AES.new(key, AES.MODE_GCM)
        ciphertext, tag = cipher.encrypt_and_digest(data)
        return ciphertext, cipher.nonce, tag
    
    def _aes_gcm_decrypt(self, encrypted_data: bytes, key: bytes, nonce: bytes, tag: bytes) -> bytes:
        """Decrypt data using AES-GCM"""
        cipher = AES.new(key, AES.MODE_GCM, nonce=nonce)
        return cipher.decrypt_and_verify(encrypted_data, tag)
    
    # AES-EAX Implementation
    def _aes_eax_encrypt(self, data: bytes, key: bytes) -> Tuple[bytes, bytes, bytes]:
        """Encrypt data using AES-EAX"""
        cipher = AES.new(key, AES.MODE_EAX)
        ciphertext, tag = cipher.encrypt_and_digest(data)
        return ciphertext, cipher.nonce, tag
    
    def _aes_eax_decrypt(self, encrypted_data: bytes, key: bytes, nonce: bytes, tag: bytes) -> bytes:
        """Decrypt data using AES-EAX"""
        cipher = AES.new(key, AES.MODE_EAX, nonce=nonce)
        return cipher.decrypt_and_verify(encrypted_data, tag)
    
    # ChaCha20-Poly1305 Implementation
    def _chacha20_encrypt(self, data: bytes, key: bytes) -> Tuple[bytes, bytes, bytes]:
        """Encrypt data using ChaCha20-Poly1305"""
        cipher = ChaCha20_Poly1305.new(key=key)
        ciphertext, tag = cipher.encrypt_and_digest(data)
        return ciphertext, cipher.nonce, tag
    
    def _chacha20_decrypt(self, encrypted_data: bytes, key: bytes, nonce: bytes, tag: bytes) -> bytes:
        """Decrypt data using ChaCha20-Poly1305"""
        cipher = ChaCha20_Poly1305.new(key=key, nonce=nonce)
        return cipher.decrypt_and_verify(encrypted_data, tag)
    
    # DES Implementation (Legacy - for educational purposes)
    def _des_encrypt(self, data: bytes, key: bytes) -> Tuple[bytes, bytes, None]:
        """Encrypt data using DES (legacy algorithm)"""
        # Pad data to multiple of 8 bytes
        padded_data = pad(data, DES.block_size)
        
        # Generate IV
        iv = get_random_bytes(DES.block_size)
        
        # Encrypt
        cipher = DES.new(key, DES.MODE_CBC, iv)
        ciphertext = cipher.encrypt(padded_data)
        
        return ciphertext, iv, None
    
    def _des_decrypt(self, encrypted_data: bytes, key: bytes, iv: bytes, tag: bytes) -> bytes:
        """Decrypt data using DES (legacy algorithm)"""
        cipher = DES.new(key, DES.MODE_CBC, iv)
        padded_data = cipher.decrypt(encrypted_data)
        return unpad(padded_data, DES.block_size)
    
    # 3DES Implementation (Legacy - for educational purposes)
    def _3des_encrypt(self, data: bytes, key: bytes) -> Tuple[bytes, bytes, None]:
        """Encrypt data using 3DES (legacy algorithm)"""
        # Pad data to multiple of 8 bytes
        padded_data = pad(data, DES3.block_size)
        
        # Generate IV
        iv = get_random_bytes(DES3.block_size)
        
        # Encrypt
        cipher = DES3.new(key, DES3.MODE_CBC, iv)
        ciphertext = cipher.encrypt(padded_data)
        
        return ciphertext, iv, None
    
    def _3des_decrypt(self, encrypted_data: bytes, key: bytes, iv: bytes, tag: bytes) -> bytes:
        """Decrypt data using 3DES (legacy algorithm)"""
        cipher = DES3.new(key, DES3.MODE_CBC, iv)
        padded_data = cipher.decrypt(encrypted_data)
        return unpad(padded_data, DES3.block_size)
    
    # RSA Implementation
    def _rsa_encrypt(self, data: bytes, public_key_b64: bytes) -> Tuple[bytes, None, None]:
        """Encrypt data using RSA public key"""
        try:
            # Decode and import public key
            public_key_pem = base64.b64decode(public_key_b64).decode('utf-8')
            public_key = RSA.import_key(public_key_pem)
            
            # Create cipher
            cipher = PKCS1_OAEP.new(public_key)
            
            # RSA can only encrypt data smaller than key size
            # For larger data, we'd typically use hybrid encryption
            max_data_size = (public_key.size_in_bits() // 8) - 42  # OAEP padding overhead
            
            if len(data) > max_data_size:
                raise EncryptionError(f"Data too large for RSA encryption. Max size: {max_data_size} bytes")
            
            # Encrypt data
            ciphertext = cipher.encrypt(data)
            
            return ciphertext, None, None  # RSA doesn't use nonce or tag
            
        except Exception as e:
            raise EncryptionError(f"RSA encryption failed: {str(e)}")
    
    def _rsa_decrypt(self, encrypted_data: bytes, private_key_b64: bytes, nonce: bytes, tag: bytes) -> bytes:
        """Decrypt data using RSA private key"""
        try:
            # Decode and import private key
            private_key_pem = base64.b64decode(private_key_b64).decode('utf-8')
            private_key = RSA.import_key(private_key_pem)
            
            # Create cipher
            cipher = PKCS1_OAEP.new(private_key)
            
            # Decrypt data
            plaintext = cipher.decrypt(encrypted_data)
            
            return plaintext
            
        except Exception as e:
            raise DecryptionError(f"RSA decryption failed: {str(e)}")
    
    # ECC Implementation (using ECIES-like scheme)
    def _ecc_encrypt(self, data: bytes, public_key_b64: bytes) -> Tuple[bytes, bytes, bytes]:
        """Encrypt data using ECC (ECIES-like scheme)"""
        try:
            # Decode and import public key
            public_key_pem = base64.b64decode(public_key_b64).decode('utf-8')
            public_key = ECC.import_key(public_key_pem)
            
            # Generate ephemeral key pair
            ephemeral_key = ECC.generate(curve=public_key.curve)
            
            # Perform ECDH to get shared secret
            shared_point = ephemeral_key.d * public_key.pointQ
            shared_secret = shared_point.x.to_bytes((public_key.curve.size_in_bits() + 7) // 8, 'big')
            
            # Derive encryption key using KDF
            encryption_key = PBKDF2(shared_secret, b'', 32, count=1000, hmac_hash_module=SHA256)
            
            # Encrypt data using AES-GCM
            cipher = AES.new(encryption_key, AES.MODE_GCM)
            ciphertext, tag = cipher.encrypt_and_digest(data)
            
            # Return encrypted data, ephemeral public key as nonce, and tag
            ephemeral_public_key = ephemeral_key.public_key().export_key(format='PEM')
            
            return ciphertext, ephemeral_public_key.encode(), tag
            
        except Exception as e:
            raise EncryptionError(f"ECC encryption failed: {str(e)}")
    
    def _ecc_decrypt(self, encrypted_data: bytes, private_key_b64: bytes, ephemeral_public_key: bytes, tag: bytes) -> bytes:
        """Decrypt data using ECC (ECIES-like scheme)"""
        try:
            # Decode and import private key
            private_key_pem = base64.b64decode(private_key_b64).decode('utf-8')
            private_key = ECC.import_key(private_key_pem)
            
            # Import ephemeral public key
            ephemeral_public_key_obj = ECC.import_key(ephemeral_public_key.decode())
            
            # Perform ECDH to get shared secret
            shared_point = private_key.d * ephemeral_public_key_obj.pointQ
            shared_secret = shared_point.x.to_bytes((private_key.curve.size_in_bits() + 7) // 8, 'big')
            
            # Derive decryption key using KDF
            decryption_key = PBKDF2(shared_secret, b'', 32, count=1000, hmac_hash_module=SHA256)
            
            # Decrypt data using AES-GCM
            cipher = AES.new(decryption_key, AES.MODE_GCM)
            plaintext = cipher.decrypt_and_verify(encrypted_data, tag)
            
            return plaintext
            
        except Exception as e:
            raise DecryptionError(f"ECC decryption failed: {str(e)}")
    
    # Diffie-Hellman Key Exchange
    async def perform_dh_key_exchange(self, private_key_data: str, other_public_key_data: str) -> str:
        """
        Perform Diffie-Hellman key exchange
        
        Args:
            private_key_data: Base64 encoded private key data
            other_public_key_data: Base64 encoded other party's public key data
            
        Returns:
            Base64 encoded shared secret
        """
        try:
            # Decode key data
            # SECURITY: eval() replaced with safer alternative - using json.loads instead
            private_data = json.loads(base64.b64decode(private_key_data).decode('utf-8'))
            public_data = json.loads(base64.b64decode(other_public_key_data).decode('utf-8'))
            
            # Verify parameters match
            if private_data['p'] != public_data['p'] or private_data['g'] != public_data['g']:
                raise InvalidKeyError("Diffie-Hellman parameters don't match")
            
            # Calculate shared secret
            shared_secret = pow(public_data['public_key'], private_data['private_key'], private_data['p'])
            
            # Convert to bytes and return as base64
            shared_secret_bytes = shared_secret.to_bytes((shared_secret.bit_length() + 7) // 8, 'big')
            
            # Log key exchange
            self.logger.log_crypto_operation(
                operation="dh_key_exchange",
                algorithm="Diffie-Hellman",
                success=True,
                metadata={
                    "key_size": private_data['p'].bit_length(),
                    "shared_secret_size": len(shared_secret_bytes)
                }
            )
            
            return base64.b64encode(shared_secret_bytes).decode('utf-8')
            
        except Exception as e:
            # Log failed key exchange
            self.logger.log_crypto_operation(
                operation="dh_key_exchange",
                algorithm="Diffie-Hellman",
                success=False,
                metadata={"error": str(e)}
            )
            
            raise CryptoServiceError(f"Diffie-Hellman key exchange failed: {str(e)}")
    
    # Streaming encryption methods for file processing
    async def encrypt_stream(
        self,
        data_stream: AsyncIterator[bytes],
        algorithm: SymmetricAlgorithm,
        key: bytes,
        key_size: int = 256
    ) -> EncryptionResult:
        """
        Encrypt streaming data for large files
        
        Args:
            data_stream: Async iterator of data chunks
            algorithm: Symmetric algorithm to use
            key: Encryption key
            key_size: Key size in bits
            
        Returns:
            EncryptionResult with encrypted data and metadata
        """
        try:
            if algorithm == SymmetricAlgorithm.AES_GCM:
                return await self._aes_gcm_encrypt_stream(data_stream, key)
            elif algorithm == SymmetricAlgorithm.AES_EAX:
                return await self._aes_eax_encrypt_stream(data_stream, key)
            elif algorithm == SymmetricAlgorithm.CHACHA20_POLY1305:
                return await self._chacha20_encrypt_stream(data_stream, key)
            else:
                raise InvalidAlgorithmError(f"Streaming encryption not supported for algorithm: {algorithm}")
                
        except Exception as e:
            raise EncryptionError(f"Streaming encryption failed: {str(e)}")
    
    async def _aes_gcm_encrypt_stream(self, data_stream: AsyncIterator[bytes], key: bytes) -> EncryptionResult:
        """Encrypt streaming data using AES-GCM"""
        cipher = AES.new(key, AES.MODE_GCM)
        encrypted_chunks = []
        
        async for chunk in data_stream:
            encrypted_chunk = cipher.encrypt(chunk)
            encrypted_chunks.append(encrypted_chunk)
            # Yield control for other operations
            await asyncio.sleep(0)
        
        # Finalize and get tag
        tag = cipher.digest()
        encrypted_data = b''.join(encrypted_chunks)
        
        return EncryptionResult(
            encrypted_data=encrypted_data,
            nonce=cipher.nonce,
            tag=tag,
            algorithm="AES-GCM",
            key_id=str(uuid.uuid4()),
            key_size=len(key) * 8,
            timestamp=datetime.utcnow()
        )
    
    async def _aes_eax_encrypt_stream(self, data_stream: AsyncIterator[bytes], key: bytes) -> EncryptionResult:
        """Encrypt streaming data using AES-EAX"""
        cipher = AES.new(key, AES.MODE_EAX)
        encrypted_chunks = []
        
        async for chunk in data_stream:
            encrypted_chunk = cipher.encrypt(chunk)
            encrypted_chunks.append(encrypted_chunk)
            await asyncio.sleep(0)
        
        tag = cipher.digest()
        encrypted_data = b''.join(encrypted_chunks)
        
        return EncryptionResult(
            encrypted_data=encrypted_data,
            nonce=cipher.nonce,
            tag=tag,
            algorithm="AES-EAX",
            key_id=str(uuid.uuid4()),
            key_size=len(key) * 8,
            timestamp=datetime.utcnow()
        )
    
    async def _chacha20_encrypt_stream(self, data_stream: AsyncIterator[bytes], key: bytes) -> EncryptionResult:
        """Encrypt streaming data using ChaCha20-Poly1305"""
        cipher = ChaCha20_Poly1305.new(key=key)
        encrypted_chunks = []
        
        async for chunk in data_stream:
            encrypted_chunk = cipher.encrypt(chunk)
            encrypted_chunks.append(encrypted_chunk)
            await asyncio.sleep(0)
        
        tag = cipher.digest()
        encrypted_data = b''.join(encrypted_chunks)
        
        return EncryptionResult(
            encrypted_data=encrypted_data,
            nonce=cipher.nonce,
            tag=tag,
            algorithm="ChaCha20-Poly1305",
            key_id=str(uuid.uuid4()),
            key_size=len(key) * 8,
            timestamp=datetime.utcnow()
        )