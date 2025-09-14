/**
 * Simplified tests for AuditService (memory-efficient)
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

describe('AuditService - Core Functionality', () => {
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

  describe('Basic Operations', () => {
    it('should initialize correctly', () => {
      expect(auditService).toBeDefined();
      expect(auditService.getStatistics().totalEvents).toBe(1); // initialization event
    });

    it('should log basic audit event', () => {
      auditService.logEvent('crypto_operation', 'encrypt', true);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent).toBeDefined();
      expect(cryptoEvent?.type).toBe('crypto_operation');
      expect(cryptoEvent?.success).toBe(true);
    });

    it('should sanitize sensitive metadata', () => {
      const metadata = {
        algorithm: 'AES-256-GCM',
        key: 'secret-key-value',
        publicData: 'safe-data',
      };

      auditService.logEvent('crypto_operation', 'encrypt', true, metadata);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.metadata?.key).toBe('[REDACTED]');
      expect(cryptoEvent?.metadata?.publicData).toBe('safe-data');
    });

    it('should create and acknowledge alerts', () => {
      auditService.createAlert('high', 'test_alert', 'Test alert message');

      const alerts = auditService.getAlerts();
      expect(alerts).toHaveLength(1);
      expect(alerts[0].severity).toBe('high');

      const success = auditService.acknowledgeAlert(alerts[0].id);
      expect(success).toBe(true);

      const updatedAlerts = auditService.getAlerts();
      expect(updatedAlerts[0].acknowledged).toBe(true);
    });

    it('should filter events correctly', () => {
      auditService.clearLogs();
      auditService.logEvent('crypto_operation', 'encrypt', true);
      auditService.logEvent('key_management', 'generate', false);

      const cryptoEvents = auditService.getEvents({ type: 'crypto_operation' });
      const failedEvents = auditService.getEvents({ success: false });

      expect(cryptoEvents).toHaveLength(1);
      expect(cryptoEvents[0].operation).toBe('encrypt');
      expect(failedEvents).toHaveLength(1);
      expect(failedEvents[0].operation).toBe('generate');
    });

    it('should calculate statistics correctly', () => {
      auditService.clearLogs();
      auditService.logEvent('crypto_operation', 'encrypt', true);
      auditService.logEvent('crypto_operation', 'decrypt', false);

      const stats = auditService.getStatistics();
      expect(stats.totalEvents).toBe(3); // includes clear logs event
      expect(stats.successRate).toBe(2 / 3); // 2 successful out of 3 total
      expect(stats.eventsByType.crypto_operation).toBe(2);
    });

    it('should export logs as JSON', () => {
      auditService.clearLogs();
      auditService.logEvent('crypto_operation', 'encrypt', true);

      const jsonExport = auditService.exportLogs('json');
      const data = JSON.parse(jsonExport);

      expect(data.events).toHaveLength(2); // includes clear logs event
      expect(data.exportTimestamp).toBeDefined();
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      expect(() => {
        auditService.logEvent('crypto_operation', 'encrypt', true);
        // Manually trigger persistence to test error handling
        (auditService as any).persistToStorage();
      }).not.toThrow();

      expect(consoleMock.warn).toHaveBeenCalledWith(
        'Failed to persist audit events to storage:',
        expect.any(Error)
      );
    });
  });

  describe('Specialized Logging', () => {
    it('should log crypto operations', () => {
      auditService.logCryptoOperation('encrypt', 'AES-256-GCM', true, 150);

      const events = auditService.getEvents();
      const cryptoEvent = events.find((e) => e.operation === 'encrypt');

      expect(cryptoEvent?.type).toBe('crypto_operation');
      expect(cryptoEvent?.algorithm).toBe('AES-256-GCM');
      expect(cryptoEvent?.duration).toBe(150);
    });

    it('should log key operations', () => {
      auditService.logKeyOperation('generate', 'RSA-2048', true, { algorithm: 'RSA-2048' });

      const events = auditService.getEvents();
      const keyEvent = events.find((e) => e.operation === 'generate');

      expect(keyEvent?.type).toBe('key_management');
      expect(keyEvent?.metadata?.keyType).toBe('[REDACTED]'); // keyType contains "key" so it gets sanitized
      expect(keyEvent?.metadata?.algorithm).toBe('RSA-2048'); // algorithm should be preserved
    });

    it('should log file operations', () => {
      auditService.logFileOperation('upload', true, 3, 1024000);

      const events = auditService.getEvents();
      const fileEvent = events.find((e) => e.operation === 'upload');

      expect(fileEvent?.type).toBe('file_operation');
      expect(fileEvent?.metadata?.fileCount).toBe(3);
    });
  });

  describe('Security Detection', () => {
    it('should detect repeated failures', () => {
      auditService.clearLogs();

      // Simulate failures within time window
      for (let i = 0; i < 6; i++) {
        auditService.logEvent('crypto_operation', 'decrypt', false);
      }

      const alerts = auditService.getAlerts();
      expect(alerts.some((a) => a.type === 'repeated_failures')).toBe(true);
    });

    it('should detect potential brute force', () => {
      auditService.clearLogs();

      // Simulate crypto failures
      for (let i = 0; i < 11; i++) {
        auditService.logEvent('crypto_operation', 'decrypt', false);
      }

      const alerts = auditService.getAlerts();
      expect(alerts.some((a) => a.type === 'potential_brute_force')).toBe(true);
    });
  });
});
