"""
Tests for the Communication Service
"""

import pytest
import asyncio
from datetime import datetime, timedelta
from unittest.mock import Mock, AsyncMock

from app.services.communication_service import (
    CommunicationService,
    CommunicationRoom,
    SecureMessage,
    KeyExchangeSession,
    ProtocolType,
    KeyExchangeType
)
from app.services.crypto_service import CryptoService


@pytest.fixture
def mock_crypto_service():
    """Mock crypto service for testing"""
    crypto_service = Mock(spec=CryptoService)
    crypto_service.encrypt_data = AsyncMock()
    crypto_service.encrypt_data.return_value = Mock(
        encrypted_data=b'encrypted_data',
        nonce=b'test_nonce'
    )
    crypto_service.generate_key_pair = AsyncMock()
    crypto_service.generate_key_pair.return_value = Mock(
        public_key='test_public_key_data',
        private_key='test_private_key_data'
    )
    return crypto_service


@pytest.fixture
def communication_service(mock_crypto_service):
    """Communication service instance for testing"""
    return CommunicationService(mock_crypto_service)


class TestCommunicationService:
    """Test cases for CommunicationService"""

    @pytest.mark.asyncio
    async def test_create_room(self, communication_service):
        """Test creating a communication room"""
        room_id = "test_room_123"
        name = "Test Room"
        protocol = ProtocolType.TLS
        creator_id = "user_123"

        room = await communication_service.create_room(
            room_id=room_id,
            name=name,
            protocol=protocol,
            creator_id=creator_id
        )

        assert isinstance(room, CommunicationRoom)
        assert room.room_id == room_id
        assert room.name == name
        assert room.protocol == protocol
        assert creator_id in room.participants
        assert room.room_key is not None
        assert room_id in communication_service.rooms

    @pytest.mark.asyncio
    async def test_join_room(self, communication_service):
        """Test joining a communication room"""
        # Create a room first
        room_id = "test_room_123"
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )

        # Join the room
        user_id = "user_456"
        result = await communication_service.join_room(room_id, user_id)

        assert result is True
        room = communication_service.rooms[room_id]
        assert user_id in room.participants

    @pytest.mark.asyncio
    async def test_join_nonexistent_room(self, communication_service):
        """Test joining a room that doesn't exist"""
        result = await communication_service.join_room("nonexistent", "user_123")
        assert result is False

    @pytest.mark.asyncio
    async def test_join_expired_room(self, communication_service):
        """Test joining an expired room"""
        room_id = "expired_room"
        room = await communication_service.create_room(
            room_id=room_id,
            name="Expired Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )
        
        # Set expiration to past
        room.expires_at = datetime.utcnow() - timedelta(hours=1)

        result = await communication_service.join_room(room_id, "user_123")
        assert result is False

    @pytest.mark.asyncio
    async def test_leave_room(self, communication_service):
        """Test leaving a communication room"""
        # Create and join room
        room_id = "test_room_123"
        user_id = "user_456"
        
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )
        await communication_service.join_room(room_id, user_id)

        # Leave the room
        result = await communication_service.leave_room(room_id, user_id)

        assert result is True
        room = communication_service.rooms[room_id]
        assert user_id not in room.participants

    @pytest.mark.asyncio
    async def test_leave_room_cleanup_empty(self, communication_service):
        """Test that empty rooms are cleaned up when last user leaves"""
        room_id = "test_room_123"
        creator_id = "creator"
        
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id=creator_id
        )

        # Creator leaves (last participant)
        result = await communication_service.leave_room(room_id, creator_id)

        assert result is True
        assert room_id not in communication_service.rooms

    @pytest.mark.asyncio
    async def test_send_encrypted_message(self, communication_service, mock_crypto_service):
        """Test sending an encrypted message"""
        # Create room and join
        room_id = "test_room_123"
        sender_id = "user_123"
        
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id=sender_id
        )

        # Send message
        content = "Hello, encrypted world!"
        message = await communication_service.send_encrypted_message(
            room_id=room_id,
            sender_id=sender_id,
            content=content
        )

        assert isinstance(message, SecureMessage)
        assert message.room_id == room_id
        assert message.sender_id == sender_id
        assert message.content == content
        assert message.encrypted_content is not None
        assert message.nonce is not None
        
        # Verify crypto service was called
        mock_crypto_service.encrypt_data.assert_called_once()

        # Verify message is stored
        assert room_id in communication_service.messages
        assert message in communication_service.messages[room_id]

    @pytest.mark.asyncio
    async def test_send_message_unauthorized_user(self, communication_service):
        """Test sending message from user not in room"""
        room_id = "test_room_123"
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )

        with pytest.raises(ValueError, match="not in room"):
            await communication_service.send_encrypted_message(
                room_id=room_id,
                sender_id="unauthorized_user",
                content="Unauthorized message"
            )

    @pytest.mark.asyncio
    async def test_get_room_messages(self, communication_service):
        """Test retrieving room messages"""
        # Create room and send messages
        room_id = "test_room_123"
        user_id = "user_123"
        
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id=user_id
        )

        # Send multiple messages
        for i in range(3):
            await communication_service.send_encrypted_message(
                room_id=room_id,
                sender_id=user_id,
                content=f"Message {i}"
            )

        # Get messages
        messages = await communication_service.get_room_messages(room_id, user_id)

        assert len(messages) == 3
        assert all(isinstance(msg, SecureMessage) for msg in messages)
        assert messages[0].content == "Message 0"
        assert messages[2].content == "Message 2"

    @pytest.mark.asyncio
    async def test_get_messages_unauthorized_user(self, communication_service):
        """Test getting messages from unauthorized user"""
        room_id = "test_room_123"
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )

        messages = await communication_service.get_room_messages(room_id, "unauthorized_user")
        assert messages == []

    @pytest.mark.asyncio
    async def test_start_key_exchange_demo(self, communication_service):
        """Test starting a key exchange demonstration"""
        room_id = "test_room_123"
        participants = ["alice", "bob"]

        session = await communication_service.start_key_exchange_demo(
            room_id=room_id,
            exchange_type=KeyExchangeType.DIFFIE_HELLMAN,
            participants=participants
        )

        assert isinstance(session, KeyExchangeSession)
        assert session.room_id == room_id
        assert session.exchange_type == KeyExchangeType.DIFFIE_HELLMAN
        assert session.participants == participants
        assert len(session.steps) > 0
        assert session.session_id in communication_service.key_exchange_sessions

    @pytest.mark.asyncio
    async def test_key_exchange_demo_ecdh(self, communication_service):
        """Test ECDH key exchange demonstration"""
        session = await communication_service.start_key_exchange_demo(
            room_id="test_room",
            exchange_type=KeyExchangeType.ECDH,
            participants=["alice", "bob"]
        )

        assert session.exchange_type == KeyExchangeType.ECDH
        assert len(session.steps) > 0
        
        # Check for ECDH-specific steps
        step_titles = [step["title"] for step in session.steps]
        assert "Curve Selection" in step_titles

    @pytest.mark.asyncio
    async def test_key_exchange_demo_x25519(self, communication_service):
        """Test X25519 key exchange demonstration"""
        session = await communication_service.start_key_exchange_demo(
            room_id="test_room",
            exchange_type=KeyExchangeType.X25519,
            participants=["alice", "bob"]
        )

        assert session.exchange_type == KeyExchangeType.X25519
        assert len(session.steps) > 0
        
        # Check for X25519-specific steps
        step_titles = [step["title"] for step in session.steps]
        assert "Curve25519 Setup" in step_titles

    @pytest.mark.asyncio
    async def test_get_protocol_comparison(self, communication_service):
        """Test getting protocol comparison"""
        protocols = [ProtocolType.TLS, ProtocolType.SSH]
        
        comparison = await communication_service.get_protocol_comparison(protocols)

        assert "TLS" in comparison.protocols
        assert "SSH" in comparison.protocols
        assert len(comparison.comparison_criteria) > 0
        assert len(comparison.recommendations) > 0

        # Check TLS protocol data
        tls_info = comparison.protocols["TLS"]
        assert tls_info["name"] == "Transport Layer Security"
        assert tls_info["version"] == "1.3"
        assert "security_level" in tls_info
        assert "performance" in tls_info

    @pytest.mark.asyncio
    async def test_simulate_ipsec_tunnel(self, communication_service):
        """Test IPSec tunnel simulation"""
        result = await communication_service.simulate_vpn_tunnel(
            tunnel_type="ipsec",
            local_endpoint="192.168.1.1",
            remote_endpoint="10.0.0.1"
        )

        assert result["tunnel_type"] == "IPSec"
        assert result["local_endpoint"] == "192.168.1.1"
        assert result["remote_endpoint"] == "10.0.0.1"
        assert "phases" in result
        assert len(result["phases"]) >= 2  # IKE Phase 1 & 2
        assert "tunnel_info" in result

    @pytest.mark.asyncio
    async def test_simulate_openvpn_tunnel(self, communication_service):
        """Test OpenVPN tunnel simulation"""
        result = await communication_service.simulate_vpn_tunnel(
            tunnel_type="openvpn",
            local_endpoint="192.168.1.1",
            remote_endpoint="10.0.0.1"
        )

        assert result["tunnel_type"] == "OpenVPN"
        assert result["local_endpoint"] == "192.168.1.1"
        assert result["remote_endpoint"] == "10.0.0.1"
        assert "connection_steps" in result
        assert "encryption_info" in result

    @pytest.mark.asyncio
    async def test_simulate_unsupported_tunnel(self, communication_service):
        """Test simulating unsupported tunnel type"""
        with pytest.raises(ValueError, match="Unsupported tunnel type"):
            await communication_service.simulate_vpn_tunnel(
                tunnel_type="unsupported",
                local_endpoint="192.168.1.1",
                remote_endpoint="10.0.0.1"
            )

    @pytest.mark.asyncio
    async def test_delete_room(self, communication_service):
        """Test deleting a room"""
        room_id = "test_room_123"
        
        # Create room and add some data
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )
        
        await communication_service.send_encrypted_message(
            room_id=room_id,
            sender_id="creator",
            content="Test message"
        )
        
        await communication_service.start_key_exchange_demo(
            room_id=room_id,
            exchange_type=KeyExchangeType.DIFFIE_HELLMAN,
            participants=["alice", "bob"]
        )

        # Delete room
        result = await communication_service.delete_room(room_id)

        assert result is True
        assert room_id not in communication_service.rooms
        assert room_id not in communication_service.messages
        
        # Check that key exchange sessions are cleaned up
        remaining_sessions = [
            session for session in communication_service.key_exchange_sessions.values()
            if session.room_id == room_id
        ]
        assert len(remaining_sessions) == 0

    def test_get_room_info(self, communication_service):
        """Test getting room information"""
        # Non-existent room
        info = communication_service.get_room_info("nonexistent")
        assert info is None

    def test_list_active_rooms(self, communication_service):
        """Test listing active rooms"""
        # Initially empty
        rooms = communication_service.list_active_rooms()
        assert len(rooms) == 0

    @pytest.mark.asyncio
    async def test_message_limit_enforcement(self, communication_service):
        """Test that message history is limited to prevent memory issues"""
        room_id = "test_room_123"
        user_id = "user_123"
        
        await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id=user_id
        )

        # Send more than 100 messages
        for i in range(105):
            await communication_service.send_encrypted_message(
                room_id=room_id,
                sender_id=user_id,
                content=f"Message {i}"
            )

        messages = communication_service.messages[room_id]
        assert len(messages) == 100  # Should be limited to 100
        
        # Should keep the most recent messages
        assert messages[0].content == "Message 5"  # First 5 should be removed
        assert messages[-1].content == "Message 104"

    @pytest.mark.asyncio
    async def test_room_participant_limit(self, communication_service):
        """Test room participant limit"""
        room_id = "test_room_123"
        
        room = await communication_service.create_room(
            room_id=room_id,
            name="Test Room",
            protocol=ProtocolType.TLS,
            creator_id="creator"
        )
        
        # Set a low participant limit for testing
        room.metadata["max_participants"] = 2

        # First join should succeed
        result1 = await communication_service.join_room(room_id, "user1")
        assert result1 is True

        # Second join should fail (creator + user1 + user2 = 3 > 2)
        result2 = await communication_service.join_room(room_id, "user2")
        assert result2 is False


class TestCommunicationModels:
    """Test cases for communication models"""

    def test_communication_room_model(self):
        """Test CommunicationRoom model"""
        room = CommunicationRoom(
            room_id="test_room",
            name="Test Room",
            protocol=ProtocolType.TLS,
            created_at=datetime.utcnow()
        )

        assert room.room_id == "test_room"
        assert room.name == "Test Room"
        assert room.protocol == ProtocolType.TLS
        assert isinstance(room.participants, list)
        assert isinstance(room.metadata, dict)

    def test_secure_message_model(self):
        """Test SecureMessage model"""
        message = SecureMessage(
            message_id="msg_123",
            room_id="room_123",
            sender_id="user_123",
            content="Hello",
            encrypted_content="encrypted_hello",
            nonce="test_nonce",
            timestamp=datetime.utcnow(),
            algorithm="AES-256-GCM"
        )

        assert message.message_id == "msg_123"
        assert message.room_id == "room_123"
        assert message.sender_id == "user_123"
        assert message.content == "Hello"
        assert message.algorithm == "AES-256-GCM"

    def test_key_exchange_session_model(self):
        """Test KeyExchangeSession model"""
        session = KeyExchangeSession(
            session_id="session_123",
            room_id="room_123",
            exchange_type=KeyExchangeType.ECDH,
            participants=["alice", "bob"],
            created_at=datetime.utcnow()
        )

        assert session.session_id == "session_123"
        assert session.room_id == "room_123"
        assert session.exchange_type == KeyExchangeType.ECDH
        assert session.participants == ["alice", "bob"]
        assert session.status == "initiated"
        assert isinstance(session.steps, list)