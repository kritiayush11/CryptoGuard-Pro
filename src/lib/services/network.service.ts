/**
 * Network service for CryptoGuard Pro
 * Handles network monitoring, certificate validation, and security events
 */

import { apiClient } from '../api/client';
import { wsClient } from '../api/websocket';
import {
  NetworkStats,
  NetworkConnection,
  PortScanEvent,
  CertificateInfo,
  SeverityLevel,
  WebSocketMessage,
} from '../types/api';

export interface NetworkMonitoringOptions {
  autoRefresh?: boolean;
  refreshInterval?: number; // in milliseconds
}

export class NetworkService {
  private monitoringActive = false;
  private refreshTimer: NodeJS.Timeout | null = null;
  private statsCallbacks: Set<(stats: NetworkStats) => void> = new Set();
  private connectionCallbacks: Set<(connections: NetworkConnection[]) => void> = new Set();
  private scanEventCallbacks: Set<(event: PortScanEvent) => void> = new Set();
  private certificateCallbacks: Set<(cert: CertificateInfo) => void> = new Set();

  constructor() {
    // Listen for WebSocket messages
    wsClient.onMessage(this.handleWebSocketMessage.bind(this));
  }

  /**
   * Get current network statistics
   */
  async getNetworkStats(): Promise<NetworkStats> {
    return apiClient.get<NetworkStats>('/network/stats');
  }

  /**
   * Get active network connections
   */
  async getConnections(): Promise<NetworkConnection[]> {
    return apiClient.get<NetworkConnection[]>('/network/connections');
  }

  /**
   * Get recent port scan events
   */
  async getPortScanEvents(limit: number = 50): Promise<PortScanEvent[]> {
    return apiClient.get<PortScanEvent[]>('/network/scan-events', {
      hours_back: '24',
    });
  }

  /**
   * Start port scan detection
   */
  async startPortScanDetection(): Promise<void> {
    await apiClient.post('/network/scan-detection/start');
  }

  /**
   * Stop port scan detection
   */
  async stopPortScanDetection(): Promise<void> {
    await apiClient.post('/network/scan-detection/stop');
  }

  /**
   * Validate SSL/TLS certificate with full chain verification
   */
  async validateCertificate(hostname: string, port: number = 443): Promise<CertificateInfo> {
    return apiClient.post<CertificateInfo>('/network/certificate/validate', {
      hostname,
      port,
      timeout: 10,
    });
  }

  /**
   * Validate SSL/TLS certificate without chain verification (faster)
   */
  async validateCertificateSimple(hostname: string, port: number = 443): Promise<CertificateInfo> {
    return apiClient.post<CertificateInfo>('/network/certificate/validate-simple', {
      hostname,
      port,
      timeout: 10,
    });
  }

  /**
   * Add certificate to monitoring
   */
  async addCertificateToMonitoring(
    hostname: string,
    port: number = 443
  ): Promise<{
    success: boolean;
    message: string;
    certificate_info?: CertificateInfo;
  }> {
    return apiClient.post('/network/certificate/monitor/add', {
      hostname,
      port,
    });
  }

  /**
   * Remove certificate from monitoring
   */
  async removeCertificateFromMonitoring(
    hostname: string,
    port: number = 443
  ): Promise<{
    success: boolean;
    message: string;
  }> {
    return apiClient.delete(
      `/network/certificate/monitor/remove?hostname=${hostname}&port=${port}`
    );
  }

  /**
   * Get monitored certificates
   */
  async getMonitoredCertificates(): Promise<{
    certificates: Record<string, CertificateInfo>;
    count: number;
  }> {
    return apiClient.get('/network/certificate/monitor/list');
  }

  /**
   * Get certificate expiration alerts
   */
  async getCertificateExpirationAlerts(severityFilter?: string): Promise<
    Array<{
      hostname: string;
      port: number;
      days_until_expiry: number;
      alert_level: string;
      certificate_subject: string;
      certificate_expires_at: string;
      timestamp: string;
    }>
  > {
    const params: Record<string, string> = {};
    if (severityFilter) {
      params.severity_filter = severityFilter;
    }
    return apiClient.get('/network/certificate/alerts', params);
  }

  /**
   * Start certificate expiration monitoring
   */
  async startCertificateMonitoring(checkInterval: number = 3600): Promise<{
    success: boolean;
    message: string;
  }> {
    return apiClient.post(`/network/certificate/monitor/start?check_interval=${checkInterval}`);
  }

  /**
   * Stop certificate expiration monitoring
   */
  async stopCertificateMonitoring(): Promise<{
    success: boolean;
    message: string;
  }> {
    return apiClient.post('/network/certificate/monitor/stop');
  }

  /**
   * Get certificate monitoring status
   */
  async getCertificateMonitoringStatus(): Promise<{
    monitoring_active: boolean;
    monitored_certificates_count: number;
    expiration_alerts_count: number;
    expiration_thresholds: Record<string, number>;
  }> {
    return apiClient.get('/network/certificate/monitor/status');
  }

  /**
   * Start network monitoring
   */
  async startMonitoring(options: NetworkMonitoringOptions = {}): Promise<void> {
    if (this.monitoringActive) {
      return;
    }

    this.monitoringActive = true;

    // Start port scan detection
    try {
      await this.startPortScanDetection();
    } catch (error) {
      console.warn('Failed to start port scan detection:', error);
    }

    // Set up auto-refresh if requested
    if (options.autoRefresh) {
      const interval = options.refreshInterval || 5000; // Default 5 seconds
      this.refreshTimer = setInterval(async () => {
        try {
          const [stats, connections] = await Promise.all([
            this.getNetworkStats(),
            this.getConnections(),
          ]);

          this.notifyStatsCallbacks(stats);
          this.notifyConnectionCallbacks(connections);
        } catch (error) {
          console.error('Error refreshing network data:', error);
        }
      }, interval);
    }
  }

  /**
   * Stop network monitoring
   */
  async stopMonitoring(): Promise<void> {
    if (!this.monitoringActive) {
      return;
    }

    this.monitoringActive = false;

    // Stop port scan detection
    try {
      await this.stopPortScanDetection();
    } catch (error) {
      console.warn('Failed to stop port scan detection:', error);
    }

    // Clear refresh timer
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /**
   * Check if monitoring is active
   */
  isMonitoring(): boolean {
    return this.monitoringActive;
  }

  /**
   * Subscribe to network statistics updates
   */
  onStatsUpdate(callback: (stats: NetworkStats) => void): () => void {
    this.statsCallbacks.add(callback);
    return () => this.statsCallbacks.delete(callback);
  }

  /**
   * Subscribe to connection updates
   */
  onConnectionsUpdate(callback: (connections: NetworkConnection[]) => void): () => void {
    this.connectionCallbacks.add(callback);
    return () => this.connectionCallbacks.delete(callback);
  }

  /**
   * Subscribe to port scan events
   */
  onPortScanEvent(callback: (event: PortScanEvent) => void): () => void {
    this.scanEventCallbacks.add(callback);
    return () => this.scanEventCallbacks.delete(callback);
  }

  /**
   * Subscribe to certificate updates
   */
  onCertificateUpdate(callback: (cert: CertificateInfo) => void): () => void {
    this.certificateCallbacks.add(callback);
    return () => this.certificateCallbacks.delete(callback);
  }

  /**
   * Get network security summary
   */
  async getSecuritySummary(): Promise<{
    totalConnections: number;
    suspiciousConnections: number;
    recentScans: number;
    securityLevel: SeverityLevel;
  }> {
    const [connections, scanEvents] = await Promise.all([
      this.getConnections(),
      this.getPortScanEvents(10),
    ]);

    // Analyze connections for suspicious activity
    const suspiciousConnections = connections.filter((conn) =>
      this.isSuspiciousConnection(conn)
    ).length;

    // Count recent scans (last hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentScans = scanEvents.filter((event) => new Date(event.timestamp) > oneHourAgo).length;

    // Determine security level
    let securityLevel: SeverityLevel = SeverityLevel.LOW;
    if (recentScans > 5 || suspiciousConnections > 10) {
      securityLevel = SeverityLevel.HIGH;
    } else if (recentScans > 2 || suspiciousConnections > 5) {
      securityLevel = SeverityLevel.MEDIUM;
    }

    return {
      totalConnections: connections.length,
      suspiciousConnections,
      recentScans,
      securityLevel,
    };
  }

  /**
   * Monitor certificate expiration
   */
  async monitorCertificateExpiration(
    hostnames: string[],
    warningDays: number = 30
  ): Promise<CertificateInfo[]> {
    const certificates = await Promise.all(
      hostnames.map((hostname) => this.validateCertificate(hostname))
    );

    return certificates.filter((cert) => {
      if (!cert.days_until_expiry) return false;
      return cert.days_until_expiry <= warningDays;
    });
  }

  /**
   * Get connection statistics
   */
  async getConnectionStats(): Promise<{
    byStatus: Record<string, number>;
    byPort: Record<number, number>;
    topProcesses: Array<{ name: string; count: number }>;
  }> {
    const connections = await this.getConnections();

    const byStatus: Record<string, number> = {};
    const byPort: Record<number, number> = {};
    const processCount: Record<string, number> = {};

    connections.forEach((conn) => {
      // Count by status
      byStatus[conn.status] = (byStatus[conn.status] || 0) + 1;

      // Count by local port
      byPort[conn.local_port] = (byPort[conn.local_port] || 0) + 1;

      // Count by process
      if (conn.process_name) {
        processCount[conn.process_name] = (processCount[conn.process_name] || 0) + 1;
      }
    });

    // Get top 10 processes
    const topProcesses = Object.entries(processCount)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return { byStatus, byPort, topProcesses };
  }

  /**
   * Check if connection is suspicious
   */
  private isSuspiciousConnection(connection: NetworkConnection): boolean {
    // Check for connections to suspicious ports
    const suspiciousPorts = [1337, 31337, 4444, 5555, 6666, 7777, 8888, 9999];
    if (connection.remote_port && suspiciousPorts.includes(connection.remote_port)) {
      return true;
    }

    // Check for connections to private IP ranges from external sources
    if (connection.remote_address) {
      const remoteIp = connection.remote_address;
      const isPrivateLocal = this.isPrivateIP(connection.local_address);
      const isPrivateRemote = this.isPrivateIP(remoteIp);

      // Suspicious if local is private but remote is public (potential tunnel)
      if (isPrivateLocal && !isPrivateRemote) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check if IP address is in private range
   */
  private isPrivateIP(ip: string): boolean {
    const privateRanges = [
      /^10\./,
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
      /^192\.168\./,
      /^127\./,
      /^::1$/,
      /^fe80:/,
    ];

    return privateRanges.some((range) => range.test(ip));
  }

  /**
   * Handle WebSocket messages for network updates
   */
  private handleWebSocketMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'network_stats':
        this.notifyStatsCallbacks(message.data as NetworkStats);
        break;
      case 'network_connections':
        this.notifyConnectionCallbacks(message.data as NetworkConnection[]);
        break;
      case 'port_scan_event':
        this.notifyScanEventCallbacks(message.data as PortScanEvent);
        break;
      case 'certificate_update':
        this.notifyCertificateCallbacks(message.data as CertificateInfo);
        break;
    }
  }

  /**
   * Notify stats callbacks
   */
  private notifyStatsCallbacks(stats: NetworkStats): void {
    this.statsCallbacks.forEach((callback) => {
      try {
        callback(stats);
      } catch (error) {
        console.error('Error in stats callback:', error);
      }
    });
  }

  /**
   * Notify connection callbacks
   */
  private notifyConnectionCallbacks(connections: NetworkConnection[]): void {
    this.connectionCallbacks.forEach((callback) => {
      try {
        callback(connections);
      } catch (error) {
        console.error('Error in connections callback:', error);
      }
    });
  }

  /**
   * Notify scan event callbacks
   */
  private notifyScanEventCallbacks(event: PortScanEvent): void {
    this.scanEventCallbacks.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error('Error in scan event callback:', error);
      }
    });
  }

  /**
   * Notify certificate callbacks
   */
  private notifyCertificateCallbacks(cert: CertificateInfo): void {
    this.certificateCallbacks.forEach((callback) => {
      try {
        callback(cert);
      } catch (error) {
        console.error('Error in certificate callback:', error);
      }
    });
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.stopMonitoring();
    this.statsCallbacks.clear();
    this.connectionCallbacks.clear();
    this.scanEventCallbacks.clear();
    this.certificateCallbacks.clear();
  }
}

export const networkService = new NetworkService();
