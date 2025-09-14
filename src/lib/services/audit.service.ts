import { getSecureRandom } from '../utils/secure-random';
/**
 * Audit Logging Service for CryptoGuard Pro
 * Handles client-side audit logging for all cryptographic operations
 * with secure storage and sanitization
 */

export interface AuditEvent {
  id: string;
  timestamp: number;
  type: AuditEventType;
  operation: string;
  algorithm?: string;
  success: boolean;
  duration?: number;
  metadata?: Record<string, any>;
  sessionId: string;
  userAgent: string;
  ipHash?: string;
}

export type AuditEventType =
  | 'crypto_operation'
  | 'key_management'
  | 'file_operation'
  | 'network_operation'
  | 'security_event'
  | 'authentication'
  | 'session_management';

export interface AuditLogOptions {
  maxEvents?: number;
  retentionDays?: number;
  enableRemoteLogging?: boolean;
  sanitizationLevel?: 'basic' | 'strict';
}

export interface SecurityAlert {
  id: string;
  timestamp: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  type: string;
  message: string;
  details?: Record<string, any>;
  acknowledged: boolean;
}

/**
 * Audit logging service with secure storage and sanitization
 */
export class AuditService {
  private static instance: AuditService;
  private events: AuditEvent[] = [];
  private alerts: SecurityAlert[] = [];
  private sessionId: string;
  private options: Required<AuditLogOptions>;
  private storageKey = 'cryptoguard_audit_logs';
  private alertsKey = 'cryptoguard_security_alerts';
  private isInitialized = false;

  private constructor(options: AuditLogOptions = {}) {
    this.options = {
      maxEvents: options.maxEvents ?? 1000,
      retentionDays: options.retentionDays ?? 30,
      enableRemoteLogging: options.enableRemoteLogging ?? false,
      sanitizationLevel: options.sanitizationLevel ?? 'strict',
    };

    this.sessionId = this.generateSessionId();
    this.initialize();
  }

  static getInstance(options?: AuditLogOptions): AuditService {
    if (!AuditService.instance) {
      AuditService.instance = new AuditService(options);
    }
    return AuditService.instance;
  }

  private initialize(): void {
    if (this.isInitialized || typeof window === 'undefined') {
      return;
    }

    try {
      // Load existing events from secure storage
      this.loadEventsFromStorage();
      this.loadAlertsFromStorage();

      // Clean up old events
      this.cleanupOldEvents();

      // Set up periodic cleanup
      setInterval(() => {
        this.cleanupOldEvents();
        this.persistToStorage();
      }, 60000); // Every minute

      // Set up beforeunload handler to persist data
      window.addEventListener('beforeunload', () => {
        this.persistToStorage();
      });

      this.isInitialized = true;
      this.logEvent('session_management', 'audit_service_initialized', true, {
        sessionId: this.sessionId,
        maxEvents: this.options.maxEvents,
        retentionDays: this.options.retentionDays,
      });
    } catch (error) {
      console.error('Failed to initialize audit service:', error);
    }
  }

  /**
   * Log an audit event with automatic sanitization
   */
  logEvent(
    type: AuditEventType,
    operation: string,
    success: boolean,
    metadata?: Record<string, any>,
    algorithm?: string,
    duration?: number
  ): void {
    try {
      const event: AuditEvent = {
        id: this.generateEventId(),
        timestamp: Date.now(),
        type,
        operation,
        algorithm,
        success,
        duration,
        metadata: this.sanitizeMetadata(metadata),
        sessionId: this.sessionId,
        userAgent: this.sanitizeUserAgent(navigator.userAgent),
      };

      this.events.push(event);

      // Enforce max events limit
      if (this.events.length > this.options.maxEvents) {
        this.events.shift();
      }

      // Check for security patterns
      this.analyzeForSecurityPatterns(event);

      // Persist to storage periodically
      if (this.events.length % 10 === 0) {
        this.persistToStorage();
      }

      // Log to console in development
      if (process.env.NODE_ENV === 'development') {
        // console.log('🔍 Audit Event:', {
        //   type,
        //   operation,
        //   success,
        //   algorithm,
        //   duration: duration ? `${duration}ms` : undefined,
        // });
      }
    } catch (error) {
      console.error('Failed to log audit event:', error);
    }
  }

  /**
   * Log a cryptographic operation
   */
  logCryptoOperation(
    operation: string,
    algorithm: string,
    success: boolean,
    duration?: number,
    metadata?: Record<string, any>
  ): void {
    this.logEvent('crypto_operation', operation, success, metadata, algorithm, duration);
  }

  /**
   * Log a key management operation
   */
  logKeyOperation(
    operation: string,
    keyType: string,
    success: boolean,
    metadata?: Record<string, any>
  ): void {
    this.logEvent('key_management', operation, success, {
      ...metadata,
      keyType,
    });
  }

  /**
   * Log a file operation
   */
  logFileOperation(
    operation: string,
    success: boolean,
    fileCount?: number,
    totalSize?: number,
    duration?: number
  ): void {
    this.logEvent(
      'file_operation',
      operation,
      success,
      {
        fileCount,
        totalSize: totalSize ? this.formatBytes(totalSize) : undefined,
      },
      undefined,
      duration
    );
  }

  /**
   * Create a security alert
   */
  createAlert(
    severity: SecurityAlert['severity'],
    type: string,
    message: string,
    details?: Record<string, any>
  ): void {
    const alert: SecurityAlert = {
      id: this.generateEventId(),
      timestamp: Date.now(),
      severity,
      type,
      message,
      details: this.sanitizeMetadata(details),
      acknowledged: false,
    };

    this.alerts.push(alert);

    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts.shift();
    }

    // Log as audit event
    this.logEvent('security_event', `alert_created_${type}`, true, {
      severity,
      alertId: alert.id,
    });

    // Persist alerts
    this.persistAlertsToStorage();

    console.warn(`🚨 Security Alert [${severity.toUpperCase()}]:`, message, details);
  }

  /**
   * Acknowledge a security alert
   */
  acknowledgeAlert(alertId: string): boolean {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      this.persistAlertsToStorage();
      this.logEvent('security_event', 'alert_acknowledged', true, { alertId });
      return true;
    }
    return false;
  }

  /**
   * Get audit events with optional filtering
   */
  getEvents(filter?: {
    type?: AuditEventType;
    operation?: string;
    success?: boolean;
    since?: number;
    limit?: number;
  }): AuditEvent[] {
    let filteredEvents = [...this.events];

    if (filter) {
      if (filter.type) {
        filteredEvents = filteredEvents.filter((e) => e.type === filter.type);
      }
      if (filter.operation) {
        filteredEvents = filteredEvents.filter((e) =>
          e.operation.toLowerCase().includes(filter.operation!.toLowerCase())
        );
      }
      if (filter.success !== undefined) {
        filteredEvents = filteredEvents.filter((e) => e.success === filter.success);
      }
      if (filter.since) {
        filteredEvents = filteredEvents.filter((e) => e.timestamp >= filter.since!);
      }
      if (filter.limit) {
        filteredEvents = filteredEvents.slice(-filter.limit);
      }
    }

    return filteredEvents.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get security alerts
   */
  getAlerts(acknowledged?: boolean): SecurityAlert[] {
    let alerts = [...this.alerts];

    if (acknowledged !== undefined) {
      alerts = alerts.filter((a) => a.acknowledged === acknowledged);
    }

    return alerts.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get audit statistics
   */
  getStatistics(): {
    totalEvents: number;
    eventsByType: Record<AuditEventType, number>;
    successRate: number;
    alertsByseverity: Record<string, number>;
    sessionDuration: number;
  } {
    const eventsByType = this.events.reduce(
      (acc, event) => {
        acc[event.type] = (acc[event.type] || 0) + 1;
        return acc;
      },
      {} as Record<AuditEventType, number>
    );

    const successfulEvents = this.events.filter((e) => e.success).length;
    const successRate = this.events.length > 0 ? successfulEvents / this.events.length : 0;

    const alertsBySevert = this.alerts.reduce(
      (acc, alert) => {
        acc[alert.severity] = (acc[alert.severity] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    const sessionStart =
      this.events.find((e) => e.operation === 'audit_service_initialized')?.timestamp || Date.now();
    const sessionDuration = Date.now() - sessionStart;

    return {
      totalEvents: this.events.length,
      eventsByType,
      successRate,
      alertsBySevert,
      sessionDuration,
    };
  }

  /**
   * Export audit logs for external analysis
   */
  exportLogs(format: 'json' | 'csv' = 'json'): string {
    if (format === 'csv') {
      const headers = [
        'timestamp',
        'type',
        'operation',
        'success',
        'algorithm',
        'duration',
        'sessionId',
      ];
      const rows = this.events.map((event) => [
        new Date(event.timestamp).toISOString(),
        event.type,
        event.operation,
        event.success.toString(),
        event.algorithm || '',
        event.duration?.toString() || '',
        event.sessionId,
      ]);

      return [headers, ...rows].map((row) => row.join(',')).join('\n');
    }

    return JSON.stringify(
      {
        exportTimestamp: new Date().toISOString(),
        sessionId: this.sessionId,
        events: this.events,
        alerts: this.alerts,
        statistics: this.getStatistics(),
      },
      null,
      2
    );
  }

  /**
   * Clear all audit data
   */
  clearLogs(): void {
    this.events = [];
    this.alerts = [];
    this.clearStorage();
    this.logEvent('session_management', 'audit_logs_cleared', true);
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${getSecureRandom().toString(36).substr(2, 9)}`;
  }

  private generateEventId(): string {
    return `event_${Date.now()}_${getSecureRandom().toString(36).substr(2, 9)}`;
  }

  private sanitizeMetadata(metadata?: Record<string, any>): Record<string, any> | undefined {
    if (!metadata) return undefined;

    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['key', 'password', 'token', 'secret', 'private', 'credential'];

    for (const [key, value] of Object.entries(metadata)) {
      const keyLower = key.toLowerCase();

      // Check if key contains sensitive information
      if (sensitiveKeys.some((sensitive) => keyLower.includes(sensitive))) {
        if (this.options.sanitizationLevel === 'strict') {
          sanitized[key] = '[REDACTED]';
        } else {
          sanitized[key] =
            typeof value === 'string' && value.length > 10
              ? `${value.substring(0, 4)}...[REDACTED]`
              : '[REDACTED]';
        }
      } else if (typeof value === 'string' && value.length > 1000) {
        // Truncate very long strings
        sanitized[key] = `${value.substring(0, 100)}...[TRUNCATED]`;
      } else if (typeof value === 'object' && value !== null) {
        // Recursively sanitize nested objects
        sanitized[key] = this.sanitizeMetadata(value);
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  private sanitizeUserAgent(userAgent: string): string {
    // Remove potentially identifying information while keeping useful data
    return userAgent
      .replace(/\([^)]*\)/g, '(...)') // Remove detailed system info
      .replace(/Version\/[\d.]+/g, 'Version/X.X') // Generalize version info
      .substring(0, 200); // Limit length
  }

  private analyzeForSecurityPatterns(event: AuditEvent): void {
    // Detect repeated failures
    const recentFailures = this.events.filter(
      (e) =>
        e.timestamp > Date.now() - 300000 && // Last 5 minutes
        e.type === event.type &&
        e.operation === event.operation &&
        !e.success
    ).length;

    if (recentFailures >= 5) {
      this.createAlert(
        'medium',
        'repeated_failures',
        `Multiple failures detected for ${event.operation}`,
        {
          operation: event.operation,
          failureCount: recentFailures,
          timeWindow: '5 minutes',
        }
      );
    }

    // Detect unusual activity patterns
    const recentEvents = this.events.filter((e) => e.timestamp > Date.now() - 60000); // Last minute
    if (recentEvents.length > 50) {
      this.createAlert('high', 'high_activity', 'Unusually high activity detected', {
        eventCount: recentEvents.length,
        timeWindow: '1 minute',
      });
    }

    // Detect potential brute force attempts
    if (event.type === 'crypto_operation' && !event.success) {
      const cryptoFailures = this.events.filter(
        (e) =>
          e.timestamp > Date.now() - 600000 && // Last 10 minutes
          e.type === 'crypto_operation' &&
          !e.success
      ).length;

      if (cryptoFailures >= 10) {
        this.createAlert(
          'high',
          'potential_brute_force',
          'Multiple cryptographic operation failures detected',
          {
            failureCount: cryptoFailures,
            timeWindow: '10 minutes',
          }
        );
      }
    }
  }

  private cleanupOldEvents(): void {
    const cutoffTime = Date.now() - this.options.retentionDays * 24 * 60 * 60 * 1000;
    const initialCount = this.events.length;

    this.events = this.events.filter((event) => event.timestamp > cutoffTime);
    this.alerts = this.alerts.filter((alert) => alert.timestamp > cutoffTime);

    if (this.events.length < initialCount) {
      this.logEvent('session_management', 'old_events_cleaned', true, {
        removedCount: initialCount - this.events.length,
        retentionDays: this.options.retentionDays,
      });
    }
  }

  private loadEventsFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const data = JSON.parse(stored);
        if (Array.isArray(data.events)) {
          this.events = data.events;
        }
      }
    } catch (error) {
      console.warn('Failed to load audit events from storage:', error);
    }
  }

  private loadAlertsFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.alertsKey);
      if (stored) {
        const alerts = JSON.parse(stored);
        if (Array.isArray(alerts)) {
          this.alerts = alerts;
        }
      }
    } catch (error) {
      console.warn('Failed to load security alerts from storage:', error);
    }
  }

  private persistToStorage(): void {
    try {
      const data = {
        events: this.events,
        lastUpdated: Date.now(),
        sessionId: this.sessionId,
      };
      localStorage.setItem(this.storageKey, JSON.stringify(data));
    } catch (error) {
      console.warn('Failed to persist audit events to storage:', error);
    }
  }

  private persistAlertsToStorage(): void {
    try {
      localStorage.setItem(this.alertsKey, JSON.stringify(this.alerts));
    } catch (error) {
      console.warn('Failed to persist security alerts to storage:', error);
    }
  }

  private clearStorage(): void {
    try {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(this.alertsKey);
    } catch (error) {
      console.warn('Failed to clear audit storage:', error);
    }
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// Export singleton instance
export const auditService = AuditService.getInstance();
