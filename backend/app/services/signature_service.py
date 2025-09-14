"""
Digital signature service for CryptoGuard Pro
Implements digital signature creation, verification, and certificate handling
"""

import base64
import json
import uuid
from datetime import datetime
from typing import Dict, Optional, Tuple, Any
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, ec, dsa, padding
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature, decode_dss_signature
from cryptography.x509.oid import NameOID
import jwt

from Crypto.PublicKey import RSA, ECC, DSA
from Crypto.Signature import DSS, pss, pkcs1_15
from Crypto.Hash import SHA256, SHA512, MD5, BLAKE2b

from ..core.logging import SecurityLogger
from ..models.crypto import (
    SignatureRequest, SignatureResult, SignatureVerificationRequest,
    SignatureVerificationResult, SignatureAlgorithm, SignatureFormat,
    HashAlgorithm, CertificateInfo
)

security_logger = SecurityLogger(__name__)


class SignatureServiceError(Exception):
    """Base exception for signature service errors"""
    pass


class InvalidSignatureAlgorithmError(SignatureServiceError):
    """Raised when an unsupported signature algorithm is requested"""
    pass


class InvalidKeyError(SignatureServiceError):
    """Raised when an invalid key is provided"""
    pass


class SignatureCreationError(SignatureServiceError):
    """Raised when signature creation fails"""
    pass


class SignatureVerificationError(SignatureServiceError):
    """Raised when signature verification fails"""
    pass


class CertificateError(SignatureServiceError):
    """Raised when certificate operations fail"""
    pass


class SignatureService:
    """
    Digital signature service providing signature creation, verification, and certificate handling
    """
    
    def __init__(self):
        self.logger = security_logger
        
        # Supported signature algorithms
        self.signature_algorithms = {
            SignatureAlgorithm.RSA_PSS: self._rsa_pss_sign,
            SignatureAlgorithm.RSA_PKCS1V15: self._rsa_pkcs1v15_sign,
            SignatureAlgorithm.ECDSA: self._ecdsa_sign,
            SignatureAlgorithm.DSA: self._dsa_sign,
        }
        
        self.verification_algorithms = {
            SignatureAlgorithm.RSA_PSS: self._rsa_pss_verify,
            SignatureAlgorithm.RSA_PKCS1V15: self._rsa_pkcs1v15_verify,
            SignatureAlgorithm.ECDSA: self._ecdsa_verify,
            SignatureAlgorithm.DSA: self._dsa_verify,
        }
        
        # Hash algorithm mapping
        self.hash_algorithms = {
            HashAlgorithm.SHA256: SHA256,
            HashAlgorithm.SHA512: SHA512,
            HashAlgorithm.MD5: MD5,
            HashAlgorithm.BLAKE2B: BLAKE2b,
        }
        
        # Cryptography library hash mapping for certificate operations
        self.crypto_hash_algorithms = {
            HashAlgorithm.SHA256: hashes.SHA256(),
            HashAlgorithm.SHA512: hashes.SHA512(),
            HashAlgorithm.MD5: hashes.MD5(),
        }
    
    async def create_signature(self, request: SignatureRequest) -> SignatureResult:
        """
        Create a digital signature
        
        Args:
            request: Signature creation request
            
        Returns:
            SignatureResult with signature and metadata
            
        Raises:
            InvalidSignatureAlgorithmError: If algorithm is not supported
            SignatureCreationError: If signature creation fails
        """
        try:
            # Decode input data
            data = base64.b64decode(request.data)
            private_key_data = base64.b64decode(request.private_key)
            
            # Validate algorithm
            if request.algorithm not in self.signature_algorithms:
                raise InvalidSignatureAlgorithmError(f"Unsupported signature algorithm: {request.algorithm}")
            
            # Create signature
            sign_func = self.signature_algorithms[request.algorithm]
            signature_bytes = sign_func(data, private_key_data, request.hash_algorithm)
            
            # Format signature based on requested format
            formatted_signature = self._format_signature(
                signature_bytes, request.format, request.algorithm
            )
            
            # Create result
            result = SignatureResult(
                signature=formatted_signature,
                algorithm=request.algorithm.value,
                hash_algorithm=request.hash_algorithm.value,
                format=request.format.value,
                key_id=str(uuid.uuid4()),
                timestamp=datetime.utcnow()
            )
            
            # Log successful signature creation
            self.logger.log_crypto_operation(
                operation="sign",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "hash_algorithm": request.hash_algorithm.value,
                    "format": request.format.value,
                    "data_size": len(data)
                }
            )
            
            return result
            
        except Exception as e:
            # Log failed signature creation
            self.logger.log_crypto_operation(
                operation="sign",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, SignatureServiceError):
                raise
            else:
                raise SignatureCreationError(f"Signature creation failed: {str(e)}")
    
    async def verify_signature(self, request: SignatureVerificationRequest) -> SignatureVerificationResult:
        """
        Verify a digital signature
        
        Args:
            request: Signature verification request
            
        Returns:
            SignatureVerificationResult with verification status
            
        Raises:
            InvalidSignatureAlgorithmError: If algorithm is not supported
            SignatureVerificationError: If verification process fails
        """
        try:
            # Decode input data
            data = base64.b64decode(request.data)
            signature_data = self._parse_signature(request.signature, request.format)
            public_key_data = base64.b64decode(request.public_key)
            
            # Validate algorithm
            if request.algorithm not in self.verification_algorithms:
                raise InvalidSignatureAlgorithmError(f"Unsupported signature algorithm: {request.algorithm}")
            
            # Verify signature
            verify_func = self.verification_algorithms[request.algorithm]
            is_valid = verify_func(data, signature_data, public_key_data, request.hash_algorithm)
            
            # Create result
            message = "Signature verification successful" if is_valid else "Signature verification failed"
            
            result = SignatureVerificationResult(
                valid=is_valid,
                algorithm=request.algorithm.value,
                hash_algorithm=request.hash_algorithm.value,
                format=request.format.value,
                timestamp=datetime.utcnow(),
                message=message
            )
            
            # Log verification result
            self.logger.log_crypto_operation(
                operation="verify",
                algorithm=request.algorithm.value,
                success=True,
                metadata={
                    "hash_algorithm": request.hash_algorithm.value,
                    "format": request.format.value,
                    "valid": is_valid,
                    "data_size": len(data)
                }
            )
            
            return result
            
        except Exception as e:
            # Log failed verification
            self.logger.log_crypto_operation(
                operation="verify",
                algorithm=request.algorithm.value if hasattr(request, 'algorithm') else "unknown",
                success=False,
                metadata={"error": str(e)}
            )
            
            if isinstance(e, SignatureServiceError):
                raise
            else:
                raise SignatureVerificationError(f"Signature verification failed: {str(e)}")
    
    async def parse_certificate(self, certificate_data: str) -> CertificateInfo:
        """
        Parse X.509 certificate and extract information
        
        Args:
            certificate_data: Base64 encoded certificate (PEM or DER format)
            
        Returns:
            CertificateInfo with certificate details
            
        Raises:
            CertificateError: If certificate parsing fails
        """
        try:
            # Decode certificate data
            cert_bytes = base64.b64decode(certificate_data)
            
            # Try to parse as PEM first, then DER
            try:
                # Try PEM format
                cert_pem = cert_bytes.decode('utf-8')
                certificate = x509.load_pem_x509_certificate(cert_pem.encode())
            except:
                # Try DER format
                certificate = x509.load_der_x509_certificate(cert_bytes)
            
            # Extract certificate information
            subject = certificate.subject.rfc4514_string()
            issuer = certificate.issuer.rfc4514_string()
            serial_number = str(certificate.serial_number)
            valid_from = certificate.not_valid_before
            valid_to = certificate.not_valid_after
            
            # Calculate fingerprint
            fingerprint = certificate.fingerprint(hashes.SHA256()).hex()
            
            # Check if certificate is currently valid
            now = datetime.utcnow()
            is_valid = valid_from <= now <= valid_to
            
            # Get public key information
            public_key = certificate.public_key()
            if isinstance(public_key, rsa.RSAPublicKey):
                public_key_algorithm = "RSA"
                key_size = public_key.key_size
            elif isinstance(public_key, ec.EllipticCurvePublicKey):
                public_key_algorithm = "ECC"
                key_size = public_key.curve.key_size
            elif isinstance(public_key, dsa.DSAPublicKey):
                public_key_algorithm = "DSA"
                key_size = public_key.key_size
            else:
                public_key_algorithm = "Unknown"
                key_size = 0
            
            # Create certificate info
            cert_info = CertificateInfo(
                subject=subject,
                issuer=issuer,
                serial_number=serial_number,
                valid_from=valid_from,
                valid_to=valid_to,
                fingerprint=f"SHA256:{fingerprint}",
                is_valid=is_valid,
                public_key_algorithm=public_key_algorithm,
                key_size=key_size
            )
            
            # Log certificate parsing
            self.logger.log_crypto_operation(
                operation="parse_certificate",
                algorithm="X.509",
                success=True,
                metadata={
                    "subject": subject,
                    "issuer": issuer,
                    "is_valid": is_valid,
                    "public_key_algorithm": public_key_algorithm,
                    "key_size": key_size
                }
            )
            
            return cert_info
            
        except Exception as e:
            # Log failed certificate parsing
            self.logger.log_crypto_operation(
                operation="parse_certificate",
                algorithm="X.509",
                success=False,
                metadata={"error": str(e)}
            )
            
            raise CertificateError(f"Certificate parsing failed: {str(e)}")
    
    def _format_signature(self, signature_bytes: bytes, format: SignatureFormat, algorithm: SignatureAlgorithm) -> str:
        """Format signature according to requested format"""
        if format == SignatureFormat.PEM:
            # For PEM format, we'll base64 encode the signature
            return base64.b64encode(signature_bytes).decode('utf-8')
        
        elif format == SignatureFormat.DER:
            # For DER format, return as base64 encoded DER
            return base64.b64encode(signature_bytes).decode('utf-8')
        
        elif format == SignatureFormat.JWS:
            # For JWS format, create a minimal JWS structure
            header = {
                "alg": self._get_jws_algorithm(algorithm),
                "typ": "JWT"
            }
            
            # Create JWS signature (header.payload.signature)
            header_b64 = base64.urlsafe_b64encode(json.dumps(header).encode()).decode().rstrip('=')
            signature_b64 = base64.urlsafe_b64encode(signature_bytes).decode().rstrip('=')
            
            return f"{header_b64}..{signature_b64}"  # Minimal JWS format
        
        else:
            return base64.b64encode(signature_bytes).decode('utf-8')
    
    def _parse_signature(self, signature_data: str, format: SignatureFormat) -> bytes:
        """Parse signature from the specified format"""
        if format == SignatureFormat.JWS:
            # Parse JWS format (header.payload.signature)
            parts = signature_data.split('.')
            if len(parts) != 3:
                raise SignatureVerificationError("Invalid JWS format")
            
            # Decode signature part (add padding if needed)
            signature_b64 = parts[2]
            padding_needed = 4 - (len(signature_b64) % 4)
            if padding_needed != 4:
                signature_b64 += '=' * padding_needed
            
            return base64.urlsafe_b64decode(signature_b64)
        
        else:
            # For PEM and DER formats, decode from base64
            return base64.b64decode(signature_data)
    
    def _get_jws_algorithm(self, algorithm: SignatureAlgorithm) -> str:
        """Get JWS algorithm identifier"""
        mapping = {
            SignatureAlgorithm.RSA_PSS: "PS256",
            SignatureAlgorithm.RSA_PKCS1V15: "RS256",
            SignatureAlgorithm.ECDSA: "ES256",
            SignatureAlgorithm.DSA: "DS256"  # Non-standard
        }
        return mapping.get(algorithm, "RS256")
    
    # RSA-PSS signature implementation
    def _rsa_pss_sign(self, data: bytes, private_key_data: bytes, hash_algorithm: HashAlgorithm) -> bytes:
        """Create RSA-PSS signature"""
        try:
            # Import private key
            private_key_pem = private_key_data.decode('utf-8')
            private_key = RSA.import_key(private_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Create signature using PSS
            signature = pss.new(private_key).sign(hash_obj)
            
            return signature
            
        except Exception as e:
            raise SignatureCreationError(f"RSA-PSS signing failed: {str(e)}")
    
    def _rsa_pss_verify(self, data: bytes, signature: bytes, public_key_data: bytes, hash_algorithm: HashAlgorithm) -> bool:
        """Verify RSA-PSS signature"""
        try:
            # Import public key
            public_key_pem = public_key_data.decode('utf-8')
            public_key = RSA.import_key(public_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Verify signature using PSS
            verifier = pss.new(public_key)
            verifier.verify(hash_obj, signature)
            
            return True
            
        except Exception:
            return False
    
    # RSA PKCS#1 v1.5 signature implementation
    def _rsa_pkcs1v15_sign(self, data: bytes, private_key_data: bytes, hash_algorithm: HashAlgorithm) -> bytes:
        """Create RSA PKCS#1 v1.5 signature"""
        try:
            # Import private key
            private_key_pem = private_key_data.decode('utf-8')
            private_key = RSA.import_key(private_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Create signature using PKCS#1 v1.5
            signature = pkcs1_15.new(private_key).sign(hash_obj)
            
            return signature
            
        except Exception as e:
            raise SignatureCreationError(f"RSA PKCS#1 v1.5 signing failed: {str(e)}")
    
    def _rsa_pkcs1v15_verify(self, data: bytes, signature: bytes, public_key_data: bytes, hash_algorithm: HashAlgorithm) -> bool:
        """Verify RSA PKCS#1 v1.5 signature"""
        try:
            # Import public key
            public_key_pem = public_key_data.decode('utf-8')
            public_key = RSA.import_key(public_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Verify signature using PKCS#1 v1.5
            verifier = pkcs1_15.new(public_key)
            verifier.verify(hash_obj, signature)
            
            return True
            
        except Exception:
            return False
    
    # ECDSA signature implementation
    def _ecdsa_sign(self, data: bytes, private_key_data: bytes, hash_algorithm: HashAlgorithm) -> bytes:
        """Create ECDSA signature"""
        try:
            # Import private key
            private_key_pem = private_key_data.decode('utf-8')
            private_key = ECC.import_key(private_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Create signature using DSS (which handles ECDSA)
            signature = DSS.new(private_key, 'fips-186-3').sign(hash_obj)
            
            return signature
            
        except Exception as e:
            raise SignatureCreationError(f"ECDSA signing failed: {str(e)}")
    
    def _ecdsa_verify(self, data: bytes, signature: bytes, public_key_data: bytes, hash_algorithm: HashAlgorithm) -> bool:
        """Verify ECDSA signature"""
        try:
            # Import public key
            public_key_pem = public_key_data.decode('utf-8')
            public_key = ECC.import_key(public_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Verify signature using DSS
            verifier = DSS.new(public_key, 'fips-186-3')
            verifier.verify(hash_obj, signature)
            
            return True
            
        except Exception:
            return False
    
    # DSA signature implementation
    def _dsa_sign(self, data: bytes, private_key_data: bytes, hash_algorithm: HashAlgorithm) -> bytes:
        """Create DSA signature"""
        try:
            # Import private key
            private_key_pem = private_key_data.decode('utf-8')
            private_key = DSA.import_key(private_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Create signature using DSS
            signature = DSS.new(private_key, 'fips-186-3').sign(hash_obj)
            
            return signature
            
        except Exception as e:
            raise SignatureCreationError(f"DSA signing failed: {str(e)}")
    
    def _dsa_verify(self, data: bytes, signature: bytes, public_key_data: bytes, hash_algorithm: HashAlgorithm) -> bool:
        """Verify DSA signature"""
        try:
            # Import public key
            public_key_pem = public_key_data.decode('utf-8')
            public_key = DSA.import_key(public_key_pem)
            
            # Create hash
            hash_obj = self.hash_algorithms[hash_algorithm].new()
            hash_obj.update(data)
            
            # Verify signature using DSS
            verifier = DSS.new(public_key, 'fips-186-3')
            verifier.verify(hash_obj, signature)
            
            return True
            
        except Exception:
            return False
    
    def get_algorithm_info(self) -> Dict[str, Any]:
        """
        Get information about supported signature algorithms
        
        Returns:
            Dictionary with algorithm information and recommendations
        """
        return {
            "algorithms": {
                "RSA-PSS": {
                    "name": "RSA Probabilistic Signature Scheme",
                    "security_level": "high",
                    "recommended": True,
                    "key_sizes": [2048, 3072, 4096],
                    "hash_algorithms": ["SHA-256", "SHA-512"],
                    "description": "Modern RSA signature scheme with better security properties",
                    "use_cases": ["Digital signatures", "Code signing", "Document authentication"]
                },
                "RSA-PKCS1v15": {
                    "name": "RSA PKCS#1 v1.5 Signature",
                    "security_level": "medium",
                    "recommended": False,
                    "key_sizes": [2048, 3072, 4096],
                    "hash_algorithms": ["SHA-256", "SHA-512"],
                    "description": "Legacy RSA signature scheme, use RSA-PSS for new applications",
                    "use_cases": ["Legacy compatibility", "Existing protocols"]
                },
                "ECDSA": {
                    "name": "Elliptic Curve Digital Signature Algorithm",
                    "security_level": "high",
                    "recommended": True,
                    "key_sizes": [256, 384, 521],
                    "hash_algorithms": ["SHA-256", "SHA-512"],
                    "description": "Efficient signature algorithm based on elliptic curves",
                    "use_cases": ["Mobile applications", "IoT devices", "High-performance signing"]
                },
                "DSA": {
                    "name": "Digital Signature Algorithm",
                    "security_level": "medium",
                    "recommended": False,
                    "key_sizes": [1024, 2048, 3072],
                    "hash_algorithms": ["SHA-256", "SHA-512"],
                    "description": "Legacy signature algorithm, use ECDSA or RSA-PSS instead",
                    "use_cases": ["Legacy systems", "Government applications"]
                }
            },
            "formats": {
                "PEM": {
                    "name": "Privacy-Enhanced Mail",
                    "description": "Base64 encoded signature with headers",
                    "use_cases": ["General purpose", "Text-based protocols"]
                },
                "DER": {
                    "name": "Distinguished Encoding Rules",
                    "description": "Binary encoded signature",
                    "use_cases": ["Binary protocols", "Compact storage"]
                },
                "JWS": {
                    "name": "JSON Web Signature",
                    "description": "JSON-based signature format",
                    "use_cases": ["Web applications", "JWT tokens", "REST APIs"]
                }
            },
            "recommendations": {
                "preferred": ["RSA-PSS", "ECDSA"],
                "legacy": ["RSA-PKCS1v15", "DSA"],
                "hash_algorithms": ["SHA-256", "SHA-512"],
                "key_sizes": {
                    "RSA": 2048,
                    "ECC": 256,
                    "DSA": 2048
                }
            }
        }