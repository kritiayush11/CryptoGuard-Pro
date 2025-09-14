/**
 * Client-side Error Tracking and Crash Reporting Service
 * Captures, processes, and reports application errors and crashes
 */

import React from 'react';

export interface ErrorReport {
  id: string;
  timestamp: number;
  type: 'javascript' | 'promise' | 'resource' | 'network' | 'custom';
  message: string;
  stack?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  userAgent: string;
  url: string;
  userId?: string;
  sessionId: string;
  breadcrumbs: Breadcrumb[];
  context: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  fingerprint: string;
}

export interface Breadcrumb {
  timestamp: number;
  category: string;
  message: string;
  level: 'info' | 'warning' | 'error';
  data?: Record<string, any>;
}

export interface ErrorContext {
  component?: string;
  action?: string;
  userId?: string;
  feature?: string;
  [key: string]: any;
}

class ErrorTracker {
  private breadcrumbs: Breadcrumb[] = [];
  private context: ErrorContext = {};
  private sessionId: string;
  private isEnabled: boolean = true;
  private maxBreadcrumbs: number = 50;
  private reportingEndpoint: string = '/api/errors';
  private errorQueue: ErrorReport[] = [];
  private isReporting: boolean = false;

  constructor() {
    this.sessionId = this.generateSessionId();
    this.initializeErrorHandlers();
    this.startPeriodicReporting();
  }

  /**
   * Initialize global error handlers
   */
  private initializeErrorHandlers(): void {
    if (typeof window === 'undefined') return;

    // JavaScript errors
    window.addEventListener('error', (event) => {
      this.handleJavaScriptError(event);
    });

    // Unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handlePromiseRejection(event);
    });

    // Resource loading errors
    window.addEventListener(
      'error',
      (event) => {
        if (event.target !== window) {
          this.handleResourceError(event);
        }
      },
      true
    );

    // Network errors (fetch failures)
    this.interceptFetch();
  }

  /**
   * Handle JavaScript errors
   */
  private handleJavaScriptError(event: ErrorEvent): void {
    const error = {
      type: 'javascript' as const,
      message: event.message,
      stack: event.error?.stack,
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
      severity: this.determineSeverity(event.error, event.message),
    };

    this.reportError(error);
  }

  /**
   * Handle unhandled promise rejections
   */
  private handlePromiseRejection(event: PromiseRejectionEvent): void {
    const reason = event.reason;
    const error = {
      type: 'promise' as const,
      message: reason?.message || String(reason),
      stack: reason?.stack,
      severity: this.determineSeverity(reason, reason?.message || String(reason)),
    };

    this.reportError(error);
  }

  /**
   * Handle resource loading errors
   */
  private handleResourceError(event: Event): void {
    const target = event.target as HTMLElement;
    const error = {
      type: 'resource' as const,
      message: `Failed to load resource: ${target.tagName}`,
      filename: (target as any).src || (target as any).href,
      severity: 'medium' as const,
    };

    this.reportError(error);
  }

  /**
   * Intercept fetch requests to catch network errors
   */
  private interceptFetch(): void {
    const originalFetch = window.fetch;

    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);

        // Report HTTP errors
        if (!response.ok) {
          this.reportError({
            type: 'network',
            message: `HTTP ${response.status}: ${response.statusText}`,
            filename: args[0]?.toString(),
            severity: response.status >= 500 ? 'high' : 'medium',
          });
        }

        return response;
      } catch (error) {
        // Report network failures
        this.reportError({
          type: 'network',
          message: `Network error: ${error.message}`,
          filename: args[0]?.toString(),
          stack: error.stack,
          severity: 'high',
        });

        throw error;
      }
    };
  }

  /**
   * Determine error severity based on error type and message
   */
  private determineSeverity(error: any, message: string): ErrorReport['severity'] {
    // Critical errors
    if (
      message.includes('ChunkLoadError') ||
      message.includes('Loading chunk') ||
      message.includes('Script error')
    ) {
      return 'critical';
    }

    // High severity errors
    if (
      error?.name === 'TypeError' ||
      error?.name === 'ReferenceError' ||
      message.includes('crypto') ||
      message.includes('security')
    ) {
      return 'high';
    }

    // Medium severity errors
    if (
      error?.name === 'NetworkError' ||
      message.includes('fetch') ||
      message.includes('timeout')
    ) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Report an error
   */
  public reportError(errorData: Partial<ErrorReport>): void {
    if (!this.isEnabled) return;

    const errorReport: ErrorReport = {
      id: this.generateErrorId(),
      timestamp: Date.now(),
      type: errorData.type || 'custom',
      message: errorData.message || 'Unknown error',
      stack: errorData.stack,
      filename: errorData.filename,
      lineno: errorData.lineno,
      colno: errorData.colno,
      userAgent: navigator.userAgent,
      url: window.location.href,
      sessionId: this.sessionId,
      breadcrumbs: [...this.breadcrumbs],
      context: { ...this.context },
      severity: errorData.severity || 'medium',
      fingerprint: this.generateFingerprint(errorData),
    };

    // Add to queue for reporting
    this.errorQueue.push(errorReport);

    // Add breadcrumb for this error
    this.addBreadcrumb({
      category: 'error',
      message: errorReport.message,
      level: 'error',
      data: {
        type: errorReport.type,
        severity: errorReport.severity,
      },
    });

    // Report immediately for critical errors
    if (errorReport.severity === 'critical') {
      this.flushErrors();
    }
  }

  /**
   * Add a breadcrumb
   */
  public addBreadcrumb(breadcrumb: Omit<Breadcrumb, 'timestamp'>): void {
    const fullBreadcrumb: Breadcrumb = {
      timestamp: Date.now(),
      ...breadcrumb,
    };

    this.breadcrumbs.push(fullBreadcrumb);

    // Limit breadcrumbs to prevent memory issues
    if (this.breadcrumbs.length > this.maxBreadcrumbs) {
      this.breadcrumbs = this.breadcrumbs.slice(-this.maxBreadcrumbs);
    }
  }

  /**
   * Set error context
   */
  public setContext(context: ErrorContext): void {
    this.context = { ...this.context, ...context };
  }

  /**
   * Clear error context
   */
  public clearContext(): void {
    this.context = {};
  }

  /**
   * Set user context
   */
  public setUser(userId: string): void {
    this.context.userId = userId;
  }

  /**
   * Capture custom error
   */
  public captureError(error: Error, context?: ErrorContext): void {
    if (context) {
      this.setContext(context);
    }

    this.reportError({
      type: 'custom',
      message: error.message,
      stack: error.stack,
      severity: 'medium',
    });
  }

  /**
   * Capture custom message
   */
  public captureMessage(
    message: string,
    level: 'info' | 'warning' | 'error' = 'info',
    context?: ErrorContext
  ): void {
    if (context) {
      this.setContext(context);
    }

    const severity = level === 'error' ? 'medium' : 'low';

    this.reportError({
      type: 'custom',
      message,
      severity,
    });

    this.addBreadcrumb({
      category: 'message',
      message,
      level,
    });
  }

  /**
   * Generate unique error ID
   */
  private generateErrorId(): string {
    const randomBytes = new Uint8Array(6);
    crypto.getRandomValues(randomBytes);
    const randomString = Array.from(randomBytes, (byte) => byte.toString(36)).join('');
    return `error_${Date.now()}_${randomString}`;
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
   * Generate error fingerprint for deduplication
   */
  private generateFingerprint(errorData: Partial<ErrorReport>): string {
    const key = `${errorData.type}_${errorData.message}_${errorData.filename}_${errorData.lineno}`;
    return btoa(key)
      .replace(/[^a-zA-Z0-9]/g, '')
      .substr(0, 16);
  }

  /**
   * Start periodic error reporting
   */
  private startPeriodicReporting(): void {
    // Report errors every 30 seconds
    setInterval(() => {
      if (this.errorQueue.length > 0) {
        this.flushErrors();
      }
    }, 30000);

    // Report on page unload
    window.addEventListener('beforeunload', () => {
      this.flushErrors();
    });

    // Report on visibility change (when tab becomes hidden)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.errorQueue.length > 0) {
        this.flushErrors();
      }
    });
  }

  /**
   * Flush all queued errors
   */
  private async flushErrors(): Promise<void> {
    if (this.isReporting || this.errorQueue.length === 0) return;

    this.isReporting = true;
    const errorsToReport = [...this.errorQueue];
    this.errorQueue = [];

    try {
      await fetch(this.reportingEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          errors: errorsToReport,
          timestamp: Date.now(),
        }),
      });
    } catch (error) {
      console.error('Failed to report errors:', error);
      // Re-add errors to queue if reporting failed
      this.errorQueue.unshift(...errorsToReport.slice(-10)); // Keep only last 10
    } finally {
      this.isReporting = false;
    }
  }

  /**
   * Get error statistics
   */
  public getErrorStats(): Record<string, any> {
    const stats = {
      totalErrors: this.errorQueue.length,
      errorsByType: {} as Record<string, number>,
      errorsBySeverity: {} as Record<string, number>,
      recentErrors: this.errorQueue.slice(-5),
    };

    this.errorQueue.forEach((error) => {
      stats.errorsByType[error.type] = (stats.errorsByType[error.type] || 0) + 1;
      stats.errorsBySeverity[error.severity] = (stats.errorsBySeverity[error.severity] || 0) + 1;
    });

    return stats;
  }

  /**
   * Enable/disable error tracking
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  /**
   * Clear all data
   */
  public clear(): void {
    this.errorQueue = [];
    this.breadcrumbs = [];
    this.context = {};
  }
}

// Singleton instance
export const errorTracker = new ErrorTracker();

// React Error Boundary integration
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ComponentType<{ error: Error }> },
  { hasError: boolean; error?: Error }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    errorTracker.setContext({
      component: 'ErrorBoundary',
      componentStack: errorInfo.componentStack,
    });

    errorTracker.captureError(error);
  }

  render() {
    if (this.state.hasError) {
      const FallbackComponent = this.props.fallback;
      if (FallbackComponent && this.state.error) {
        return <FallbackComponent error={this.state.error} />;
      }

      return (
        <div className="error-boundary">
          <h2>Something went wrong</h2>
          <p>An error occurred in the application. Please refresh the page.</p>
        </div>
      );
    }

    return this.props.children;
  }
}

// Hook for using error tracker in components
export function useErrorTracker() {
  return {
    captureError: errorTracker.captureError.bind(errorTracker),
    captureMessage: errorTracker.captureMessage.bind(errorTracker),
    addBreadcrumb: errorTracker.addBreadcrumb.bind(errorTracker),
    setContext: errorTracker.setContext.bind(errorTracker),
  };
}
