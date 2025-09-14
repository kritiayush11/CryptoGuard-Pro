"""
Core API endpoints for CryptoGuard Pro
Direct endpoints at /api/ level as specified in requirements
"""

import base64
from typing import Dict, Any
from fastapi import APIRouter, HTTPException, Depends

from ..models.crypto import (
    EncryptionRequest, EncryptionResult, DecryptionRequest, 
    KeyGenerationRequest, KeyPair, HashRequest, HashResult
)
from ..services.crypto_service import (
    CryptoService, CryptoServiceError, InvalidAlgorithmError,
    InvalidKeyError, EncryptionError, DecryptionError
)
from ..services.hash_service import (
    HashService, HashServiceError, InvalidHashAlgorithmError, HashingError
)

router = APIRouter()


def get_crypto_service() -> CryptoService:
    """Dependency to get crypto service instance"""
    return CryptoService()


def get_hash_service() -> HashService:
    """Dependency to get hash service instance"""
    return HashService()


@router.post("/encrypt", response_model=EncryptionResult, tags=["Core API"])
async def encrypt_data_endpoint(
    request: EncryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> EncryptionResult:
    """
    Encrypt data using symmetric encryption algorithms
    
    Supports AES-GCM, AES-EAX, ChaCha20-Poly1305, DES, and 3DES algorithms.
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


@router.post("/decrypt", tags=["Core API"])
async def decrypt_data_endpoint(
    request: DecryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> Dict[str, Any]:
    """
    Decrypt data using symmetric decryption algorithms
    
    Requires encrypted data, algorithm, key, and additional parameters.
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


@router.post("/keygen", response_model=KeyPair, tags=["Core API"])
async def generate_key_endpoint(
    request: KeyGenerationRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
) -> KeyPair:
    """
    Generate cryptographic keys
    
    Supports key generation for both symmetric and asymmetric algorithms.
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


@router.post("/hash", response_model=HashResult, tags=["Core API"])
async def hash_data_endpoint(
    request: HashRequest,
    hash_service: HashService = Depends(get_hash_service)
) -> HashResult:
    """
    Generate cryptographic hash of data
    
    Supports SHA-256, SHA-512, BLAKE2b, Argon2, and MD5 algorithms.
    """
    try:
        result = await hash_service.hash_data(request)
        return result
        
    except InvalidHashAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "SHA-256", "SHA-512", "BLAKE2b", "Argon2", "MD5"
                ]
            }
        )
    
    except HashingError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "HASHING_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during hashing"
            }
        )