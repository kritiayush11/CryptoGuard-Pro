/**
 * React hooks for security monitoring and audit logging
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  auditService,
  sessionService,
  securityMonitorService,
  type AuditEvent,
  type SecurityAlert,
  type SecurityMetrics,
  type SessionData,
  type SessionEvent,
  type AuditEventType,
} from '../services';

/**
 * Hook for audit logging functionality
 */
export function useAuditLogging() {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [statistics, setStatistics] = useState(auditService.getStatistics());

  const refreshData = useCallback(() => {
    setEvents(auditService.getEvents({ limit: 100 }));
    setAlerts(auditService.getAlerts());
    setStatistics(auditService.getStatistics());
  }, []);

  useEffect(() => {
    refreshData();

    // Set up periodic refresh
    const interval = setInterval(refreshData, 30000); // Every 30 seconds

    return () => clearInterval(interval);
  }, [refreshData]);

  const logEvent = useCallback(
    (
      type: AuditEventType,
      operation: string,
      success: boolean,
      metadata?: Record<string, any>,
      algorithm?: string,
      duration?: number
    ) => {
      auditService.logEvent(type, operation, success, metadata, algorithm, duration);
      refreshData();
    },
    [refreshData]
  );

  const logCryptoOperation = useCallback(
    (
      operation: string,
      algorithm: string,
      success: boolean,
      duration?: number,
      metadata?: Record<string, any>
    ) => {
      auditService.logCryptoOperation(operation, algorithm, success, duration, metadata);
      refreshData();
    },
    [refreshData]
  );

  const logKeyOperation = useCallback(
    (operation: string, keyType: string, success: boolean, metadata?: Record<string, any>) => {
      auditService.logKeyOperation(operation, keyType, success, metadata);
      refreshData();
    },
    [refreshData]
  );

  const logFileOperation = useCallback(
    (
      operation: string,
      success: boolean,
      fileCount?: number,
      totalSize?: number,
      duration?: number
    ) => {
      auditService.logFileOperation(operation, success, fileCount, totalSize, duration);
      refreshData();
    },
    [refreshData]
  );

  const acknowledgeAlert = useCallback(
    (alertId: string) => {
      const success = auditService.acknowledgeAlert(alertId);
      if (success) {
        refreshData();
      }
      return success;
    },
    [refreshData]
  );

  const exportLogs = useCallback((format: 'json' | 'csv' = 'json') => {
    return auditService.exportLogs(format);
  }, []);

  const clearLogs = useCallback(() => {
    auditService.clearLogs();
    refreshData();
  }, [refreshData]);

  return {
    events,
    alerts,
    statistics,
    logEvent,
    logCryptoOperation,
    logKeyOperation,
    logFileOperation,
    acknowledgeAlert,
    exportLogs,
    clearLogs,
    refreshData,
  };
}

/**
 * Hook for session management functionality
 */
export function useSessionManagement() {
  const [session, setSession] = useState<SessionData | null>(sessionService.getCurrentSession());
  const [sessionEvents, setSessionEvents] = useState<SessionEvent[]>([]);
  const [timeUntilTimeout, setTimeUntilTimeout] = useState(sessionService.getTimeUntilTimeout());
  const [isActive, setIsActive] = useState(sessionService.isSessionActive());

  const updateSessionData = useCallback(() => {
    setSession(sessionService.getCurrentSession());
    setTimeUntilTimeout(sessionService.getTimeUntilTimeout());
    setIsActive(sessionService.isSessionActive());
  }, []);

  useEffect(() => {
    // Initialize session service
    sessionService.initialize();
    updateSessionData();

    // Set up session event listener
    const unsubscribe = sessionService.addSessionListener((event) => {
      setSessionEvents((prev) => [...prev.slice(-9), event]); // Keep last 10 events
      updateSessionData();
    });

    // Set up periodic updates for timeout countdown
    const interval = setInterval(updateSessionData, 1000); // Every second

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [updateSessionData]);

  const startSession = useCallback(
    (metadata?: Record<string, any>) => {
      const sessionId = sessionService.startSession(metadata);
      updateSessionData();
      return sessionId;
    },
    [updateSessionData]
  );

  const extendSession = useCallback(() => {
    const success = sessionService.extendSession();
    if (success) {
      updateSessionData();
    }
    return success;
  }, [updateSessionData]);

  const endSession = useCallback(
    (reason?: string) => {
      sessionService.endSession(reason);
      updateSessionData();
    },
    [updateSessionData]
  );

  const recordActivity = useCallback(() => {
    sessionService.recordActivity();
    updateSessionData();
  }, [updateSessionData]);

  const getSessionStatistics = useCallback(() => {
    return sessionService.getSessionStatistics();
  }, []);

  return {
    session,
    sessionEvents,
    timeUntilTimeout,
    isActive,
    startSession,
    extendSession,
    endSession,
    recordActivity,
    getSessionStatistics,
    updateSessionData,
  };
}

/**
 * Hook for security monitoring functionality
 */
export function useSecurityMonitoring() {
  const [metrics, setMetrics] = useState<SecurityMetrics>(
    securityMonitorService.getSecurityMetrics()
  );
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [threatIndicators, setThreatIndicators] = useState(
    securityMonitorService.getThreatIndicators()
  );
  const [isMonitoring, setIsMonitoring] = useState(false);

  const refreshData = useCallback(() => {
    setMetrics(securityMonitorService.getSecurityMetrics());
    setThreatIndicators(securityMonitorService.getThreatIndicators());
  }, []);

  useEffect(() => {
    // Set up alert listener
    const unsubscribeAlerts = securityMonitorService.addAlertListener((alert) => {
      setAlerts((prev) => [...prev.slice(-19), alert]); // Keep last 20 alerts
    });

    // Set up metrics listener
    const unsubscribeMetrics = securityMonitorService.addMetricsListener((newMetrics) => {
      setMetrics(newMetrics);
    });

    // Initial data load
    refreshData();

    return () => {
      unsubscribeAlerts();
      unsubscribeMetrics();
    };
  }, [refreshData]);

  const startMonitoring = useCallback(() => {
    securityMonitorService.startMonitoring();
    setIsMonitoring(true);
  }, []);

  const stopMonitoring = useCallback(() => {
    securityMonitorService.stopMonitoring();
    setIsMonitoring(false);
  }, []);

  const reportSuspiciousActivity = useCallback(
    (
      type: string,
      description: string,
      indicators: string[] = [],
      severity: 'low' | 'medium' | 'high' | 'critical' = 'medium'
    ) => {
      securityMonitorService.reportSuspiciousActivity(type, description, indicators, severity);
      refreshData();
    },
    [refreshData]
  );

  const triggerSecurityCheck = useCallback(() => {
    securityMonitorService.triggerSecurityCheck();
    refreshData();
  }, [refreshData]);

  const getSecurityRules = useCallback(() => {
    return securityMonitorService.getSecurityRules();
  }, []);

  const addSecurityRule = useCallback((rule: any) => {
    return securityMonitorService.addSecurityRule(rule);
  }, []);

  const removeSecurityRule = useCallback((ruleId: string) => {
    return securityMonitorService.removeSecurityRule(ruleId);
  }, []);

  const toggleSecurityRule = useCallback((ruleId: string, enabled: boolean) => {
    return securityMonitorService.toggleSecurityRule(ruleId, enabled);
  }, []);

  return {
    metrics,
    alerts,
    threatIndicators,
    isMonitoring,
    startMonitoring,
    stopMonitoring,
    reportSuspiciousActivity,
    triggerSecurityCheck,
    getSecurityRules,
    addSecurityRule,
    removeSecurityRule,
    toggleSecurityRule,
    refreshData,
  };
}

/**
 * Combined hook for all security functionality
 */
export function useSecuritySuite() {
  const audit = useAuditLogging();
  const session = useSessionManagement();
  const monitoring = useSecurityMonitoring();

  // Auto-start monitoring when hook is used
  useEffect(() => {
    if (!monitoring.isMonitoring) {
      monitoring.startMonitoring();
    }
  }, [monitoring]);

  // Auto-record activity for session management
  const activityTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    const recordActivity = () => {
      session.recordActivity();
    };

    const handleActivity = () => {
      // Debounce activity recording
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current);
      }
      activityTimeoutRef.current = setTimeout(recordActivity, 1000);
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      events.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
      if (activityTimeoutRef.current) {
        clearTimeout(activityTimeoutRef.current);
      }
    };
  }, [session]);

  return {
    audit,
    session,
    monitoring,
  };
}

/**
 * Hook for tracking crypto operations with automatic audit logging
 */
export function useCryptoOperationTracking() {
  const { logCryptoOperation } = useAuditLogging();

  const trackOperation = useCallback(
    async <T>(
      operation: string,
      algorithm: string,
      operationFn: () => Promise<T>,
      metadata?: Record<string, any>
    ): Promise<T> => {
      const startTime = Date.now();

      try {
        const result = await operationFn();
        const duration = Date.now() - startTime;

        logCryptoOperation(operation, algorithm, true, duration, metadata);

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;

        logCryptoOperation(operation, algorithm, false, duration, {
          ...metadata,
          error: error instanceof Error ? error.message : 'Unknown error',
        });

        throw error;
      }
    },
    [logCryptoOperation]
  );

  return { trackOperation };
}

/**
 * Hook for session timeout warnings
 */
export function useSessionTimeoutWarning(warningThreshold: number = 5 * 60 * 1000) {
  // 5 minutes default
  const { timeUntilTimeout, extendSession } = useSessionManagement();
  const [showWarning, setShowWarning] = useState(false);

  useEffect(() => {
    const shouldShowWarning = timeUntilTimeout > 0 && timeUntilTimeout <= warningThreshold;
    setShowWarning(shouldShowWarning);
  }, [timeUntilTimeout, warningThreshold]);

  const dismissWarning = useCallback(() => {
    setShowWarning(false);
  }, []);

  const extendAndDismiss = useCallback(() => {
    extendSession();
    dismissWarning();
  }, [extendSession, dismissWarning]);

  return {
    showWarning,
    timeUntilTimeout,
    dismissWarning,
    extendSession: extendAndDismiss,
  };
}
