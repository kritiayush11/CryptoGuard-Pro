"""
Unit tests for network monitoring service
"""

import asyncio
import pytest
from unittest.mock import Mock, patch, MagicMock, AsyncMock
from datetime import datetime, timedelta
from collections import namedtuple

from app.services.network_service import NetworkMonitor, NetworkServiceError, PortScanDetectionError, CertificateValidationError
from app.models.network import (
    NetworkStats, NetworkConnection, PortScanEvent, CertificateInfo,
    NetworkAlert, SeverityLevel, ConnectionState, NetworkMonitoringRequest,
    CertificateValidationRequest
)


# Mock psutil objects
MockNetIOCounters = namedtuple('NetIOCounters', [
    'bytes_sent', 'bytes_recv', 'packets_sent', 'packets_recv',
    'errin', 'errout', 'dropin', 'dropout'
])

MockConnection = namedtuple('Connection', ['laddr', 'raddr', 'status', 'pid'])
MockAddress = namedtuple('Address', ['ip', 'port'])
MockProcess = namedtuple('Process', ['name'])


class TestNetworkMonitor:
    """Test cases for NetworkMonitor class"""
    
    @pytest.fixture
    def network_monitor(self):
        """Create a NetworkMonitor instance for testing"""
        return NetworkMonitor()
    
    @pytest.fixture
    def mock_net_io_counters(self):
        """Mock network I/O counters"""
        return MockNetIOCounters(
            bytes_sent=1024000,
            bytes_recv=2048000,
            packets_sent=1500,
            packets_recv=2000,
            errin=0,
            errout=0,
            dropin=0,
            dropout=0
        )
    
    @pytest.fixture
    def mock_connections(self):
        """Mock network connections"""
        return [
            MockConnection(
                laddr=MockAddress('192.168.1.100', 8080),
                raddr=MockAddress('203.0.113.1', 443),
                status='ESTABLISHED',
                pid=1234
            ),
            MockConnection(
                laddr=MockAddress('0.0.0.0', 80),
                raddr=None,
                status='LISTEN',
                pid=5678
            ),
            MockConnection(
                laddr=MockAddress('192.168.1.100', 12345),
                raddr=MockAddress('203.0.113.2', 22),
                status='SYN_SENT',
                pid=9999
            )
        ]
    
    @pytest.mark.asyncio
    async def test_get_network_stats_success(self, network_monitor, mock_net_io_counters):
        """Test successful network statistics retrieval"""
        with patch('psutil.net_io_counters', return_value=mock_net_io_counters), \
             patch('psutil.net_connections', return_value=[Mock(status='ESTABLISHED')] * 5):
            
            stats = await network_monitor.get_network_stats()
            
            assert isinstance(stats, NetworkStats)
            assert stats.bytes_sent == 1024000
            assert stats.bytes_recv == 2048000
            assert stats.packets_sent == 1500
            assert stats.packets_recv == 2000
            assert stats.active_connections == 5
            assert isinstance(stats.timestamp, datetime)
    
    @pytest.mark.asyncio
    async def test_get_network_stats_error(self, network_monitor):
        """Test network statistics retrieval error handling"""
        with patch('psutil.net_io_counters', side_effect=Exception("Network error")):
            
            with pytest.raises(NetworkServiceError) as exc_info:
                await network_monitor.get_network_stats()
            
            assert "Failed to get network statistics" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_get_network_connections_success(self, network_monitor, mock_connections):
        """Test successful network connections retrieval"""
        mock_process = Mock()
        mock_process.name.return_value = "python"
        
        with patch('psutil.net_connections', return_value=mock_connections), \
             patch('psutil.Process', return_value=mock_process):
            
            connections = await network_monitor.get_network_connections(include_processes=True)
            
            assert len(connections) == 3
            assert all(isinstance(conn, NetworkConnection) for conn in connections)
            
            # Check first connection
            conn1 = connections[0]
            assert conn1.local_address == '192.168.1.100'
            assert conn1.local_port == 8080
            assert conn1.remote_address == '203.0.113.1'
            assert conn1.remote_port == 443
            assert conn1.status == ConnectionState.ESTABLISHED
            assert conn1.pid == 1234
            assert conn1.process_name == "python"
            
            # Check listening connection
            conn2 = connections[1]
            assert conn2.local_address == '0.0.0.0'
            assert conn2.local_port == 80
            assert conn2.remote_address is None
            assert conn2.status == ConnectionState.LISTEN
    
    @pytest.mark.asyncio
    async def test_get_network_connections_without_processes(self, network_monitor, mock_connections):
        """Test network connections retrieval without process information"""
        with patch('psutil.net_connections', return_value=mock_connections):
            
            connections = await network_monitor.get_network_connections(include_processes=False)
            
            assert len(connections) == 3
            for conn in connections:
                assert conn.process_name is None
    
    @pytest.mark.asyncio
    async def test_get_network_connections_process_error(self, network_monitor, mock_connections):
        """Test network connections retrieval with process access error"""
        with patch('psutil.net_connections', return_value=mock_connections), \
             patch('psutil.Process', side_effect=Exception("Access denied")):
            
            connections = await network_monitor.get_network_connections(include_processes=True)
            
            # Should still return connections, but with unknown process names
            assert len(connections) == 3
            for conn in connections:
                if conn.pid:
                    assert conn.process_name == "unknown"
    
    @pytest.mark.asyncio
    async def test_start_stop_port_scan_detection(self, network_monitor):
        """Test starting and stopping port scan detection"""
        assert not network_monitor._scan_detection_active
        
        # Start detection
        await network_monitor.start_port_scan_detection()
        assert network_monitor._scan_detection_active
        
        # Starting again should not cause issues
        await network_monitor.start_port_scan_detection()
        assert network_monitor._scan_detection_active
        
        # Stop detection
        await network_monitor.stop_port_scan_detection()
        assert not network_monitor._scan_detection_active
    
    @pytest.mark.asyncio
    async def test_analyze_ip_for_scanning_detection(self, network_monitor):
        """Test port scan detection for a specific IP"""
        source_ip = "203.0.113.50"
        current_time = 1000.0
        
        # Create mock connections that simulate a port scan
        scan_connections = []
        for port in [22, 80, 443, 8080, 3389]:
            conn = NetworkConnection(
                local_address="192.168.1.100",
                local_port=port,
                remote_address=source_ip,
                remote_port=12345,
                status=ConnectionState.SYN_SENT,
                pid=None,
                process_name=None,
                timestamp=datetime.utcnow()
            )
            scan_connections.append(conn)
        
        # Analyze the IP for scanning behavior
        await network_monitor._analyze_ip_for_scanning(source_ip, scan_connections, current_time)
        
        # Check that scan event was detected
        assert len(network_monitor._scan_events) == 1
        scan_event = network_monitor._scan_events[0]
        
        assert scan_event.source_ip == source_ip
        assert len(scan_event.target_ports) == 5
        assert set(scan_event.target_ports) == {22, 80, 443, 8080, 3389}
        assert scan_event.scan_type == "TCP SYN"
        assert scan_event.severity in [SeverityLevel.LOW, SeverityLevel.MEDIUM, SeverityLevel.HIGH]
        
        # Check that IP is marked as known scanner
        assert source_ip in network_monitor._known_scanners
    
    def test_calculate_scan_severity_low(self, network_monitor):
        """Test scan severity calculation for low severity scan"""
        severity = network_monitor._calculate_scan_severity(
            port_count=5,
            connection_rate=2.0,
            ports=[8080, 8081, 8082, 8083, 8084]
        )
        assert severity == SeverityLevel.LOW
    
    def test_calculate_scan_severity_medium(self, network_monitor):
        """Test scan severity calculation for medium severity scan"""
        severity = network_monitor._calculate_scan_severity(
            port_count=15,
            connection_rate=15.0,
            ports=[22, 80, 443] + list(range(8000, 8012))
        )
        assert severity in [SeverityLevel.MEDIUM, SeverityLevel.HIGH]
    
    def test_calculate_scan_severity_high(self, network_monitor):
        """Test scan severity calculation for high severity scan"""
        severity = network_monitor._calculate_scan_severity(
            port_count=100,
            connection_rate=50.0,
            ports=[22, 80, 443, 3389, 5900] + list(range(1000, 1095))
        )
        assert severity in [SeverityLevel.HIGH, SeverityLevel.CRITICAL]
    
    def test_calculate_scan_severity_critical(self, network_monitor):
        """Test scan severity calculation for critical severity scan"""
        severity = network_monitor._calculate_scan_severity(
            port_count=200,
            connection_rate=100.0,
            ports=[22, 80, 443, 3389, 5900] + list(range(1, 200))
        )
        assert severity == SeverityLevel.CRITICAL
    
    @pytest.mark.asyncio
    async def test_get_scan_events_filtering(self, network_monitor):
        """Test scan events retrieval with filtering"""
        # Add some test scan events
        now = datetime.utcnow()
        old_event = PortScanEvent(
            source_ip="203.0.113.1",
            target_ports=[22, 80],
            scan_type="TCP SYN",
            duration=1.0,
            packets_count=10,
            severity=SeverityLevel.LOW,
            timestamp=now - timedelta(hours=2)
        )
        
        recent_event = PortScanEvent(
            source_ip="203.0.113.2",
            target_ports=[443, 8080],
            scan_type="TCP SYN",
            duration=2.0,
            packets_count=20,
            severity=SeverityLevel.HIGH,
            timestamp=now - timedelta(minutes=30)
        )
        
        network_monitor._scan_events = [old_event, recent_event]
        
        # Test filtering by time
        recent_events = await network_monitor.get_scan_events(since=now - timedelta(hours=1))
        assert len(recent_events) == 1
        assert recent_events[0].source_ip == "203.0.113.2"
        
        # Test filtering by severity
        high_severity_events = await network_monitor.get_scan_events(severity_filter=SeverityLevel.HIGH)
        assert len(high_severity_events) == 1
        assert high_severity_events[0].severity == SeverityLevel.HIGH
        
        # Test no filtering
        all_events = await network_monitor.get_scan_events()
        assert len(all_events) == 2
    
    @pytest.mark.asyncio
    async def test_validate_certificate_success(self, network_monitor):
        """Test successful certificate validation"""
        request = CertificateValidationRequest(
            hostname="example.com",
            port=443,
            timeout=10
        )
        
        # Mock certificate data
        mock_cert_dict = {
            'subject': [['CN', 'example.com']],
            'issuer': [['CN', 'Test CA']],
            'serialNumber': '12345',
            'version': 3,
            'notBefore': 'Jan  1 00:00:00 2024 GMT',
            'notAfter': 'Apr  1 00:00:00 2024 GMT',
            'signatureAlgorithm': 'sha256WithRSAEncryption',
            'subjectAltName': [('DNS', 'example.com'), ('DNS', 'www.example.com')]
        }
        
        mock_cert_der = b'mock_certificate_data'
        
        mock_socket = Mock()
        mock_ssl_socket = Mock()
        mock_ssl_socket.getpeercert.return_value = mock_cert_dict
        mock_ssl_socket.getpeercert.side_effect = [mock_cert_der, mock_cert_dict]
        
        with patch('socket.create_connection', return_value=mock_socket), \
             patch('ssl.create_default_context') as mock_context, \
             patch.object(mock_socket, '__enter__', return_value=mock_socket), \
             patch.object(mock_socket, '__exit__', return_value=None):
            
            mock_context.return_value.wrap_socket.return_value.__enter__.return_value = mock_ssl_socket
            mock_context.return_value.wrap_socket.return_value.__exit__.return_value = None
            
            cert_info = await network_monitor.validate_certificate(request)
            
            assert isinstance(cert_info, CertificateInfo)
            assert cert_info.subject == "CN=example.com"
            assert cert_info.issuer == "CN=Test CA"
            assert cert_info.serial_number == "12345"
            assert 'subjectAltName' in cert_info.extensions
    
    @pytest.mark.asyncio
    async def test_validate_certificate_connection_error(self, network_monitor):
        """Test certificate validation with connection error"""
        request = CertificateValidationRequest(
            hostname="nonexistent.example.com",
            port=443,
            timeout=5
        )
        
        with patch('socket.create_connection', side_effect=ConnectionError("Connection failed")):
            
            with pytest.raises(CertificateValidationError) as exc_info:
                await network_monitor.validate_certificate(request)
            
            assert "Certificate validation failed" in str(exc_info.value)
            assert "nonexistent.example.com:443" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_start_monitoring_basic(self, network_monitor):
        """Test basic network monitoring functionality"""
        request = NetworkMonitoringRequest(
            duration=1,  # Short duration for testing
            include_processes=True,
            scan_detection=False
        )
        
        mock_stats = NetworkStats(
            bytes_sent=1000,
            bytes_recv=2000,
            packets_sent=10,
            packets_recv=20,
            errin=0,
            errout=0,
            dropin=0,
            dropout=0,
            active_connections=5,
            timestamp=datetime.utcnow()
        )
        
        mock_connections = [
            NetworkConnection(
                local_address="127.0.0.1",
                local_port=8080,
                remote_address=None,
                remote_port=None,
                status=ConnectionState.LISTEN,
                pid=1234,
                process_name="python",
                timestamp=datetime.utcnow()
            )
        ]
        
        with patch.object(network_monitor, 'get_network_stats', return_value=mock_stats), \
             patch.object(network_monitor, 'get_network_connections', return_value=mock_connections), \
             patch.object(network_monitor, 'get_scan_events', return_value=[]):
            
            responses = []
            async for response in network_monitor.start_monitoring(request):
                responses.append(response)
                if len(responses) >= 1:  # Get at least one response
                    break
            
            assert len(responses) >= 1
            response = responses[0]
            assert response.stats == mock_stats
            assert response.connections == mock_connections
            assert response.scan_events == []
            assert response.monitoring_duration >= 0
    
    @pytest.mark.asyncio
    async def test_stop_monitoring(self, network_monitor):
        """Test stopping network monitoring"""
        # Start monitoring
        network_monitor._monitoring_active = True
        network_monitor._scan_detection_active = True
        
        await network_monitor.stop_monitoring()
        
        assert not network_monitor._monitoring_active
        assert not network_monitor._scan_detection_active
    
    def test_get_monitoring_status(self, network_monitor):
        """Test getting monitoring status"""
        # Initial status
        status = network_monitor.get_monitoring_status()
        assert not status["monitoring_active"]
        assert not status["scan_detection_active"]
        assert status["known_scanners_count"] == 0
        assert status["scan_events_count"] == 0
        
        # Add some test data
        network_monitor._monitoring_active = True
        network_monitor._scan_detection_active = True
        network_monitor._known_scanners.add("203.0.113.1")
        network_monitor._scan_events.append(Mock())
        
        status = network_monitor.get_monitoring_status()
        assert status["monitoring_active"]
        assert status["scan_detection_active"]
        assert status["known_scanners_count"] == 1
        assert status["scan_events_count"] == 1
    
    @pytest.mark.asyncio
    async def test_analyze_connections_for_scans_error_handling(self, network_monitor):
        """Test error handling in scan analysis"""
        with patch.object(network_monitor, 'get_network_connections', side_effect=Exception("Network error")):
            
            with pytest.raises(PortScanDetectionError) as exc_info:
                await network_monitor._analyze_connections_for_scans()
            
            assert "Failed to analyze connections for scans" in str(exc_info.value)
    
    @pytest.mark.asyncio
    async def test_parse_certificate_info(self, network_monitor):
        """Test certificate information parsing"""
        cert_dict = {
            'subject': [['CN', 'test.example.com'], ['O', 'Test Org']],
            'issuer': [['CN', 'Test CA'], ['O', 'Test CA Org']],
            'serialNumber': '123456789',
            'version': 3,
            'notBefore': 'Jan  1 00:00:00 2024 GMT',
            'notAfter': 'Dec 31 23:59:59 2024 GMT',
            'signatureAlgorithm': 'sha256WithRSAEncryption',
            'subjectAltName': [('DNS', 'test.example.com'), ('DNS', '*.test.example.com')]
        }
        
        cert_der = b'mock_certificate_der_data'
        
        cert_info = await network_monitor._parse_certificate_info(cert_der, cert_dict)
        
        assert cert_info.subject == "CN=test.example.com,O=Test Org"
        assert cert_info.issuer == "CN=Test CA,O=Test CA Org"
        assert cert_info.serial_number == "123456789"
        assert cert_info.version == 3
        assert cert_info.signature_algorithm == "sha256WithRSAEncryption"
        assert cert_info.extensions['subjectAltName'] == ['test.example.com', '*.test.example.com']
        assert isinstance(cert_info.not_before, datetime)
        assert isinstance(cert_info.not_after, datetime)
        assert isinstance(cert_info.is_valid, bool)
        assert isinstance(cert_info.is_expired, bool)


class TestNetworkModels:
    """Test cases for network data models"""
    
    def test_network_stats_model(self):
        """Test NetworkStats model validation"""
        stats = NetworkStats(
            bytes_sent=1000,
            bytes_recv=2000,
            packets_sent=10,
            packets_recv=20,
            errin=0,
            errout=0,
            dropin=0,
            dropout=0,
            active_connections=5
        )
        
        assert stats.bytes_sent == 1000
        assert stats.bytes_recv == 2000
        assert stats.active_connections == 5
        assert isinstance(stats.timestamp, datetime)
    
    def test_network_connection_model(self):
        """Test NetworkConnection model validation"""
        conn = NetworkConnection(
            local_address="192.168.1.100",
            local_port=8080,
            remote_address="203.0.113.1",
            remote_port=443,
            status=ConnectionState.ESTABLISHED,
            pid=1234,
            process_name="python"
        )
        
        assert conn.local_address == "192.168.1.100"
        assert conn.local_port == 8080
        assert conn.status == ConnectionState.ESTABLISHED
        assert conn.pid == 1234
        assert isinstance(conn.timestamp, datetime)
    
    def test_port_scan_event_model(self):
        """Test PortScanEvent model validation"""
        event = PortScanEvent(
            source_ip="203.0.113.50",
            target_ports=[22, 80, 443],
            scan_type="TCP SYN",
            duration=2.5,
            packets_count=100,
            severity=SeverityLevel.MEDIUM
        )
        
        assert event.source_ip == "203.0.113.50"
        assert event.target_ports == [22, 80, 443]
        assert event.severity == SeverityLevel.MEDIUM
        assert isinstance(event.timestamp, datetime)
    
    def test_certificate_info_model(self):
        """Test CertificateInfo model validation"""
        cert = CertificateInfo(
            subject="CN=example.com",
            issuer="CN=Test CA",
            serial_number="123456",
            version=3,
            not_before=datetime(2024, 1, 1),
            not_after=datetime(2024, 12, 31),
            signature_algorithm="sha256WithRSAEncryption",
            public_key_algorithm="RSA",
            public_key_size=2048,
            fingerprint_sha1="A1:B2:C3:D4:E5",
            fingerprint_sha256="12:34:56:78:9A",
            is_valid=True,
            is_expired=False,
            days_until_expiry=365
        )
        
        assert cert.subject == "CN=example.com"
        assert cert.public_key_size == 2048
        assert cert.is_valid is True
        assert cert.days_until_expiry == 365
    
    def test_network_alert_model(self):
        """Test NetworkAlert model validation"""
        alert = NetworkAlert(
            alert_id="alert_123",
            alert_type="port_scan",
            severity=SeverityLevel.HIGH,
            source_ip="203.0.113.50",
            target_ip="192.168.1.100",
            description="Port scan detected",
            details={"ports": [22, 80, 443]},
            acknowledged=False
        )
        
        assert alert.alert_id == "alert_123"
        assert alert.severity == SeverityLevel.HIGH
        assert alert.details["ports"] == [22, 80, 443]
        assert alert.acknowledged is False
        assert isinstance(alert.timestamp, datetime)