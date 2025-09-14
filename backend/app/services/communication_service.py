"""
Secure Communication Service for CryptoGuard Pro
Handles encrypted messaging, key exchange demonstrations, and protocol simulations
"""

import asyncio
import logging
import secrets
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple, Any
from enum import Enum

from pydantic import BaseModel
from ..services.crypto_service import CryptoService


class ProtocolType(str, Enum):
    """Supported communication protocols"""
    TLS = "tls"
    SSH = "ssh"
    IPSEC = "ipsec"
    OPENVPN = "openvpn"
    SIGNAL = "signal"
    MATRIX = "matrix"


class KeyExchangeType(str, Enum):
    """Supported key exchange methods"""
    DIFFIE_HELLMAN = "diffie_hellman"
    ECDH = "ecdh"
    RSA = "rsa"
    X25519 = "x25519"


class CommunicationRoom(BaseModel):
    """Communication room model"""
    room_id: str
    name: str
    protocol: ProtocolType
    participants: List[str] = []
    created_at: datetime
    expires_at: Optional[datetime] = None
    room_key: Optional[str] = None
    metadata: Dict[str, Any] = {}


class SecureMessage(BaseModel):
    """Secure message model"""
    message_id: str
    room_id: str
    sender_id: str
    content: str
    encrypted_content: str
    nonce: str
    timestamp: datetime
    algorithm: str
    signature: Optional[str] = None


class KeyExchangeSession(BaseModel):
    """Key exchange demonstration session"""
    session_id: str
    room_id: str
    exchange_type: KeyExchangeType
    participants: List[str]
    steps: List[Dict[str, Any]] = []
    shared_secret: Optional[str] = None
    status: str = "initiated"
    created_at: datetime


class ProtocolComparison(BaseModel):
    """Protocol comparison data"""
    protocols: Dict[str, Dict[str, Any]]
    comparison_criteria: List[str]
    recommendations: Dict[str, str]


class CommunicationService:
    """Service for handling secure communication demonstrations"""
    
    def __init__(self, crypto_service: CryptoService):
        self.crypto_service = crypto_service
        self.logger = logging.getLogger(__name__)
        
        # In-memory storage for demo purposes
        self.rooms: Dict[str, CommunicationRoom] = {}
        self.messages: Dict[str, List[SecureMessage]] = {}
        self.key_exchange_sessions: Dict[str, KeyExchangeSession] = {}
        
        # Demo keys for educational purposes
        self.demo_keys = {
            "aes_256": secrets.token_bytes(32),
            "aes_192": secrets.token_bytes(24),
            "aes_128": secrets.token_bytes(16)
        }
    
    async def create_room(
        self,
        room_id: str,
        name: str,
        protocol: ProtocolType,
        creator_id: str,
        expires_in_hours: int = 24
    ) -> CommunicationRoom:
        """Create a new communication room"""
        try:
            expires_at = datetime.utcnow() + timedelta(hours=expires_in_hours)
            
            # Generate room key for encryption
            room_key = secrets.token_hex(32)
            
            room = CommunicationRoom(
                room_id=room_id,
                name=name,
                protocol=protocol,
                participants=[creator_id],
                created_at=datetime.utcnow(),
                expires_at=expires_at,
                room_key=room_key,
                metadata={
                    "creator": creator_id,
                    "max_participants": 10,
                    "encryption_enabled": True
                }
            )
            
            self.rooms[room_id] = room
            self.messages[room_id] = []
            
            self.logger.info(f"Created communication room: {room_id} with protocol {protocol}")
            return room
            
        except Exception as e:
            self.logger.error(f"Error creating room {room_id}: {e}")
            raise
    
    async def join_room(self, room_id: str, user_id: str) -> bool:
        """Join a communication room"""
        try:
            if room_id not in self.rooms:
                return False
            
            room = self.rooms[room_id]
            
            # Check if room is expired
            if room.expires_at and datetime.utcnow() > room.expires_at:
                return False
            
            # Check participant limit
            max_participants = room.metadata.get("max_participants", 10)
            if len(room.participants) >= max_participants:
                return False
            
            if user_id not in room.participants:
                room.participants.append(user_id)
                self.logger.info(f"User {user_id} joined room {room_id}")
            
            return True
            
        except Exception as e:
            self.logger.error(f"Error joining room {room_id}: {e}")
            return False
    
    async def leave_room(self, room_id: str, user_id: str) -> bool:
        """Leave a communication room"""
        try:
            if room_id not in self.rooms:
                return False
            
            room = self.rooms[room_id]
            if user_id in room.participants:
                room.participants.remove(user_id)
                self.logger.info(f"User {user_id} left room {room_id}")
                
                # Clean up empty rooms
                if not room.participants:
                    await self.delete_room(room_id)
            
            return True
            
        except Exception as e:
            self.logger.error(f"Error leaving room {room_id}: {e}")
            return False
    
    async def send_encrypted_message(
        self,
        room_id: str,
        sender_id: str,
        content: str,
        algorithm: str = "AES-GCM"
    ) -> SecureMessage:
        """Send an encrypted message to a room"""
        try:
            if room_id not in self.rooms:
                raise ValueError(f"Room {room_id} not found")
            
            room = self.rooms[room_id]
            if sender_id not in room.participants:
                raise ValueError(f"User {sender_id} not in room {room_id}")
            
            # Encrypt the message
            room_key = room.room_key.encode() if room.room_key else self.demo_keys["aes_256"]
            encrypted_result = await self.crypto_service.encrypt_data(
                content.encode(),
                algorithm,
                room_key
            )
            
            # Create message
            message = SecureMessage(
                message_id=secrets.token_hex(16),
                room_id=room_id,
                sender_id=sender_id,
                content=content,
                encrypted_content=encrypted_result.encrypted_data.hex(),
                nonce=encrypted_result.nonce.hex(),
                timestamp=datetime.utcnow(),
                algorithm=algorithm
            )
            
            # Store message
            if room_id not in self.messages:
                self.messages[room_id] = []
            self.messages[room_id].append(message)
            
            # Keep only last 100 messages per room
            if len(self.messages[room_id]) > 100:
                self.messages[room_id] = self.messages[room_id][-100:]
            
            self.logger.info(f"Encrypted message sent in room {room_id} by {sender_id}")
            return message
            
        except Exception as e:
            self.logger.error(f"Error sending encrypted message: {e}")
            raise
    
    async def get_room_messages(
        self,
        room_id: str,
        user_id: str,
        limit: int = 50
    ) -> List[SecureMessage]:
        """Get messages from a room"""
        try:
            if room_id not in self.rooms:
                return []
            
            room = self.rooms[room_id]
            if user_id not in room.participants:
                return []
            
            messages = self.messages.get(room_id, [])
            return messages[-limit:] if messages else []
            
        except Exception as e:
            self.logger.error(f"Error getting room messages: {e}")
            return []
    
    async def start_key_exchange_demo(
        self,
        room_id: str,
        exchange_type: KeyExchangeType,
        participants: List[str]
    ) -> KeyExchangeSession:
        """Start a key exchange demonstration"""
        try:
            session_id = secrets.token_hex(16)
            
            session = KeyExchangeSession(
                session_id=session_id,
                room_id=room_id,
                exchange_type=exchange_type,
                participants=participants,
                created_at=datetime.utcnow()
            )
            
            # Generate demonstration steps based on exchange type
            if exchange_type == KeyExchangeType.DIFFIE_HELLMAN:
                session.steps = await self._generate_dh_steps()
            elif exchange_type == KeyExchangeType.ECDH:
                session.steps = await self._generate_ecdh_steps()
            elif exchange_type == KeyExchangeType.X25519:
                session.steps = await self._generate_x25519_steps()
            
            self.key_exchange_sessions[session_id] = session
            
            self.logger.info(f"Started key exchange demo: {session_id} ({exchange_type})")
            return session
            
        except Exception as e:
            self.logger.error(f"Error starting key exchange demo: {e}")
            raise
    
    async def get_protocol_comparison(
        self,
        protocols: List[ProtocolType]
    ) -> ProtocolComparison:
        """Get detailed protocol comparison"""
        try:
            protocol_data = {}
            
            for protocol in protocols:
                if protocol == ProtocolType.TLS:
                    protocol_data["TLS"] = {
                        "name": "Transport Layer Security",
                        "version": "1.3",
                        "key_exchange": ["ECDHE", "DHE", "PSK"],
                        "encryption": ["AES-256-GCM", "ChaCha20-Poly1305"],
                        "authentication": ["RSA", "ECDSA", "EdDSA"],
                        "use_cases": ["HTTPS", "Email (SMTPS)", "VPN"],
                        "security_level": "High",
                        "performance": "Good",
                        "handshake_time": "1-2 RTT",
                        "overhead": "Low",
                        "forward_secrecy": True,
                        "certificate_required": True
                    }
                elif protocol == ProtocolType.SSH:
                    protocol_data["SSH"] = {
                        "name": "Secure Shell",
                        "version": "2.0",
                        "key_exchange": ["diffie-hellman-group14-sha256", "ecdh-sha2-nistp256"],
                        "encryption": ["aes256-ctr", "chacha20-poly1305@openssh.com"],
                        "authentication": ["publickey", "password", "keyboard-interactive"],
                        "use_cases": ["Remote Shell", "File Transfer", "Port Forwarding"],
                        "security_level": "High",
                        "performance": "Excellent",
                        "handshake_time": "1 RTT",
                        "overhead": "Very Low",
                        "forward_secrecy": True,
                        "certificate_required": False
                    }
                elif protocol == ProtocolType.IPSEC:
                    protocol_data["IPSec"] = {
                        "name": "Internet Protocol Security",
                        "version": "IKEv2",
                        "key_exchange": ["Diffie-Hellman", "ECDH"],
                        "encryption": ["AES-256-CBC", "AES-256-GCM"],
                        "authentication": ["HMAC-SHA256", "AES-GMAC"],
                        "use_cases": ["Site-to-Site VPN", "Remote Access VPN", "Network Security"],
                        "security_level": "Very High",
                        "performance": "Good",
                        "handshake_time": "2-4 RTT",
                        "overhead": "Medium",
                        "forward_secrecy": True,
                        "certificate_required": True
                    }
                elif protocol == ProtocolType.OPENVPN:
                    protocol_data["OpenVPN"] = {
                        "name": "OpenVPN",
                        "version": "2.6",
                        "key_exchange": ["TLS", "Static Key"],
                        "encryption": ["AES-256-GCM", "ChaCha20-Poly1305"],
                        "authentication": ["HMAC-SHA256", "Certificate"],
                        "use_cases": ["Remote Access VPN", "Site-to-Site VPN"],
                        "security_level": "High",
                        "performance": "Good",
                        "handshake_time": "2-3 RTT",
                        "overhead": "Medium",
                        "forward_secrecy": True,
                        "certificate_required": True
                    }
            
            comparison_criteria = [
                "Security Level",
                "Performance",
                "Handshake Time",
                "Overhead",
                "Forward Secrecy",
                "Certificate Requirements",
                "Use Cases"
            ]
            
            recommendations = {
                "web_traffic": "TLS 1.3 for HTTPS connections",
                "remote_access": "SSH for command line, OpenVPN for full tunnel",
                "site_to_site": "IPSec for enterprise networks",
                "messaging": "Signal Protocol for end-to-end encryption",
                "file_transfer": "SSH/SFTP for secure file operations"
            }
            
            return ProtocolComparison(
                protocols=protocol_data,
                comparison_criteria=comparison_criteria,
                recommendations=recommendations
            )
            
        except Exception as e:
            self.logger.error(f"Error generating protocol comparison: {e}")
            raise
    
    async def simulate_vpn_tunnel(
        self,
        tunnel_type: str,
        local_endpoint: str,
        remote_endpoint: str
    ) -> Dict[str, Any]:
        """Simulate VPN tunnel establishment"""
        try:
            if tunnel_type.lower() == "ipsec":
                return await self._simulate_ipsec_tunnel(local_endpoint, remote_endpoint)
            elif tunnel_type.lower() == "openvpn":
                return await self._simulate_openvpn_tunnel(local_endpoint, remote_endpoint)
            else:
                raise ValueError(f"Unsupported tunnel type: {tunnel_type}")
                
        except Exception as e:
            self.logger.error(f"Error simulating VPN tunnel: {e}")
            raise
    
    async def _generate_dh_steps(self) -> List[Dict[str, Any]]:
        """Generate Diffie-Hellman key exchange steps"""
        # Generate demo values
        p = 2**2048 - 1  # Large prime (simplified)
        g = 2  # Generator
        a = secrets.randbelow(p)  # Alice's private key
        b = secrets.randbelow(p)  # Bob's private key
        
        return [
            {
                "step": 1,
                "title": "Parameter Agreement",
                "description": "Alice and Bob agree on public parameters",
                "data": {
                    "prime_p": f"{p} (2048-bit prime)",
                    "generator_g": str(g)
                },
                "status": "completed"
            },
            {
                "step": 2,
                "title": "Private Key Generation",
                "description": "Each party generates a private key",
                "data": {
                    "alice_private": f"a = {str(a)[:20]}... (secret)",
                    "bob_private": f"b = {str(b)[:20]}... (secret)"
                },
                "status": "completed"
            },
            {
                "step": 3,
                "title": "Public Key Computation",
                "description": "Compute public keys using g^private mod p",
                "data": {
                    "alice_public": f"A = g^a mod p = {str(pow(g, a, p))[:20]}...",
                    "bob_public": f"B = g^b mod p = {str(pow(g, b, p))[:20]}..."
                },
                "status": "completed"
            },
            {
                "step": 4,
                "title": "Public Key Exchange",
                "description": "Alice and Bob exchange their public keys",
                "data": {
                    "exchange": "Public keys sent over insecure channel"
                },
                "status": "completed"
            },
            {
                "step": 5,
                "title": "Shared Secret Computation",
                "description": "Both parties compute the same shared secret",
                "data": {
                    "alice_computation": f"s = B^a mod p",
                    "bob_computation": f"s = A^b mod p",
                    "shared_secret": f"{str(pow(pow(g, b, p), a, p))[:20]}..."
                },
                "status": "completed"
            }
        ]
    
    async def _generate_ecdh_steps(self) -> List[Dict[str, Any]]:
        """Generate ECDH key exchange steps"""
        return [
            {
                "step": 1,
                "title": "Curve Selection",
                "description": "Select elliptic curve parameters",
                "data": {
                    "curve": "P-256 (secp256r1)",
                    "base_point": "G = (x, y) on curve"
                },
                "status": "completed"
            },
            {
                "step": 2,
                "title": "Private Key Generation",
                "description": "Generate random private keys",
                "data": {
                    "alice_private": "dA = random 256-bit integer",
                    "bob_private": "dB = random 256-bit integer"
                },
                "status": "completed"
            },
            {
                "step": 3,
                "title": "Public Key Computation",
                "description": "Compute public keys as points on curve",
                "data": {
                    "alice_public": "QA = dA × G",
                    "bob_public": "QB = dB × G"
                },
                "status": "completed"
            },
            {
                "step": 4,
                "title": "Shared Secret Computation",
                "description": "Compute shared point on curve",
                "data": {
                    "alice_computation": "S = dA × QB",
                    "bob_computation": "S = dB × QA",
                    "shared_point": "S = (sx, sy) - same for both parties"
                },
                "status": "completed"
            }
        ]
    
    async def _generate_x25519_steps(self) -> List[Dict[str, Any]]:
        """Generate X25519 key exchange steps"""
        return [
            {
                "step": 1,
                "title": "Curve25519 Setup",
                "description": "Use Curve25519 for key exchange",
                "data": {
                    "curve": "Curve25519",
                    "field": "Prime field 2^255 - 19"
                },
                "status": "completed"
            },
            {
                "step": 2,
                "title": "Key Generation",
                "description": "Generate 32-byte private keys",
                "data": {
                    "alice_private": "32 random bytes (clamped)",
                    "bob_private": "32 random bytes (clamped)"
                },
                "status": "completed"
            },
            {
                "step": 3,
                "title": "Public Key Derivation",
                "description": "Derive public keys using scalar multiplication",
                "data": {
                    "alice_public": "alice_private × base_point",
                    "bob_public": "bob_private × base_point"
                },
                "status": "completed"
            },
            {
                "step": 4,
                "title": "Shared Secret",
                "description": "Compute 32-byte shared secret",
                "data": {
                    "computation": "alice_private × bob_public = bob_private × alice_public",
                    "output": "32-byte shared secret"
                },
                "status": "completed"
            }
        ]
    
    async def _simulate_ipsec_tunnel(
        self,
        local_endpoint: str,
        remote_endpoint: str
    ) -> Dict[str, Any]:
        """Simulate IPSec tunnel establishment"""
        return {
            "tunnel_type": "IPSec",
            "local_endpoint": local_endpoint,
            "remote_endpoint": remote_endpoint,
            "phases": [
                {
                    "phase": "IKE Phase 1 (Main Mode)",
                    "description": "Establish IKE SA",
                    "steps": [
                        "Policy negotiation",
                        "Diffie-Hellman key exchange",
                        "Authentication (certificates/PSK)",
                        "IKE SA established"
                    ],
                    "result": {
                        "encryption": "AES-256-CBC",
                        "authentication": "HMAC-SHA256",
                        "dh_group": "Group 14 (2048-bit)",
                        "lifetime": "8 hours"
                    },
                    "status": "completed"
                },
                {
                    "phase": "IKE Phase 2 (Quick Mode)",
                    "description": "Establish IPSec SA",
                    "steps": [
                        "IPSec policy negotiation",
                        "Key material derivation",
                        "IPSec SA creation"
                    ],
                    "result": {
                        "protocol": "ESP",
                        "mode": "Tunnel",
                        "encryption": "AES-256-GCM",
                        "authentication": "Built-in (GCM)",
                        "lifetime": "1 hour"
                    },
                    "status": "completed"
                }
            ],
            "tunnel_info": {
                "spi_inbound": secrets.token_hex(4),
                "spi_outbound": secrets.token_hex(4),
                "tunnel_subnet": "172.16.0.0/24",
                "mtu": 1436,
                "overhead": "~38 bytes per packet"
            },
            "status": "active"
        }
    
    async def _simulate_openvpn_tunnel(
        self,
        local_endpoint: str,
        remote_endpoint: str
    ) -> Dict[str, Any]:
        """Simulate OpenVPN tunnel establishment"""
        return {
            "tunnel_type": "OpenVPN",
            "local_endpoint": local_endpoint,
            "remote_endpoint": remote_endpoint,
            "connection_steps": [
                {
                    "step": "TCP/UDP Connection",
                    "description": "Establish transport connection",
                    "status": "completed",
                    "details": "TCP 1194 or UDP 1194"
                },
                {
                    "step": "TLS Handshake",
                    "description": "Establish control channel",
                    "status": "completed",
                    "details": {
                        "tls_version": "1.3",
                        "cipher": "TLS_AES_256_GCM_SHA384",
                        "certificate_verification": "passed"
                    }
                },
                {
                    "step": "Authentication",
                    "description": "User authentication",
                    "status": "completed",
                    "details": "Certificate + username/password"
                },
                {
                    "step": "Key Exchange",
                    "description": "Generate data channel keys",
                    "status": "completed",
                    "details": {
                        "method": "TLS-PRF",
                        "key_size": "256 bits",
                        "iv_size": "128 bits"
                    }
                },
                {
                    "step": "Tunnel Interface",
                    "description": "Create virtual network interface",
                    "status": "active",
                    "details": {
                        "interface": "tun0",
                        "ip_address": "10.8.0.2/24",
                        "gateway": "10.8.0.1"
                    }
                }
            ],
            "encryption_info": {
                "data_cipher": "AES-256-GCM",
                "auth_digest": "SHA256",
                "control_channel": "TLS 1.3",
                "compression": "LZ4"
            },
            "status": "connected"
        }
    
    async def delete_room(self, room_id: str) -> bool:
        """Delete a communication room"""
        try:
            if room_id in self.rooms:
                del self.rooms[room_id]
            if room_id in self.messages:
                del self.messages[room_id]
            
            # Clean up related key exchange sessions
            sessions_to_remove = [
                session_id for session_id, session in self.key_exchange_sessions.items()
                if session.room_id == room_id
            ]
            for session_id in sessions_to_remove:
                del self.key_exchange_sessions[session_id]
            
            self.logger.info(f"Deleted room: {room_id}")
            return True
            
        except Exception as e:
            self.logger.error(f"Error deleting room {room_id}: {e}")
            return False
    
    def get_room_info(self, room_id: str) -> Optional[CommunicationRoom]:
        """Get room information"""
        return self.rooms.get(room_id)
    
    def list_active_rooms(self) -> List[CommunicationRoom]:
        """List all active rooms"""
        now = datetime.utcnow()
        return [
            room for room in self.rooms.values()
            if not room.expires_at or room.expires_at > now
        ]


# Global service instance
_communication_service = None


def get_communication_service() -> CommunicationService:
    """Get the global communication service instance"""
    global _communication_service
    if _communication_service is None:
        from .crypto_service import get_crypto_service
        _communication_service = CommunicationService(get_crypto_service())
    return _communication_service