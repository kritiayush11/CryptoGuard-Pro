/**
 * Dashboard service for CryptoGuard Pro
 * Manages real-time dashboard data, metrics, and activities
 */

import { apiClient } from '../api/client';
import { wsClient } from '../api/websocket';
import { cryptoService } from './crypto.service';
import { networkService } from './network.service';
import { fileService } from './file.service';
import { hashService } from './hash.service';
import {
  NetworkStats,
  PortScanEvent,
  SeverityLevel,
  WebSocketMessage,
  FileProcessingJob,
  ProcessingStatus,
} from '../types/api';

export interface DashboardMetrics {
  encryptionOperations: number;
  keysGenerated: number;
  filesProcessed: number;
  securityScore: number;
  networkConnections: number;
  recentScans: number;
  activeJobs: number;
  systemLoad: number;
}

export interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: string;
  action: () => Promise<void>;
  loading?: boolean;
}

export interface Activity {
  id: string;
  type: 'encryption' | 'key_generation' | 'file_processing' | 'network_event' | 'hash_operation';
  title: string;
  description: string;
  timestamp: Date;
  status: 'success' | 'error' | 'warning' | 'info';
  metadata?: Record<string, any>;
}

export interface ChartData {
  timestamp: Date;
  value: number;
  label?: string;
}

export interface DashboardData {
  metrics: DashboardMetrics;
  activities: Activity[];
  quickActions: QuickAction[];
  networkStats: NetworkStats | null;
  chartData: {
    encryptionOperations: ChartData[];
    networkTraffic: ChartData[];
    securityEvents: ChartData[];
    systemPerformance: ChartData[];
  };
}

export class DashboardService {
  private metrics: DashboardMetrics = {
    encryptionOperations: 0,
    keysGenerated: 0,
    filesProcessed: 0,
    securityScore: 0,
    networkConnections: 0,
    recentScans: 0,
    activeJobs: 0,
    systemLoad: 0,
  };

  private activities: Activity[] = [];
  private networkStats: NetworkStats | null = null;
  private chartData: DashboardData['chartData'] = {
    encryptionOperations: [],
    networkTraffic: [],
    securityEvents: [],
    systemPerformance: [],
  };

  private updateCallbacks: Set<(data: DashboardData) => void> = new Set();
  private refreshTimer: NodeJS.Timeout | null = null;
  private isActive = false;

  constructor() {
    // Listen for WebSocket messages
    wsClient.onMessage(this.handleWebSocketMessage.bind(this));

    // Listen for network updates
    networkService.onStatsUpdate(this.handleNetworkStatsUpdate.bind(this));
    networkService.onPortScanEvent(this.handlePortScanEvent.bind(this));
  }

  /**
   * Start dashboard data collection
   */
  async start(): Promise<void> {
    if (this.isActive) return;

    this.isActive = true;

    // Connect WebSocket if not connected
    if (!wsClient.isConnected()) {
      wsClient.connect();
    }

    // Start network monitoring
    await networkService.startMonitoring({ autoRefresh: true, refreshInterval: 5000 });

    // Initial data load
    await this.refreshData();

    // Set up periodic refresh
    this.refreshTimer = setInterval(() => {
      this.refreshData();
    }, 10000); // Refresh every 10 seconds
  }

  /**
   * Stop dashboard data collection
   */
  stop(): void {
    if (!this.isActive) return;

    this.isActive = false;

    // Stop network monitoring
    networkService.stopMonitoring();

    // Clear refresh timer
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /**
   * Subscribe to dashboard updates
   */
  onUpdate(callback: (data: DashboardData) => void): () => void {
    this.updateCallbacks.add(callback);
    return () => this.updateCallbacks.delete(callback);
  }

  /**
   * Get current dashboard data
   */
  getCurrentData(): DashboardData {
    return {
      metrics: { ...this.metrics },
      activities: [...this.activities],
      quickActions: this.getQuickActions(),
      networkStats: this.networkStats,
      chartData: {
        encryptionOperations: [...this.chartData.encryptionOperations],
        networkTraffic: [...this.chartData.networkTraffic],
        securityEvents: [...this.chartData.securityEvents],
        systemPerformance: [...this.chartData.systemPerformance],
      },
    };
  }

  /**
   * Refresh dashboard data
   */
  private async refreshData(): Promise<void> {
    try {
      // Fetch metrics from various sources
      const [networkStats, securitySummary, systemHealth] = await Promise.all([
        networkService.getNetworkStats().catch(() => null),
        networkService.getSecuritySummary().catch(() => ({
          totalConnections: 0,
          suspiciousConnections: 0,
          recentScans: 0,
          securityLevel: SeverityLevel.LOW,
        })),
        this.getSystemHealth().catch(() => ({ load: 0, status: 'unknown' })),
      ]);

      // Update metrics
      this.metrics = {
        ...this.metrics,
        networkConnections: securitySummary.totalConnections,
        recentScans: securitySummary.recentScans,
        securityScore: this.calculateSecurityScore(securitySummary),
        systemLoad: systemHealth.load,
      };

      // Update network stats
      if (networkStats) {
        this.networkStats = networkStats;
        this.updateChartData('networkTraffic', {
          timestamp: new Date(),
          value: networkStats.bytes_sent + networkStats.bytes_recv,
        });
      }

      // Update chart data for system performance
      this.updateChartData('systemPerformance', {
        timestamp: new Date(),
        value: systemHealth.load,
      });

      // Notify subscribers
      this.notifyUpdate();
    } catch (error) {
      console.error('Error refreshing dashboard data:', error);
    }
  }

  /**
   * Get system health information
   */
  private async getSystemHealth(): Promise<{ load: number; status: string }> {
    try {
      const response = await apiClient.get<{ load: number; status: string }>('/health/system');
      return response;
    } catch (error) {
      return { load: 0, status: 'unknown' };
    }
  }

  /**
   * Calculate security score based on various factors
   */
  private calculateSecurityScore(securitySummary: any): number {
    let score = 100;

    // Deduct points for suspicious connections
    score -= Math.min(securitySummary.suspiciousConnections * 5, 30);

    // Deduct points for recent scans
    score -= Math.min(securitySummary.recentScans * 10, 40);

    // Ensure score is between 0 and 100
    return Math.max(0, Math.min(100, score));
  }

  /**
   * Get quick actions for the dashboard
   */
  private getQuickActions(): QuickAction[] {
    return [
      {
        id: 'encrypt-text',
        title: 'Encrypt Text',
        description: 'Quickly encrypt text using AES-256',
        icon: '🔒',
        action: async () => {
          // This would typically open a modal or navigate to encryption page
          this.addActivity({
            type: 'encryption',
            title: 'Quick text encryption initiated',
            description: 'User started quick text encryption',
            status: 'info',
          });
        },
      },
      {
        id: 'generate-key',
        title: 'Generate Key',
        description: 'Generate a new RSA key pair',
        icon: '🔑',
        action: async () => {
          try {
            const keyPair = await cryptoService.generateKey({
              algorithm: 'RSA',
              key_size: 2048,
            });

            this.metrics.keysGenerated++;
            this.addActivity({
              type: 'key_generation',
              title: 'RSA key pair generated',
              description: `Generated 2048-bit RSA key pair (ID: ${keyPair.key_id})`,
              status: 'success',
              metadata: { keyId: keyPair.key_id, algorithm: 'RSA', keySize: 2048 },
            });
          } catch (error) {
            this.addActivity({
              type: 'key_generation',
              title: 'Key generation failed',
              description: 'Failed to generate RSA key pair',
              status: 'error',
            });
          }
        },
      },
      {
        id: 'hash-data',
        title: 'Hash Data',
        description: 'Calculate SHA-256 hash',
        icon: '#️⃣',
        action: async () => {
          try {
            const testData = 'Quick hash test data';
            const result = await hashService.hash({
              data: testData,
              algorithm: 'SHA-256',
            });

            this.addActivity({
              type: 'hash_operation',
              title: 'SHA-256 hash calculated',
              description: `Calculated hash for test data`,
              status: 'success',
              metadata: { algorithm: 'SHA-256', hash: result.hash },
            });
          } catch (error) {
            this.addActivity({
              type: 'hash_operation',
              title: 'Hash calculation failed',
              description: 'Failed to calculate SHA-256 hash',
              status: 'error',
            });
          }
        },
      },
      {
        id: 'network-scan',
        title: 'Network Scan',
        description: 'Check network security status',
        icon: '🌐',
        action: async () => {
          try {
            const securitySummary = await networkService.getSecuritySummary();

            this.addActivity({
              type: 'network_event',
              title: 'Network security scan completed',
              description: `Found ${securitySummary.totalConnections} connections, ${securitySummary.suspiciousConnections} suspicious`,
              status: securitySummary.suspiciousConnections > 0 ? 'warning' : 'success',
              metadata: securitySummary,
            });
          } catch (error) {
            this.addActivity({
              type: 'network_event',
              title: 'Network scan failed',
              description: 'Failed to perform network security scan',
              status: 'error',
            });
          }
        },
      },
    ];
  }

  /**
   * Add activity to the dashboard
   */
  private addActivity(activity: Omit<Activity, 'id' | 'timestamp'>): void {
    // Use cryptographically secure random number generation
    const randomArray = new Uint32Array(1);
    crypto.getRandomValues(randomArray);
    const secureRandom = randomArray[0] / (0xffffffff + 1);

    const newActivity: Activity = {
      id: `activity_${Date.now()}_${secureRandom.toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      ...activity,
    };

    // Add to beginning of activities array
    this.activities.unshift(newActivity);

    // Keep only the last 50 activities
    if (this.activities.length > 50) {
      this.activities = this.activities.slice(0, 50);
    }

    // Update chart data for encryption operations
    if (activity.type === 'encryption') {
      this.metrics.encryptionOperations++;
      this.updateChartData('encryptionOperations', {
        timestamp: new Date(),
        value: this.metrics.encryptionOperations,
      });
    }

    // Notify subscribers
    this.notifyUpdate();
  }

  /**
   * Update chart data
   */
  private updateChartData(chart: keyof DashboardData['chartData'], data: ChartData): void {
    this.chartData[chart].push(data);

    // Keep only the last 50 data points
    if (this.chartData[chart].length > 50) {
      this.chartData[chart] = this.chartData[chart].slice(-50);
    }
  }

  /**
   * Handle WebSocket messages
   */
  private handleWebSocketMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'file_processing_update':
        this.handleFileProcessingUpdate(message.data as FileProcessingJob);
        break;
      case 'encryption_completed':
        this.handleEncryptionCompleted(message.data);
        break;
      case 'key_generated':
        this.handleKeyGenerated(message.data);
        break;
    }
  }

  /**
   * Handle file processing updates
   */
  private handleFileProcessingUpdate(job: FileProcessingJob): void {
    if (job.status === ProcessingStatus.COMPLETED) {
      this.metrics.filesProcessed++;
      this.addActivity({
        type: 'file_processing',
        title: 'File processing completed',
        description: `${job.operation} operation completed for ${job.file_info.filename}`,
        status: 'success',
        metadata: { jobId: job.job_id, operation: job.operation, filename: job.file_info.filename },
      });
    } else if (job.status === ProcessingStatus.FAILED) {
      this.addActivity({
        type: 'file_processing',
        title: 'File processing failed',
        description: `${job.operation} operation failed for ${job.file_info.filename}`,
        status: 'error',
        metadata: { jobId: job.job_id, error: job.error_message },
      });
    }

    // Update active jobs count
    this.updateActiveJobsCount();
  }

  /**
   * Handle encryption completed events
   */
  private handleEncryptionCompleted(data: any): void {
    this.metrics.encryptionOperations++;
    this.addActivity({
      type: 'encryption',
      title: 'Encryption completed',
      description: `${data.algorithm} encryption completed successfully`,
      status: 'success',
      metadata: data,
    });
  }

  /**
   * Handle key generation events
   */
  private handleKeyGenerated(data: any): void {
    this.metrics.keysGenerated++;
    this.addActivity({
      type: 'key_generation',
      title: 'Key generated',
      description: `${data.algorithm} key pair generated (${data.key_size}-bit)`,
      status: 'success',
      metadata: data,
    });
  }

  /**
   * Handle network stats updates
   */
  private handleNetworkStatsUpdate(stats: NetworkStats): void {
    this.networkStats = stats;
    this.updateChartData('networkTraffic', {
      timestamp: new Date(),
      value: stats.bytes_sent + stats.bytes_recv,
    });
    this.notifyUpdate();
  }

  /**
   * Handle port scan events
   */
  private handlePortScanEvent(event: PortScanEvent): void {
    this.addActivity({
      type: 'network_event',
      title: 'Port scan detected',
      description: `Port scan from ${event.source_ip} targeting ${event.target_ports.length} ports`,
      status: event.severity === SeverityLevel.HIGH ? 'error' : 'warning',
      metadata: event,
    });

    this.updateChartData('securityEvents', {
      timestamp: new Date(),
      value: 1,
      label: 'Port Scan',
    });
  }

  /**
   * Update active jobs count
   */
  private async updateActiveJobsCount(): Promise<void> {
    try {
      // This would typically fetch from an API endpoint
      // For now, we'll simulate it
      this.metrics.activeJobs = Math.max(0, this.metrics.activeJobs);
    } catch (error) {
      console.error('Error updating active jobs count:', error);
    }
  }

  /**
   * Notify all subscribers of updates
   */
  private notifyUpdate(): void {
    const data = this.getCurrentData();
    this.updateCallbacks.forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error('Error in dashboard update callback:', error);
      }
    });
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.stop();
    this.updateCallbacks.clear();
  }
}

export const dashboardService = new DashboardService();
