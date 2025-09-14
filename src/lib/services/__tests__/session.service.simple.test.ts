/**
 * Simplified tests for SessionService (memory-efficient)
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

// Mock document and window events
Object.defineProperty(document, 'addEventListener', {
  value: jest.fn(),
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

// Mock setTimeout and clearTimeout
const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');

describe('SessionService - Core Functionality', () => {
  let sessionService: SessionService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.clearAllTimers();
    setTimeoutSpy.mockClear();
    clearTimeoutSpy.mockClear();
    localStorageMock.getItem.mockReturnValue(null);

    // Create new instance for each test
    (SessionService as any).instance = null;
    sessionService = SessionService.getInstance();
  });

  afterEach(() => {
    sessionService.cleanup();
  });

  describe('Basic Operations', () => {
    it('should initialize correctly', () => {
      expect(sessionService).toBeDefined();
      expect(sessionService.isSessionActive()).toBe(false);
    });

    it('should return singleton instance', () => {
      const instance1 = SessionService.getInstance();
      const instance2 = SessionService.getInstance();
      expect(instance1).toBe(instance2);
    });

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

    it('should calculate session duration', () => {
      sessionService.startSession();

      jest.advanceTimersByTime(5000); // 5 seconds

      const duration = sessionService.getSessionDuration();
      expect(duration).toBeGreaterThanOrEqual(5000);
    });

    it('should calculate time until timeout', () => {
      sessionService.startSession();

      const timeUntilTimeout = sessionService.getTimeUntilTimeout();
      expect(timeUntilTimeout).toBeGreaterThan(0);
      expect(timeUntilTimeout).toBeLessThanOrEqual(30 * 60 * 1000); // 30 minutes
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

    it('should handle corrupted storage data', () => {
      localStorageMock.getItem.mockReturnValue('invalid-json');

      // Should not throw error
      expect(() => {
        (SessionService as any).instance = null;
        const newService = SessionService.getInstance();
        newService.initialize();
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
  });

  describe('Timeout Handling', () => {
    it('should set up timeout when session starts', () => {
      sessionService.startSession();

      // Should have set timeout
      expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), expect.any(Number));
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
  });

  describe('Cleanup', () => {
    it('should cleanup resources', () => {
      sessionService.startSession();
      sessionService.cleanup();

      expect(sessionService.isSessionActive()).toBe(false);
      expect(clearTimeoutSpy).toHaveBeenCalled();
    });
  });
});
