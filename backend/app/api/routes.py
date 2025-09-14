"""
API routes for CryptoGuard Pro
"""

from typing import List
from fastapi import APIRouter

from ..models.base import HealthResponse
from ..models.crypto import Algorithm, AlgorithmType, SecurityLevel, SymmetricAlgorithm, AsymmetricAlgorithm, HashAlgorithm

# Import route modules
from .crypto import router as crypto_router
from .hash import router as hash_router
from .signature import router as signature_router
from .network import router as network_router
from .files import router as files_router
from .websocket import router as websocket_router
from .tutorial import router as tutorial_router

api_router = APIRouter()


@api_router.get("/health", response_model=HealthResponse, tags=["Health"])
async def api_health():
    """
    API health check endpoint
    
    Returns the current status of the CryptoGuard Pro API.
    """
    return HealthResponse(
        status="healthy",
        service="cryptoguard-pro-api",
        version="1.0.0"
    )


@api_router.get("/algorithms", response_model=List[Algorithm], tags=["Algorithms"])
async def get_algorithms():
    """
    Get available cryptographic algorithms
    
    Returns a list of all supported cryptographic algorithms with their
    specifications, key sizes, and security levels.
    """
    algorithms = [
        # Symmetric algorithms
        Algorithm(
            id="aes-gcm",
            name="AES-GCM",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[128, 192, 256],
            description="Advanced Encryption Standard with Galois/Counter Mode - provides both confidentiality and authenticity",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="aes-eax",
            name="AES-EAX",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[128, 192, 256],
            description="Advanced Encryption Standard with EAX mode - authenticated encryption",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="chacha20-poly1305",
            name="ChaCha20-Poly1305",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[256],
            description="ChaCha20 stream cipher with Poly1305 authenticator - modern authenticated encryption",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="des",
            name="DES",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[56],
            description="Data Encryption Standard - legacy algorithm, not recommended for new applications",
            security_level=SecurityLevel.LOW,
            deprecated=True
        ),
        Algorithm(
            id="3des",
            name="3DES",
            type=AlgorithmType.SYMMETRIC,
            key_sizes=[112, 168],
            description="Triple Data Encryption Standard - legacy algorithm, being phased out",
            security_level=SecurityLevel.MEDIUM,
            deprecated=True
        ),
        
        # Asymmetric algorithms
        Algorithm(
            id="rsa",
            name="RSA",
            type=AlgorithmType.ASYMMETRIC,
            key_sizes=[1024, 2048, 4096],
            description="Rivest-Shamir-Adleman public-key cryptosystem - widely used for secure communications",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="ecc",
            name="ECC",
            type=AlgorithmType.ASYMMETRIC,
            key_sizes=[256, 384, 521],
            description="Elliptic Curve Cryptography - provides equivalent security to RSA with smaller key sizes",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="dh",
            name="Diffie-Hellman",
            type=AlgorithmType.ASYMMETRIC,
            key_sizes=[1024, 2048, 4096],
            description="Diffie-Hellman key exchange - enables secure key agreement over insecure channels",
            security_level=SecurityLevel.HIGH
        ),
        
        # Hash algorithms
        Algorithm(
            id="sha256",
            name="SHA-256",
            type=AlgorithmType.HASH,
            key_sizes=[],
            description="Secure Hash Algorithm 256-bit - part of SHA-2 family, widely used and secure",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="sha512",
            name="SHA-512",
            type=AlgorithmType.HASH,
            key_sizes=[],
            description="Secure Hash Algorithm 512-bit - part of SHA-2 family, provides higher security margin",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="md5",
            name="MD5",
            type=AlgorithmType.HASH,
            key_sizes=[],
            description="Message Digest 5 - legacy hash function, cryptographically broken, use only for non-security purposes",
            security_level=SecurityLevel.LOW,
            deprecated=True
        ),
        Algorithm(
            id="blake2b",
            name="BLAKE2b",
            type=AlgorithmType.HASH,
            key_sizes=[],
            description="BLAKE2b cryptographic hash function - faster than SHA-2 with similar security",
            security_level=SecurityLevel.HIGH
        ),
        Algorithm(
            id="argon2",
            name="Argon2",
            type=AlgorithmType.HASH,
            key_sizes=[],
            description="Argon2 password hashing function - winner of Password Hashing Competition, resistant to GPU attacks",
            security_level=SecurityLevel.HIGH
        ),
    ]
    
    return algorithms


# Import core router
from .core import router as core_router

# Include core router at root level (no prefix)
api_router.include_router(core_router, tags=["Core API"])

# Include routers with prefixes for organized access
api_router.include_router(crypto_router, prefix="/crypto", tags=["cryptography"])
api_router.include_router(hash_router, prefix="/hash", tags=["hashing"])
api_router.include_router(signature_router, prefix="/signature", tags=["signatures"])
api_router.include_router(network_router, prefix="/network", tags=["network"])
api_router.include_router(files_router, prefix="/files", tags=["files"])
api_router.include_router(websocket_router, prefix="/ws", tags=["websockets"])
api_router.include_router(tutorial_router, prefix="/tutorials", tags=["tutorials"])