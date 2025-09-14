/**
 * Tests for SessionService
 */

import { SessionService } from '../session.service';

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

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
});

// Mock document and window events
const mockEventListeners: { [key: string]: Function[] } = {};

Object.defineProperty(document, 'addEventListener', {
  value: jest.fn((event: string, callback: Function) => {
    if (!mockEventListeners[event]) {
      mockEventListeners[event] = [];
    }
    mockEventListeners[event].push(callback);
  }),
});

Object.defineProperty(document, 'removeEventListener', {
  value: jest.fn(),
});

Object.defineProperty(window, 'addEventListener', {
  value: jest.fn(),
});

Object.defineProperty(window, 'removeEventListener', {
  value: jest.fn(),
});

// Mock timers
jest.useFakeTimers();

describe('SessionService', () => {
  let sessionService: SessionService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    localStorageMock.getItem.mockReturnValue(null);
    sessionStorageMock.getItem.mockReturnValue(null);

    // Clear event listeners
    Object.keys(mockEventListeners).forEach((key) => {
      mockEventListeners[key] = [];
    });

    // Create new instance for each test
    (SessionService as any).instance = null;
    sessionService = SessionService.getInstance();
  });

  afterEach(() => {
    sessionService.cleanup();
  });

  describe('Initialization', () => {
    it('should initialize with default config', () => {
      expect(sessionService).toBeDefined();
      expect(sessionService.isSessionActive()).toBe(false);
    });

    it('should initialize with custom config', () => {
      (SessionService as any).instance = null;
      const customService = SessionService.getInstance({
        timeoutMinutes: 60,
        warningMinutes: 10,
        enableActivityTracking: false,
      });

      expect(customService).toBeDefined();
    });

    it('should return singleton instance', () => {
      const instance1 = SessionService.getInstance();
      const instance2 = SessionService.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should set up activity tracking when enabled', () => {
      sessionService.initialize();

      expect(document.addEventListener).toHaveBeenCalledWith('mousedown', expect.any(Function), {
        passive: true,
      });
      expect(document.addEventListener).toHaveBeenCalledWith('keypress', expect.any(Function), {
        passive: true,
      });
    });
  });

  describe('Session Management', () => {
    it('should start a new session', () => {
      const sessionId = sessionService.startSession();

      expect(sessionId).toBeDefined();
      expect(sessionId).toMatch(/^sess_/);
      expect(sessionService.isSessionActive()).toBe(true);

      const session = sessionService.getCurrentSession();
      expect(session?.sessionId).toBe(sessionId);
      expect(session?.isActive).toBe(true);
    });

    it('should start session with metadata', () => {
      const metadata = { userId: 'user123', role: 'admin' };
      const sessionId = sessionService.startSession(metadata);

      const session = sessionService.getCurrentSession();
      expect(session?.metadata).toEqual(metadata);
    });

    it('should end existing session when starting new one', () => {
      const firstSessionId = sessionService.startSession();
      const secondSessionId = sessionService.startSession();

      expect(firstSessionId).not.toBe(secondSessionId);

      const session = sessionService.getCurrentSession();
      expect(session?.sessionId).toBe(secondSessionId);
    });

    it('should extend active session', () => {
      sessionService.startSession();
      const initialActivity = sessionService.getCurrentSession()?.lastActivity;

      // Wait a bit and extend
      jest.advanceTimersByTime(1000);
      const success = sessionService.extendSession();

      expect(success).toBe(true);
      const updatedActivity = sessionService.getCurrentSession()?.lastActivity;
      expect(updatedActivity).toBeGreaterThan(initialActivity!);
    });

    it('should not extend inactive session', () => {
      sessionService.startSession();
      sessionService.endSession();

      const success = sessionService.extendSession();
      expect(success).toBe(false);
    });

    it('should end session with reason', () => {
      const sessionId = sessionService.startSession();
      sessionService.endSession('user_logout');

      expect(sessionService.isSessionActive()).toBe(false);
      expect(sessionService.getCurrentSession()).toBeNull();
    });
  });

  describe('Session Timeout', () => {
    it('should set up timeout when session starts', () => {
      sessionService.startSession();

      // Should have set timeout
      expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), expect.any(Number));
    });

    it('should trigger warning before timeout', () => {
      const listeners: Function[] = [];
      sessionService.addSessionListener((event) => {
        listeners.push(() => event);
      });

      sessionService.startSession();

      // Fast forward to warning time (25 minutes for 30 minute timeout with 5 minute warning)
      jest.advanceTimersByTime(25 * 60 * 1000);

      // Warning should have been triggered
      expect(listeners.length).toBeGreaterThan(0);
    });

    it('should timeout session after inactivity', () => {
      const events: any[] = [];
      sessionService.addSessionListener((event) => {
        events.push(event);
      });

      sessionService.startSession();

      // Fast forward past timeout (30 minutes)
      jest.advanceTimersByTime(31 * 60 * 1000);

      expect(sessionService.isSessionActive()).toBe(false);
      expect(events.some((e) => e.type === 'expired')).toBe(true);
    });

    it('should reset timeout when session is extended', () => {
      sessionService.startSession();

      // Clear previous timer calls
      jest.clearAllTimers();
      (setTimeout as jest.Mock).mockClear();

      sessionService.extendSession();

      // Should have set new timeout
      expect(setTimeout).toHaveBeenCalledWith(expect.any(Function), expect.any(Number));
    });

    it('should calculate time until timeout correctly', () => {
      sessionService.startSession();

      const timeUntilTimeout = sessionService.getTimeUntilTimeout();
      expect(timeUntilTimeout).toBeGreaterThan(0);
      expect(timeUntilTimeout).toBeLessThanOrEqual(30 * 60 * 1000); // 30 minutes
    });

    it('should force timeout when requested', () => {
      const events: any[] = [];
      sessionService.addSessionListener((event) => {
        events.push(event);
      });

      sessionService.startSession();
      sessionService.forceTimeout();

      expect(sessionService.isSessionActive()).toBe(false);
      expect(events.some((e) => e.type === 'expired')).toBe(true);
    });
  });

  describe('Activity Tracking', () => {
    it('should record activity', () => {
      sessionService.startSession();
      const initialActivity = sessionService.getCurrentSession()?.lastActivity;

      jest.advanceTimersByTime(35000); // 35 seconds
      sessionService.recordActivity();

      const updatedActivity = sessionService.getCurrentSession()?.lastActivity;
      expect(updatedActivity).toBeGreaterThan(initialActivity!);
    });

    it('should not update activity too frequently', () => {
      sessionService.startSession();
      const initialActivity = sessionService.getCurrentSession()?.lastActivity;

      // Record activity immediately (within 30 second threshold)
      jest.advanceTimersByTime(1000); // 1 second
      sessionService.recordActivity();

      const updatedActivity = sessionService.getCurrentSession()?.lastActivity;
      expect(updatedActivity).toBe(initialActivity); // Should not have updated
    });

    it('should not record activity for inactive session', () => {
      sessionService.startSession();
      sessionService.endSession();

      // Should not throw error
      expect(() => {
        sessionService.recordActivity();
      }).not.toThrow();
    });
  });

  describe('Session Persistence', () => {
    it('should persist session to storage', () => {
      sessionService.startSession();

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'cryptoguard_session',
        expect.any(String)
      );
    });

    it('should restore valid session from storage', () => {
      const mockSession = {
        sessionId: 'test-session',
        startTime: Date.now() - 1000,
        lastActivity: Date.now() - 500,
        isActive: true,
        userAgent: 'test-agent',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockSession));

      // Create new instance to trigger restoration
      (SessionService as any).instance = null;
      const newService = SessionService.getInstance();
      newService.initialize();

      expect(newService.isSessionActive()).toBe(true);
      expect(newService.getCurrentSession()?.sessionId).toBe('test-session');
    });

    it('should not restore expired session', () => {
      const mockSession = {
        sessionId: 'expired-session',
        startTime: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
        lastActivity: Date.now() - 2 * 60 * 60 * 1000,
        isActive: true,
        userAgent: 'test-agent',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockSession));

      // Create new instance to trigger restoration
      (SessionService as any).instance = null;
      const newService = SessionService.getInstance();
      newService.initialize();

      expect(newService.isSessionActive()).toBe(false);
      expect(localStorageMock.removeItem).toHaveBeenCalled();
    });

    it('should handle corrupted storage data', () => {
      localStorageMock.getItem.mockReturnValue('invalid-json');

      // Should not throw error
      expect(() => {
        (SessionService as any).instance = null;
        const newService = SessionService.getInstance();
        newService.initialize();
      }).not.toThrow();
    });

    it('should use sessionStorage when secureStorage is disabled', () => {
      (SessionService as any).instance = null;
      const service = SessionService.getInstance({ secureStorage: false });
      service.startSession();

      expect(sessionStorageMock.setItem).toHaveBeenCalledWith(
        'cryptoguard_session',
        expect.any(String)
      );
    });
  });

  describe('Session Events', () => {
    it('should notify listeners of session events', () => {
      const events: any[] = [];
      sessionService.addSessionListener((event) => {
        events.push(event);
      });

      const sessionId = sessionService.startSession();
      sessionService.extendSession();
      sessionService.endSession();

      expect(events).toHaveLength(3);
      expect(events[0].type).toBe('started');
      expect(events[0].sessionId).toBe(sessionId);
      expect(events[1].type).toBe('extended');
      expect(events[2].type).toBe('terminated');
    });

    it('should remove event listeners', () => {
      const events: any[] = [];
      const unsubscribe = sessionService.addSessionListener((event) => {
        events.push(event);
      });

      sessionService.startSession();
      expect(events).toHaveLength(1);

      unsubscribe();
      sessionService.extendSession();
      expect(events).toHaveLength(1); // Should not have added new event
    });

    it('should handle listener errors gracefully', () => {
      sessionService.addSessionListener(() => {
        throw new Error('Listener error');
      });

      // Should not throw error
      expect(() => {
        sessionService.startSession();
      }).not.toThrow();
    });
  });

  describe('Session Statistics', () => {
    it('should provide session statistics', () => {
      sessionService.startSession();

      const stats = sessionService.getSessionStatistics();

      expect(stats.currentSessionDuration).toBeGreaterThanOrEqual(0);
      expect(stats.timeUntilTimeout).toBeGreaterThan(0);
      expect(stats.isActive).toBe(true);
      expect(stats.activityCount).toBeGreaterThanOrEqual(0);
    });

    it('should calculate session duration correctly', () => {
      sessionService.startSession();

      jest.advanceTimersByTime(5000); // 5 seconds

      const duration = sessionService.getSessionDuration();
      expect(duration).toBeGreaterThanOrEqual(5000);
    });
  });

  describe('Cross-tab Session Management', () => {
    it('should handle storage events from other tabs', () => {
      sessionService.startSession();

      // Simulate storage event from another tab
      const storageEvent = new StorageEvent('storage', {
        key: 'cryptoguard_session',
        newValue: null, // Session cleared in another tab
        oldValue: 'old-session-data',
      });

      // Trigger storage event handler
      window.dispatchEvent(storageEvent);

      // Session should be ended
      expect(sessionService.isSessionActive()).toBe(false);
    });

    it('should handle session started in another tab', () => {
      const originalSessionId = sessionService.startSession();

      const newSessionData = {
        sessionId: 'other-tab-session',
        startTime: Date.now(),
        lastActivity: Date.now(),
        isActive: true,
        userAgent: 'test-agent',
      };

      // Simulate storage event from another tab
      const storageEvent = new StorageEvent('storage', {
        key: 'cryptoguard_session',
        newValue: JSON.stringify(newSessionData),
        oldValue: 'old-session-data',
      });

      window.dispatchEvent(storageEvent);

      // Current session should be ended
      expect(sessionService.isSessionActive()).toBe(false);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup resources', () => {
      sessionService.startSession();
      sessionService.cleanup();

      expect(sessionService.isSessionActive()).toBe(false);
      expect(clearTimeout).toHaveBeenCalled();
    });

    it('should remove event listeners on cleanup', () => {
      sessionService.initialize();
      sessionService.cleanup();

      expect(document.removeEventListener).toHaveBeenCalled();
      expect(window.removeEventListener).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle storage errors gracefully', () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      // Should not throw error
      expect(() => {
        sessionService.startSession();
      }).not.toThrow();
    });

    it('should handle initialization errors', () => {
      // Mock addEventListener to throw error
      const originalAddEventListener = document.addEventListener;
      (document.addEventListener as jest.Mock).mockImplementation(() => {
        throw new Error('Event listener error');
      });

      // Should not throw error
      expect(() => {
        (SessionService as any).instance = null;
        const service = SessionService.getInstance();
        service.initialize();
      }).not.toThrow();

      // Restore original implementation
      document.addEventListener = originalAddEventListener;
    });
  });
});
