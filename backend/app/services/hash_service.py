"""
Hash function service for CryptoGuard Pro
Implements various cryptographic hash functions including secure and legacy algorithms
"""

import base64
import hashlib
import secrets
import time
from datetime import datetime
from typing import Optional, Dict, Any, AsyncIterator
import asyncio

from Crypto.Hash import SHA256, SHA512, BLAKE2b, MD5
from Crypto.Protocol.KDF import PBKDF2
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, HashingError

from ..core.logging import SecurityLogger
from ..models.crypto import HashRequest, HashResult, HashAlgorithm

security_logger = SecurityLogger(__name__)


class HashServiceError(Exception):
    """Base exception for hash service errors"""
    pass


class InvalidHashAlgorithmError(HashServiceError):
    """Raised when an unsupported hash algorithm is requested"""
    pass


class HashingError(HashServiceError):
    """Raised when hashing operation fails"""
    pass


class HashService:
    """
    Hash function service providing various cryptographic hash algorithms
    """
    
    def __init__(self):
        self.logger = security_logger
        
        # Supported hash algorithms
        self.hash_algorithms = {
            HashAlgorithm.SHA256: self._sha256_hash,
            HashAlgorithm.SHA512: self._sha512_hash,
            HashAlgorithm.MD5: self._md5_hash,
            HashAlgorithm.BLAKE2B: self._blake2b_hash,
            HashAlgorithm.ARGON2: self._argon2_hash,
        }
        
        # Algorithm security warnings
        self.security_warnings = {
            HashAlgorithm.MD5: "MD5 is cryptographically broken and should not be used for security purposes. Use SHA-256 or better.",
        }
        
        # Argon2 hasher instance
        self.argon2_hasher = PasswordHasher(
            time_cost=2,      # Number of iterations
            memory_cost=65536, # Memory usage in KiB (64 MB)
            parallelism=1,    # Number of parallel threads
            hash_len=32,      # Hash output length
            salt_len=16       # Salt length
        )
    
    async def hash_data(self, request: HashRequest) -> HashResult:
        """
        Hash data using the specified algorithm
        
        Args:
            request: Hash request containing data, algorithm, and optional salt
            
        Returns:
            HashResult with hash value and metadata
            
        Raises:
            InvalidHashAlgorithmError: If algorithm is not supported
            HashingError: If hashing fails
        """
        try:
            # Decode input data
            data = base64.b64decode(request.data)
            
            # Decode salt if provided
            salt = None
            if request.salt:
                salt = base64.b64decode(request.salt)
            
            # Validate algorithm
            if request.algorithm not in self.hash_algorithms:
                raise InvalidHashAlgorithmError(f"Unsupported hash algorithm: {request.algorithm}")
            
            # Perform hashing
            hash_func = self.hash_algorithms[request.algorithm]
            hash_value, used_salt = hash_func(data, salt)
            
            # Get security warning if applicable
            warning = self.security_warnings.get(request.algorithm)
            
            # Create result
            result = HashResult(
                hash_value=hash_value,
                algorithm=request.algorithm.value,
                salt=base64.b64encode(used_salt).decode('utf-8') if used_salt else None,
                timestamp=datetime.utcnow(),
                warning=warning
            )
            
            # Log successful hashing
            self.logger.log_crypto_operation(
                operation="hash",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "data_size": len(data),
                    "has_salt": salt is not None,
                    "has_warning": warning is not None
                }
            )
            
            return result
            
        except Exception as e:
            # Log failed hashing
            self.logger.log_crypto_operation(
                operation="hash",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, HashServiceError):
                raise
            else:
                raise HashingError(f"Hashing failed: {str(e)}")
    
    async def hash_stream(
        self, 
        data_stream: AsyncIterator[bytes], 
        algorithm: HashAlgorithm,
        chunk_size: int = 8192
    ) -> HashResult:
        """
        Hash streaming data for large files
        
        Args:
            data_stream: Async iterator of data chunks
            algorithm: Hash algorithm to use
            chunk_size: Size of chunks to process at once
            
        Returns:
            HashResult with hash value
        """
        try:
            if algorithm not in self.hash_algorithms:
                raise InvalidHashAlgorithmError(f"Unsupported hash algorithm: {algorithm}")
            
            # Initialize hasher based on algorithm
            if algorithm == HashAlgorithm.SHA256:
                hasher = hashlib.sha256()
            elif algorithm == HashAlgorithm.SHA512:
                hasher = hashlib.sha512()
            elif algorithm == HashAlgorithm.BLAKE2B:
                hasher = hashlib.blake2b()
            elif algorithm == HashAlgorithm.MD5:
                hasher = hashlib.md5()
            else:
                raise InvalidHashAlgorithmError(f"Streaming not supported for algorithm: {algorithm}")
            
            total_size = 0
            
            # Process data stream
            async for chunk in data_stream:
                hasher.update(chunk)
                total_size += len(chunk)
                
                # Yield control periodically for large files
                if total_size % (chunk_size * 100) == 0:
                    await asyncio.sleep(0)
            
            # Get final hash
            hash_value = hasher.hexdigest()
            
            # Get security warning if applicable
            warning = self.security_warnings.get(algorithm)
            
            # Create result
            result = HashResult(
                hash_value=hash_value,
                algorithm=algorithm.value,
                salt=None,  # Streaming doesn't use salt
                timestamp=datetime.utcnow(),
                warning=warning
            )
            
            # Log successful streaming hash
            self.logger.log_crypto_operation(
                operation="hash_stream",
                algorithm=algorithm.value,
                success=True,
                metadata={
                    "total_size": total_size,
                    "has_warning": warning is not None
                }
            )
            
            return result
            
        except Exception as e:
            # Log failed streaming hash
            self.logger.log_crypto_operation(
                operation="hash_stream",
                algorithm=algorithm.value if algorithm else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, HashServiceError):
                raise
            else:
                raise HashingError(f"Streaming hash failed: {str(e)}")
    
    async def verify_argon2_password(self, password: str, hash_value: str) -> bool:
        """
        Verify a password against an Argon2 hash
        
        Args:
            password: Plain text password to verify
            hash_value: Argon2 hash to verify against
            
        Returns:
            True if password matches, False otherwise
        """
        try:
            self.argon2_hasher.verify(hash_value, password)
            
            # Log successful verification
            self.logger.log_crypto_operation(
                operation="argon2_verify",
                algorithm="Argon2",
                success=True,
                metadata={"result": "match"}
            )
            
            return True
            
        except VerifyMismatchError:
            # Log failed verification (password mismatch)
            self.logger.log_crypto_operation(
                operation="argon2_verify",
                algorithm="Argon2",
                success=True,  # Operation succeeded, password just didn't match
                metadata={"result": "mismatch"}
            )
            
            return False
            
        except Exception as e:
            # Log error in verification
            self.logger.log_crypto_operation(
                operation="argon2_verify",
                algorithm="Argon2",
                success=False,
                metadata={"error": str(e)}
            )
            
            raise HashingError(f"Argon2 verification failed: {str(e)}")
    
    def _sha256_hash(self, data: bytes, salt: Optional[bytes] = None) -> tuple[str, Optional[bytes]]:
        """Hash data using SHA-256"""
        if salt:
            # Use PBKDF2 with salt for key derivation
            hash_value = PBKDF2(data, salt, 32, count=100000, hmac_hash_module=SHA256)
            return hash_value.hex(), salt
        else:
            # Direct SHA-256 hash
            hasher = SHA256.new()
            hasher.update(data)
            return hasher.hexdigest(), None
    
    def _sha512_hash(self, data: bytes, salt: Optional[bytes] = None) -> tuple[str, Optional[bytes]]:
        """Hash data using SHA-512"""
        if salt:
            # Use PBKDF2 with salt for key derivation
            hash_value = PBKDF2(data, salt, 64, count=100000, hmac_hash_module=SHA512)
            return hash_value.hex(), salt
        else:
            # Direct SHA-512 hash
            hasher = SHA512.new()
            hasher.update(data)
            return hasher.hexdigest(), None
    
    def _md5_hash(self, data: bytes, salt: Optional[bytes] = None) -> tuple[str, Optional[bytes]]:
        """Hash data using MD5 (legacy, with security warning)"""
        hasher = MD5.new()
        
        if salt:
            hasher.update(salt)
        
        hasher.update(data)
        return hasher.hexdigest(), salt
    
    def _blake2b_hash(self, data: bytes, salt: Optional[bytes] = None) -> tuple[str, Optional[bytes]]:
        """Hash data using BLAKE2b"""
        if salt:
            # BLAKE2b with salt (person parameter)
            hasher = BLAKE2b.new(digest_bits=512, person=salt)
        else:
            hasher = BLAKE2b.new(digest_bits=512)
        
        hasher.update(data)
        return hasher.hexdigest(), salt
    
    def _argon2_hash(self, data: bytes, salt: Optional[bytes] = None) -> tuple[str, Optional[bytes]]:
        """Hash data using Argon2 (password hashing)"""
        try:
            # Convert bytes to string for Argon2
            password = data.decode('utf-8')
            
            if salt:
                # Use provided salt (convert to base64 string for Argon2)
                salt_str = base64.b64encode(salt).decode('utf-8')[:16]  # Argon2 salt length limit
                hash_value = self.argon2_hasher.hash(password, salt=salt_str.encode())
            else:
                # Let Argon2 generate its own salt
                hash_value = self.argon2_hasher.hash(password)
                salt = None  # Argon2 includes salt in the hash string
            
            return hash_value, salt
            
        except UnicodeDecodeError:
            raise HashingError("Argon2 requires UTF-8 encoded text data")
        except HashingError as e:
            raise HashingError(f"Argon2 hashing failed: {str(e)}")
    
    def get_algorithm_info(self) -> Dict[str, Any]:
        """
        Get information about supported hash algorithms
        
        Returns:
            Dictionary with algorithm information and recommendations
        """
        return {
            "algorithms": {
                "SHA-256": {
                    "name": "Secure Hash Algorithm 256-bit",
                    "output_size": 256,
                    "security_level": "high",
                    "recommended": True,
                    "use_cases": ["Data integrity", "Digital signatures", "General hashing"],
                    "performance": "fast",
                    "notes": "Part of SHA-2 family, widely supported and secure"
                },
                "SHA-512": {
                    "name": "Secure Hash Algorithm 512-bit",
                    "output_size": 512,
                    "security_level": "high",
                    "recommended": True,
                    "use_cases": ["High-security applications", "Large data integrity"],
                    "performance": "fast",
                    "notes": "Provides higher security margin than SHA-256"
                },
                "BLAKE2b": {
                    "name": "BLAKE2b Cryptographic Hash",
                    "output_size": 512,
                    "security_level": "high",
                    "recommended": True,
                    "use_cases": ["High-performance hashing", "Modern applications"],
                    "performance": "very fast",
                    "notes": "Faster than SHA-2 with similar security properties"
                },
                "Argon2": {
                    "name": "Argon2 Password Hashing",
                    "output_size": "variable",
                    "security_level": "high",
                    "recommended": True,
                    "use_cases": ["Password hashing", "Key derivation"],
                    "performance": "slow (by design)",
                    "notes": "Winner of Password Hashing Competition, resistant to GPU attacks"
                },
                "MD5": {
                    "name": "Message Digest 5",
                    "output_size": 128,
                    "security_level": "low",
                    "recommended": False,
                    "deprecated": True,
                    "use_cases": ["Legacy compatibility", "Non-security checksums"],
                    "performance": "fast",
                    "notes": "Cryptographically broken, vulnerable to collision attacks"
                }
            },
            "recommendations": {
                "general_purpose": ["SHA-256", "BLAKE2b"],
                "high_security": ["SHA-512", "BLAKE2b"],
                "password_hashing": ["Argon2"],
                "legacy_compatibility": ["MD5"],
                "performance_critical": ["BLAKE2b", "SHA-256"]
            },
            "security_notes": {
                "SHA-256": "Secure for all current applications",
                "SHA-512": "Provides additional security margin",
                "BLAKE2b": "Modern alternative to SHA-2 with better performance",
                "Argon2": "Specifically designed for password hashing with memory hardness",
                "MD5": "DO NOT USE for security purposes - vulnerable to collision attacks"
            }
        }