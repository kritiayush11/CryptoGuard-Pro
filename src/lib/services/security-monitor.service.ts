/**
 * Security Monitoring Service for CryptoGuard Pro
 * Provides real-time security event monitoring and alerting
 */

import { auditService, SecurityAlert } from './audit.service';
import { sessionService } from './session.service';

export interface SecurityMetrics {
  threatLevel: 'low' | 'medium' | 'high' | 'critical';
  activeAlerts: number;
  failedOperations: number;
  suspiciousActivity: number;
  sessionHealth: 'healthy' | 'warning' | 'critical';
  lastUpdate: number;
}

export interface ThreatIndicator {
  id: string;
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  firstSeen: number;
  lastSeen: number;
  count: number;
  indicators: string[];
}

export interface SecurityRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  conditions: SecurityCondition[];
  actions: SecurityAction[];
}

export interface SecurityCondition {
  type: 'event_count' | 'failure_rate' | 'time_window' | 'pattern_match';
  field: string;
  operator: 'gt' | 'lt' | 'eq' | 'contains' | 'matches';
  value: any;
  timeWindow?: number; // milliseconds
}

export interface SecurityAction {
  type: 'alert' | 'log' | 'block' | 'notify';
  parameters: Record<string, any>;
}

export interface MonitoringConfig {
  enableRealTimeMonitoring?: boolean;
  alertThresholds?: {
    failureRate: number;
    suspiciousActivityCount: number;
    alertEscalationTime: number;
  };
  customRules?: SecurityRule[];
}

/**
 * Real-time security monitoring and alerting service
 */
export class SecurityMonitorService {
  private static instance: SecurityMonitorService;
  private config: Required<MonitoringConfig>;
  private metrics: SecurityMetrics;
  private threatIndicators: Map<string, ThreatIndicator> = new Map();
  private securityRules: SecurityRule[] = [];
  private monitoringInterval: NodeJS.Timeout | null = null;
  private alertListeners: Set<(alert: SecurityAlert) => void> = new Set();
  private metricsListeners: Set<(metrics: SecurityMetrics) => void> = new Set();
  private isMonitoring = false;

  private constructor(config: MonitoringConfig = {}) {
    this.config = {
      enableRealTimeMonitoring: config.enableRealTimeMonitoring ?? true,
      alertThresholds: {
        failureRate: config.alertThresholds?.failureRate ?? 0.3,
        suspiciousActivityCount: config.alertThresholds?.suspiciousActivityCount ?? 10,
        alertEscalationTime: config.alertThresholds?.alertEscalationTime ?? 300000, // 5 minutes
        ...config.alertThresholds,
      },
      customRules: config.customRules ?? [],
    };

    this.metrics = this.initializeMetrics();
    this.initializeDefaultRules();
  }

  static getInstance(config?: MonitoringConfig): SecurityMonitorService {
    if (!SecurityMonitorService.instance) {
      SecurityMonitorService.instance = new SecurityMonitorService(config);
    }
    return SecurityMonitorService.instance;
  }

  /**
   * Start security monitoring
   */
  startMonitoring(): void {
    if (this.isMonitoring || typeof window === 'undefined') {
      return;
    }

    try {
      // Start periodic monitoring
      this.monitoringInterval = setInterval(() => {
        this.performSecurityCheck();
      }, 30000); // Check every 30 seconds

      // Set up audit service integration
      this.setupAuditIntegration();

      // Set up session service integration
      this.setupSessionIntegration();

      // Perform initial security check
      this.performSecurityCheck();

      this.isMonitoring = true;

      auditService.logEvent('security_event', 'monitoring_started', true, {
        realTimeEnabled: this.config.enableRealTimeMonitoring,
        rulesCount: this.securityRules.length,
      });

      process.env.NODE_ENV === "development" && console.log('🔍 Security monitoring started');
    } catch (error) {
      console.error('Failed to start security monitoring:', error);
      auditService.logEvent('security_event', 'monitoring_start_failed', false, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Stop security monitoring
   */
  stopMonitoring(): void {
    if (!this.isMonitoring) {
      return;
    }

    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }

    this.isMonitoring = false;

    auditService.logEvent('security_event', 'monitoring_stopped', true);
    process.env.NODE_ENV === "development" && console.log('🔍 Security monitoring stopped');
  }

  /**
   * Get current security metrics
   */
  getSecurityMetrics(): SecurityMetrics {
    return { ...this.metrics };
  }

  /**
   * Get active threat indicators
   */
  getThreatIndicators(): ThreatIndicator[] {
    return Array.from(this.threatIndicators.values()).sort((a, b) => b.lastSeen - a.lastSeen);
  }

  /**
   * Get security rules
   */
  getSecurityRules(): SecurityRule[] {
    return [...this.securityRules];
  }

  /**
   * Add custom security rule
   */
  addSecurityRule(rule: Omit<SecurityRule, 'id'>): string {
    const ruleWithId: SecurityRule = {
      ...rule,
      id: this.generateRuleId(),
    };

    this.securityRules.push(ruleWithId);

    auditService.logEvent('security_event', 'security_rule_added', true, {
      ruleId: ruleWithId.id,
      ruleName: ruleWithId.name,
      severity: ruleWithId.severity,
    });

    return ruleWithId.id;
  }

  /**
   * Remove security rule
   */
  removeSecurityRule(ruleId: string): boolean {
    const index = this.securityRules.findIndex((rule) => rule.id === ruleId);
    if (index !== -1) {
      const rule = this.securityRules[index];
      this.securityRules.splice(index, 1);

      auditService.logEvent('security_event', 'security_rule_removed', true, {
        ruleId,
        ruleName: rule.name,
      });

      return true;
    }
    return false;
  }

  /**
   * Enable/disable security rule
   */
  toggleSecurityRule(ruleId: string, enabled: boolean): boolean {
    const rule = this.securityRules.find((r) => r.id === ruleId);
    if (rule) {
      rule.enabled = enabled;

      auditService.logEvent('security_event', 'security_rule_toggled', true, {
        ruleId,
        ruleName: rule.name,
        enabled,
      });

      return true;
    }
    return false;
  }

  /**
   * Add alert listener
   */
  addAlertListener(listener: (alert: SecurityAlert) => void): () => void {
    this.alertListeners.add(listener);
    return () => this.alertListeners.delete(listener);
  }

  /**
   * Add metrics listener
   */
  addMetricsListener(listener: (metrics: SecurityMetrics) => void): () => void {
    this.metricsListeners.add(listener);
    return () => this.metricsListeners.delete(listener);
  }

  /**
   * Manually trigger security check
   */
  triggerSecurityCheck(): void {
    this.performSecurityCheck();
  }

  /**
   * Report suspicious activity
   */
  reportSuspiciousActivity(
    type: string,
    description: string,
    indicators: string[] = [],
    severity: ThreatIndicator['severity'] = 'medium'
  ): void {
    const indicatorId = `${type}_${Date.now()}`;

    const existingIndicator = this.threatIndicators.get(type);
    if (existingIndicator) {
      existingIndicator.count++;
      existingIndicator.lastSeen = Date.now();
      existingIndicator.indicators.push(...indicators);
    } else {
      this.threatIndicators.set(type, {
        id: indicatorId,
        type,
        severity,
        description,
        firstSeen: Date.now(),
        lastSeen: Date.now(),
        count: 1,
        indicators,
      });
    }

    // Create alert for suspicious activity
    auditService.createAlert(severity, 'suspicious_activity', description, {
      type,
      indicators,
      count: existingIndicator ? existingIndicator.count : 1,
    });

    this.updateMetrics();
  }

  /**
   * Clear old threat indicators
   */
  clearOldThreatIndicators(maxAge: number = 3600000): void {
    // 1 hour default
    const cutoff = Date.now() - maxAge;
    const initialSize = this.threatIndicators.size;

    for (const [key, indicator] of this.threatIndicators.entries()) {
      if (indicator.lastSeen < cutoff) {
        this.threatIndicators.delete(key);
      }
    }

    if (this.threatIndicators.size < initialSize) {
      auditService.logEvent('security_event', 'threat_indicators_cleaned', true, {
        removedCount: initialSize - this.threatIndicators.size,
        maxAgeHours: maxAge / 3600000,
      });
    }
  }

  private initializeMetrics(): SecurityMetrics {
    return {
      threatLevel: 'low',
      activeAlerts: 0,
      failedOperations: 0,
      suspiciousActivity: 0,
      sessionHealth: 'healthy',
      lastUpdate: Date.now(),
    };
  }

  private initializeDefaultRules(): void {
    // Rule: High failure rate detection
    this.securityRules.push({
      id: 'high_failure_rate',
      name: 'High Failure Rate Detection',
      description: 'Detects when failure rate exceeds threshold',
      enabled: true,
      severity: 'high',
      conditions: [
        {
          type: 'failure_rate',
          field: 'success',
          operator: 'lt',
          value: 0.7,
          timeWindow: 300000, // 5 minutes
        },
      ],
      actions: [
        {
          type: 'alert',
          parameters: { message: 'High failure rate detected' },
        },
      ],
    });

    // Rule: Repeated failed crypto operations
    this.securityRules.push({
      id: 'crypto_brute_force',
      name: 'Crypto Brute Force Detection',
      description: 'Detects potential brute force attacks on crypto operations',
      enabled: true,
      severity: 'critical',
      conditions: [
        {
          type: 'event_count',
          field: 'type',
          operator: 'eq',
          value: 'crypto_operation',
          timeWindow: 600000, // 10 minutes
        },
        {
          type: 'failure_rate',
          field: 'success',
          operator: 'lt',
          value: 0.3,
        },
      ],
      actions: [
        {
          type: 'alert',
          parameters: { message: 'Potential crypto brute force attack detected' },
        },
      ],
    });

    // Rule: Session anomalies
    this.securityRules.push({
      id: 'session_anomaly',
      name: 'Session Anomaly Detection',
      description: 'Detects unusual session patterns',
      enabled: true,
      severity: 'medium',
      conditions: [
        {
          type: 'event_count',
          field: 'operation',
          operator: 'contains',
          value: 'session',
          timeWindow: 300000, // 5 minutes
        },
      ],
      actions: [
        {
          type: 'log',
          parameters: { level: 'warn' },
        },
      ],
    });
  }

  private setupAuditIntegration(): void {
    // Monitor audit events for security patterns
    // This would typically involve hooking into the audit service's event stream
    // For now, we'll check audit events periodically
  }

  private setupSessionIntegration(): void {
    // Monitor session events
    sessionService.addSessionListener((event) => {
      if (event.type === 'expired' || event.type === 'terminated') {
        this.updateSessionHealth();
      }
    });
  }

  private performSecurityCheck(): void {
    try {
      // Update metrics
      this.updateMetrics();

      // Check security rules
      this.checkSecurityRules();

      // Clean up old threat indicators
      this.clearOldThreatIndicators();

      // Notify metrics listeners
      this.notifyMetricsListeners();

      // Update last check time
      this.metrics.lastUpdate = Date.now();
    } catch (error) {
      console.error('Security check failed:', error);
      auditService.logEvent('security_event', 'security_check_failed', false, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  private updateMetrics(): void {
    const now = Date.now();
    const timeWindow = 300000; // 5 minutes
    const events = auditService.getEvents({ since: now - timeWindow });

    // Calculate failure rate
    const totalEvents = events.length;
    const failedEvents = events.filter((e) => !e.success).length;
    const failureRate = totalEvents > 0 ? failedEvents / totalEvents : 0;

    // Update metrics
    this.metrics.failedOperations = failedEvents;
    this.metrics.suspiciousActivity = this.threatIndicators.size;
    this.metrics.activeAlerts = auditService.getAlerts(false).length;

    // Determine threat level
    if (failureRate > 0.5 || this.threatIndicators.size > 10) {
      this.metrics.threatLevel = 'critical';
    } else if (failureRate > 0.3 || this.threatIndicators.size > 5) {
      this.metrics.threatLevel = 'high';
    } else if (failureRate > 0.1 || this.threatIndicators.size > 2) {
      this.metrics.threatLevel = 'medium';
    } else {
      this.metrics.threatLevel = 'low';
    }

    // Update session health
    this.updateSessionHealth();
  }

  private updateSessionHealth(): void {
    const session = sessionService.getCurrentSession();
    if (!session) {
      this.metrics.sessionHealth = 'critical';
      return;
    }

    const timeUntilTimeout = sessionService.getTimeUntilTimeout();
    const warningThreshold = 5 * 60 * 1000; // 5 minutes

    if (timeUntilTimeout < warningThreshold) {
      this.metrics.sessionHealth = 'warning';
    } else {
      this.metrics.sessionHealth = 'healthy';
    }
  }

  private checkSecurityRules(): void {
    const now = Date.now();

    for (const rule of this.securityRules) {
      if (!rule.enabled) continue;

      try {
        if (this.evaluateRule(rule, now)) {
          this.executeRuleActions(rule);
        }
      } catch (error) {
        console.error(`Failed to evaluate security rule ${rule.id}:`, error);
      }
    }
  }

  private evaluateRule(rule: SecurityRule, now: number): boolean {
    // Simple rule evaluation - in a real implementation, this would be more sophisticated
    for (const condition of rule.conditions) {
      if (!this.evaluateCondition(condition, now)) {
        return false;
      }
    }
    return true;
  }

  private evaluateCondition(condition: SecurityCondition, now: number): boolean {
    const timeWindow = condition.timeWindow || 300000; // Default 5 minutes
    const events = auditService.getEvents({ since: now - timeWindow });

    switch (condition.type) {
      case 'event_count':
        const matchingEvents = events.filter((e) =>
          this.fieldMatches(e, condition.field, condition.operator, condition.value)
        );
        return this.compareValues(matchingEvents.length, condition.operator, condition.value);

      case 'failure_rate':
        const totalEvents = events.length;
        const failedEvents = events.filter((e) => !e.success).length;
        const failureRate = totalEvents > 0 ? failedEvents / totalEvents : 0;
        return this.compareValues(failureRate, condition.operator, condition.value);

      case 'pattern_match':
        return events.some((e) =>
          this.fieldMatches(e, condition.field, condition.operator, condition.value)
        );

      default:
        return false;
    }
  }

  private fieldMatches(event: any, field: string, operator: string, value: any): boolean {
    const fieldValue = this.getFieldValue(event, field);
    return this.compareValues(fieldValue, operator, value);
  }

  private getFieldValue(obj: any, field: string): any {
    return field.split('.').reduce((o, key) => o?.[key], obj);
  }

  private compareValues(actual: any, operator: string, expected: any): boolean {
    switch (operator) {
      case 'gt':
        return actual > expected;
      case 'lt':
        return actual < expected;
      case 'eq':
        return actual === expected;
      case 'contains':
        return String(actual).includes(String(expected));
      case 'matches':
        return new RegExp(expected).test(String(actual));
      default:
        return false;
    }
  }

  private executeRuleActions(rule: SecurityRule): void {
    for (const action of rule.actions) {
      try {
        switch (action.type) {
          case 'alert':
            auditService.createAlert(
              rule.severity,
              `rule_${rule.id}`,
              action.parameters.message || `Security rule triggered: ${rule.name}`,
              { ruleId: rule.id, ruleName: rule.name }
            );
            break;

          case 'log':
            auditService.logEvent('security_event', `rule_triggered_${rule.id}`, true, {
              ruleId: rule.id,
              ruleName: rule.name,
              severity: rule.severity,
            });
            break;

          case 'notify':
            this.notifyAlertListeners({
              id: `rule_${rule.id}_${Date.now()}`,
              timestamp: Date.now(),
              severity: rule.severity,
              type: `rule_${rule.id}`,
              message: action.parameters.message || `Security rule triggered: ${rule.name}`,
              details: { ruleId: rule.id, ruleName: rule.name },
              acknowledged: false,
            });
            break;
        }
      } catch (error) {
        console.error(`Failed to execute action for rule ${rule.id}:`, error);
      }
    }
  }

  private notifyAlertListeners(alert: SecurityAlert): void {
    this.alertListeners.forEach((listener) => {
      try {
        listener(alert);
      } catch (error) {
        console.error('Alert listener error:', error);
      }
    });
  }

  private notifyMetricsListeners(): void {
    this.metricsListeners.forEach((listener) => {
      try {
        listener(this.metrics);
      } catch (error) {
        console.error('Metrics listener error:', error);
      }
    });
  }

  private generateRuleId(): string {

        // Use cryptographically secure random number generation
        const randomArray = new Uint32Array(1);
        crypto.getRandomValues(randomArray);
        const secureRandom = randomArray[0] / (0xffffffff + 1)
    return `rule_${Date.now()}_${secureRandom.toString(36).substr(2, 9)}`;
  }

  /**
   * Cleanup monitoring service
   */
  cleanup(): void {
    this.stopMonitoring();
    this.alertListeners.clear();
    this.metricsListeners.clear();
    this.threatIndicators.clear();
  }
}

// Export singleton instance
export const securityMonitorService = SecurityMonitorService.getInstance();
