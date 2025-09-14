/**
 * Session Management Service for CryptoGuard Pro
 * Handles secure session management, timeouts, and session security
 */

import { auditService } from './audit.service';

export interface SessionConfig {
  timeoutMinutes?: number;
  warningMinutes?: number;
  maxInactivityMinutes?: number;
  enableActivityTracking?: boolean;
  secureStorage?: boolean;
}

export interface SessionData {
  sessionId: string;
  startTime: number;
  lastActivity: number;
  isActive: boolean;
  userAgent: string;
  ipHash?: string;
  metadata?: Record<string, any>;
}

export interface SessionEvent {
  type: 'started' | 'extended' | 'warning' | 'expired' | 'terminated';
  timestamp: number;
  sessionId: string;
  reason?: string;
}

/**
 * Secure session management with timeout handling
 */
export class SessionService {
  private static instance: SessionService;
  private config: Required<SessionConfig>;
  private currentSession: SessionData | null = null;
  private timeoutId: NodeJS.Timeout | null = null;
  private warningId: NodeJS.Timeout | null = null;
  private activityListeners: Set<() => void> = new Set();
  private sessionListeners: Set<(event: SessionEvent) => void> = new Set();
  private storageKey = 'cryptoguard_session';
  private isInitialized = false;

  private constructor(config: SessionConfig = {}) {
    this.config = {
      timeoutMinutes: config.timeoutMinutes ?? 30,
      warningMinutes: config.warningMinutes ?? 5,
      maxInactivityMinutes: config.maxInactivityMinutes ?? 60,
      enableActivityTracking: config.enableActivityTracking ?? true,
      secureStorage: config.secureStorage ?? true,
    };
  }

  static getInstance(config?: SessionConfig): SessionService {
    if (!SessionService.instance) {
      SessionService.instance = new SessionService(config);
    }
    return SessionService.instance;
  }

  /**
   * Initialize session management
   */
  initialize(): void {
    if (this.isInitialized || typeof window === 'undefined') {
      return;
    }

    try {
      // Try to restore existing session
      this.restoreSession();

      // Set up activity tracking
      if (this.config.enableActivityTracking) {
        this.setupActivityTracking();
      }

      // Set up storage event listener for cross-tab session management
      window.addEventListener('storage', this.handleStorageChange.bind(this));

      // Set up beforeunload handler
      window.addEventListener('beforeunload', this.handleBeforeUnload.bind(this));

      // Set up visibility change handler
      document.addEventListener('visibilitychange', this.handleVisibilityChange.bind(this));

      this.isInitialized = true;

      // Start session if none exists
      if (!this.currentSession) {
        this.startSession();
      }

      auditService.logEvent('session_management', 'session_service_initialized', true, {
        timeoutMinutes: this.config.timeoutMinutes,
        warningMinutes: this.config.warningMinutes,
      });
    } catch (error) {
      console.error('Failed to initialize session service:', error);
      auditService.logEvent('session_management', 'session_service_init_failed', false, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Start a new session
   */
  startSession(metadata?: Record<string, any>): string {
    // End existing session if any
    if (this.currentSession) {
      this.endSession('new_session_started');
    }

    const sessionId = this.generateSessionId();
    const now = Date.now();

    this.currentSession = {
      sessionId,
      startTime: now,
      lastActivity: now,
      isActive: true,
      userAgent: this.sanitizeUserAgent(navigator.userAgent),
      metadata: metadata ? this.sanitizeMetadata(metadata) : undefined,
    };

    // Persist session
    this.persistSession();

    // Set up timeout
    this.setupSessionTimeout();

    // Notify listeners
    this.notifySessionListeners({
      type: 'started',
      timestamp: now,
      sessionId,
    });

    auditService.logEvent('session_management', 'session_started', true, {
      sessionId,
      timeoutMinutes: this.config.timeoutMinutes,
    });

    return sessionId;
  }

  /**
   * Extend current session (reset timeout)
   */
  extendSession(): boolean {
    if (!this.currentSession || !this.currentSession.isActive) {
      return false;
    }

    const now = Date.now();
    this.currentSession.lastActivity = now;

    // Reset timeout
    this.setupSessionTimeout();

    // Persist updated session
    this.persistSession();

    // Notify listeners
    this.notifySessionListeners({
      type: 'extended',
      timestamp: now,
      sessionId: this.currentSession.sessionId,
    });

    auditService.logEvent('session_management', 'session_extended', true, {
      sessionId: this.currentSession.sessionId,
    });

    return true;
  }

  /**
   * End current session
   */
  endSession(reason: string = 'user_initiated'): void {
    if (!this.currentSession) {
      return;
    }

    const sessionId = this.currentSession.sessionId;
    const duration = Date.now() - this.currentSession.startTime;

    // Clear timeouts
    this.clearTimeouts();

    // Mark session as inactive
    this.currentSession.isActive = false;

    // Clear storage
    this.clearSessionStorage();

    // Notify listeners
    this.notifySessionListeners({
      type: 'terminated',
      timestamp: Date.now(),
      sessionId,
      reason,
    });

    auditService.logEvent('session_management', 'session_ended', true, {
      sessionId,
      reason,
      duration: Math.round(duration / 1000), // Duration in seconds
    });

    this.currentSession = null;
  }

  /**
   * Get current session information
   */
  getCurrentSession(): SessionData | null {
    return this.currentSession ? { ...this.currentSession } : null;
  }

  /**
   * Check if session is active
   */
  isSessionActive(): boolean {
    return this.currentSession?.isActive ?? false;
  }

  /**
   * Get session duration in milliseconds
   */
  getSessionDuration(): number {
    if (!this.currentSession) {
      return 0;
    }
    return Date.now() - this.currentSession.startTime;
  }

  /**
   * Get time until session timeout in milliseconds
   */
  getTimeUntilTimeout(): number {
    if (!this.currentSession) {
      return 0;
    }

    const timeoutMs = this.config.timeoutMinutes * 60 * 1000;
    const timeSinceActivity = Date.now() - this.currentSession.lastActivity;
    return Math.max(0, timeoutMs - timeSinceActivity);
  }

  /**
   * Add session event listener
   */
  addSessionListener(listener: (event: SessionEvent) => void): () => void {
    this.sessionListeners.add(listener);
    return () => this.sessionListeners.delete(listener);
  }

  /**
   * Record user activity
   */
  recordActivity(): void {
    if (!this.currentSession || !this.currentSession.isActive) {
      return;
    }

    const now = Date.now();
    const timeSinceLastActivity = now - this.currentSession.lastActivity;

    // Only update if significant time has passed (avoid excessive updates)
    if (timeSinceLastActivity > 30000) {
      // 30 seconds
      this.currentSession.lastActivity = now;
      this.persistSession();

      // Reset timeout
      this.setupSessionTimeout();
    }
  }

  /**
   * Force session timeout (for testing or admin purposes)
   */
  forceTimeout(): void {
    if (this.currentSession) {
      this.handleSessionTimeout();
    }
  }

  /**
   * Get session statistics
   */
  getSessionStatistics(): {
    currentSessionDuration: number;
    timeUntilTimeout: number;
    isActive: boolean;
    activityCount: number;
  } {
    return {
      currentSessionDuration: this.getSessionDuration(),
      timeUntilTimeout: this.getTimeUntilTimeout(),
      isActive: this.isSessionActive(),
      activityCount: this.activityListeners.size,
    };
  }

  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);

        // Use cryptographically secure random number generation
        const randomArray = new Uint32Array(1);
        crypto.getRandomValues(randomArray);
        const secureRandom = randomArray[0] / (0xffffffff + 1)
    const random = secureRandom.toString(36).substr(2, 9);
    return `sess_${timestamp}_${random}`;
  }

  private setupSessionTimeout(): void {
    this.clearTimeouts();

    if (!this.currentSession) {
      return;
    }

    const timeoutMs = this.config.timeoutMinutes * 60 * 1000;
    const warningMs = (this.config.timeoutMinutes - this.config.warningMinutes) * 60 * 1000;

    // Set warning timeout
    this.warningId = setTimeout(() => {
      this.handleSessionWarning();
    }, warningMs);

    // Set session timeout
    this.timeoutId = setTimeout(() => {
      this.handleSessionTimeout();
    }, timeoutMs);
  }

  private clearTimeouts(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    if (this.warningId) {
      clearTimeout(this.warningId);
      this.warningId = null;
    }
  }

  private handleSessionWarning(): void {
    if (!this.currentSession) {
      return;
    }

    const timeRemaining = this.getTimeUntilTimeout();

    this.notifySessionListeners({
      type: 'warning',
      timestamp: Date.now(),
      sessionId: this.currentSession.sessionId,
      reason: `Session will expire in ${Math.round(timeRemaining / 60000)} minutes`,
    });

    auditService.logEvent('session_management', 'session_warning', true, {
      sessionId: this.currentSession.sessionId,
      timeRemainingMs: timeRemaining,
    });
  }

  private handleSessionTimeout(): void {
    if (!this.currentSession) {
      return;
    }

    const sessionId = this.currentSession.sessionId;

    this.notifySessionListeners({
      type: 'expired',
      timestamp: Date.now(),
      sessionId,
      reason: 'Session timeout due to inactivity',
    });

    this.endSession('timeout');

    // Create security alert for session timeout
    auditService.createAlert('low', 'session_timeout', 'Session expired due to inactivity', {
      sessionId,
      timeoutMinutes: this.config.timeoutMinutes,
    });
  }

  private setupActivityTracking(): void {
    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];

    const activityHandler = () => {
      this.recordActivity();
    };

    activityEvents.forEach((event) => {
      document.addEventListener(event, activityHandler, { passive: true });
      this.activityListeners.add(() => {
        document.removeEventListener(event, activityHandler);
      });
    });
  }

  private handleStorageChange(event: StorageEvent): void {
    if (event.key === this.storageKey) {
      if (event.newValue === null) {
        // Session was cleared in another tab
        if (this.currentSession) {
          this.endSession('session_cleared_externally');
        }
      } else {
        // Session was updated in another tab
        try {
          const sessionData = JSON.parse(event.newValue);
          if (sessionData && sessionData.sessionId !== this.currentSession?.sessionId) {
            // Different session started in another tab
            this.endSession('session_started_elsewhere');
          }
        } catch (error) {
          console.warn('Failed to parse session data from storage event:', error);
        }
      }
    }
  }

  private handleBeforeUnload(): void {
    if (this.currentSession) {
      auditService.logEvent('session_management', 'page_unload', true, {
        sessionId: this.currentSession.sessionId,
        sessionDuration: this.getSessionDuration(),
      });
    }
  }

  private handleVisibilityChange(): void {
    if (document.hidden) {
      auditService.logEvent('session_management', 'page_hidden', true, {
        sessionId: this.currentSession?.sessionId,
      });
    } else {
      this.recordActivity();
      auditService.logEvent('session_management', 'page_visible', true, {
        sessionId: this.currentSession?.sessionId,
      });
    }
  }

  private restoreSession(): void {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored) {
        const sessionData: SessionData = JSON.parse(stored);

        // Check if session is still valid
        const now = Date.now();
        const maxInactivityMs = this.config.maxInactivityMinutes * 60 * 1000;
        const timeSinceActivity = now - sessionData.lastActivity;

        if (timeSinceActivity < maxInactivityMs && sessionData.isActive) {
          this.currentSession = sessionData;
          this.setupSessionTimeout();

          auditService.logEvent('session_management', 'session_restored', true, {
            sessionId: sessionData.sessionId,
            timeSinceActivity: Math.round(timeSinceActivity / 1000),
          });
        } else {
          // Session expired, clear it
          this.clearSessionStorage();
          auditService.logEvent('session_management', 'session_expired_on_restore', true, {
            sessionId: sessionData.sessionId,
            timeSinceActivity: Math.round(timeSinceActivity / 1000),
          });
        }
      }
    } catch (error) {
      console.warn('Failed to restore session:', error);
      this.clearSessionStorage();
    }
  }

  private persistSession(): void {
    if (!this.currentSession) {
      return;
    }

    try {
      if (this.config.secureStorage) {
        // In a real implementation, you might encrypt the session data
        localStorage.setItem(this.storageKey, JSON.stringify(this.currentSession));
      } else {
        sessionStorage.setItem(this.storageKey, JSON.stringify(this.currentSession));
      }
    } catch (error) {
      console.warn('Failed to persist session:', error);
      auditService.logEvent('session_management', 'session_persist_failed', false, {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  private clearSessionStorage(): void {
    try {
      localStorage.removeItem(this.storageKey);
      sessionStorage.removeItem(this.storageKey);
    } catch (error) {
      console.warn('Failed to clear session storage:', error);
    }
  }

  private notifySessionListeners(event: SessionEvent): void {
    this.sessionListeners.forEach((listener) => {
      try {
        listener(event);
      } catch (error) {
        console.error('Session listener error:', error);
      }
    });
  }

  private sanitizeUserAgent(userAgent: string): string {
    return userAgent
      .replace(/\([^)]*\)/g, '(...)')
      .replace(/Version\/[\d.]+/g, 'Version/X.X')
      .substring(0, 200);
  }

  private sanitizeMetadata(metadata: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};
    const sensitiveKeys = ['password', 'token', 'key', 'secret', 'credential'];

    for (const [key, value] of Object.entries(metadata)) {
      if (sensitiveKeys.some((sensitive) => key.toLowerCase().includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = value;
      }
    }

    return sanitized;
  }

  /**
   * Cleanup session service
   */
  cleanup(): void {
    this.clearTimeouts();

    // Remove activity listeners
    this.activityListeners.forEach((cleanup) => cleanup());
    this.activityListeners.clear();

    // Remove event listeners
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.handleStorageChange.bind(this));
      window.removeEventListener('beforeunload', this.handleBeforeUnload.bind(this));
      document.removeEventListener('visibilitychange', this.handleVisibilityChange.bind(this));
    }

    // End current session
    if (this.currentSession) {
      this.endSession('service_cleanup');
    }

    this.isInitialized = false;
  }
}

// Export singleton instance
export const sessionService = SessionService.getInstance();
