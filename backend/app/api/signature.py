"""
Digital signature API endpoints for CryptoGuard Pro
"""

from typing import Dict, Any

from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse

from ..models.crypto import (
    SignatureRequest, SignatureResult, SignatureVerificationRequest,
    SignatureVerificationResult, CertificateInfo
)
from ..services.signature_service import (
    SignatureService, SignatureServiceError, InvalidSignatureAlgorithmError,
    InvalidKeyError, SignatureCreationError, SignatureVerificationError,
    CertificateError
)

router = APIRouter()


def get_signature_service() -> SignatureService:
    """Dependency to get signature service instance"""
    return SignatureService()


@router.post("/sign", response_model=SignatureResult, tags=["Digital Signatures"])
async def create_signature(
    request: SignatureRequest,
    signature_service: SignatureService = Depends(get_signature_service)
) -> SignatureResult:
    """
    Create a digital signature
    
    Supports the following signature algorithms:
    
    - RSA-PSS: Modern RSA signature scheme (recommended)
    - RSA-PKCS1v15: Legacy RSA signature scheme
    - ECDSA: Elliptic Curve Digital Signature Algorithm (recommended)
    - DSA: Digital Signature Algorithm (legacy)
    
    Supported hash algorithms:
    - SHA-256 (recommended)
    - SHA-512
    - MD5 (not recommended for security)
    - BLAKE2b
    
    Supported output formats:
    - PEM: Base64 encoded with headers
    - DER: Binary encoded
    - JWS: JSON Web Signature format
    
    The input data and private key should be base64 encoded.
    
    Returns a digital signature that can be used to verify data authenticity and integrity.
    """
    try:
        result = await signature_service.create_signature(request)
        return result
        
    except InvalidSignatureAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_SIGNATURE_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "RSA-PSS", "RSA-PKCS1v15", "ECDSA", "DSA"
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
    
    except SignatureCreationError as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "SIGNATURE_CREATION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during signature creation"
            }
        )


@router.post("/verify", response_model=SignatureVerificationResult, tags=["Digital Signatures"])
async def verify_signature(
    request: SignatureVerificationRequest,
    signature_service: SignatureService = Depends(get_signature_service)
) -> SignatureVerificationResult:
    """
    Verify a digital signature
    
    Verifies that a digital signature was created by the holder of the corresponding private key
    and that the signed data has not been tampered with.
    
    Requires:
    - Original data that was signed (base64 encoded)
    - Digital signature to verify (base64 encoded)
    - Public key corresponding to the private key used for signing (base64 encoded)
    - Signature algorithm used
    - Hash algorithm used
    - Signature format
    
    Returns verification result indicating whether the signature is valid.
    """
    try:
        result = await signature_service.verify_signature(request)
        return result
        
    except InvalidSignatureAlgorithmError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "INVALID_SIGNATURE_ALGORITHM",
                "message": str(e),
                "supported_algorithms": [
                    "RSA-PSS", "RSA-PKCS1v15", "ECDSA", "DSA"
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
    
    except SignatureVerificationError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "SIGNATURE_VERIFICATION_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during signature verification"
            }
        )


@router.post("/certificate/parse", response_model=CertificateInfo, tags=["Certificates"])
async def parse_certificate(
    request: Dict[str, str],
    signature_service: SignatureService = Depends(get_signature_service)
) -> CertificateInfo:
    """
    Parse X.509 certificate and extract information
    
    Accepts a base64 encoded X.509 certificate in PEM or DER format and extracts
    detailed information including:
    
    - Subject and issuer information
    - Validity period
    - Serial number
    - Certificate fingerprint
    - Public key algorithm and size
    - Current validity status
    
    This is useful for certificate chain validation and displaying certificate details.
    
    Request body should contain:
    ```json
    {
        "certificate": "base64_encoded_certificate_data"
    }
    ```
    """
    try:
        if "certificate" not in request:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "MISSING_CERTIFICATE",
                    "message": "Certificate data is required"
                }
            )
        
        result = await signature_service.parse_certificate(request["certificate"])
        return result
        
    except CertificateError as e:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "CERTIFICATE_PARSING_FAILED",
                "message": str(e)
            }
        )
    
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred during certificate parsing"
            }
        )


@router.get("/algorithms", tags=["Digital Signatures"])
async def get_signature_algorithms(
    signature_service: SignatureService = Depends(get_signature_service)
) -> Dict[str, Any]:
    """
    Get information about supported digital signature algorithms
    
    Returns detailed information about each supported signature algorithm,
    including security levels, recommended key sizes, compatible hash algorithms,
    and use cases.
    
    Also includes information about supported signature formats (PEM, DER, JWS)
    and general recommendations for different scenarios.
    """
    try:
        return signature_service.get_algorithm_info()
        
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail={
                "error": "INTERNAL_ERROR",
                "message": "An unexpected error occurred while retrieving algorithm information"
            }
        )


@router.get("/formats", tags=["Digital Signatures"])
async def get_signature_formats() -> Dict[str, Any]:
    """
    Get information about supported signature formats
    
    Returns detailed information about signature formats including:
    - PEM: Privacy-Enhanced Mail format
    - DER: Distinguished Encoding Rules format  
    - JWS: JSON Web Signature format
    
    Each format includes description, use cases, and compatibility information.
    """
    return {
        "formats": {
            "PEM": {
                "name": "Privacy-Enhanced Mail",
                "description": "Base64 encoded signature with optional headers",
                "mime_type": "application/x-pem-file",
                "file_extension": ".pem",
                "characteristics": [
                    "Human readable",
                    "Text-based",
                    "Widely supported",
                    "Includes metadata headers"
                ],
                "use_cases": [
                    "General purpose signatures",
                    "Email security",
                    "Certificate storage",
                    "Text-based protocols"
                ],
                "example": "-----BEGIN SIGNATURE-----\nMIIBIjANBgkqhkiG9w0B...\n-----END SIGNATURE-----"
            },
            "DER": {
                "name": "Distinguished Encoding Rules",
                "description": "Binary encoded signature following ASN.1 DER rules",
                "mime_type": "application/x-x509-ca-cert",
                "file_extension": ".der",
                "characteristics": [
                    "Binary format",
                    "Compact size",
                    "Deterministic encoding",
                    "No metadata headers"
                ],
                "use_cases": [
                    "Binary protocols",
                    "Compact storage",
                    "Network transmission",
                    "Embedded systems"
                ],
                "example": "Binary data (base64 encoded for transport)"
            },
            "JWS": {
                "name": "JSON Web Signature",
                "description": "JSON-based signature format for web applications",
                "mime_type": "application/jose",
                "file_extension": ".jws",
                "characteristics": [
                    "JSON structure",
                    "URL-safe encoding",
                    "Header metadata",
                    "Web-friendly"
                ],
                "use_cases": [
                    "Web applications",
                    "REST APIs",
                    "JWT tokens",
                    "OAuth/OpenID Connect"
                ],
                "example": "eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJqb2UifQ.signature"
            }
        },
        "recommendations": {
            "web_applications": "JWS",
            "general_purpose": "PEM",
            "binary_protocols": "DER",
            "email_security": "PEM",
            "mobile_apps": "JWS",
            "embedded_systems": "DER"
        },
        "compatibility": {
            "PEM": {
                "openssl": True,
                "java": True,
                "dotnet": True,
                "python": True,
                "nodejs": True
            },
            "DER": {
                "openssl": True,
                "java": True,
                "dotnet": True,
                "python": True,
                "nodejs": True
            },
            "JWS": {
                "openssl": False,
                "java": True,
                "dotnet": True,
                "python": True,
                "nodejs": True
            }
        }
    }


@router.get("/security-guidelines", tags=["Digital Signatures"])
async def get_security_guidelines() -> Dict[str, Any]:
    """
    Get security guidelines and best practices for digital signatures
    
    Returns comprehensive security guidelines including:
    - Algorithm selection recommendations
    - Key size requirements
    - Hash algorithm choices
    - Certificate validation practices
    - Common security pitfalls to avoid
    """
    return {
        "algorithm_recommendations": {
            "preferred": {
                "algorithms": ["RSA-PSS", "ECDSA"],
                "reasons": [
                    "Modern cryptographic design",
                    "Strong security properties",
                    "Resistance to known attacks",
                    "Industry standard adoption"
                ]
            },
            "acceptable": {
                "algorithms": ["RSA-PKCS1v15"],
                "reasons": [
                    "Widely supported",
                    "Legacy compatibility"
                ],
                "warnings": [
                    "Less secure than PSS variant",
                    "Vulnerable to certain attacks",
                    "Should migrate to RSA-PSS"
                ]
            },
            "deprecated": {
                "algorithms": ["DSA"],
                "reasons": [
                    "Outdated design",
                    "Performance limitations",
                    "Limited key size options"
                ]
            }
        },
        "key_size_requirements": {
            "RSA": {
                "minimum": 2048,
                "recommended": 3072,
                "future_proof": 4096,
                "notes": "1024-bit keys are cryptographically broken"
            },
            "ECC": {
                "minimum": 256,
                "recommended": 384,
                "future_proof": 521,
                "notes": "256-bit ECC ≈ 3072-bit RSA security"
            },
            "DSA": {
                "minimum": 2048,
                "recommended": 3072,
                "notes": "Consider migrating to ECDSA or RSA"
            }
        },
        "hash_algorithm_guidelines": {
            "recommended": {
                "algorithms": ["SHA-256", "SHA-512", "BLAKE2b"],
                "reasons": [
                    "Cryptographically secure",
                    "No known practical attacks",
                    "Good performance"
                ]
            },
            "deprecated": {
                "algorithms": ["MD5", "SHA-1"],
                "reasons": [
                    "Collision attacks exist",
                    "Cryptographically broken",
                    "Should not be used for security"
                ]
            }
        },
        "certificate_validation": {
            "required_checks": [
                "Certificate chain validation",
                "Certificate expiration",
                "Certificate revocation status",
                "Certificate purpose validation",
                "Issuer trust verification"
            ],
            "common_mistakes": [
                "Skipping chain validation",
                "Ignoring expiration dates",
                "Not checking revocation",
                "Accepting self-signed certificates",
                "Improper hostname verification"
            ]
        },
        "implementation_best_practices": {
            "key_management": [
                "Use secure key generation",
                "Protect private keys",
                "Implement key rotation",
                "Use hardware security modules when possible"
            ],
            "signature_verification": [
                "Always verify signatures",
                "Use constant-time comparison",
                "Validate all certificate chains",
                "Check certificate revocation"
            ],
            "error_handling": [
                "Don't leak timing information",
                "Provide generic error messages",
                "Log security events",
                "Fail securely"
            ]
        },
        "common_vulnerabilities": {
            "signature_malleability": {
                "description": "Ability to modify signature without invalidating it",
                "mitigation": "Use deterministic signature schemes",
                "affected_algorithms": ["ECDSA with poor nonce generation"]
            },
            "timing_attacks": {
                "description": "Information leakage through timing differences",
                "mitigation": "Use constant-time operations",
                "affected_operations": ["Signature verification", "Key operations"]
            },
            "weak_randomness": {
                "description": "Predictable signature generation",
                "mitigation": "Use cryptographically secure random number generators",
                "affected_algorithms": ["All signature algorithms"]
            }
        }
    }