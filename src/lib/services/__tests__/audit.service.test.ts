/**
 * Tests for AuditService
 */

import { AuditService } from '../audit.service';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock console methods
const consoleMock = {
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

Object.defineProperty(console, 'log', { value: consoleMock.log });
Object.defineProperty(console, 'warn', { value: consoleMock.warn });
Object.defineProperty(console, 'error', { value: consoleMock.error });

describe('AuditService', () => {
  let auditService: AuditService;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);

    // Create new instance for each test
    (AuditService as any).instance = null;
    auditService = AuditService.getInstance();
  });

  afterEach(() => {
    auditService.clearLogs();
  });

  describe('Initialization', () => {
    it('should initialize with default options', () => {
      expect(auditService).toBeDefined();
      expect(auditService.getStatistics().totalEvents).toBe(1); // initialization event
    });

    it('should initialize with custom options', () => {
      (AuditService as any).instance = null;
      const customService = AuditService.getInstance({
        maxEvents: 500,
        retentionDays: 7,
        sanitizationLevel: 'basic',
      });

      expect(customService).toBeDefined();
    });

    it('should return singleton instance', () => {
      const instance1 = AuditService.getInstance();
      const instance2 = AuditService.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('Event Logging', () => {
    it('should log basic audit event', () => {
      auditService.logEvent('crypto_operation', 'encrypt', true);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent).toBeDefined();
      expect(cryptoEvent?.type).toBe('crypto_operation');
      expect(cryptoEvent?.success).toBe(true);
      expect(cryptoEvent?.sessionId).toBeDefined();
    });

    it('should log event with metadata', () => {
      const metadata = { algorithm: 'AES-256-GCM', keySize: 256 };
      auditService.logEvent('crypto_operation', 'encrypt', true, metadata);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.metadata).toEqual(metadata);
    });

    it('should sanitize sensitive metadata', () => {
      const metadata = {
        algorithm: 'AES-256-GCM',
        key: 'secret-key-value',
        password: 'user-password',
        publicData: 'safe-data',
      };

      auditService.logEvent('crypto_operation', 'encrypt', true, metadata);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.metadata?.key).toBe('[REDACTED]');
      expect(cryptoEvent?.metadata?.password).toBe('[REDACTED]');
      expect(cryptoEvent?.metadata?.publicData).toBe('safe-data');
      expect(cryptoEvent?.metadata?.algorithm).toBe('AES-256-GCM');
    });

    it('should truncate very long strings', () => {
      const longString = 'a'.repeat(2000);
      const metadata = { longData: longString };

      auditService.logEvent('crypto_operation', 'encrypt', true, metadata);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.metadata?.longData).toContain('[TRUNCATED]');
      expect(cryptoEvent?.metadata?.longData.length).toBeLessThan(200);
    });
  });

  describe('Specialized Logging Methods', () => {
    it('should log crypto operations', () => {
      auditService.logCryptoOperation('encrypt', 'AES-256-GCM', true, 150);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.type).toBe('crypto_operation');
      expect(cryptoEvent?.algorithm).toBe('AES-256-GCM');
      expect(cryptoEvent?.duration).toBe(150);
    });

    it('should log key operations', () => {
      auditService.logKeyOperation('generate', 'RSA-2048', true, { keyId: 'key123' });

      const events = auditService.getEvents();
      const keyEvent = events.find((e) => e.operation === 'generate');

      expect(keyEvent?.type).toBe('key_management');
      expect(keyEvent?.metadata?.keyType).toBe('RSA-2048');
      expect(keyEvent?.metadata?.keyId).toBe('key123');
    });

    it('should log file operations', () => {
      auditService.logFileOperation('batch_encrypt', true, 5, 1024000, 2500);

      const events = auditService.getEvents();
      const fileEvent = events.find((e) => e.operation === 'batch_encrypt');

      expect(fileEvent?.type).toBe('file_operation');
      expect(fileEvent?.metadata?.fileCount).toBe(5);
      expect(fileEvent?.metadata?.totalSize).toContain('MB');
      expect(fileEvent?.duration).toBe(2500);
    });
  });

  describe('Security Alerts', () => {
    it('should create security alert', () => {
      auditService.createAlert('high', 'suspicious_activity', 'Multiple failed attempts detected');

      const alerts = auditService.getAlerts();
      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('high');
      expect(alerts[0].type).toBe('suspicious_activity');
      expect(alerts[0].acknowledged).toBe(false);
    });

    it('should acknowledge alert', () => {
      auditService.createAlert('medium', 'test_alert', 'Test alert');
      const alerts = auditService.getAlerts();
      const alertId = alerts[0].id;

      const success = auditService.acknowledgeAlert(alertId);

      expect(success).toBe(true);
      const updatedAlerts = auditService.getAlerts();
      expect(updatedAlerts[0].acknowledged).toBe(true);
    });

    it('should filter acknowledged alerts', () => {
      auditService.createAlert('low', 'alert1', 'First alert');
      auditService.createAlert('medium', 'alert2', 'Second alert');

      const allAlerts = auditService.getAlerts();
      const alertId = allAlerts[0].id;
      auditService.acknowledgeAlert(alertId);

      const unacknowledged = auditService.getAlerts(false);
      const acknowledged = auditService.getAlerts(true);

      expect(unacknowledged).toHaveLength(1);
      expect(acknowledged).toHaveLength(1);
    });
  });

  describe('Event Filtering and Querying', () => {
    beforeEach(() => {
      // Add test events
      auditService.logEvent('crypto_operation', 'encrypt', true, { algorithm: 'AES' });
      auditService.logEvent('crypto_operation', 'decrypt', false, { algorithm: 'RSA' });
      auditService.logEvent('key_management', 'generate', true, { keyType: 'RSA' });
      auditService.logEvent('file_operation', 'upload', true);
    });

    it('should filter events by type', () => {
      const cryptoEvents = auditService.getEvents({ type: 'crypto_operation' });
      expect(cryptoEvents).toHaveLength(2);
      expect(cryptoEvents.every((e) => e.type === 'crypto_operation')).toBe(true);
    });

    it('should filter events by success status', () => {
      const failedEvents = auditService.getEvents({ success: false });
      expect(failedEvents).toHaveLength(1);
      expect(failedEvents[0].operation).toBe('decrypt');
    });

    it('should filter events by operation', () => {
      const encryptEvents = auditService.getEvents({ operation: 'encrypt' });
      expect(encryptEvents).toHaveLength(1);
      expect(encryptEvents[0].operation).toBe('encrypt');
    });

    it('should limit number of events returned', () => {
      const limitedEvents = auditService.getEvents({ limit: 2 });
      expect(limitedEvents).toHaveLength(2);
    });

    it('should filter events by time range', () => {
      const now = Date.now();
      const recentEvents = auditService.getEvents({ since: now - 1000 });
      expect(recentEvents.length).toBeGreaterThan(0);
    });
  });

  describe('Statistics', () => {
    beforeEach(() => {
      auditService.clearLogs();
      auditService.logEvent('crypto_operation', 'encrypt', true);
      auditService.logEvent('crypto_operation', 'decrypt', false);
      auditService.logEvent('key_management', 'generate', true);
      auditService.createAlert('high', 'test_alert', 'Test alert');
    });

    it('should calculate correct statistics', () => {
      const stats = auditService.getStatistics();

      expect(stats.totalEvents).toBe(3);
      expect(stats.eventsByType.crypto_operation).toBe(2);
      expect(stats.eventsByType.key_management).toBe(1);
      expect(stats.successRate).toBe(2 / 3); // 2 successful out of 3 total
      expect(stats.alertsBySevert.high).toBe(1);
    });
  });

  describe('Data Export', () => {
    beforeEach(() => {
      auditService.clearLogs();
      auditService.logEvent('crypto_operation', 'encrypt', true, { algorithm: 'AES' });
      auditService.logEvent('key_management', 'generate', false);
    });

    it('should export logs as JSON', () => {
      const jsonExport = auditService.exportLogs('json');
      const data = JSON.parse(jsonExport);

      expect(data.events).toHaveLength(2);
      expect(data.exportTimestamp).toBeDefined();
      expect(data.sessionId).toBeDefined();
      expect(data.statistics).toBeDefined();
    });

    it('should export logs as CSV', () => {
      const csvExport = auditService.exportLogs('csv');
      const lines = csvExport.split('\n');

      expect(lines[0]).toContain('timestamp,type,operation');
      expect(lines).toHaveLength(3); // Header + 2 events
    });
  });

  describe('Security Pattern Detection', () => {
    it('should detect repeated failures', () => {
      // Simulate multiple failures
      for (let i = 0; i < 6; i++) {
        auditService.logEvent('crypto_operation', 'decrypt', false);
      }

      const alerts = auditService.getAlerts();
      const repeatedFailureAlert = alerts.find((a) => a.type === 'repeated_failures');

      expect(repeatedFailureAlert).toBeDefined();
      expect(repeatedFailureAlert?.severity).toBe('medium');
    });

    it('should detect high activity', () => {
      // Simulate high activity
      for (let i = 0; i < 55; i++) {
        auditService.logEvent('crypto_operation', 'encrypt', true);
      }

      const alerts = auditService.getAlerts();
      const highActivityAlert = alerts.find((a) => a.type === 'high_activity');

      expect(highActivityAlert).toBeDefined();
      expect(highActivityAlert?.severity).toBe('high');
    });

    it('should detect potential brute force', () => {
      // Simulate crypto failures
      for (let i = 0; i < 12; i++) {
        auditService.logEvent('crypto_operation', 'decrypt', false);
      }

      const alerts = auditService.getAlerts();
      const bruteForceAlert = alerts.find((a) => a.type === 'potential_brute_force');

      expect(bruteForceAlert).toBeDefined();
      expect(bruteForceAlert?.severity).toBe('high');
    });
  });

  describe('Storage and Persistence', () => {
    it('should persist events to localStorage', () => {
      auditService.logEvent('crypto_operation', 'encrypt', true);

      // Trigger persistence (normally happens periodically)
      (auditService as any).persistToStorage();

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'cryptoguard_audit_logs',
        expect.any(String)
      );
    });

    it('should load events from localStorage', () => {
      const mockData = {
        events: [
          {
            id: 'test-event',
            timestamp: Date.now(),
            type: 'crypto_operation',
            operation: 'encrypt',
            success: true,
            sessionId: 'test-session',
            userAgent: 'test-agent',
          },
        ],
        lastUpdated: Date.now(),
        sessionId: 'test-session',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockData));

      // Create new instance to trigger loading
      (AuditService as any).instance = null;
      const newService = AuditService.getInstance();

      const events = newService.getEvents();
      expect(events.some((e) => e.id === 'test-event')).toBe(true);
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      // Should not throw error
      expect(() => {
        auditService.logEvent('crypto_operation', 'encrypt', true);
        (auditService as any).persistToStorage();
      }).not.toThrow();

      expect(consoleMock.warn).toHaveBeenCalledWith(
        'Failed to persist audit events to storage:',
        expect.any(Error)
      );
    });
  });

  describe('Cleanup and Memory Management', () => {
    it('should enforce max events limit', () => {
      const maxEvents = 5;
      (AuditService as any).instance = null;
      const limitedService = AuditService.getInstance({ maxEvents });

      // Add more events than the limit
      for (let i = 0; i < 10; i++) {
        limitedService.logEvent('crypto_operation', `operation_${i}`, true);
      }

      const events = limitedService.getEvents();
      expect(events.length).toBeLessThanOrEqual(maxEvents + 1); // +1 for initialization event
    });

    it('should clean up old events based on retention policy', () => {
      const retentionDays = 1;
      (AuditService as any).instance = null;
      const service = AuditService.getInstance({ retentionDays });

      // Mock old event
      const oldEvent = {
        id: 'old-event',
        timestamp: Date.now() - 2 * 24 * 60 * 60 * 1000, // 2 days ago
        type: 'crypto_operation' as const,
        operation: 'old_operation',
        success: true,
        sessionId: 'old-session',
        userAgent: 'test-agent',
      };

      (service as any).events.push(oldEvent);

      // Trigger cleanup
      (service as any).cleanupOldEvents();

      const events = service.getEvents();
      expect(events.some((e) => e.id === 'old-event')).toBe(false);
    });

    it('should clear all logs', () => {
      auditService.logEvent('crypto_operation', 'encrypt', true);
      auditService.createAlert('low', 'test', 'Test alert');

      auditService.clearLogs();

      expect(auditService.getEvents()).toHaveLength(1); // Only the clear event
      expect(auditService.getAlerts()).toHaveLength(0);
      expect(localStorageMock.removeItem).toHaveBeenCalled();
    });
  });
});
