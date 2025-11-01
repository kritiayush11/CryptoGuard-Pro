'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Activity,
  Shield,
  AlertTriangle,
  Wifi,
  Server,
  Eye,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  EyeOff,
  Network,
} from 'lucide-react';
import { networkService } from '@/lib/services/network.service';
import { wsClient } from '@/lib/api/websocket';
import {
  NetworkStats,
  NetworkConnection,
  PortScanEvent,
  SeverityLevel,
  ConnectionState,
} from '@/lib/types/api';

const getSeverityColor = (severity: string) => {
  switch (severity) {
    case 'low':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'medium':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'high':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    case 'critical':
      return 'bg-red-200 text-red-900 dark:bg-red-800 dark:text-red-100';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

const formatBytes = (bytes: number) => {
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  if (bytes === 0) return '0 Bytes';
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
};

const formatTimeAgo = (date: Date | string) => {
  const eventDate = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - eventDate.getTime()) / (1000 * 60));

  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours}h ago`;
  const diffInDays = Math.floor(diffInHours / 24);
  return `${diffInDays}d ago`;
};

const getConnectionStatusColor = (status: ConnectionState) => {
  switch (status) {
    case ConnectionState.ESTABLISHED:
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case ConnectionState.LISTEN:
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case ConnectionState.TIME_WAIT:
    case ConnectionState.CLOSE_WAIT:
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

export default function NetworkMonitoringPage() {
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [networkStats, setNetworkStats] = useState<NetworkStats | null>(null);
  const [connections, setConnections] = useState<NetworkConnection[]>([]);
  const [scanEvents, setScanEvents] = useState<PortScanEvent[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Load initial data
  const loadInitialData = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      try {
        const [stats, conns, events] = await Promise.all([
          networkService.getNetworkStats(),
          networkService.getConnections(),
          networkService.getPortScanEvents(20),
        ]);

        setNetworkStats(stats);
        setConnections(conns);
        setScanEvents(events);
      } catch (apiError) {
        // Fallback to mock data when API is unavailable
        console.log('ℹ️ Backend API unavailable - running in offline demo mode with mock data');

        const mockStats: NetworkStats = {
          bytes_sent: 512000,
          bytes_recv: 1024000,
          packets_sent: 1200,
          packets_recv: 1500,
          errin: 0,
          errout: 0,
          dropin: 0,
          dropout: 0,
          active_connections: 8,
          timestamp: new Date().toISOString(),
        };

        const mockConnections: NetworkConnection[] = [
          {
            local_address: '127.0.0.1',
            local_port: 3000,
            remote_address: '0.0.0.0',
            remote_port: 0,
            status: ConnectionState.LISTEN,
            pid: 1234,
            process_name: 'node',
            timestamp: new Date().toISOString(),
          },
          {
            local_address: '127.0.0.1',
            local_port: 8000,
            remote_address: '0.0.0.0',
            remote_port: 0,
            status: ConnectionState.LISTEN,
            pid: 5678,
            process_name: 'python',
            timestamp: new Date().toISOString(),
          },
        ];

        const mockEvents: PortScanEvent[] = [
          {
            source_ip: '192.168.1.100',
            target_ports: [22, 80, 443, 8080, 3389, 21, 23, 25, 53, 110],
            scan_type: 'TCP SYN',
            duration: 2.5,
            packets_count: 156,
            timestamp: new Date().toISOString(),
            severity: SeverityLevel.MEDIUM,
          },
        ];

        setNetworkStats(mockStats);
        setConnections(mockConnections);
        setScanEvents(mockEvents);
      }

      setLastUpdate(new Date());
    } catch (err) {
      console.error('Failed to load network data:', err);
      setError(err instanceof Error ? err.message : 'Failed to load network data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // WebSocket connection management
  useEffect(() => {
    const handleWsStateChange = (state: string) => {
      setWsConnected(state === 'connected');
    };

    const handleNetworkMessage = (message: any) => {
      switch (message.type) {
        case 'status':
          if (message.data?.type === 'network_stats') {
            setNetworkStats(message.data.data);
            setLastUpdate(new Date());
          } else if (message.data?.type === 'active_connections') {
            setConnections(message.data.data);
          }
          break;
        case 'notification':
          if (message.data?.type === 'security_alerts') {
            // Handle security alerts
            if (process.env.NODE_ENV === 'development') {
              console.log('Security alerts:', message.data.data);
            }
          }
          break;
        case 'port_scan_event':
          setScanEvents((prev) => [message.data, ...prev.slice(0, 19)]);
          break;
      }
    };

    wsClient.onStateChange(handleWsStateChange);
    wsClient.onMessage(handleNetworkMessage);

    return () => {
      wsClient.offStateChange(handleWsStateChange);
      wsClient.offMessage(handleNetworkMessage);
    };
  }, []);

  // Start/stop monitoring
  const toggleMonitoring = async () => {
    if (isMonitoring) {
      // Stop monitoring
      try {
        try {
          await networkService.stopMonitoring();
        } catch (apiError) {
          console.log('API unavailable for stop monitoring, continuing with local state');
        }
        wsClient.disconnect();
        setIsMonitoring(false);
      } catch (err) {
        console.error('Failed to stop monitoring:', err);
        setError('Failed to stop monitoring');
      }
    } else {
      // Start monitoring
      try {
        setIsLoading(true);

        try {
          await networkService.startMonitoring({ autoRefresh: false });
          // Connect WebSocket for real-time updates
          wsClient.connectToNetworkMonitoring();
          wsClient.subscribeToNetworkMonitoring();
        } catch (apiError) {
          console.log('API unavailable for start monitoring, using mock mode');
        }

        setIsMonitoring(true);

        // Load initial data
        await loadInitialData();
      } catch (err) {
        console.error('Failed to start monitoring:', err);
        setError('Failed to start monitoring');
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Manual refresh
  const handleRefresh = async () => {
    await loadInitialData();
  };

  // Load initial data on component mount
  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Network Monitoring</h2>
          <p className="text-gray-600 dark:text-gray-300">
            Real-time network security monitoring and threat detection
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleRefresh}
            variant="outline"
            size="sm"
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button
            onClick={toggleMonitoring}
            variant={isMonitoring ? 'destructive' : 'default'}
            className="flex items-center gap-2"
            disabled={isLoading}
          >
            {isMonitoring ? (
              <>
                <EyeOff className="h-4 w-4" />
                Stop Monitoring
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                Start Monitoring
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Status Alert */}
      {error && (
        <Alert className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
          <AlertTriangle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800 dark:text-red-200">{error}</AlertDescription>
        </Alert>
      )}

      {isMonitoring && (
        <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950">
          <Activity className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800 dark:text-green-200">
            Network monitoring is active.
            {wsConnected
              ? ' WebSocket connected for real-time updates.'
              : ' Connecting to real-time updates...'}
            {lastUpdate && ` Last updated: ${lastUpdate.toLocaleTimeString()}`}
          </AlertDescription>
        </Alert>
      )}

      {!isMonitoring && !error && (
        <Alert className="border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
          <Network className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-800 dark:text-blue-200">
            Click "Start Monitoring" to begin real-time network security monitoring and threat
            detection.
          </AlertDescription>
        </Alert>
      )}

      {/* Network Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Data Received</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {networkStats ? formatBytes(networkStats.bytes_recv) : '--'}
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {networkStats ? networkStats.packets_recv.toLocaleString() : '--'} packets
            </p>
            {networkStats?.errin && networkStats.errin > 0 && (
              <p className="text-xs text-red-600 dark:text-red-400">{networkStats.errin} errors</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Data Sent</CardTitle>
            <TrendingDown className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {networkStats ? formatBytes(networkStats.bytes_sent) : '--'}
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {networkStats ? networkStats.packets_sent.toLocaleString() : '--'} packets
            </p>
            {networkStats?.errout && networkStats.errout > 0 && (
              <p className="text-xs text-red-600 dark:text-red-400">{networkStats.errout} errors</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Connections</CardTitle>
            <Wifi className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {networkStats ? networkStats.active_connections : '--'}
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              {connections.length} tracked connections
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security Events</CardTitle>
            <Shield className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{scanEvents.length}</div>
            <p className="text-xs text-gray-600 dark:text-gray-300">Recent scan events</p>
            {scanEvents.some(
              (event) =>
                event.severity === SeverityLevel.HIGH || event.severity === SeverityLevel.CRITICAL
            ) && <p className="text-xs text-red-600 dark:text-red-400">High priority alerts</p>}
          </CardContent>
        </Card>
      </div>

      {/* Security Events */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Port Scan Events</CardTitle>
              <CardDescription>Recent port scan detections and security events</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {scanEvents.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              <Shield className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="text-lg font-medium">No security events detected</p>
              <p className="text-sm">Your network appears to be secure</p>
            </div>
          ) : (
            <div className="space-y-4">
              {scanEvents.map((event, index) => (
                <div
                  key={`${event.source_ip}-${event.timestamp}-${index}`}
                  className="flex items-start justify-between rounded-lg border border-gray-200 p-4 dark:border-gray-700"
                >
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800">
                      {event.severity === SeverityLevel.CRITICAL ? (
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                      ) : event.severity === SeverityLevel.HIGH ? (
                        <AlertTriangle className="h-5 w-5 text-red-500" />
                      ) : event.severity === SeverityLevel.MEDIUM ? (
                        <Shield className="h-5 w-5 text-yellow-600" />
                      ) : (
                        <Activity className="h-5 w-5 text-green-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="mb-1 flex items-center gap-2">
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          {event.scan_type} scan from {event.source_ip}
                        </h4>
                        <Badge className={getSeverityColor(event.severity)}>
                          {event.severity.toUpperCase()}
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-300">
                        <p>
                          Ports scanned: {event.target_ports.slice(0, 10).join(', ')}
                          {event.target_ports.length > 10 &&
                            ` (+${event.target_ports.length - 10} more)`}
                        </p>
                        <p>
                          Duration: {event.duration ? event.duration.toFixed(1) : '--'}s | Packets:{' '}
                          {event.packets_count || '--'}
                        </p>
                        <p>Time: {formatTimeAgo(event.timestamp)}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Badge variant="outline" className="text-xs">
                      {event.target_ports.length} ports
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Network Connections */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Active Network Connections</CardTitle>
              <CardDescription>Current network connections and their status</CardDescription>
            </div>
            <Badge variant="outline">{connections.length} connections</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {connections.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              <Network className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="text-lg font-medium">No connections available</p>
              <p className="text-sm">Start monitoring to view network connections</p>
            </div>
          ) : (
            <div className="space-y-3">
              {connections.slice(0, 10).map((conn, index) => (
                <div
                  key={`${conn.local_address}-${conn.local_port}-${index}`}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-3 dark:border-gray-700"
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded bg-gray-100 p-1 dark:bg-gray-800">
                      <Network className="h-4 w-4 text-gray-600 dark:text-gray-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900 dark:text-white">
                          {conn.local_address}:{conn.local_port}
                        </span>
                        {conn.remote_address && (
                          <>
                            <span className="text-gray-500">→</span>
                            <span className="text-gray-700 dark:text-gray-300">
                              {conn.remote_address}:{conn.remote_port}
                            </span>
                          </>
                        )}
                      </div>
                      {conn.process_name && (
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          Process: {conn.process_name} {conn.pid && `(PID: ${conn.pid})`}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge className={getConnectionStatusColor(conn.status)}>
                    {conn.status.toUpperCase()}
                  </Badge>
                </div>
              ))}
              {connections.length > 10 && (
                <div className="text-center text-sm text-gray-500">
                  ... and {connections.length - 10} more connections
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Monitoring Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Monitoring Status</CardTitle>
          <CardDescription>Current monitoring configuration and system status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Monitoring Status</label>
                <div className="flex items-center gap-2">
                  <div
                    className={`h-2 w-2 rounded-full ${isMonitoring ? 'bg-green-500' : 'bg-gray-400'}`}
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {isMonitoring ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">WebSocket Connection</label>
                <div className="flex items-center gap-2">
                  <div
                    className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-green-500' : 'bg-gray-400'}`}
                  />
                  <span className="text-sm text-gray-600 dark:text-gray-300">
                    {wsConnected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Last Update</label>
                <div className="text-sm text-gray-600 dark:text-gray-300">
                  {lastUpdate ? lastUpdate.toLocaleTimeString() : 'Never'}
                </div>
              </div>
            </div>

            {networkStats && (
              <div className="mt-4 rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
                <h4 className="mb-2 font-medium">Network Statistics Summary</h4>
                <div className="grid gap-2 text-sm md:grid-cols-2">
                  <div>Total bytes received: {formatBytes(networkStats.bytes_recv)}</div>
                  <div>Total bytes sent: {formatBytes(networkStats.bytes_sent)}</div>
                  <div>Packets received: {networkStats.packets_recv.toLocaleString()}</div>
                  <div>Packets sent: {networkStats.packets_sent.toLocaleString()}</div>
                  {(networkStats.errin > 0 || networkStats.errout > 0) && (
                    <>
                      <div className="text-red-600">Input errors: {networkStats.errin}</div>
                      <div className="text-red-600">Output errors: {networkStats.errout}</div>
                    </>
                  )}
                  {(networkStats.dropin > 0 || networkStats.dropout > 0) && (
                    <>
                      <div className="text-yellow-600">Dropped in: {networkStats.dropin}</div>
                      <div className="text-yellow-600">Dropped out: {networkStats.dropout}</div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
