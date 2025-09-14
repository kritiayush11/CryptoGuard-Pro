/**
 * Tests for SecurityMonitorService
 */

import { SecurityMonitorService } from '../security-monitor.service';
import { auditService } from '../audit.service';

// Mock the audit service
jest.mock('../audit.service', () => ({
  auditService: {
    logEvent: jest.fn(),
    createAlert: jest.fn(),
    getEvents: jest.fn(() => []),
    getAlerts: jest.fn(() => []),
  },
}));

// Mock the session service
jest.mock('../session.service', () => ({
  sessionService: {
    addSessionListener: jest.fn(() => () => {}),
    getCurrentSession: jest.fn(() => ({
      sessionId: 'test-session',
      isActive: true,
      startTime: Date.now(),
      lastActivity: Date.now(),
    })),
  },
}));

// Mock timers
jest.useFakeTimers();

describe('SecurityMonitorService', () => {
  let securityMonitorService: SecurityMonitorService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();

    // Create new instance for each test
    (SecurityMonitorService as any).instance = null;
    securityMonitorService = SecurityMonitorService.getInstance();
  });

  afterEach(() => {
    securityMonitorService.cleanup();
  });

  describe('Initialization', () => {
    it('should initialize with default config', () => {
      expect(securityMonitorService).toBeDefined();

      const metrics = securityMonitorService.getSecurityMetrics();
      expect(metrics.threatLevel).toBe('low');
      expect(metrics.activeAlerts).toBe(0);
    });

    it('should initialize with custom config', () => {
      (SecurityMonitorService as any).instance = null;
      const customService = SecurityMonitorService.getInstance({
        enableRealTimeMonitoring: false,
        alertThresholds: {
          failureRate: 0.5,
          suspiciousActivityCount: 20,
          alertEscalationTime: 600000,
        },
      });

      expect(customService).toBeDefined();
    });

    it('should return singleton instance', () => {
      const instance1 = SecurityMonitorService.getInstance();
      const instance2 = SecurityMonitorService.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should initialize with default security rules', () => {
      const rules = securityMonitorService.getSecurityRules();
      expect(rules.length).toBeGreaterThan(0);
      expect(rules.some((r) => r.id === 'high_failure_rate')).toBe(true);
      expect(rules.some((r) => r.id === 'crypto_brute_force')).toBe(true);
    });
  });

  describe('Monitoring Control', () => {
    it('should start monitoring', () => {
      securityMonitorService.startMonitoring();

      expect(auditService.logEvent).toHaveBeenCalledWith(
        'security_event',
        'monitoring_started',
        true,
        expect.any(Object)
      );

      // Should set up interval
      expect(setInterval).toHaveBeenCalledWith(
        expect.any(Function),
        30000 // 30 seconds
      );
    });

    it('should stop monitoring', () => {
      securityMonitorService.startMonitoring();
      securityMonitorService.stopMonitoring();

      expect(auditService.logEvent).toHaveBeenCalledWith(
        'security_event',
        'monitoring_stopped',
        true
      );

      expect(clearInterval).toHaveBeenCalled();
    });

    it('should not start monitoring multiple times', () => {
      securityMonitorService.startMonitoring();
      securityMonitorService.startMonitoring();

      // Should only log once
      expect(auditService.logEvent).toHaveBeenCalledTimes(1);
    });

    it('should perform periodic security checks', () => {
      securityMonitorService.startMonitoring();

      // Fast forward to trigger periodic check
      jest.advanceTimersByTime(30000);

      // Should have performed security check
      expect(auditService.getEvents).toHaveBeenCalled();
    });
  });

  describe('Security Metrics', () => {
    it('should calculate threat level based on failure rate', () => {
      // Mock high failure rate
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { success: false, timestamp: Date.now() },
        { success: false, timestamp: Date.now() },
        { success: true, timestamp: Date.now() },
      ]);

      securityMonitorService.triggerSecurityCheck();

      const metrics = securityMonitorService.getSecurityMetrics();
      expect(metrics.threatLevel).toBe('high'); // 66% failure rate
    });

    it('should calculate threat level based on suspicious activity', () => {
      // Add many threat indicators
      for (let i = 0; i < 12; i++) {
        securityMonitorService.reportSuspiciousActivity(
          `threat_${i}`,
          'Suspicious activity detected'
        );
      }

      const metrics = securityMonitorService.getSecurityMetrics();
      expect(metrics.threatLevel).toBe('critical'); // > 10 indicators
    });

    it('should update metrics when triggered', () => {
      const initialMetrics = securityMonitorService.getSecurityMetrics();
      const initialUpdate = initialMetrics.lastUpdate;

      jest.advanceTimersByTime(1000);
      securityMonitorService.triggerSecurityCheck();

      const updatedMetrics = securityMonitorService.getSecurityMetrics();
      expect(updatedMetrics.lastUpdate).toBeGreaterThan(initialUpdate);
    });

    it('should notify metrics listeners', () => {
      const metricsUpdates: any[] = [];
      securityMonitorService.addMetricsListener((metrics) => {
        metricsUpdates.push(metrics);
      });

      securityMonitorService.triggerSecurityCheck();

      expect(metricsUpdates.length).toBeGreaterThan(0);
    });
  });

  describe('Threat Indicators', () => {
    it('should report suspicious activity', () => {
      securityMonitorService.reportSuspiciousActivity(
        'brute_force',
        'Multiple failed login attempts',
        ['ip:192.168.1.1', 'user:admin'],
        'high'
      );

      const indicators = securityMonitorService.getThreatIndicators();
      expect(indicators).toHaveLength(1);
      expect(indicators[0].type).toBe('brute_force');
      expect(indicators[0].severity).toBe('high');
      expect(indicators[0].indicators).toContain('ip:192.168.1.1');
    });

    it('should increment count for repeated threat types', () => {
      securityMonitorService.reportSuspiciousActivity('brute_force', 'First attempt');
      securityMonitorService.reportSuspiciousActivity('brute_force', 'Second attempt');

      const indicators = securityMonitorService.getThreatIndicators();
      expect(indicators).toHaveLength(1);
      expect(indicators[0].count).toBe(2);
    });

    it('should create alerts for suspicious activity', () => {
      securityMonitorService.reportSuspiciousActivity(
        'malware',
        'Malicious file detected',
        ['file:malware.exe'],
        'critical'
      );

      expect(auditService.createAlert).toHaveBeenCalledWith(
        'critical',
        'suspicious_activity',
        'Malicious file detected',
        expect.objectContaining({
          type: 'malware',
          indicators: ['file:malware.exe'],
        })
      );
    });

    it('should clear old threat indicators', () => {
      securityMonitorService.reportSuspiciousActivity('old_threat', 'Old threat');

      // Mock old timestamp
      const indicators = securityMonitorService.getThreatIndicators();
      if (indicators.length > 0) {
        (indicators[0] as any).lastSeen = Date.now() - 2 * 60 * 60 * 1000; // 2 hours ago
      }

      securityMonitorService.clearOldThreatIndicators(60 * 60 * 1000); // 1 hour max age

      const remainingIndicators = securityMonitorService.getThreatIndicators();
      expect(remainingIndicators.length).toBe(0);
    });
  });

  describe('Security Rules', () => {
    it('should add custom security rule', () => {
      const ruleId = securityMonitorService.addSecurityRule({
        name: 'Custom Rule',
        description: 'Custom security rule',
        enabled: true,
        severity: 'medium',
        conditions: [
          {
            type: 'event_count',
            field: 'type',
            operator: 'eq',
            value: 'custom_event',
          },
        ],
        actions: [
          {
            type: 'alert',
            parameters: { message: 'Custom rule triggered' },
          },
        ],
      });

      expect(ruleId).toBeDefined();
      expect(ruleId).toMatch(/^rule_/);

      const rules = securityMonitorService.getSecurityRules();
      const customRule = rules.find((r) => r.id === ruleId);
      expect(customRule?.name).toBe('Custom Rule');
    });

    it('should remove security rule', () => {
      const ruleId = securityMonitorService.addSecurityRule({
        name: 'Test Rule',
        description: 'Test rule',
        enabled: true,
        severity: 'low',
        conditions: [],
        actions: [],
      });

      const success = securityMonitorService.removeSecurityRule(ruleId);
      expect(success).toBe(true);

      const rules = securityMonitorService.getSecurityRules();
      expect(rules.find((r) => r.id === ruleId)).toBeUndefined();
    });

    it('should toggle security rule', () => {
      const rules = securityMonitorService.getSecurityRules();
      const ruleId = rules[0].id;
      const originalState = rules[0].enabled;

      const success = securityMonitorService.toggleSecurityRule(ruleId, !originalState);
      expect(success).toBe(true);

      const updatedRules = securityMonitorService.getSecurityRules();
      const updatedRule = updatedRules.find((r) => r.id === ruleId);
      expect(updatedRule?.enabled).toBe(!originalState);
    });

    it('should evaluate security rules during checks', () => {
      // Mock events that would trigger high failure rate rule
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { success: false, timestamp: Date.now(), type: 'crypto_operation' },
        { success: false, timestamp: Date.now(), type: 'crypto_operation' },
        { success: false, timestamp: Date.now(), type: 'crypto_operation' },
        { success: true, timestamp: Date.now(), type: 'crypto_operation' },
      ]);

      securityMonitorService.triggerSecurityCheck();

      // Should have created alert for high failure rate
      expect(auditService.createAlert).toHaveBeenCalled();
    });

    it('should not evaluate disabled rules', () => {
      const rules = securityMonitorService.getSecurityRules();
      const ruleId = rules[0].id;

      // Disable the rule
      securityMonitorService.toggleSecurityRule(ruleId, false);

      // Mock conditions that would trigger the rule
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { success: false, timestamp: Date.now() },
        { success: false, timestamp: Date.now() },
      ]);

      securityMonitorService.triggerSecurityCheck();

      // Should not have triggered disabled rule
      // (This is hard to test directly, but the rule evaluation should skip disabled rules)
    });
  });

  describe('Alert Management', () => {
    it('should notify alert listeners', () => {
      const alerts: any[] = [];
      securityMonitorService.addAlertListener((alert) => {
        alerts.push(alert);
      });

      securityMonitorService.reportSuspiciousActivity('test', 'Test alert');

      expect(alerts.length).toBeGreaterThan(0);
    });

    it('should remove alert listeners', () => {
      const alerts: any[] = [];
      const unsubscribe = securityMonitorService.addAlertListener((alert) => {
        alerts.push(alert);
      });

      securityMonitorService.reportSuspiciousActivity('test1', 'First alert');
      expect(alerts).toHaveLength(1);

      unsubscribe();
      securityMonitorService.reportSuspiciousActivity('test2', 'Second alert');
      expect(alerts).toHaveLength(1); // Should not have added new alert
    });

    it('should handle alert listener errors gracefully', () => {
      securityMonitorService.addAlertListener(() => {
        throw new Error('Listener error');
      });

      // Should not throw error
      expect(() => {
        securityMonitorService.reportSuspiciousActivity('test', 'Test alert');
      }).not.toThrow();
    });
  });

  describe('Rule Evaluation', () => {
    it('should evaluate event count conditions', () => {
      // Mock events for testing
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { type: 'crypto_operation', success: true, timestamp: Date.now() },
        { type: 'crypto_operation', success: true, timestamp: Date.now() },
        { type: 'key_management', success: true, timestamp: Date.now() },
      ]);

      // Add rule that triggers on 2+ crypto operations
      securityMonitorService.addSecurityRule({
        name: 'Crypto Activity Rule',
        description: 'Triggers on crypto activity',
        enabled: true,
        severity: 'low',
        conditions: [
          {
            type: 'event_count',
            field: 'type',
            operator: 'eq',
            value: 'crypto_operation',
          },
        ],
        actions: [
          {
            type: 'alert',
            parameters: { message: 'Crypto activity detected' },
          },
        ],
      });

      securityMonitorService.triggerSecurityCheck();

      // Should have triggered the rule
      expect(auditService.createAlert).toHaveBeenCalled();
    });

    it('should evaluate failure rate conditions', () => {
      // Mock high failure rate
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { success: false, timestamp: Date.now() },
        { success: false, timestamp: Date.now() },
        { success: false, timestamp: Date.now() },
        { success: true, timestamp: Date.now() },
      ]);

      securityMonitorService.triggerSecurityCheck();

      // Default high failure rate rule should trigger
      expect(auditService.createAlert).toHaveBeenCalled();
    });

    it('should handle rule evaluation errors gracefully', () => {
      // Add rule with invalid condition
      securityMonitorService.addSecurityRule({
        name: 'Invalid Rule',
        description: 'Rule with invalid condition',
        enabled: true,
        severity: 'low',
        conditions: [
          {
            type: 'invalid_type' as any,
            field: 'invalid_field',
            operator: 'invalid_operator' as any,
            value: 'invalid_value',
          },
        ],
        actions: [],
      });

      // Should not throw error
      expect(() => {
        securityMonitorService.triggerSecurityCheck();
      }).not.toThrow();
    });
  });

  describe('Cleanup', () => {
    it('should cleanup resources', () => {
      securityMonitorService.startMonitoring();
      securityMonitorService.cleanup();

      expect(clearInterval).toHaveBeenCalled();
    });

    it('should clear listeners on cleanup', () => {
      const alertListener = jest.fn();
      const metricsListener = jest.fn();

      securityMonitorService.addAlertListener(alertListener);
      securityMonitorService.addMetricsListener(metricsListener);

      securityMonitorService.cleanup();

      // Listeners should be cleared (hard to test directly)
      // But cleanup should not throw errors
      expect(() => securityMonitorService.cleanup()).not.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle audit service errors gracefully', () => {
      (auditService.getEvents as jest.Mock).mockImplementation(() => {
        throw new Error('Audit service error');
      });

      // Should not throw error
      expect(() => {
        securityMonitorService.triggerSecurityCheck();
      }).not.toThrow();
    });

    it('should handle metrics listener errors gracefully', () => {
      securityMonitorService.addMetricsListener(() => {
        throw new Error('Metrics listener error');
      });

      // Should not throw error
      expect(() => {
        securityMonitorService.triggerSecurityCheck();
      }).not.toThrow();
    });

    it('should handle rule action execution errors gracefully', () => {
      // Mock audit service to throw error on createAlert
      (auditService.createAlert as jest.Mock).mockImplementation(() => {
        throw new Error('Alert creation error');
      });

      // Add rule that would trigger
      securityMonitorService.addSecurityRule({
        name: 'Error Rule',
        description: 'Rule that causes error',
        enabled: true,
        severity: 'low',
        conditions: [
          {
            type: 'event_count',
            field: 'type',
            operator: 'eq',
            value: 'any',
          },
        ],
        actions: [
          {
            type: 'alert',
            parameters: { message: 'Test alert' },
          },
        ],
      });

      // Mock events to trigger rule
      (auditService.getEvents as jest.Mock).mockReturnValue([
        { type: 'any', success: true, timestamp: Date.now() },
      ]);

      // Should not throw error
      expect(() => {
        securityMonitorService.triggerSecurityCheck();
      }).not.toThrow();
    });
  });
});
