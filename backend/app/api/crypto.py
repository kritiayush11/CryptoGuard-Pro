"""
Cryptographic API endpoints for CryptoGuard Pro
"""

import base64
from typing import Dict, Any

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse

from ..models.crypto import (
    EncryptionRequest, EncryptionResult, DecryptionRequest,
    KeyGenerationRequest, KeyPair, AsymmetricAlgorithm
)
from ..models.base import BaseResponse
from ..services.crypto_service import (
    CryptoService, CryptoServiceError, InvalidAlgorithmError,
    InvalidKeyError, EncryptionError, DecryptionError
)

router = APIRouter()


def get_crypto_service() -> CryptoService:
    """Dependency to get crypto service instance"""
    return CryptoService()


@router.post("/encrypt", response_model=EncryptionResult, tags=["Encryption"])
async def encrypt_data(
    request: EncryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> EncryptionResult:
    """
    Encrypt data using symmetric encryption algorithms
    
    Supports the following algorithms:
    
    Symmetric:
    - AES-GCM (128/192/256-bit keys)
    - AES-EAX (128/192/256-bit keys)
    - ChaCha20-Poly1305 (256-bit keys)
    - DES (56-bit keys) - Legacy, not recommended
    - 3DES (112/168-bit keys) - Legacy, being phased out
    
    Asymmetric:
    - RSA (1024/2048/4096-bit keys) - Requires public key
    - ECC (256/384/521-bit keys) - Requires public key
    
    The input data should be base64 encoded. If no key is provided,
    a new key will be generated automatically.
    
    Returns encrypted data with nonce/IV and authentication tag where applicable.
    """
    try:
        result = await crypto_service.encrypt_data(request)
        return result
        
    except InvalidAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "AES-GCM", "AES-EAX", "ChaCha20-Poly1305", "DES", "3DES"
                ]
            }
        )
    
    except InvalidKeyError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_KEY",
                "message": str(e)
            }
        )
    
    except EncryptionError as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "ENCRYPTION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during encryption"
            }
        )


@router.post("/decrypt", tags=["Decryption"])
async def decrypt_data(
    request: DecryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> Dict[str, Any]:
    """
    Decrypt data using symmetric decryption algorithms
    
    Requires the encrypted data, algorithm, key, and any additional parameters
    (nonce/IV, authentication tag) that were used during encryption.
    
    All input data should be base64 encoded.
    
    Returns the decrypted data as base64 encoded string.
    """
    try:
        decrypted_data = await crypto_service.decrypt_data(request)
        
        return {
            "success": True,
            "decrypted_data": base64.b64encode(decrypted_data).decode('utf-8'),
            "algorithm": request.algorithm.value,
            "message": "Decryption successful"
        }
        
    except InvalidAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "AES-GCM", "AES-EAX", "ChaCha20-Poly1305", "DES", "3DES"
                ]
            }
        )
    
    except InvalidKeyError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_KEY",
                "message": str(e)
            }
        )
    
    except DecryptionError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "DECRYPTION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during decryption"
            }
        )


@router.post("/keygen", response_model=KeyPair, tags=["Key Management"])
async def generate_key(
    request: KeyGenerationRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> KeyPair:
    """
    Generate cryptographic keys
    
    Supports key generation for both symmetric and asymmetric algorithms:
    
    Symmetric:
    - AES: 128, 192, or 256-bit keys
    - ChaCha20: 256-bit keys
    - DES: 56-bit keys (legacy)
    - 3DES: 112 or 168-bit keys (legacy)
    
    Asymmetric:
    - RSA: 1024, 2048, or 4096-bit keys
    - ECC: 256, 384, or 521-bit keys
    - Diffie-Hellman: 1024, 2048, or 4096-bit keys
    
    Returns a key pair object containing the generated key(s) and metadata.
    For symmetric algorithms, only the symmetric_key field will be populated.
    For asymmetric algorithms, both public_key and private_key fields will be populated.
    """
    try:
        key_pair = await crypto_service.generate_key(request)
        return key_pair
        
    except InvalidAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "AES-GCM", "AES-EAX", "ChaCha20-Poly1305", "DES", "3DES"
                ]
            }
        )
    
    except InvalidKeyError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_KEY_SIZE",
                "message": str(e)
            }
        )
    
    except CryptoServiceError as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "KEY_GENERATION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during key generation"
            }
        )


@router.get("/algorithms/symmetric", tags=["Algorithms"])
async def get_symmetric_algorithms() -> Dict[str, Any]:
    """
    Get information about supported symmetric encryption algorithms
    
    Returns detailed information about each supported symmetric algorithm,
    including key sizes, security levels, and recommendations.
    """
    algorithms = {
        "AES-GCM": {
            "name": "Advanced Encryption Standard - Galois/Counter Mode",
            "key_sizes": [128, 192, 256],
            "security_level": "high",
            "authenticated": True,
            "recommended": True,
            "description": "Modern authenticated encryption providing both confidentiality and authenticity",
            "use_cases": ["File encryption", "Secure communications", "Data at rest"]
        },
        "AES-EAX": {
            "name": "Advanced Encryption Standard - EAX Mode",
            "key_sizes": [128, 192, 256],
            "security_level": "high",
            "authenticated": True,
            "recommended": True,
            "description": "Authenticated encryption mode with associated data support",
            "use_cases": ["Secure messaging", "Protocol encryption", "Database encryption"]
        },
        "ChaCha20-Poly1305": {
            "name": "ChaCha20 with Poly1305 Authentication",
            "key_sizes": [256],
            "security_level": "high",
            "authenticated": True,
            "recommended": True,
            "description": "Modern stream cipher with polynomial authenticator, faster than AES on some platforms",
            "use_cases": ["Mobile applications", "IoT devices", "High-performance encryption"]
        },
        "DES": {
            "name": "Data Encryption Standard",
            "key_sizes": [56],
            "security_level": "low",
            "authenticated": False,
            "recommended": False,
            "deprecated": True,
            "description": "Legacy encryption standard, cryptographically broken, use only for educational purposes",
            "use_cases": ["Educational demonstrations", "Legacy system compatibility"]
        },
        "3DES": {
            "name": "Triple Data Encryption Standard",
            "key_sizes": [112, 168],
            "security_level": "medium",
            "authenticated": False,
            "recommended": False,
            "deprecated": True,
            "description": "Triple application of DES, being phased out in favor of AES",
            "use_cases": ["Legacy systems", "Transitional implementations"]
        }
    }
    
    return {
        "algorithms": algorithms,
        "recommendations": {
            "preferred": ["AES-GCM", "ChaCha20-Poly1305"],
            "acceptable": ["AES-EAX"],
            "deprecated": ["DES", "3DES"],
            "default_key_size": 256
        }
    }


@router.post("/dh/exchange", tags=["Key Exchange"])
async def diffie_hellman_key_exchange(
    request: Dict[str, str],
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> Dict[str, Any]:
    """
    Perform Diffie-Hellman key exchange
    
    Requires:
    - private_key_data: Base64 encoded private key data from DH key generation
    - other_public_key_data: Base64 encoded public key data from other party
    
    Returns the shared secret that can be used for symmetric encryption.
    
    Example workflow:
    1. Both parties generate DH key pairs using /keygen with algorithm="DH"
    2. Parties exchange public keys
    3. Each party calls this endpoint with their private key and other's public key
    4. Both parties get the same shared secret
    """
    try:
        if "private_key_data" not in request or "other_public_key_data" not in request:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "MISSING_PARAMETERS",
                    "message": "Both private_key_data and other_public_key_data are required"
                }
            )
        
        shared_secret = await crypto_service.perform_dh_key_exchange(
            request["private_key_data"],
            request["other_public_key_data"]
        )
        
        return {
            "success": True,
            "shared_secret": shared_secret,
            "message": "Diffie-Hellman key exchange completed successfully",
            "note": "Use this shared secret as a key for symmetric encryption"
        }
        
    except InvalidKeyError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_KEY",
                "message": str(e)
            }
        )
    
    except CryptoServiceError as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "KEY_EXCHANGE_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during key exchange"
            }
        )


@router.get("/algorithms/asymmetric", tags=["Algorithms"])
async def get_asymmetric_algorithms() -> Dict[str, Any]:
    """
    Get information about supported asymmetric encryption algorithms
    
    Returns detailed information about each supported asymmetric algorithm,
    including key sizes, security levels, and use cases.
    """
    algorithms = {
        "RSA": {
            "name": "Rivest-Shamir-Adleman",
            "key_sizes": [1024, 2048, 4096],
            "security_level": "high",
            "recommended": True,
            "description": "Widely used public-key cryptosystem for secure communications and digital signatures",
            "use_cases": ["Secure communications", "Digital signatures", "Key exchange"],
            "notes": "Larger key sizes provide better security but slower performance"
        },
        "ECC": {
            "name": "Elliptic Curve Cryptography",
            "key_sizes": [256, 384, 521],
            "security_level": "high",
            "recommended": True,
            "description": "Provides equivalent security to RSA with smaller key sizes and better performance",
            "use_cases": ["Mobile applications", "IoT devices", "High-performance encryption"],
            "notes": "256-bit ECC provides security equivalent to 3072-bit RSA"
        },
        "DH": {
            "name": "Diffie-Hellman Key Exchange",
            "key_sizes": [1024, 2048, 4096],
            "security_level": "high",
            "recommended": True,
            "description": "Enables secure key agreement over insecure channels",
            "use_cases": ["Key establishment", "Secure communications", "Protocol design"],
            "notes": "Used for key exchange, not direct encryption/decryption"
        }
    }
    
    return {
        "algorithms": algorithms,
        "recommendations": {
            "preferred": ["ECC", "RSA"],
            "key_exchange": ["DH"],
            "default_key_sizes": {
                "RSA": 2048,
                "ECC": 256,
                "DH": 2048
            }
        },
        "security_notes": {
            "RSA": "Use at least 2048-bit keys. 1024-bit keys are deprecated.",
            "ECC": "Provides better performance than RSA with equivalent security.",
            "DH": "Always verify the authenticity of exchanged public keys."
        }
    }


@router.get("/algorithms/comparison", tags=["Algorithms"])
async def get_algorithm_comparison() -> Dict[str, Any]:
    """
    Get a comparison of all supported cryptographic algorithms
    
    Returns a comprehensive comparison including performance characteristics,
    security levels, and recommendations for different use cases.
    """
    return {
        "symmetric_vs_asymmetric": {
            "symmetric": {
                "speed": "Fast",
                "key_management": "Shared secret required",
                "use_case": "Bulk data encryption",
                "examples": ["AES-GCM", "ChaCha20-Poly1305"]
            },
            "asymmetric": {
                "speed": "Slow",
                "key_management": "Public/private key pairs",
                "use_case": "Key exchange, digital signatures, small data",
                "examples": ["RSA", "ECC"]
            }
        },
        "security_levels": {
            "high": {
                "algorithms": ["AES-GCM", "AES-EAX", "ChaCha20-Poly1305", "RSA", "ECC"],
                "recommended_for": "Production use, sensitive data"
            },
            "medium": {
                "algorithms": ["3DES"],
                "recommended_for": "Legacy systems, transitional use"
            },
            "low": {
                "algorithms": ["DES", "MD5"],
                "recommended_for": "Educational purposes only"
            }
        },
        "performance_characteristics": {
            "fastest": ["ChaCha20-Poly1305", "AES-GCM"],
            "moderate": ["AES-EAX", "3DES"],
            "slowest": ["RSA", "DES"]
        },
        "use_case_recommendations": {
            "file_encryption": ["AES-GCM", "ChaCha20-Poly1305"],
            "secure_messaging": ["AES-GCM + RSA", "AES-GCM + ECC"],
            "key_exchange": ["Diffie-Hellman", "RSA", "ECC"],
            "digital_signatures": ["RSA", "ECC"],
            "password_hashing": ["Argon2", "PBKDF2"],
            "data_integrity": ["SHA-256", "SHA-512", "BLAKE2b"]
        }
    }