"""
Cryptographic models for CryptoGuard Pro API
"""

from datetime import datetime
from enum import Enum
from typing import List, Optional, Union
from pydantic import BaseModel, Field, validator


class AlgorithmType(str, Enum):
    """Cryptographic algorithm types"""
    SYMMETRIC = "symmetric"
    ASYMMETRIC = "asymmetric"
    HASH = "hash"


class SecurityLevel(str, Enum):
    """Security strength levels"""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class SymmetricAlgorithm(str, Enum):
    """Supported symmetric encryption algorithms"""
    AES_GCM = "AES-GCM"
    AES_EAX = "AES-EAX"
    CHACHA20_POLY1305 = "ChaCha20-Poly1305"
    DES = "DES"
    TRIPLE_DES = "3DES"


class AsymmetricAlgorithm(str, Enum):
    """Supported asymmetric encryption algorithms"""
    RSA = "RSA"
    ECC = "ECC"
    DIFFIE_HELLMAN = "DH"


class HashAlgorithm(str, Enum):
    """Supported hash algorithms"""
    SHA256 = "SHA-256"
    SHA512 = "SHA-512"
    MD5 = "MD5"
    BLAKE2B = "BLAKE2b"
    ARGON2 = "Argon2"


class SignatureAlgorithm(str, Enum):
    """Supported digital signature algorithms"""
    RSA_PSS = "RSA-PSS"
    RSA_PKCS1V15 = "RSA-PKCS1v15"
    ECDSA = "ECDSA"
    DSA = "DSA"


class SignatureFormat(str, Enum):
    """Supported signature formats"""
    PEM = "PEM"
    DER = "DER"
    JWS = "JWS"


class Algorithm(BaseModel):
    """Algorithm information model"""
    id: str = Field(description="Algorithm identifier")
    name: str = Field(description="Algorithm display name")
    type: AlgorithmType = Field(description="Algorithm type")
    key_sizes: List[int] = Field(description="Supported key sizes in bits")
    description: str = Field(description="Algorithm description")
    security_level: SecurityLevel = Field(description="Security strength level")
    deprecated: bool = Field(default=False, description="Whether algorithm is deprecated")
    
    class Config:
        schema_extra = {
            "example": {
                "id": "aes-gcm",
                "name": "AES-GCM",
                "type": "symmetric",
                "key_sizes": [128, 192, 256],
                "description": "Advanced Encryption Standard with Galois/Counter Mode",
                "security_level": "high",
                "deprecated": False
            }
        }


class EncryptionRequest(BaseModel):
    """Encryption request model"""
    data: str = Field(description="Data to encrypt (base64 encoded for binary data)")
    algorithm: Union[SymmetricAlgorithm, AsymmetricAlgorithm] = Field(description="Encryption algorithm")
    key_size: Optional[int] = Field(None, description="Key size in bits (if generating new key)")
    key: Optional[str] = Field(None, description="Encryption key (base64 encoded)")
    mode: Optional[str] = Field("GCM", description="Encryption mode")
    
    @validator('data')
    def validate_data_size(cls, v):
        """Validate data size"""
        if len(v.encode()) > 10 * 1024 * 1024:  # 10MB limit
            raise ValueError('Data size exceeds 10MB limit')
        return v
    
    @validator('key_size')
    def validate_key_size(cls, v, values):
        """Validate key size for algorithm"""
        if v is not None:
            algorithm = values.get('algorithm')
            if algorithm in [SymmetricAlgorithm.AES_GCM, SymmetricAlgorithm.AES_EAX]:
                if v not in [128, 192, 256]:
                    raise ValueError('AES key size must be 128, 192, or 256 bits')
            elif algorithm == AsymmetricAlgorithm.RSA:
                if v not in [1024, 2048, 4096]:
                    raise ValueError('RSA key size must be 1024, 2048, or 4096 bits')
        return v
    
    class Config:
        schema_extra = {
            "example": {
                "data": "SGVsbG8gV29ybGQ=",  # "Hello World" in base64
                "algorithm": "AES-GCM",
                "key_size": 256,
                "mode": "GCM"
            }
        }


class EncryptionResult(BaseModel):
    """Encryption result model"""
    encrypted_data: str = Field(description="Encrypted data (base64 encoded)")
    nonce: Optional[str] = Field(None, description="Nonce/IV used (base64 encoded)")
    tag: Optional[str] = Field(None, description="Authentication tag (base64 encoded)")
    algorithm: str = Field(description="Algorithm used")
    key_id: Optional[str] = Field(None, description="Key identifier")
    key_size: int = Field(description="Key size in bits")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Encryption timestamp")
    
    class Config:
        schema_extra = {
            "example": {
                "encrypted_data": "YWJjZGVmZ2hpams=",
                "nonce": "MTIzNDU2Nzg5MA==",
                "tag": "dGFnZXhhbXBsZQ==",
                "algorithm": "AES-GCM",
                "key_id": "key_123",
                "key_size": 256,
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }


class DecryptionRequest(BaseModel):
    """Decryption request model"""
    encrypted_data: str = Field(description="Encrypted data (base64 encoded)")
    algorithm: Union[SymmetricAlgorithm, AsymmetricAlgorithm] = Field(description="Decryption algorithm")
    key: str = Field(description="Decryption key (base64 encoded)")
    nonce: Optional[str] = Field(None, description="Nonce/IV (base64 encoded)")
    tag: Optional[str] = Field(None, description="Authentication tag (base64 encoded)")
    mode: Optional[str] = Field("GCM", description="Decryption mode")
    
    class Config:
        schema_extra = {
            "example": {
                "encrypted_data": "YWJjZGVmZ2hpams=",
                "algorithm": "AES-GCM",
                "key": "a2V5ZXhhbXBsZQ==",
                "nonce": "MTIzNDU2Nzg5MA==",
                "tag": "dGFnZXhhbXBsZQ==",
                "mode": "GCM"
            }
        }


class HashRequest(BaseModel):
    """Hash request model"""
    data: str = Field(description="Data to hash (base64 encoded for binary data)")
    algorithm: HashAlgorithm = Field(description="Hash algorithm")
    salt: Optional[str] = Field(None, description="Salt for hash (base64 encoded)")
    
    @validator('data')
    def validate_data_size(cls, v):
        """Validate data size"""
        if len(v.encode()) > 100 * 1024 * 1024:  # 100MB limit for hashing
            raise ValueError('Data size exceeds 100MB limit')
        return v
    
    class Config:
        schema_extra = {
            "example": {
                "data": "SGVsbG8gV29ybGQ=",
                "algorithm": "SHA-256",
                "salt": "c2FsdGV4YW1wbGU="
            }
        }


class HashResult(BaseModel):
    """Hash result model"""
    hash_value: str = Field(description="Hash value (hexadecimal)")
    algorithm: str = Field(description="Hash algorithm used")
    salt: Optional[str] = Field(None, description="Salt used (base64 encoded)")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Hash timestamp")
    warning: Optional[str] = Field(None, description="Security warning if applicable")
    
    class Config:
        schema_extra = {
            "example": {
                "hash_value": "a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3",
                "algorithm": "SHA-256",
                "salt": "c2FsdGV4YW1wbGU=",
                "timestamp": "2024-01-15T10:30:00Z",
                "warning": None
            }
        }


class KeyGenerationRequest(BaseModel):
    """Key generation request model"""
    algorithm: Union[SymmetricAlgorithm, AsymmetricAlgorithm] = Field(description="Algorithm for key generation")
    key_size: int = Field(description="Key size in bits")
    password: Optional[str] = Field(None, description="Password for key derivation")
    
    @validator('key_size')
    def validate_key_size(cls, v, values):
        """Validate key size for algorithm"""
        algorithm = values.get('algorithm')
        if algorithm in [SymmetricAlgorithm.AES_GCM, SymmetricAlgorithm.AES_EAX]:
            if v not in [128, 192, 256]:
                raise ValueError('AES key size must be 128, 192, or 256 bits')
        elif algorithm == AsymmetricAlgorithm.RSA:
            if v not in [1024, 2048, 4096]:
                raise ValueError('RSA key size must be 1024, 2048, or 4096 bits')
        elif v > 4096:
            raise ValueError('Key size cannot exceed 4096 bits')
        return v
    
    class Config:
        schema_extra = {
            "example": {
                "algorithm": "AES-GCM",
                "key_size": 256,
                "password": None
            }
        }


class KeyPair(BaseModel):
    """Key pair model"""
    key_id: str = Field(description="Unique key identifier")
    algorithm: str = Field(description="Algorithm used")
    key_size: int = Field(description="Key size in bits")
    public_key: Optional[str] = Field(None, description="Public key (base64 encoded)")
    private_key: Optional[str] = Field(None, description="Private key (base64 encoded)")
    symmetric_key: Optional[str] = Field(None, description="Symmetric key (base64 encoded)")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Creation timestamp")
    expires_at: Optional[datetime] = Field(None, description="Expiration timestamp")
    
    class Config:
        schema_extra = {
            "example": {
                "key_id": "key_123456",
                "algorithm": "RSA",
                "key_size": 2048,
                "public_key": "LS0tLS1CRUdJTi...",
                "private_key": "LS0tLS1CRUdJTi...",
                "symmetric_key": None,
                "created_at": "2024-01-15T10:30:00Z",
                "expires_at": None
            }
        }


class SignatureRequest(BaseModel):
    """Digital signature creation request"""
    data: str = Field(description="Data to sign (base64 encoded)")
    algorithm: SignatureAlgorithm = Field(description="Signature algorithm")
    private_key: str = Field(description="Private key for signing (base64 encoded)")
    hash_algorithm: HashAlgorithm = Field(default=HashAlgorithm.SHA256, description="Hash algorithm for signature")
    format: SignatureFormat = Field(default=SignatureFormat.PEM, description="Signature output format")
    
    @validator('data')
    def validate_data_size(cls, v):
        """Validate data size"""
        if len(v.encode()) > 50 * 1024 * 1024:  # 50MB limit
            raise ValueError('Data size exceeds 50MB limit')
        return v
    
    class Config:
        schema_extra = {
            "example": {
                "data": "SGVsbG8gV29ybGQ=",
                "algorithm": "RSA-PSS",
                "private_key": "LS0tLS1CRUdJTi...",
                "hash_algorithm": "SHA-256",
                "format": "PEM"
            }
        }


class SignatureResult(BaseModel):
    """Digital signature result"""
    signature: str = Field(description="Digital signature (base64 encoded)")
    algorithm: str = Field(description="Signature algorithm used")
    hash_algorithm: str = Field(description="Hash algorithm used")
    format: str = Field(description="Signature format")
    key_id: Optional[str] = Field(None, description="Key identifier used for signing")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Signature timestamp")
    
    class Config:
        schema_extra = {
            "example": {
                "signature": "YWJjZGVmZ2hpams=",
                "algorithm": "RSA-PSS",
                "hash_algorithm": "SHA-256",
                "format": "PEM",
                "key_id": "key_123456",
                "timestamp": "2024-01-15T10:30:00Z"
            }
        }


class SignatureVerificationRequest(BaseModel):
    """Digital signature verification request"""
    data: str = Field(description="Original data that was signed (base64 encoded)")
    signature: str = Field(description="Digital signature to verify (base64 encoded)")
    algorithm: SignatureAlgorithm = Field(description="Signature algorithm")
    public_key: str = Field(description="Public key for verification (base64 encoded)")
    hash_algorithm: HashAlgorithm = Field(default=HashAlgorithm.SHA256, description="Hash algorithm used")
    format: SignatureFormat = Field(default=SignatureFormat.PEM, description="Signature format")
    
    class Config:
        schema_extra = {
            "example": {
                "data": "SGVsbG8gV29ybGQ=",
                "signature": "YWJjZGVmZ2hpams=",
                "algorithm": "RSA-PSS",
                "public_key": "LS0tLS1CRUdJTi...",
                "hash_algorithm": "SHA-256",
                "format": "PEM"
            }
        }


class SignatureVerificationResult(BaseModel):
    """Digital signature verification result"""
    valid: bool = Field(description="Whether the signature is valid")
    algorithm: str = Field(description="Signature algorithm used")
    hash_algorithm: str = Field(description="Hash algorithm used")
    format: str = Field(description="Signature format")
    timestamp: datetime = Field(default_factory=datetime.utcnow, description="Verification timestamp")
    message: str = Field(description="Verification result message")
    
    class Config:
        schema_extra = {
            "example": {
                "valid": True,
                "algorithm": "RSA-PSS",
                "hash_algorithm": "SHA-256",
                "format": "PEM",
                "timestamp": "2024-01-15T10:30:00Z",
                "message": "Signature verification successful"
            }
        }


class CertificateInfo(BaseModel):
    """Certificate information model"""
    subject: str = Field(description="Certificate subject")
    issuer: str = Field(description="Certificate issuer")
    serial_number: str = Field(description="Certificate serial number")
    valid_from: datetime = Field(description="Certificate valid from date")
    valid_to: datetime = Field(description="Certificate valid to date")
    fingerprint: str = Field(description="Certificate fingerprint")
    is_valid: bool = Field(description="Whether certificate is currently valid")
    public_key_algorithm: str = Field(description="Public key algorithm")
    key_size: int = Field(description="Public key size in bits")
    
    class Config:
        schema_extra = {
            "example": {
                "subject": "CN=example.com,O=Example Corp",
                "issuer": "CN=Example CA,O=Example Corp",
                "serial_number": "123456789",
                "valid_from": "2024-01-01T00:00:00Z",
                "valid_to": "2025-01-01T00:00:00Z",
                "fingerprint": "SHA256:abcd1234...",
                "is_valid": True,
                "public_key_algorithm": "RSA",
                "key_size": 2048
            }
        }