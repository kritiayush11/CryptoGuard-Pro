/**
 * Logging Aggregation and Analysis Infrastructure
 * Collects, processes, and analyzes application logs
 */

export interface LogEntry {
  id: string;
  timestamp: number;
  level: 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  message: string;
  category: string;
  source: 'frontend' | 'backend' | 'system';
  userId?: string;
  sessionId: string;
  url?: string;
  userAgent?: string;
  context: Record<string, any>;
  tags: string[];
  fingerprint: string;
}

export interface LogFilter {
  level?: LogEntry['level'][];
  category?: string[];
  source?: LogEntry['source'][];
  timeRange?: {
    start: number;
    end: number;
  };
  search?: string;
  userId?: string;
  tags?: string[];
}

export interface LogAnalytics {
  totalLogs: number;
  logsByLevel: Record<string, number>;
  logsByCategory: Record<string, number>;
  logsBySource: Record<string, number>;
  topErrors: Array<{
    message: string;
    count: number;
    lastSeen: number;
  }>;
  errorRate: number;
  trends: {
    hourly: number[];
    daily: number[];
  };
}

class LogAggregator {
  private logs: LogEntry[] = [];
  private sessionId: string;
  private maxLogs: number = 10000;
  private flushInterval: number = 30000; // 30 seconds
  private isEnabled: boolean = true;
  private logBuffer: LogEntry[] = [];
  private flushTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.initializeConsoleInterception();
    this.startPeriodicFlush();
  }

  /**
   * Initialize console method interception
   */
  private initializeConsoleInterception(): void {
    if (typeof window === 'undefined') return;

    // Store original console methods
    const originalConsole = {
      log: console.log,
      info: console.info,
      warn: console.warn,
      error: console.error,
      debug: console.debug,
    };

    // Intercept console.log
    console.log = (...args) => {
      originalConsole.log(...args);
      this.log('info', 'console', this.formatConsoleMessage(args));
    };

    // Intercept console.info
    console.info = (...args) => {
      originalConsole.info(...args);
      this.log('info', 'console', this.formatConsoleMessage(args));
    };

    // Intercept console.warn
    console.warn = (...args) => {
      originalConsole.warn(...args);
      this.log('warn', 'console', this.formatConsoleMessage(args));
    };

    // Intercept console.error
    console.error = (...args) => {
      originalConsole.error(...args);
      this.log('error', 'console', this.formatConsoleMessage(args));
    };

    // Intercept console.debug
    console.debug = (...args) => {
      originalConsole.debug(...args);
      this.log('debug', 'console', this.formatConsoleMessage(args));
    };
  }

  /**
   * Format console message arguments
   */
  private formatConsoleMessage(args: any[]): string {
    return args
      .map((arg) => {
        if (typeof arg === 'object') {
          try {
            return JSON.stringify(arg, null, 2);
          } catch {
            return String(arg);
          }
        }
        return String(arg);
      })
      .join(' ');
  }

  /**
   * Log a message
   */
  public log(
    level: LogEntry['level'],
    category: string,
    message: string,
    context: Record<string, any> = {},
    tags: string[] = []
  ): void {
    if (!this.isEnabled) return;

    const logEntry: LogEntry = {
      id: this.generateLogId(),
      timestamp: Date.now(),
      level,
      message: this.sanitizeMessage(message),
      category,
      source: 'frontend',
      sessionId: this.sessionId,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      context: this.sanitizeContext(context),
      tags,
      fingerprint: this.generateFingerprint(level, category, message),
    };

    this.addLog(logEntry);
  }

  /**
   * Add log entry to collection
   */
  private addLog(logEntry: LogEntry): void {
    this.logs.push(logEntry);
    this.logBuffer.push(logEntry);

    // Prevent memory leaks
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs / 2);
    }

    // Immediate flush for fatal errors
    if (logEntry.level === 'fatal') {
      this.flushLogs();
    }
  }

  /**
   * Sanitize log message to prevent sensitive data exposure
   */
  private sanitizeMessage(message: string): string {
    // Remove potential sensitive patterns
    return message
      .replace(/password[=:]\s*[^\s]+/gi, 'password=***')
      .replace(/token[=:]\s*[^\s]+/gi, 'token=***')
      .replace(/key[=:]\s*[^\s]+/gi, 'key=***')
      .replace(/secret[=:]\s*[^\s]+/gi, 'secret=***')
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '***@***.***')
      .replace(/\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g, '****-****-****-****');
  }

  /**
   * Sanitize context object
   */
  private sanitizeContext(context: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(context)) {
      const lowerKey = key.toLowerCase();

      // Skip sensitive keys
      if (
        lowerKey.includes('password') ||
        lowerKey.includes('token') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('key')
      ) {
        sanitized[key] = '***';
        continue;
      }

      // Sanitize string values
      if (typeof value === 'string') {
        sanitized[key] = this.sanitizeMessage(value);
      } else if (typeof value === 'object' && value !== null) {
        try {
          sanitized[key] = JSON.parse(JSON.stringify(value));
        } catch {
          sanitized[key] = String(value);
        }
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Generate unique log ID
   */
  private generateLogId(): string {
    // Use cryptographically secure random number generation
    const randomArray = new Uint32Array(1);
    crypto.getRandomValues(randomArray);
    const secureRandom = randomArray[0] / (0xffffffff + 1);
    return `log_${Date.now()}_${secureRandom.toString(36).substr(2, 9)}`;
  }

  /**
   * Generate session ID
   */
  private generateSessionId(): string {
    const randomBytes = new Uint8Array(6);
    crypto.getRandomValues(randomBytes);
    const randomString = Array.from(randomBytes, (byte) => byte.toString(36)).join('');
    return `session_${Date.now()}_${randomString}`;
  }

  /**
   * Generate log fingerprint for deduplication
   */
  private generateFingerprint(level: string, category: string, message: string): string {
    const key = `${level}_${category}_${message.substring(0, 100)}`;
    return btoa(key)
      .replace(/[^a-zA-Z0-9]/g, '')
      .substr(0, 16);
  }

  /**
   * Start periodic log flushing
   */
  private startPeriodicFlush(): void {
    this.flushTimer = setInterval(() => {
      if (this.logBuffer.length > 0) {
        this.flushLogs();
      }
    }, this.flushInterval);

    // Flush on page unload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flushLogs();
      });

      // Flush on visibility change
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && this.logBuffer.length > 0) {
          this.flushLogs();
        }
      });
    }
  }

  /**
   * Flush logs to backend
   */
  private async flushLogs(): Promise<void> {
    if (this.logBuffer.length === 0) return;

    const logsToFlush = [...this.logBuffer];
    this.logBuffer = [];

    try {
      await fetch('/api/logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          logs: logsToFlush,
          timestamp: Date.now(),
        }),
      });
    } catch (error) {
      console.error('Failed to flush logs:', error);
      // Re-add logs to buffer if flush failed (with limit)
      if (this.logBuffer.length < 1000) {
        this.logBuffer.unshift(...logsToFlush.slice(-100));
      }
    }
  }

  /**
   * Get logs with optional filtering
   */
  public getLogs(filter?: LogFilter): LogEntry[] {
    let filteredLogs = [...this.logs];

    if (filter) {
      if (filter.level) {
        filteredLogs = filteredLogs.filter((log) => filter.level!.includes(log.level));
      }

      if (filter.category) {
        filteredLogs = filteredLogs.filter((log) => filter.category!.includes(log.category));
      }

      if (filter.source) {
        filteredLogs = filteredLogs.filter((log) => filter.source!.includes(log.source));
      }

      if (filter.timeRange) {
        filteredLogs = filteredLogs.filter(
          (log) =>
            log.timestamp >= filter.timeRange!.start && log.timestamp <= filter.timeRange!.end
        );
      }

      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        filteredLogs = filteredLogs.filter(
          (log) =>
            log.message.toLowerCase().includes(searchLower) ||
            log.category.toLowerCase().includes(searchLower)
        );
      }

      if (filter.userId) {
        filteredLogs = filteredLogs.filter((log) => log.userId === filter.userId);
      }

      if (filter.tags && filter.tags.length > 0) {
        filteredLogs = filteredLogs.filter((log) =>
          filter.tags!.some((tag) => log.tags.includes(tag))
        );
      }
    }

    return filteredLogs.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get log analytics
   */
  public getAnalytics(timeRange?: { start: number; end: number }): LogAnalytics {
    const logs = timeRange
      ? this.logs.filter(
          (log) => log.timestamp >= timeRange.start && log.timestamp <= timeRange.end
        )
      : this.logs;

    const analytics: LogAnalytics = {
      totalLogs: logs.length,
      logsByLevel: {},
      logsByCategory: {},
      logsBySource: {},
      topErrors: [],
      errorRate: 0,
      trends: {
        hourly: new Array(24).fill(0),
        daily: new Array(7).fill(0),
      },
    };

    // Count by level, category, and source
    const errorMessages: Record<string, { count: number; lastSeen: number }> = {};

    logs.forEach((log) => {
      // Count by level
      analytics.logsByLevel[log.level] = (analytics.logsByLevel[log.level] || 0) + 1;

      // Count by category
      analytics.logsByCategory[log.category] = (analytics.logsByCategory[log.category] || 0) + 1;

      // Count by source
      analytics.logsBySource[log.source] = (analytics.logsBySource[log.source] || 0) + 1;

      // Track errors
      if (log.level === 'error' || log.level === 'fatal') {
        if (!errorMessages[log.message]) {
          errorMessages[log.message] = { count: 0, lastSeen: 0 };
        }
        errorMessages[log.message].count++;
        errorMessages[log.message].lastSeen = Math.max(
          errorMessages[log.message].lastSeen,
          log.timestamp
        );
      }

      // Calculate trends
      const logDate = new Date(log.timestamp);
      const hour = logDate.getHours();
      const day = logDate.getDay();

      analytics.trends.hourly[hour]++;
      analytics.trends.daily[day]++;
    });

    // Calculate error rate
    const errorCount = (analytics.logsByLevel.error || 0) + (analytics.logsByLevel.fatal || 0);
    analytics.errorRate = logs.length > 0 ? errorCount / logs.length : 0;

    // Top errors
    analytics.topErrors = Object.entries(errorMessages)
      .map(([message, data]) => ({ message, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return analytics;
  }

  /**
   * Search logs
   */
  public searchLogs(
    query: string,
    options?: {
      caseSensitive?: boolean;
      regex?: boolean;
      fields?: ('message' | 'category' | 'context')[];
    }
  ): LogEntry[] {
    const searchOptions = {
      caseSensitive: false,
      regex: false,
      fields: ['message', 'category'] as const,
      ...options,
    };

    let searchPattern: RegExp;

    try {
      if (searchOptions.regex) {
        searchPattern = new RegExp(query, searchOptions.caseSensitive ? 'g' : 'gi');
      } else {
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        searchPattern = new RegExp(escapedQuery, searchOptions.caseSensitive ? 'g' : 'gi');
      }
    } catch {
      // Invalid regex, fall back to simple string search
      return this.logs.filter((log) => {
        const searchText = searchOptions.caseSensitive ? query : query.toLowerCase();
        return searchOptions.fields.some((field) => {
          const fieldValue = field === 'context' ? JSON.stringify(log.context) : log[field];
          const compareValue = searchOptions.caseSensitive ? fieldValue : fieldValue.toLowerCase();
          return compareValue.includes(searchText);
        });
      });
    }

    return this.logs.filter((log) => {
      return searchOptions.fields.some((field) => {
        const fieldValue = field === 'context' ? JSON.stringify(log.context) : log[field];
        return searchPattern.test(fieldValue);
      });
    });
  }

  /**
   * Export logs
   */
  public exportLogs(format: 'json' | 'csv' = 'json', filter?: LogFilter): string {
    const logs = this.getLogs(filter);

    if (format === 'csv') {
      const headers = ['timestamp', 'level', 'category', 'message', 'source', 'url', 'tags'];
      const csvRows = [headers.join(',')];

      logs.forEach((log) => {
        const row = [
          new Date(log.timestamp).toISOString(),
          log.level,
          log.category,
          `"${log.message.replace(/"/g, '""')}"`,
          log.source,
          log.url || '',
          log.tags.join(';'),
        ];
        csvRows.push(row.join(','));
      });

      return csvRows.join('\n');
    }

    return JSON.stringify(logs, null, 2);
  }

  /**
   * Clear logs
   */
  public clearLogs(): void {
    this.logs = [];
    this.logBuffer = [];
  }

  /**
   * Set user context
   */
  public setUser(userId: string): void {
    this.logs.forEach((log) => {
      if (!log.userId) {
        log.userId = userId;
      }
    });
  }

  /**
   * Enable/disable logging
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  /**
   * Get logging statistics
   */
  public getStats(): Record<string, any> {
    const now = Date.now();
    const last24h = now - 24 * 60 * 60 * 1000;
    const recentLogs = this.logs.filter((log) => log.timestamp > last24h);

    return {
      totalLogs: this.logs.length,
      recentLogs: recentLogs.length,
      bufferSize: this.logBuffer.length,
      errorCount: this.logs.filter((log) => log.level === 'error' || log.level === 'fatal').length,
      sessionId: this.sessionId,
      isEnabled: this.isEnabled,
    };
  }

  /**
   * Destroy aggregator and clean up
   */
  public destroy(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
    }

    this.flushLogs();
    this.logs = [];
    this.logBuffer = [];
  }
}

// Singleton instance
export const logAggregator = new LogAggregator();

// Convenience logging functions
export const logger = {
  debug: (category: string, message: string, context?: Record<string, any>, tags?: string[]) =>
    logAggregator.log('debug', category, message, context, tags),

  info: (category: string, message: string, context?: Record<string, any>, tags?: string[]) =>
    logAggregator.log('info', category, message, context, tags),

  warn: (category: string, message: string, context?: Record<string, any>, tags?: string[]) =>
    logAggregator.log('warn', category, message, context, tags),

  error: (category: string, message: string, context?: Record<string, any>, tags?: string[]) =>
    logAggregator.log('error', category, message, context, tags),

  fatal: (category: string, message: string, context?: Record<string, any>, tags?: string[]) =>
    logAggregator.log('fatal', category, message, context, tags),
};

// React hook for using logger in components
export function useLogger() {
  return {
    ...logger,
    getLogs: logAggregator.getLogs.bind(logAggregator),
    getAnalytics: logAggregator.getAnalytics.bind(logAggregator),
    searchLogs: logAggregator.searchLogs.bind(logAggregator),
    exportLogs: logAggregator.exportLogs.bind(logAggregator),
  };
}
