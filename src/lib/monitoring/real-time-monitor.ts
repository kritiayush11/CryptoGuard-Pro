/**
 * Real-time Performance Monitoring and Alerting Service
 * Monitors application performance in real-time and triggers alerts
 */

export interface Alert {
  id: string;
  timestamp: number;
  type: 'performance' | 'error' | 'security' | 'resource';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  metric?: string;
  value?: number;
  threshold?: number;
  context: Record<string, any>;
  acknowledged: boolean;
}

export interface PerformanceThreshold {
  metric: string;
  warning: number;
  critical: number;
  unit: string;
  comparison: 'greater' | 'less';
}

export interface MonitoringConfig {
  enabled: boolean;
  alertingEnabled: boolean;
  thresholds: PerformanceThreshold[];
  checkInterval: number;
  maxAlerts: number;
}

class RealTimeMonitor {
  private alerts: Alert[] = [];
  private config: MonitoringConfig;
  private checkInterval: NodeJS.Timeout | null = null;
  private websocket: WebSocket | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;

  constructor() {
    this.config = this.getDefaultConfig();
    this.initializeWebSocket();
    this.startMonitoring();
  }

  /**
   * Get default monitoring configuration
   */
  private getDefaultConfig(): MonitoringConfig {
    return {
      enabled: true,
      alertingEnabled: true,
      checkInterval: 5000, // 5 seconds
      maxAlerts: 100,
      thresholds: [
        // Performance thresholds
        { metric: 'lcp', warning: 2500, critical: 4000, unit: 'ms', comparison: 'greater' },
        { metric: 'fid', warning: 100, critical: 300, unit: 'ms', comparison: 'greater' },
        { metric: 'cls', warning: 0.1, critical: 0.25, unit: 'score', comparison: 'greater' },
        { metric: 'ttfb', warning: 600, critical: 1000, unit: 'ms', comparison: 'greater' },

        // Memory thresholds
        {
          metric: 'memory_used',
          warning: 50 * 1024 * 1024,
          critical: 100 * 1024 * 1024,
          unit: 'bytes',
          comparison: 'greater',
        },

        // Network thresholds
        {
          metric: 'resource_load_time',
          warning: 3000,
          critical: 5000,
          unit: 'ms',
          comparison: 'greater',
        },

        // Error rate thresholds
        { metric: 'error_rate', warning: 0.05, critical: 0.1, unit: 'rate', comparison: 'greater' },
      ],
    };
  }

  /**
   * Initialize WebSocket connection for real-time updates
   */
  private initializeWebSocket(): void {
    if (typeof window === 'undefined') return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/monitoring`;

    try {
      this.websocket = new WebSocket(wsUrl);

      this.websocket.onopen = () => {
        if (process.env.NODE_ENV === 'development') {
          console.log('Real-time monitoring WebSocket connected');
        }
        this.reconnectAttempts = 0;
      };

      this.websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handleWebSocketMessage(data);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      this.websocket.onclose = () => {
        if (process.env.NODE_ENV === 'development') {
          console.log('Real-time monitoring WebSocket disconnected');
        }
        this.attemptReconnect();
      };

      this.websocket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };
    } catch (error) {
      console.error('Failed to initialize WebSocket:', error);
    }
  }

  /**
   * Handle WebSocket messages
   */
  private handleWebSocketMessage(data: any): void {
    switch (data.type) {
      case 'alert':
        this.addAlert(data.alert);
        break;
      case 'metric_update':
        this.checkThresholds(data.metrics);
        break;
      case 'config_update':
        this.updateConfig(data.config);
        break;
      default:
        console.warn('Unknown WebSocket message type:', data.type);
    }
  }

  /**
   * Attempt to reconnect WebSocket
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max WebSocket reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);

    setTimeout(() => {
      if (process.env.NODE_ENV === 'development') {
        console.log(
          `Attempting WebSocket reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts})`
        );
      }
      this.initializeWebSocket();
    }, delay);
  }

  /**
   * Start performance monitoring
   */
  private startMonitoring(): void {
    if (!this.config.enabled) return;

    this.checkInterval = setInterval(() => {
      this.performHealthCheck();
    }, this.config.checkInterval);

    // Monitor page visibility changes
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.performHealthCheck();
      }
    });
  }

  /**
   * Perform comprehensive health check
   */
  private async performHealthCheck(): Promise<void> {
    try {
      // Check performance metrics
      await this.checkPerformanceMetrics();

      // Check error rates
      await this.checkErrorRates();

      // Check resource usage
      await this.checkResourceUsage();

      // Check network connectivity
      await this.checkNetworkHealth();
    } catch (error) {
      console.error('Health check failed:', error);
      this.createAlert({
        type: 'performance',
        severity: 'medium',
        title: 'Health Check Failed',
        message: 'Unable to perform complete health check',
        context: { error: error.message },
      });
    }
  }

  /**
   * Check performance metrics against thresholds
   */
  private async checkPerformanceMetrics(): Promise<void> {
    // Get current performance metrics
    const metrics = await this.getCurrentMetrics();
    this.checkThresholds(metrics);
  }

  /**
   * Get current performance metrics
   */
  private async getCurrentMetrics(): Promise<Record<string, number>> {
    const metrics: Record<string, number> = {};

    // Web Vitals
    if ('performance' in window) {
      const navigation = performance.getEntriesByType(
        'navigation'
      )[0] as PerformanceNavigationTiming;
      if (navigation) {
        metrics.ttfb = navigation.responseStart - navigation.requestStart;
        metrics.load_time = navigation.loadEventEnd - navigation.navigationStart;
      }

      // Memory usage
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        metrics.memory_used = memory.usedJSHeapSize;
        metrics.memory_total = memory.totalJSHeapSize;
      }
    }

    // Resource timing
    const resources = performance.getEntriesByType('resource');
    if (resources.length > 0) {
      const avgLoadTime =
        resources.reduce((sum, resource) => sum + (resource.responseEnd - resource.startTime), 0) /
        resources.length;
      metrics.resource_load_time = avgLoadTime;
    }

    return metrics;
  }

  /**
   * Check metrics against thresholds
   */
  private checkThresholds(metrics: Record<string, number>): void {
    if (!this.config.alertingEnabled) return;

    this.config.thresholds.forEach((threshold) => {
      const value = metrics[threshold.metric];
      if (value === undefined) return;

      const exceedsWarning = this.exceedsThreshold(value, threshold.warning, threshold.comparison);
      const exceedsCritical = this.exceedsThreshold(
        value,
        threshold.critical,
        threshold.comparison
      );

      if (exceedsCritical) {
        this.createAlert({
          type: 'performance',
          severity: 'critical',
          title: `Critical Performance Issue: ${threshold.metric}`,
          message: `${threshold.metric} is ${value}${threshold.unit}, exceeding critical threshold of ${threshold.critical}${threshold.unit}`,
          metric: threshold.metric,
          value,
          threshold: threshold.critical,
          context: { threshold },
        });
      } else if (exceedsWarning) {
        this.createAlert({
          type: 'performance',
          severity: 'medium',
          title: `Performance Warning: ${threshold.metric}`,
          message: `${threshold.metric} is ${value}${threshold.unit}, exceeding warning threshold of ${threshold.warning}${threshold.unit}`,
          metric: threshold.metric,
          value,
          threshold: threshold.warning,
          context: { threshold },
        });
      }
    });
  }

  /**
   * Check if value exceeds threshold
   */
  private exceedsThreshold(
    value: number,
    threshold: number,
    comparison: 'greater' | 'less'
  ): boolean {
    return comparison === 'greater' ? value > threshold : value < threshold;
  }

  /**
   * Check error rates
   */
  private async checkErrorRates(): Promise<void> {
    try {
      const response = await fetch('/api/metrics/errors');
      const errorData = await response.json();

      if (errorData.errorRate > 0.1) {
        this.createAlert({
          type: 'error',
          severity: 'critical',
          title: 'High Error Rate Detected',
          message: `Error rate is ${(errorData.errorRate * 100).toFixed(2)}%`,
          context: errorData,
        });
      }
    } catch (error) {
      console.error('Failed to check error rates:', error);
    }
  }

  /**
   * Check resource usage
   */
  private checkResourceUsage(): void {
    // Check connection count
    if (navigator.connection) {
      const connection = navigator.connection as any;
      if (connection.effectiveType === 'slow-2g' || connection.effectiveType === '2g') {
        this.createAlert({
          type: 'performance',
          severity: 'medium',
          title: 'Slow Network Connection',
          message: `Network connection is ${connection.effectiveType}`,
          context: { connection: connection.effectiveType },
        });
      }
    }

    // Check battery status
    if ('getBattery' in navigator) {
      (navigator as any).getBattery().then((battery: any) => {
        if (battery.level < 0.2 && !battery.charging) {
          this.createAlert({
            type: 'resource',
            severity: 'low',
            title: 'Low Battery Warning',
            message: `Device battery is at ${(battery.level * 100).toFixed(0)}%`,
            context: { batteryLevel: battery.level },
          });
        }
      });
    }
  }

  /**
   * Check network health
   */
  private async checkNetworkHealth(): Promise<void> {
    const startTime = Date.now();

    try {
      const response = await fetch('/api/health', {
        method: 'HEAD',
        cache: 'no-cache',
      });

      const responseTime = Date.now() - startTime;

      if (!response.ok) {
        this.createAlert({
          type: 'performance',
          severity: 'high',
          title: 'API Health Check Failed',
          message: `Health check returned ${response.status}: ${response.statusText}`,
          context: { status: response.status, responseTime },
        });
      } else if (responseTime > 5000) {
        this.createAlert({
          type: 'performance',
          severity: 'medium',
          title: 'Slow API Response',
          message: `Health check took ${responseTime}ms`,
          context: { responseTime },
        });
      }
    } catch (error) {
      this.createAlert({
        type: 'performance',
        severity: 'critical',
        title: 'Network Connectivity Issue',
        message: 'Unable to reach API endpoints',
        context: { error: error.message },
      });
    }
  }

  /**
   * Create and add an alert
   */
  private createAlert(alertData: Omit<Alert, 'id' | 'timestamp' | 'acknowledged'>): void {
    const alert: Alert = {
      id: this.generateAlertId(),
      timestamp: Date.now(),
      acknowledged: false,
      ...alertData,
    };

    this.addAlert(alert);
  }

  /**
   * Add an alert
   */
  public addAlert(alert: Alert): void {
    // Check for duplicate alerts (same type and message within 5 minutes)
    const isDuplicate = this.alerts.some(
      (existingAlert) =>
        existingAlert.type === alert.type &&
        existingAlert.message === alert.message &&
        alert.timestamp - existingAlert.timestamp < 300000 // 5 minutes
    );

    if (isDuplicate) return;

    this.alerts.unshift(alert);

    // Limit alerts to prevent memory issues
    if (this.alerts.length > this.config.maxAlerts) {
      this.alerts = this.alerts.slice(0, this.config.maxAlerts);
    }

    // Send to backend
    this.reportAlert(alert);

    // Trigger browser notification for critical alerts
    if (alert.severity === 'critical') {
      this.showBrowserNotification(alert);
    }

    // Emit custom event for UI updates
    window.dispatchEvent(new CustomEvent('monitoring:alert', { detail: alert }));
  }

  /**
   * Report alert to backend
   */
  private async reportAlert(alert: Alert): Promise<void> {
    try {
      await fetch('/api/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(alert),
      });
    } catch (error) {
      console.error('Failed to report alert:', error);
    }
  }

  /**
   * Show browser notification for critical alerts
   */
  private showBrowserNotification(alert: Alert): void {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(alert.title, {
        body: alert.message,
        icon: '/favicon.ico',
        tag: alert.id,
      });
    }
  }

  /**
   * Generate unique alert ID
   */
  private generateAlertId(): string {
    const randomBytes = new Uint8Array(6);
    crypto.getRandomValues(randomBytes);
    const randomString = Array.from(randomBytes, (byte) => byte.toString(36)).join('');
    return `alert_${Date.now()}_${randomString}`;
  }

  /**
   * Get all alerts
   */
  public getAlerts(): Alert[] {
    return [...this.alerts];
  }

  /**
   * Get alerts by severity
   */
  public getAlertsBySeverity(severity: Alert['severity']): Alert[] {
    return this.alerts.filter((alert) => alert.severity === severity);
  }

  /**
   * Get unacknowledged alerts
   */
  public getUnacknowledgedAlerts(): Alert[] {
    return this.alerts.filter((alert) => !alert.acknowledged);
  }

  /**
   * Acknowledge an alert
   */
  public acknowledgeAlert(alertId: string): void {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      window.dispatchEvent(new CustomEvent('monitoring:alert-acknowledged', { detail: alert }));
    }
  }

  /**
   * Clear all alerts
   */
  public clearAlerts(): void {
    this.alerts = [];
    window.dispatchEvent(new CustomEvent('monitoring:alerts-cleared'));
  }

  /**
   * Update monitoring configuration
   */
  public updateConfig(newConfig: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Restart monitoring with new config
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    if (this.config.enabled) {
      this.startMonitoring();
    }
  }

  /**
   * Get monitoring statistics
   */
  public getStats(): Record<string, any> {
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;
    const recentAlerts = this.alerts.filter((alert) => alert.timestamp > last24h);

    return {
      totalAlerts: this.alerts.length,
      recentAlerts: recentAlerts.length,
      criticalAlerts: recentAlerts.filter((a) => a.severity === 'critical').length,
      unacknowledgedAlerts: this.getUnacknowledgedAlerts().length,
      alertsByType: recentAlerts.reduce(
        (acc, alert) => {
          acc[alert.type] = (acc[alert.type] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>
      ),
      isConnected: this.websocket?.readyState === WebSocket.OPEN,
    };
  }

  /**
   * Request notification permission
   */
  public async requestNotificationPermission(): Promise<boolean> {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return false;
  }

  /**
   * Destroy monitor and clean up resources
   */
  public destroy(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    if (this.websocket) {
      this.websocket.close();
    }

    this.alerts = [];
  }
}

// Singleton instance
export const realTimeMonitor = new RealTimeMonitor();

// Hook for using real-time monitor in React components
export function useRealTimeMonitor() {
  const [alerts, setAlerts] = React.useState<Alert[]>([]);
  const [stats, setStats] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    const updateAlerts = () => {
      setAlerts(realTimeMonitor.getAlerts());
      setStats(realTimeMonitor.getStats());
    };

    // Initial load
    updateAlerts();

    // Listen for alert events
    const handleAlert = () => updateAlerts();
    const handleAcknowledged = () => updateAlerts();
    const handleCleared = () => updateAlerts();

    window.addEventListener('monitoring:alert', handleAlert);
    window.addEventListener('monitoring:alert-acknowledged', handleAcknowledged);
    window.addEventListener('monitoring:alerts-cleared', handleCleared);

    return () => {
      window.removeEventListener('monitoring:alert', handleAlert);
      window.removeEventListener('monitoring:alert-acknowledged', handleAcknowledged);
      window.removeEventListener('monitoring:alerts-cleared', handleCleared);
    };
  }, []);

  return {
    alerts,
    stats,
    acknowledgeAlert: realTimeMonitor.acknowledgeAlert.bind(realTimeMonitor),
    clearAlerts: realTimeMonitor.clearAlerts.bind(realTimeMonitor),
    requestNotificationPermission:
      realTimeMonitor.requestNotificationPermission.bind(realTimeMonitor),
  };
}
