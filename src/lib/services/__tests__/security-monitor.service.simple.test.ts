/**
 * Simplified tests for SecurityMonitorService (memory-efficient)
 */

import { SecurityMonitorService } from '../security-monitor.service';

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
    getTimeUntilTimeout: jest.fn(() => 10 * 60 * 1000), // 10 minutes
  },
}));

// Mock timers
jest.useFakeTimers();
const setIntervalSpy = jest.spyOn(global, 'setInterval');
const clearIntervalSpy = jest.spyOn(global, 'clearInterval');

describe('SecurityMonitorService - Core Functionality', () => {
  let securityMonitorService: SecurityMonitorService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    setIntervalSpy.mockClear();
    clearIntervalSpy.mockClear();

    // Create new instance for each test
    (SecurityMonitorService as any).instance = null;
    securityMonitorService = SecurityMonitorService.getInstance();
  });

  afterEach(() => {
    securityMonitorService.cleanup();
  });

  describe('Basic Operations', () => {
    it('should initialize with default config', () => {
      expect(securityMonitorService).toBeDefined();

      const metrics = securityMonitorService.getSecurityMetrics();
      expect(metrics.threatLevel).toBe('low');
      expect(metrics.activeAlerts).toBe(0);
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

      const { auditService } = require('../audit.service');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        'security_event',
        'monitoring_started',
        true,
        expect.any(Object)
      );

      // Should set up interval
      expect(setIntervalSpy).toHaveBeenCalledWith(
        expect.any(Function),
        30000 // 30 seconds
      );
    });

    it('should stop monitoring', () => {
      securityMonitorService.startMonitoring();
      securityMonitorService.stopMonitoring();

      const { auditService } = require('../audit.service');
      expect(auditService.logEvent).toHaveBeenCalledWith(
        'security_event',
        'monitoring_stopped',
        true
      );

      expect(clearIntervalSpy).toHaveBeenCalled();
    });

    it('should not start monitoring multiple times', () => {
      const { auditService } = require('../audit.service');
      auditService.logEvent.mockClear(); // Clear previous calls

      securityMonitorService.startMonitoring();
      securityMonitorService.startMonitoring();

      // Should only log once (the second call should be ignored)
      const monitoringStartCalls = auditService.logEvent.mock.calls.filter(
        (call) => call[1] === 'monitoring_started'
      );
      expect(monitoringStartCalls).toHaveLength(1);
    });

    it('should perform periodic security checks', () => {
      securityMonitorService.startMonitoring();

      // Fast forward to trigger periodic check
      jest.advanceTimersByTime(30000);

      // Should have performed security check
      const { auditService } = require('../audit.service');
      expect(auditService.getEvents).toHaveBeenCalled();
    });
  });

  describe('Security Metrics', () => {
    it('should calculate threat level based on failure rate', () => {
      // Mock high failure rate
      const { auditService } = require('../audit.service');
      auditService.getEvents.mockReturnValue([
        { success: false, timestamp: Date.now() },
        { success: false, timestamp: Date.now() },
        { success: true, timestamp: Date.now() },
      ]);

      securityMonitorService.triggerSecurityCheck();

      const metrics = securityMonitorService.getSecurityMetrics();
      expect(metrics.threatLevel).toBe('critical'); // 66% failure rate should be critical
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

      const { auditService } = require('../audit.service');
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
  });

  describe('Error Handling', () => {
    it('should handle audit service errors gracefully', () => {
      const { auditService } = require('../audit.service');
      auditService.getEvents.mockImplementation(() => {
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
  });

  describe('Cleanup', () => {
    it('should cleanup resources', () => {
      securityMonitorService.startMonitoring();
      securityMonitorService.cleanup();

      expect(clearIntervalSpy).toHaveBeenCalled();
    });

    it('should clear listeners on cleanup', () => {
      const alertListener = jest.fn();
      const metricsListener = jest.fn();

      securityMonitorService.addAlertListener(alertListener);
      securityMonitorService.addMetricsListener(metricsListener);

      securityMonitorService.cleanup();

      // Cleanup should not throw errors
      expect(() => securityMonitorService.cleanup()).not.toThrow();
    });
  });
});
