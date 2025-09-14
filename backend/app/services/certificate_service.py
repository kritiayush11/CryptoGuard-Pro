"""
SSL/TLS Certificate validation service for CryptoGuard Pro
Implements certificate chain verification, expiration monitoring, and alerts
"""

import asyncio
import ssl
import socket
import hashlib
import time
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any, Tuple
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
import logging

from ..core.logging import SecurityLogger
from ..models.network import (
    CertificateInfo, CertificateValidationRequest, NetworkAlert, SeverityLevel
)

logger = SecurityLogger(__name__)


class CertificateServiceError(Exception):
    """Base exception for certificate service errors"""
    pass


class CertificateValidationError(CertificateServiceError):
    """Raised when certificate validation fails"""
    pass


class CertificateChainError(CertificateServiceError):
    """Raised when certificate chain validation fails"""
    pass


class CertificateExpirationAlert:
    """Certificate expiration alert model"""
    
    def __init__(
        self,
        hostname: str,
        port: int,
        certificate_info: CertificateInfo,
        days_until_expiry: int,
        alert_level: str
    ):
        self.hostname = hostname
        self.port = port
        self.certificate_info = certificate_info
        self.days_until_expiry = days_until_expiry
        self.alert_level = alert_level
        self.timestamp = datetime.utcnow()


class CertificateService:
    """
    SSL/TLS Certificate validation service providing comprehensive certificate
    validation, chain verification, and expiration monitoring
    """
    
    def __init__(self):
        self.logger = logger
        self._monitored_certificates: Dict[str, CertificateInfo] = {}
        self._expiration_alerts: List[CertificateExpirationAlert] = []
        self._monitoring_active = False
        
        # Configuration for expiration alerts
        self.expiration_thresholds = {
            'critical': 7,   # 7 days
            'warning': 30,   # 30 days
            'info': 90       # 90 days
        }
        
        # Trusted root CA store (simplified - in production would use system store)
        self._trusted_roots: List[x509.Certificate] = []
        self._load_trusted_roots()
    
    def _load_trusted_roots(self) -> None:
        """
        Load trusted root certificates
        In production, this would load from system certificate store
        """
        try:
            # For now, we'll use the default SSL context's CA bundle
            # In a full implementation, you'd load specific root CAs
            self.logger.log_certificate_operation(
                operation="load_trusted_roots",
                success=True,
                metadata={"method": "system_default"}
            )
        except Exception as e:
            self.logger.log_certificate_operation(
                operation="load_trusted_roots",
                success=False,
                metadata={"error": str(e)}
            )
    
    async def validate_certificate(
        self, 
        request: CertificateValidationRequest,
        verify_chain: bool = True
    ) -> CertificateInfo:
        """
        Validate SSL/TLS certificate for a hostname with optional chain verification
        
        Args:
            request: Certificate validation request
            verify_chain: Whether to perform certificate chain verification
            
        Returns:
            CertificateInfo object with comprehensive certificate details
        """
        try:
            # Get certificate from server
            cert_der, cert_dict, cert_chain = await self._get_certificate_from_server(
                request.hostname, 
                request.port, 
                request.timeout
            )
            
            # Parse certificate using cryptography library for detailed analysis
            cert_obj = x509.load_der_x509_certificate(cert_der)
            
            # Parse certificate information
            cert_info = await self._parse_certificate_info_detailed(
                cert_der, cert_dict, cert_obj
            )
            
            # Perform chain verification if requested
            if verify_chain and cert_chain:
                chain_valid, chain_errors = await self._verify_certificate_chain(
                    cert_obj, cert_chain
                )
                cert_info.extensions['chain_valid'] = chain_valid
                cert_info.extensions['chain_errors'] = chain_errors
            
            # Check for security issues
            security_issues = await self._analyze_certificate_security(cert_obj)
            if security_issues:
                cert_info.extensions['security_issues'] = security_issues
            
            # Store for monitoring if valid
            if cert_info.is_valid:
                cache_key = f"{request.hostname}:{request.port}"
                self._monitored_certificates[cache_key] = cert_info
            
            self.logger.log_certificate_operation(
                operation="certificate_validation",
                success=True,
                metadata={
                    "hostname": request.hostname,
                    "port": request.port,
                    "is_valid": cert_info.is_valid,
                    "expires": cert_info.not_after.isoformat(),
                    "chain_verified": verify_chain
                }
            )
            
            return cert_info
            
        except Exception as e:
            self.logger.log_certificate_operation(
                operation="certificate_validation",
                success=False,
                metadata={
                    "hostname": request.hostname,
                    "port": request.port,
                    "error": str(e)
                }
            )
            raise CertificateValidationError(
                f"Certificate validation failed for {request.hostname}:{request.port}: {str(e)}"
            )
    
    async def _get_certificate_from_server(
        self, 
        hostname: str, 
        port: int, 
        timeout: int
    ) -> Tuple[bytes, dict, List[bytes]]:
        """
        Get certificate and chain from server
        
        Args:
            hostname: Server hostname
            port: Server port
            timeout: Connection timeout
            
        Returns:
            Tuple of (certificate_der, certificate_dict, certificate_chain)
        """
        try:
            # Create SSL context that captures the full certificate chain
            context = ssl.create_default_context()
            context.check_hostname = False  # We'll verify manually
            context.verify_mode = ssl.CERT_NONE  # We'll verify manually
            
            # Connect and get certificate chain
            with socket.create_connection((hostname, port), timeout=timeout) as sock:
                with context.wrap_socket(sock, server_hostname=hostname) as ssock:
                    # Get peer certificate in DER format
                    cert_der = ssock.getpeercert(binary_form=True)
                    # Get peer certificate as dictionary
                    cert_dict = ssock.getpeercert()
                    # Get certificate chain
                    cert_chain = ssock.getpeercert_chain() if hasattr(ssock, 'getpeercert_chain') else []
                    
                    # Convert chain to DER format
                    chain_der = []
                    if cert_chain:
                        for cert in cert_chain:
                            if hasattr(cert, 'public_bytes'):
                                chain_der.append(cert.public_bytes(serialization.Encoding.DER))
            
            return cert_der, cert_dict, chain_der
            
        except Exception as e:
            raise CertificateValidationError(f"Failed to retrieve certificate: {str(e)}")
    
    async def _parse_certificate_info_detailed(
        self, 
        cert_der: bytes, 
        cert_dict: dict, 
        cert_obj: x509.Certificate
    ) -> CertificateInfo:
        """
        Parse detailed certificate information using cryptography library
        
        Args:
            cert_der: Certificate in DER format
            cert_dict: Certificate dictionary from SSL socket
            cert_obj: Parsed certificate object
            
        Returns:
            CertificateInfo object with detailed information
        """
        # Calculate fingerprints
        sha1_fingerprint = hashlib.sha1(cert_der).hexdigest().upper()
        sha1_fingerprint = ':'.join(sha1_fingerprint[i:i+2] for i in range(0, len(sha1_fingerprint), 2))
        
        sha256_fingerprint = hashlib.sha256(cert_der).hexdigest().upper()
        sha256_fingerprint = ':'.join(sha256_fingerprint[i:i+2] for i in range(0, len(sha256_fingerprint), 2))
        
        # Parse dates
        not_before = cert_obj.not_valid_before
        not_after = cert_obj.not_valid_after
        
        # Calculate validity
        now = datetime.utcnow()
        is_valid = not_before <= now <= not_after
        is_expired = now > not_after
        
        days_until_expiry = None
        if not is_expired:
            days_until_expiry = (not_after - now).days
        
        # Extract detailed extensions
        extensions = {}
        
        # Subject Alternative Names
        try:
            san_ext = cert_obj.extensions.get_extension_for_oid(x509.ExtensionOID.SUBJECT_ALTERNATIVE_NAME)
            san_names = []
            for name in san_ext.value:
                if isinstance(name, x509.DNSName):
                    san_names.append(f"DNS:{name.value}")
                elif isinstance(name, x509.IPAddress):
                    san_names.append(f"IP:{name.value}")
            extensions['subjectAltName'] = san_names
        except x509.ExtensionNotFound:
            pass
        
        # Key Usage
        try:
            key_usage_ext = cert_obj.extensions.get_extension_for_oid(x509.ExtensionOID.KEY_USAGE)
            key_usage = []
            if key_usage_ext.value.digital_signature:
                key_usage.append('digitalSignature')
            if key_usage_ext.value.key_encipherment:
                key_usage.append('keyEncipherment')
            if key_usage_ext.value.key_agreement:
                key_usage.append('keyAgreement')
            extensions['keyUsage'] = key_usage
        except x509.ExtensionNotFound:
            pass
        
        # Extended Key Usage
        try:
            ext_key_usage_ext = cert_obj.extensions.get_extension_for_oid(x509.ExtensionOID.EXTENDED_KEY_USAGE)
            ext_key_usage = []
            for usage in ext_key_usage_ext.value:
                if usage == x509.ExtendedKeyUsageOID.SERVER_AUTH:
                    ext_key_usage.append('serverAuth')
                elif usage == x509.ExtendedKeyUsageOID.CLIENT_AUTH:
                    ext_key_usage.append('clientAuth')
            extensions['extendedKeyUsage'] = ext_key_usage
        except x509.ExtensionNotFound:
            pass
        
        # Parse subject and issuer
        subject_parts = []
        for attribute in cert_obj.subject:
            subject_parts.append(f"{attribute.oid._name}={attribute.value}")
        subject = ','.join(subject_parts)
        
        issuer_parts = []
        for attribute in cert_obj.issuer:
            issuer_parts.append(f"{attribute.oid._name}={attribute.value}")
        issuer = ','.join(issuer_parts)
        
        # Get public key information
        public_key = cert_obj.public_key()
        public_key_algorithm = "Unknown"
        public_key_size = 0
        
        if hasattr(public_key, 'key_size'):
            public_key_size = public_key.key_size
            if hasattr(public_key, 'public_numbers'):
                public_key_algorithm = "RSA"
            elif hasattr(public_key, 'curve'):
                public_key_algorithm = "ECC"
        
        return CertificateInfo(
            subject=subject,
            issuer=issuer,
            serial_number=str(cert_obj.serial_number),
            version=cert_obj.version.value,
            not_before=not_before,
            not_after=not_after,
            signature_algorithm=cert_obj.signature_algorithm_oid._name,
            public_key_algorithm=public_key_algorithm,
            public_key_size=public_key_size,
            fingerprint_sha1=sha1_fingerprint,
            fingerprint_sha256=sha256_fingerprint,
            is_valid=is_valid,
            is_expired=is_expired,
            days_until_expiry=days_until_expiry,
            extensions=extensions
        )
    
    async def _verify_certificate_chain(
        self, 
        cert: x509.Certificate, 
        chain: List[bytes]
    ) -> Tuple[bool, List[str]]:
        """
        Verify certificate chain
        
        Args:
            cert: End-entity certificate
            chain: Certificate chain in DER format
            
        Returns:
            Tuple of (is_valid, list_of_errors)
        """
        errors = []
        
        try:
            # Parse chain certificates
            chain_certs = []
            for cert_der in chain:
                try:
                    chain_cert = x509.load_der_x509_certificate(cert_der)
                    chain_certs.append(chain_cert)
                except Exception as e:
                    errors.append(f"Failed to parse chain certificate: {str(e)}")
            
            if not chain_certs:
                errors.append("No valid certificates found in chain")
                return False, errors
            
            # Simplified chain verification
            # In a production environment, you would use a proper certificate validation library
            # or the system's certificate store
            
            chain_valid = True
            
            # Basic checks
            # 1. Check if the certificate's issuer matches any certificate in the chain
            cert_issuer = cert.issuer
            issuer_found = False
            
            for chain_cert in chain_certs:
                if chain_cert.subject == cert_issuer:
                    issuer_found = True
                    
                    # Check if the chain certificate is still valid
                    now = datetime.utcnow()
                    if now < chain_cert.not_valid_before or now > chain_cert.not_valid_after:
                        errors.append(f"Chain certificate expired or not yet valid: {chain_cert.subject}")
                        chain_valid = False
                    
                    # Try to verify the signature (basic check)
                    try:
                        # This is a simplified signature verification
                        # In practice, you'd need to properly verify the signature
                        public_key = chain_cert.public_key()
                        # For now, we just check that we can get the public key
                        if public_key is None:
                            errors.append("Invalid public key in chain certificate")
                            chain_valid = False
                    except Exception as e:
                        errors.append(f"Failed to verify signature: {str(e)}")
                        chain_valid = False
                    
                    break
            
            if not issuer_found:
                errors.append("Certificate issuer not found in chain")
                chain_valid = False
            
            # 2. Check for basic certificate constraints
            for chain_cert in chain_certs:
                try:
                    # Check if it's a CA certificate (if it has the CA constraint)
                    basic_constraints = None
                    try:
                        basic_constraints = chain_cert.extensions.get_extension_for_oid(
                            x509.ExtensionOID.BASIC_CONSTRAINTS
                        ).value
                        if not basic_constraints.ca:
                            errors.append(f"Chain certificate is not a CA: {chain_cert.subject}")
                    except x509.ExtensionNotFound:
                        # If no basic constraints, assume it's not a CA for intermediate certs
                        if chain_cert != chain_certs[-1]:  # Not the root
                            errors.append(f"Intermediate certificate missing basic constraints: {chain_cert.subject}")
                
                except Exception as e:
                    errors.append(f"Error checking certificate constraints: {str(e)}")
            
            return chain_valid, errors
            
        except Exception as e:
            errors.append(f"Chain validation error: {str(e)}")
            return False, errors
    
    async def _analyze_certificate_security(self, cert: x509.Certificate) -> List[str]:
        """
        Analyze certificate for security issues
        
        Args:
            cert: Certificate to analyze
            
        Returns:
            List of security issues found
        """
        issues = []
        
        # Check key size
        public_key = cert.public_key()
        if hasattr(public_key, 'key_size'):
            key_size = public_key.key_size
            if hasattr(public_key, 'public_numbers'):  # RSA
                if key_size < 2048:
                    issues.append(f"RSA key size {key_size} is below recommended minimum of 2048 bits")
            elif hasattr(public_key, 'curve'):  # ECC
                if key_size < 256:
                    issues.append(f"ECC key size {key_size} is below recommended minimum of 256 bits")
        
        # Check signature algorithm
        sig_alg = cert.signature_algorithm_oid._name.lower()
        if 'md5' in sig_alg:
            issues.append("Certificate uses MD5 signature algorithm (deprecated)")
        elif 'sha1' in sig_alg:
            issues.append("Certificate uses SHA-1 signature algorithm (deprecated)")
        
        # Check validity period
        validity_period = cert.not_valid_after - cert.not_valid_before
        if validity_period.days > 825:  # CA/Browser Forum baseline requirements
            issues.append(f"Certificate validity period ({validity_period.days} days) exceeds recommended maximum")
        
        # Check for weak extensions
        try:
            key_usage_ext = cert.extensions.get_extension_for_oid(x509.ExtensionOID.KEY_USAGE)
            if not key_usage_ext.critical:
                issues.append("Key Usage extension should be marked as critical")
        except x509.ExtensionNotFound:
            issues.append("Missing Key Usage extension")
        
        return issues
    
    async def start_expiration_monitoring(self, check_interval: int = 3600) -> None:
        """
        Start monitoring certificates for expiration
        
        Args:
            check_interval: Check interval in seconds (default: 1 hour)
        """
        if self._monitoring_active:
            return
        
        self._monitoring_active = True
        self.logger.log_certificate_operation(
            operation="start_expiration_monitoring",
            success=True,
            metadata={"check_interval": check_interval}
        )
        
        # Start background monitoring task
        asyncio.create_task(self._expiration_monitoring_loop(check_interval))
    
    async def stop_expiration_monitoring(self) -> None:
        """Stop certificate expiration monitoring"""
        self._monitoring_active = False
        self.logger.log_certificate_operation(
            operation="stop_expiration_monitoring",
            success=True,
            metadata={}
        )
    
    async def _expiration_monitoring_loop(self, check_interval: int) -> None:
        """
        Background loop for certificate expiration monitoring
        
        Args:
            check_interval: Check interval in seconds
        """
        while self._monitoring_active:
            try:
                await self._check_certificate_expirations()
                await asyncio.sleep(check_interval)
            except Exception as e:
                self.logger.log_certificate_operation(
                    operation="expiration_monitoring_loop",
                    success=False,
                    metadata={"error": str(e)}
                )
                await asyncio.sleep(check_interval)  # Continue monitoring despite errors
    
    async def _check_certificate_expirations(self) -> None:
        """Check all monitored certificates for expiration"""
        current_time = datetime.utcnow()
        
        for cache_key, cert_info in self._monitored_certificates.items():
            try:
                hostname, port = cache_key.split(':')
                port = int(port)
                
                # Calculate days until expiration
                days_until_expiry = (cert_info.not_after - current_time).days
                
                # Determine alert level
                alert_level = None
                if days_until_expiry <= self.expiration_thresholds['critical']:
                    alert_level = 'critical'
                elif days_until_expiry <= self.expiration_thresholds['warning']:
                    alert_level = 'warning'
                elif days_until_expiry <= self.expiration_thresholds['info']:
                    alert_level = 'info'
                
                # Create alert if needed
                if alert_level:
                    alert = CertificateExpirationAlert(
                        hostname=hostname,
                        port=port,
                        certificate_info=cert_info,
                        days_until_expiry=days_until_expiry,
                        alert_level=alert_level
                    )
                    
                    # Check if we already have this alert
                    existing_alert = next(
                        (a for a in self._expiration_alerts 
                         if a.hostname == hostname and a.port == port and a.alert_level == alert_level),
                        None
                    )
                    
                    if not existing_alert:
                        self._expiration_alerts.append(alert)
                        
                        # Log the alert
                        self.logger.log_security_event(
                            event_type="certificate_expiration_alert",
                            severity=alert_level,
                            source_ip=hostname,
                            details={
                                "hostname": hostname,
                                "port": port,
                                "days_until_expiry": days_until_expiry,
                                "expires_at": cert_info.not_after.isoformat()
                            }
                        )
                
            except Exception as e:
                self.logger.log_certificate_operation(
                    operation="check_certificate_expiration",
                    success=False,
                    metadata={"cache_key": cache_key, "error": str(e)}
                )
    
    async def get_expiration_alerts(
        self, 
        severity_filter: Optional[str] = None
    ) -> List[CertificateExpirationAlert]:
        """
        Get certificate expiration alerts
        
        Args:
            severity_filter: Filter by alert level ('critical', 'warning', 'info')
            
        Returns:
            List of certificate expiration alerts
        """
        alerts = self._expiration_alerts.copy()
        
        if severity_filter:
            alerts = [alert for alert in alerts if alert.alert_level == severity_filter]
        
        # Sort by days until expiry (most urgent first)
        alerts.sort(key=lambda x: x.days_until_expiry)
        
        return alerts
    
    async def add_certificate_to_monitoring(
        self, 
        hostname: str, 
        port: int = 443
    ) -> CertificateInfo:
        """
        Add a certificate to monitoring
        
        Args:
            hostname: Hostname to monitor
            port: Port number (default: 443)
            
        Returns:
            CertificateInfo object
        """
        request = CertificateValidationRequest(
            hostname=hostname,
            port=port,
            timeout=10
        )
        
        cert_info = await self.validate_certificate(request, verify_chain=True)
        
        # Certificate is automatically added to monitoring in validate_certificate
        self.logger.log_certificate_operation(
            operation="add_to_monitoring",
            success=True,
            metadata={"hostname": hostname, "port": port}
        )
        
        return cert_info
    
    async def remove_certificate_from_monitoring(self, hostname: str, port: int = 443) -> bool:
        """
        Remove a certificate from monitoring
        
        Args:
            hostname: Hostname to remove
            port: Port number (default: 443)
            
        Returns:
            True if removed, False if not found
        """
        cache_key = f"{hostname}:{port}"
        
        if cache_key in self._monitored_certificates:
            del self._monitored_certificates[cache_key]
            
            # Remove related alerts
            self._expiration_alerts = [
                alert for alert in self._expiration_alerts
                if not (alert.hostname == hostname and alert.port == port)
            ]
            
            self.logger.log_certificate_operation(
                operation="remove_from_monitoring",
                success=True,
                metadata={"hostname": hostname, "port": port}
            )
            
            return True
        
        return False
    
    def get_monitored_certificates(self) -> Dict[str, CertificateInfo]:
        """
        Get all monitored certificates
        
        Returns:
            Dictionary of monitored certificates (key: hostname:port, value: CertificateInfo)
        """
        return self._monitored_certificates.copy()
    
    def get_monitoring_status(self) -> Dict[str, Any]:
        """
        Get certificate monitoring status
        
        Returns:
            Dictionary with monitoring status information
        """
        return {
            "monitoring_active": self._monitoring_active,
            "monitored_certificates_count": len(self._monitored_certificates),
            "expiration_alerts_count": len(self._expiration_alerts),
            "expiration_thresholds": self.expiration_thresholds.copy()
        }