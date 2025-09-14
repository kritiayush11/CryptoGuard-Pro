/**
 * Main Monitoring Integration
 * Initializes and coordinates all monitoring services
 */

import { performanceMonitor, initializeWebVitals } from './performance-monitor';
import { errorTracker, ErrorBoundary } from './error-tracker';
import { realTimeMonitor } from './real-time-monitor';
import { logAggregator, logger } from './log-aggregator';
import { backupManager } from './backup-manager';

export interface MonitoringConfig {
  performance: {
    enabled: boolean;
    webVitals: boolean;
    reportingInterval: number;
  };
  errorTracking: {
    enabled: boolean;
    captureConsole: boolean;
    captureUnhandledRejections: boolean;
  };
  realTimeMonitoring: {
    enabled: boolean;
    websocketUrl?: string;
    alerting: boolean;
  };
  logging: {
    enabled: boolean;
    level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
    maxLogs: number;
  };
  backup: {
    enabled: boolean;
    autoBackup: boolean;
    interval: number;
    encryption: boolean;
  };
}

class MonitoringManager {
  private config: MonitoringConfig;
  private initialized: boolean = false;

  constructor() {
    this.config = this.getDefaultConfig();
  }

  /**
   * Get default monitoring configuration
   */
  private getDefaultConfig(): MonitoringConfig {
    return {
      performance: {
        enabled: true,
        webVitals: true,
        reportingInterval: 30000,
      },
      errorTracking: {
        enabled: true,
        captureConsole: true,
        captureUnhandledRejections: true,
      },
      realTimeMonitoring: {
        enabled: true,
        alerting: true,
      },
      logging: {
        enabled: true,
        level: 'info',
        maxLogs: 10000,
      },
      backup: {
        enabled: true,
        autoBackup: true,
        interval: 30 * 60 * 1000, // 30 minutes
        encryption: true,
      },
    };
  }

  /**
   * Initialize all monitoring services
   */
  public async initialize(config?: Partial<MonitoringConfig>): Promise<void> {
    if (this.initialized) {
      console.warn('Monitoring already initialized');
      return;
    }

    try {
      // Merge configuration
      if (config) {
        this.config = { ...this.config, ...config };
      }

      // Initialize performance monitoring
      if (this.config.performance.enabled) {
        performanceMonitor.setEnabled(true);

        if (this.config.performance.webVitals) {
          initializeWebVitals();
        }

        logger.info('monitoring', 'Performance monitoring initialized');
      }

      // Initialize error tracking
      if (this.config.errorTracking.enabled) {
        errorTracker.setEnabled(true);
        logger.info('monitoring', 'Error tracking initialized');
      }

      // Initialize real-time monitoring
      if (this.config.realTimeMonitoring.enabled) {
        // Real-time monitor initializes automatically
        logger.info('monitoring', 'Real-time monitoring initialized');
      }

      // Initialize logging
      if (this.config.logging.enabled) {
        logAggregator.setEnabled(true);
        logger.info('monitoring', 'Logging aggregator initialized');
      }

      // Initialize backup manager
      if (this.config.backup.enabled) {
        backupManager.updateConfig({
          enabled: true,
          autoBackup: this.config.backup.autoBackup,
          backupInterval: this.config.backup.interval,
          encryptionEnabled: this.config.backup.encryption,
        });
        logger.info('monitoring', 'Backup manager initialized');
      }

      // Request notification permission for alerts
      if (this.config.realTimeMonitoring.alerting) {
        await realTimeMonitor.requestNotificationPermission();
      }

      this.initialized = true;
      logger.info('monitoring', 'All monitoring services initialized successfully');

      // Log initialization metrics
      performanceMonitor.recordCustomMetric({
        name: 'monitoring_initialization',
        value: 1,
        tags: { status: 'success' },
      });
    } catch (error) {
      logger.error('monitoring', 'Failed to initialize monitoring services', { error });
      throw error;
    }
  }

  /**
   * Update monitoring configuration
   */
  public updateConfig(newConfig: Partial<MonitoringConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Update individual service configurations
    if (newConfig.performance) {
      performanceMonitor.setEnabled(
        newConfig.performance.enabled ?? this.config.performance.enabled
      );
    }

    if (newConfig.errorTracking) {
      errorTracker.setEnabled(newConfig.errorTracking.enabled ?? this.config.errorTracking.enabled);
    }

    if (newConfig.logging) {
      logAggregator.setEnabled(newConfig.logging.enabled ?? this.config.logging.enabled);
    }

    if (newConfig.backup) {
      backupManager.updateConfig({
        enabled: newConfig.backup.enabled ?? this.config.backup.enabled,
        autoBackup: newConfig.backup.autoBackup ?? this.config.backup.autoBackup,
        backupInterval: newConfig.backup.interval ?? this.config.backup.interval,
        encryptionEnabled: newConfig.backup.encryption ?? this.config.backup.encryption,
      });
    }

    logger.info('monitoring', 'Monitoring configuration updated', { config: newConfig });
  }

  /**
   * Get current configuration
   */
  public getConfig(): MonitoringConfig {
    return { ...this.config };
  }

  /**
   * Get monitoring status
   */
  public getStatus(): Record<string, any> {
    return {
      initialized: this.initialized,
      services: {
        performance: {
          enabled: this.config.performance.enabled,
          stats: performanceMonitor.getPerformanceSummary(),
        },
        errorTracking: {
          enabled: this.config.errorTracking.enabled,
          stats: errorTracker.getErrorStats(),
        },
        realTimeMonitoring: {
          enabled: this.config.realTimeMonitoring.enabled,
          stats: realTimeMonitor.getStats(),
        },
        logging: {
          enabled: this.config.logging.enabled,
          stats: logAggregator.getStats(),
        },
        backup: {
          enabled: this.config.backup.enabled,
          stats: backupManager.getStats(),
        },
      },
    };
  }

  /**
   * Create manual backup
   */
  public async createBackup(): Promise<string> {
    if (!this.config.backup.enabled) {
      throw new Error('Backup is disabled');
    }

    try {
      const backupId = await backupManager.createBackup('manual');
      logger.info('monitoring', 'Manual backup created', { backupId });
      return backupId;
    } catch (error) {
      logger.error('monitoring', 'Failed to create manual backup', { error });
      throw error;
    }
  }

  /**
   * Export monitoring data
   */
  public exportData(): Record<string, any> {
    return {
      timestamp: Date.now(),
      config: this.config,
      performance: {
        metrics: performanceMonitor.getMetrics(),
        summary: performanceMonitor.getPerformanceSummary(),
      },
      errors: {
        stats: errorTracker.getErrorStats(),
      },
      alerts: {
        alerts: realTimeMonitor.getAlerts(),
        stats: realTimeMonitor.getStats(),
      },
      logs: {
        analytics: logAggregator.getAnalytics(),
        stats: logAggregator.getStats(),
      },
      backups: {
        backups: backupManager.getBackups(),
        stats: backupManager.getStats(),
      },
    };
  }

  /**
   * Clean up all monitoring services
   */
  public destroy(): void {
    try {
      performanceMonitor.destroy();
      errorTracker.clear();
      realTimeMonitor.destroy();
      logAggregator.destroy();
      backupManager.destroy();

      this.initialized = false;
      logger.info('monitoring', 'All monitoring services destroyed');
    } catch (error) {
      logger.error('monitoring', 'Error during monitoring cleanup', { error });
    }
  }
}

// Singleton instance
export const monitoringManager = new MonitoringManager();

// Export individual services for direct access
export {
  performanceMonitor,
  errorTracker,
  realTimeMonitor,
  logAggregator,
  backupManager,
  logger,
  ErrorBoundary,
};

// Export types
export type { PerformanceMetric, WebVitalsMetric, CustomMetric } from './performance-monitor';

export type { ErrorReport, Breadcrumb, ErrorContext } from './error-tracker';

export type {
  Alert,
  PerformanceThreshold,
  MonitoringConfig as RealTimeMonitoringConfig,
} from './real-time-monitor';

export type { LogEntry, LogFilter, LogAnalytics } from './log-aggregator';

export type { BackupData, BackupConfig, RestoreOptions } from './backup-manager';

// React hooks for easy integration
export { useRealTimeMonitor } from './real-time-monitor';
export { useLogger } from './log-aggregator';
export { useBackupManager } from './backup-manager';
export { useErrorTracker } from './error-tracker';

// Initialize monitoring automatically in browser environment
if (typeof window !== 'undefined') {
  // Initialize with default config
  monitoringManager.initialize().catch((error) => {
    console.error('Failed to initialize monitoring:', error);
  });

  // Add global error handlers for unhandled cases
  window.addEventListener('error', (event) => {
    errorTracker.addBreadcrumb({
      category: 'error',
      message: `Global error: ${event.message}`,
      level: 'error',
      data: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    errorTracker.addBreadcrumb({
      category: 'promise',
      message: `Unhandled promise rejection: ${event.reason}`,
      level: 'error',
      data: {
        reason: event.reason,
      },
    });
  });

  // Log page visibility changes
  document.addEventListener('visibilitychange', () => {
    logger.info('navigation', `Page visibility changed to ${document.visibilityState}`);
  });

  // Log page load completion
  window.addEventListener('load', () => {
    logger.info('navigation', 'Page load completed');
    performanceMonitor.recordCustomMetric({
      name: 'page_load_complete',
      value: 1,
    });
  });
}
