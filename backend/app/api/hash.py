"""
Hash function API endpoints for CryptoGuard Pro
"""

import base64
from typing import Dict, Any, Optional
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File
from fastapi.responses import JSONResponse

from ..models.crypto import HashRequest, HashResult, HashAlgorithm
from ..models.base import BaseResponse
from ..services.hash_service import (
    HashService, HashServiceError, InvalidHashAlgorithmError, HashingError
)

router = APIRouter()


def get_hash_service() -> HashService:
    """Dependency to get hash service instance"""
    return HashService()


@router.post("/hash", response_model=HashResult, tags=["Hashing"])
async def hash_data(
    request: HashRequest,
    hash_service: HashService = Depends(get_hash_service)
) -> HashResult:
    """
    Generate cryptographic hash of data
    
    Supports the following hash algorithms:
    - SHA-256: Secure, fast, widely supported
    - SHA-512: Higher security margin than SHA-256
    - BLAKE2b: Modern, faster than SHA-2 with similar security
    - Argon2: Password hashing function, resistant to GPU attacks
    - MD5: Legacy algorithm with security warnings
    
    The input data should be base64 encoded. Optional salt can be provided
    for algorithms that support it (SHA-256, SHA-512, BLAKE2b, MD5).
    
    For Argon2, the data must be UTF-8 encoded text (passwords).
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


@router.post("/hash/file", response_model=HashResult, tags=["Hashing"])
async def hash_file(
    file: UploadFile = File(...),
    algorithm: HashAlgorithm = HashAlgorithm.SHA256,
    hash_service: HashService = Depends(get_hash_service)
) -> HashResult:
    """
    Generate cryptographic hash of uploaded file
    
    Supports streaming hash calculation for large files to manage memory usage.
    
    Supported algorithms for file hashing:
    - SHA-256 (default)
    - SHA-512
    - BLAKE2b
    - MD5 (with security warning)
    
    Note: Argon2 is not supported for file hashing as it's designed for passwords.
    """
    try:
        if algorithm == HashAlgorithm.ARGON2:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "INVALID_ALGORITHM",
                    "message": "Argon2 is not supported for file hashing. Use SHA-256, SHA-512, BLAKE2b, or MD5."
                }
            )
        
        # Create async iterator for file chunks
        async def file_chunks():
            while chunk := await file.read(8192):  # 8KB chunks
                yield chunk
        
        result = await hash_service.hash_stream(file_chunks(), algorithm)
        
        # Add file information to result
        result.metadata = {
            "filename": file.filename,
            "content_type": file.content_type,
            "file_size": file.size if hasattr(file, 'size') else None
        }
        
        return result
        
    except InvalidHashAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_ALGORITHM",
                "message": str(e)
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
                "message": "An unexpected error occurred during file hashing"
            }
        )


@router.post("/hash/verify/argon2", tags=["Password Verification"])
async def verify_argon2_password(
    request: Dict[str, str],
    hash_service: HashService = Depends(get_hash_service)
) -> Dict[str, Any]:
    """
    Verify a password against an Argon2 hash
    
    Requires:
    - password: Plain text password to verify
    - hash: Argon2 hash string to verify against
    
    Returns verification result indicating whether the password matches.
    """
    try:
        if "password" not in request or "hash" not in request:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "MISSING_PARAMETERS",
                    "message": "Both 'password' and 'hash' parameters are required"
                }
            )
        
        is_valid = await hash_service.verify_argon2_password(
            request["password"],
            request["hash"]
        )
        
        return {
            "success": True,
            "valid": is_valid,
            "message": "Password verification completed",
            "algorithm": "Argon2"
        }
        
    except HashingError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "VERIFICATION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during password verification"
            }
        )


@router.get("/hash/algorithms", tags=["Algorithms"])
async def get_hash_algorithms(
    hash_service: HashService = Depends(get_hash_service)
) -> Dict[str, Any]:
    """
    Get information about supported hash algorithms
    
    Returns detailed information about each supported hash algorithm,
    including security levels, performance characteristics, and use cases.
    """
    return hash_service.get_algorithm_info()


@router.post("/hash/compare", tags=["Hash Comparison"])
async def compare_hashes(
    request: Dict[str, Any],
    hash_service: HashService = Depends(get_hash_service)
) -> Dict[str, Any]:
    """
    Compare multiple hash algorithms on the same data
    
    Useful for educational purposes to see how different algorithms
    produce different hash values for the same input.
    
    Requires:
    - data: Base64 encoded data to hash
    - algorithms: List of algorithms to compare (optional, defaults to all)
    - salt: Optional salt for algorithms that support it
    """
    try:
        if "data" not in request:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "MISSING_DATA",
                    "message": "Data parameter is required"
                }
            )
        
        data = request["data"]
        algorithms = request.get("algorithms", ["SHA-256", "SHA-512", "BLAKE2b", "MD5"])
        salt = request.get("salt")
        
        results = {}
        
        for algo_name in algorithms:
            try:
                # Convert string to enum
                algorithm = HashAlgorithm(algo_name)
                
                # Skip Argon2 for comparison as it requires text input
                if algorithm == HashAlgorithm.ARGON2:
                    results[algo_name] = {
                        "error": "Argon2 requires UTF-8 text input and is not suitable for comparison"
                    }
                    continue
                
                # Create hash request
                hash_request = HashRequest(
                    data=data,
                    algorithm=algorithm,
                    salt=salt
                )
                
                # Generate hash
                result = await hash_service.hash_data(hash_request)
                
                results[algo_name] = {
                    "hash_value": result.hash_value,
                    "algorithm": result.algorithm,
                    "warning": result.warning,
                    "output_length": len(result.hash_value)
                }
                
            except ValueError:
                results[algo_name] = {
                    "error": f"Unsupported algorithm: {algo_name}"
                }
            except Exception as e:
                results[algo_name] = {
                    "error": str(e)
                }
        
        return {
            "success": True,
            "input_data_size": len(base64.b64decode(data)),
            "has_salt": salt is not None,
            "results": results,
            "note": "Different algorithms produce different hash values for the same input"
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during hash comparison"
            }
        )


@router.get("/hash/performance", tags=["Performance"])
async def hash_performance_benchmark() -> Dict[str, Any]:
    """
    Get performance characteristics of different hash algorithms
    
    Returns relative performance information and recommendations
    for different use cases.
    """
    return {
        "performance_ranking": {
            "fastest": ["BLAKE2b", "MD5"],
            "fast": ["SHA-256"],
            "moderate": ["SHA-512"],
            "slow": ["Argon2"]
        },
        "security_ranking": {
            "highest": ["SHA-512", "BLAKE2b", "Argon2"],
            "high": ["SHA-256"],
            "low": ["MD5"]
        },
        "use_case_recommendations": {
            "file_integrity": {
                "recommended": ["SHA-256", "BLAKE2b"],
                "reason": "Fast computation with strong security"
            },
            "password_storage": {
                "recommended": ["Argon2"],
                "reason": "Designed specifically for password hashing with memory hardness"
            },
            "digital_signatures": {
                "recommended": ["SHA-256", "SHA-512"],
                "reason": "Widely supported in cryptographic standards"
            },
            "high_performance": {
                "recommended": ["BLAKE2b"],
                "reason": "Fastest secure hash function"
            },
            "legacy_compatibility": {
                "recommended": ["MD5"],
                "reason": "Only use when required for legacy systems",
                "warning": "Not secure for cryptographic purposes"
            }
        },
        "output_sizes": {
            "SHA-256": "256 bits (32 bytes)",
            "SHA-512": "512 bits (64 bytes)", 
            "BLAKE2b": "512 bits (64 bytes)",
            "MD5": "128 bits (16 bytes)",
            "Argon2": "Variable (default 256 bits)"
        },
        "notes": {
            "performance": "Performance varies by hardware and implementation",
            "security": "Always use the most secure algorithm suitable for your use case",
            "compatibility": "SHA-256 offers the best balance of security and compatibility"
        }
    }