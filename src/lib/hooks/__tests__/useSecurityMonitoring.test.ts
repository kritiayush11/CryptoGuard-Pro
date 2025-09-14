/**
 * Tests for security monitoring hooks
 */

import { renderHook, act } from '@testing-library/react';
import {
  useAuditLogging,
  useSessionManagement,
  useSecurityMonitoring,
  useSecuritySuite,
  useCryptoOperationTracking,
  useSessionTimeoutWarning,
} from '../useSecurityMonitoring';

// Mock the services
jest.mock('../../services/audit.service', () => ({
  auditService: {
    logEvent: jest.fn(),
    logCryptoOperation: jest.fn(),
    logKeyOperation: jest.fn(),
    logFileOperation: jest.fn(),
    getEvents: jest.fn(() => []),
    getAlerts: jest.fn(() => []),
    getStatistics: jest.fn(() => ({
      totalEvents: 0,
      eventsByType: {},
      successRate: 1,
      alertsBySevert: {},
      sessionDuration: 0,
    })),
    acknowledgeAlert: jest.fn(() => true),
    exportLogs: jest.fn(() => '{}'),
    clearLogs: jest.fn(),
  },
}));

jest.mock('../../services/session.service', () => ({
  sessionService: {
    initialize: jest.fn(),
    getCurrentSession: jest.fn(() => null),
    getTimeUntilTimeout: jest.fn(() => 0),
    isSessionActive: jest.fn(() => false),
    addSessionListener: jest.fn(() => () => {}),
    startSession: jest.fn(() => 'test-session'),
    extendSession: jest.fn(() => true),
    endSession: jest.fn(),
    recordActivity: jest.fn(),
    getSessionStatistics: jest.fn(() => ({
      currentSessionDuration: 0,
      timeUntilTimeout: 0,
      isActive: false,
      activityCount: 0,
    })),
  },
}));

jest.mock('../../services/security-monitor.service', () => ({
  securityMonitorService: {
    getSecurityMetrics: jest.fn(() => ({
      threatLevel: 'low',
      activeAlerts: 0,
      failedOperations: 0,
      suspiciousActivity: 0,
      sessionHealth: 'healthy',
      lastUpdate: Date.now(),
    })),
    getThreatIndicators: jest.fn(() => []),
    addAlertListener: jest.fn(() => () => {}),
    addMetricsListener: jest.fn(() => () => {}),
    startMonitoring: jest.fn(),
    stopMonitoring: jest.fn(),
    reportSuspiciousActivity: jest.fn(),
    triggerSecurityCheck: jest.fn(),
    getSecurityRules: jest.fn(() => []),
    addSecurityRule: jest.fn(() => 'rule-id'),
    removeSecurityRule: jest.fn(() => true),
    toggleSecurityRule: jest.fn(() => true),
  },
}));

// Mock timers
jest.useFakeTimers();

describe('useAuditLogging', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with audit data', () => {
    const { result } = renderHook(() => useAuditLogging());

    expect(result.current.events).toEqual([]);
    expect(result.current.alerts).toEqual([]);
    expect(result.current.statistics).toBeDefined();
  });

  it('should log events', () => {
    const { result } = renderHook(() => useAuditLogging());

    act(() => {
      result.current.logEvent('crypto_operation', 'encrypt', true);
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.logEvent).toHaveBeenCalledWith(
      'crypto_operation',
      'encrypt',
      true,
      undefined,
      undefined,
      undefined
    );
  });

  it('should log crypto operations', () => {
    const { result } = renderHook(() => useAuditLogging());

    act(() => {
      result.current.logCryptoOperation('encrypt', 'AES-256-GCM', true, 150);
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.logCryptoOperation).toHaveBeenCalledWith(
      'encrypt',
      'AES-256-GCM',
      true,
      150,
      undefined
    );
  });

  it('should acknowledge alerts', () => {
    const { result } = renderHook(() => useAuditLogging());

    act(() => {
      const success = result.current.acknowledgeAlert('alert-id');
      expect(success).toBe(true);
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.acknowledgeAlert).toHaveBeenCalledWith('alert-id');
  });

  it('should export logs', () => {
    const { result } = renderHook(() => useAuditLogging());

    const exported = result.current.exportLogs('json');
    expect(exported).toBe('{}');

    const { auditService } = require('../../services/audit.service');
    expect(auditService.exportLogs).toHaveBeenCalledWith('json');
  });

  it('should clear logs', () => {
    const { result } = renderHook(() => useAuditLogging());

    act(() => {
      result.current.clearLogs();
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.clearLogs).toHaveBeenCalled();
  });

  it('should refresh data periodically', () => {
    renderHook(() => useAuditLogging());

    // Fast forward 30 seconds
    act(() => {
      jest.advanceTimersByTime(30000);
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.getEvents).toHaveBeenCalled();
    expect(auditService.getAlerts).toHaveBeenCalled();
    expect(auditService.getStatistics).toHaveBeenCalled();
  });
});

describe('useSessionManagement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize session service', () => {
    renderHook(() => useSessionManagement());

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.initialize).toHaveBeenCalled();
  });

  it('should start session', () => {
    const { result } = renderHook(() => useSessionManagement());

    act(() => {
      const sessionId = result.current.startSession({ userId: 'user123' });
      expect(sessionId).toBe('test-session');
    });

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.startSession).toHaveBeenCalledWith({ userId: 'user123' });
  });

  it('should extend session', () => {
    const { result } = renderHook(() => useSessionManagement());

    act(() => {
      const success = result.current.extendSession();
      expect(success).toBe(true);
    });

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.extendSession).toHaveBeenCalled();
  });

  it('should end session', () => {
    const { result } = renderHook(() => useSessionManagement());

    act(() => {
      result.current.endSession('user_logout');
    });

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.endSession).toHaveBeenCalledWith('user_logout');
  });

  it('should record activity', () => {
    const { result } = renderHook(() => useSessionManagement());

    act(() => {
      result.current.recordActivity();
    });

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.recordActivity).toHaveBeenCalled();
  });

  it('should update session data periodically', () => {
    renderHook(() => useSessionManagement());

    // Fast forward 1 second
    act(() => {
      jest.advanceTimersByTime(1000);
    });

    const { sessionService } = require('../../services/session.service');
    expect(sessionService.getCurrentSession).toHaveBeenCalled();
    expect(sessionService.getTimeUntilTimeout).toHaveBeenCalled();
    expect(sessionService.isSessionActive).toHaveBeenCalled();
  });
});

describe('useSecurityMonitoring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with security metrics', () => {
    const { result } = renderHook(() => useSecurityMonitoring());

    expect(result.current.metrics.threatLevel).toBe('low');
    expect(result.current.alerts).toEqual([]);
    expect(result.current.threatIndicators).toEqual([]);
  });

  it('should start monitoring', () => {
    const { result } = renderHook(() => useSecurityMonitoring());

    act(() => {
      result.current.startMonitoring();
    });

    const { securityMonitorService } = require('../../services/security-monitor.service');
    expect(securityMonitorService.startMonitoring).toHaveBeenCalled();
    expect(result.current.isMonitoring).toBe(true);
  });

  it('should stop monitoring', () => {
    const { result } = renderHook(() => useSecurityMonitoring());

    act(() => {
      result.current.stopMonitoring();
    });

    const { securityMonitorService } = require('../../services/security-monitor.service');
    expect(securityMonitorService.stopMonitoring).toHaveBeenCalled();
    expect(result.current.isMonitoring).toBe(false);
  });

  it('should report suspicious activity', () => {
    const { result } = renderHook(() => useSecurityMonitoring());

    act(() => {
      result.current.reportSuspiciousActivity(
        'brute_force',
        'Multiple failed attempts',
        ['ip:192.168.1.1'],
        'high'
      );
    });

    const { securityMonitorService } = require('../../services/security-monitor.service');
    expect(securityMonitorService.reportSuspiciousActivity).toHaveBeenCalledWith(
      'brute_force',
      'Multiple failed attempts',
      ['ip:192.168.1.1'],
      'high'
    );
  });

  it('should manage security rules', () => {
    const { result } = renderHook(() => useSecurityMonitoring());

    act(() => {
      const ruleId = result.current.addSecurityRule({
        name: 'Test Rule',
        description: 'Test rule',
        enabled: true,
        severity: 'medium',
        conditions: [],
        actions: [],
      });
      expect(ruleId).toBe('rule-id');
    });

    act(() => {
      const success = result.current.removeSecurityRule('rule-id');
      expect(success).toBe(true);
    });

    act(() => {
      const success = result.current.toggleSecurityRule('rule-id', false);
      expect(success).toBe(true);
    });

    const { securityMonitorService } = require('../../services/security-monitor.service');
    expect(securityMonitorService.addSecurityRule).toHaveBeenCalled();
    expect(securityMonitorService.removeSecurityRule).toHaveBeenCalledWith('rule-id');
    expect(securityMonitorService.toggleSecurityRule).toHaveBeenCalledWith('rule-id', false);
  });
});

describe('useSecuritySuite', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should combine all security hooks', () => {
    const { result } = renderHook(() => useSecuritySuite());

    expect(result.current.audit).toBeDefined();
    expect(result.current.session).toBeDefined();
    expect(result.current.monitoring).toBeDefined();
  });

  it('should auto-start monitoring', () => {
    renderHook(() => useSecuritySuite());

    const { securityMonitorService } = require('../../services/security-monitor.service');
    expect(securityMonitorService.startMonitoring).toHaveBeenCalled();
  });

  it('should set up activity tracking', () => {
    const { result } = renderHook(() => useSecuritySuite());

    // Mock document.addEventListener
    const addEventListenerSpy = jest.spyOn(document, 'addEventListener');

    // Re-render to trigger useEffect
    renderHook(() => useSecuritySuite());

    expect(addEventListenerSpy).toHaveBeenCalledWith('mousedown', expect.any(Function), {
      passive: true,
    });
    expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function), {
      passive: true,
    });

    addEventListenerSpy.mockRestore();
  });
});

describe('useCryptoOperationTracking', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should track successful operations', async () => {
    const { result } = renderHook(() => useCryptoOperationTracking());

    const mockOperation = jest.fn().mockResolvedValue('success');

    await act(async () => {
      const operationResult = await result.current.trackOperation(
        'encrypt',
        'AES-256-GCM',
        mockOperation,
        { keySize: 256 }
      );
      expect(operationResult).toBe('success');
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.logCryptoOperation).toHaveBeenCalledWith(
      'encrypt',
      'AES-256-GCM',
      true,
      expect.any(Number),
      { keySize: 256 }
    );
  });

  it('should track failed operations', async () => {
    const { result } = renderHook(() => useCryptoOperationTracking());

    const mockOperation = jest.fn().mockRejectedValue(new Error('Operation failed'));

    await act(async () => {
      try {
        await result.current.trackOperation('decrypt', 'RSA-2048', mockOperation);
      } catch (error) {
        expect(error.message).toBe('Operation failed');
      }
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.logCryptoOperation).toHaveBeenCalledWith(
      'decrypt',
      'RSA-2048',
      false,
      expect.any(Number),
      { error: 'Operation failed' }
    );
  });

  it('should measure operation duration', async () => {
    const { result } = renderHook(() => useCryptoOperationTracking());

    const mockOperation = jest.fn().mockImplementation(() => {
      return new Promise((resolve) => setTimeout(() => resolve('success'), 100));
    });

    await act(async () => {
      jest.advanceTimersByTime(100);
      await result.current.trackOperation('hash', 'SHA-256', mockOperation);
    });

    const { auditService } = require('../../services/audit.service');
    expect(auditService.logCryptoOperation).toHaveBeenCalledWith(
      'hash',
      'SHA-256',
      true,
      expect.any(Number),
      undefined
    );
  });
});

describe('useSessionTimeoutWarning', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should show warning when timeout is near', () => {
    const { sessionService } = require('../../services/session.service');
    sessionService.getTimeUntilTimeout.mockReturnValue(4 * 60 * 1000); // 4 minutes

    const { result } = renderHook(() => useSessionTimeoutWarning(5 * 60 * 1000)); // 5 minute threshold

    expect(result.current.showWarning).toBe(true);
    expect(result.current.timeUntilTimeout).toBe(4 * 60 * 1000);
  });

  it('should not show warning when timeout is far', () => {
    const { sessionService } = require('../../services/session.service');
    sessionService.getTimeUntilTimeout.mockReturnValue(10 * 60 * 1000); // 10 minutes

    const { result } = renderHook(() => useSessionTimeoutWarning(5 * 60 * 1000)); // 5 minute threshold

    expect(result.current.showWarning).toBe(false);
  });

  it('should dismiss warning', () => {
    const { sessionService } = require('../../services/session.service');
    sessionService.getTimeUntilTimeout.mockReturnValue(4 * 60 * 1000);

    const { result } = renderHook(() => useSessionTimeoutWarning());

    expect(result.current.showWarning).toBe(true);

    act(() => {
      result.current.dismissWarning();
    });

    expect(result.current.showWarning).toBe(false);
  });

  it('should extend session and dismiss warning', () => {
    const { sessionService } = require('../../services/session.service');
    sessionService.getTimeUntilTimeout.mockReturnValue(4 * 60 * 1000);

    const { result } = renderHook(() => useSessionTimeoutWarning());

    act(() => {
      result.current.extendSession();
    });

    expect(sessionService.extendSession).toHaveBeenCalled();
    expect(result.current.showWarning).toBe(false);
  });
});
