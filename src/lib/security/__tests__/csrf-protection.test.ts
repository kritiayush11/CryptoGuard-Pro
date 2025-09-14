/**
 * Tests for CSRF protection utilities
 */

// Remove Jest globals import as it's not needed with modern Jest setup
import { CSRFProtection } from '../csrf-protection';

// Mock window and crypto objects
const mockWindow = {
  location: {
    origin: 'https://example.com',
    protocol: 'https:',
  },
  isSecureContext: true,
} as any;

const mockCrypto = {
  randomUUID: jest.fn(() => 'mock-uuid-12345'),
  getRandomValues: jest.fn((array: Uint8Array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 256);
    }
    return array;
  }),
} as any;

const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
} as any;

// Mock globals
Object.defineProperty(global, 'window', {
  value: mockWindow,
  writable: true,
});

Object.defineProperty(global, 'crypto', {
  value: mockCrypto,
  writable: true,
});

Object.defineProperty(global, 'sessionStorage', {
  value: mockSessionStorage,
  writable: true,
});

describe('CSRF Protection', () => {
  let csrfProtection: CSRFProtection;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    mockSessionStorage.getItem.mockReturnValue(null);

    // Get fresh instance
    csrfProtection = CSRFProtection.getInstance();
  });

  afterEach(() => {
    csrfProtection.cleanup();
  });

  describe('Token generation', () => {
    it('should generate a valid CSRF token', () => {
      const token = csrfProtection.generateToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(0);
      expect(mockCrypto.randomUUID).toHaveBeenCalled();
    });

    it('should store token in sessionStorage', () => {
      const token = csrfProtection.generateToken();

      expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
        'csrf_token',
        expect.stringContaining(token)
      );
    });

    it('should generate different tokens on subsequent calls', () => {
      mockCrypto.randomUUID.mockReturnValueOnce('token-1').mockReturnValueOnce('token-2');

      const token1 = csrfProtection.generateToken();
      const token2 = csrfProtection.generateToken();

      expect(token1).not.toBe(token2);
    });

    it('should fallback to custom implementation when randomUUID is not available', () => {
      const originalRandomUUID = mockCrypto.randomUUID;
      delete mockCrypto.randomUUID;

      const token = csrfProtection.generateToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(mockCrypto.getRandomValues).toHaveBeenCalled();

      // Restore
      mockCrypto.randomUUID = originalRandomUUID;
    });
  });

  describe('Token validation', () => {
    it('should validate correct token', () => {
      const token = csrfProtection.generateToken();
      const isValid = csrfProtection.validateToken(token);

      expect(isValid).toBe(true);
    });

    it('should reject invalid token', () => {
      csrfProtection.generateToken();
      const isValid = csrfProtection.validateToken('invalid-token');

      expect(isValid).toBe(false);
    });

    it('should reject token from different origin', () => {
      const token = csrfProtection.generateToken();

      // Change origin
      mockWindow.location.origin = 'https://attacker.com';

      const isValid = csrfProtection.validateToken(token);
      expect(isValid).toBe(false);

      // Restore origin
      mockWindow.location.origin = 'https://example.com';
    });

    it('should reject expired token', () => {
      const token = csrfProtection.generateToken();

      // Mock time to simulate expiration
      const originalNow = Date.now;
      Date.now = jest.fn(() => originalNow() + 31 * 60 * 1000); // 31 minutes later

      const isValid = csrfProtection.validateToken(token);
      expect(isValid).toBe(false);

      // Restore
      Date.now = originalNow;
    });

    it('should return false when no token exists', () => {
      const isValid = csrfProtection.validateToken('any-token');
      expect(isValid).toBe(false);
    });
  });

  describe('Token retrieval', () => {
    it('should return current valid token', () => {
      const generatedToken = csrfProtection.generateToken();
      const retrievedToken = csrfProtection.getToken();

      expect(retrievedToken).toBe(generatedToken);
    });

    it('should generate new token if none exists', () => {
      const token = csrfProtection.getToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });

    it('should restore token from sessionStorage', () => {
      const storedTokenData = {
        token: 'stored-token',
        expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes from now
        origin: 'https://example.com',
      };

      mockSessionStorage.getItem.mockReturnValue(JSON.stringify(storedTokenData));

      const token = csrfProtection.getToken();
      expect(token).toBe('stored-token');
    });

    it('should generate new token if stored token is expired', () => {
      const expiredTokenData = {
        token: 'expired-token',
        expiresAt: Date.now() - 1000, // 1 second ago
        origin: 'https://example.com',
      };

      mockSessionStorage.getItem.mockReturnValue(JSON.stringify(expiredTokenData));

      const token = csrfProtection.getToken();
      expect(token).not.toBe('expired-token');
      expect(token).toBeDefined();
    });

    it('should handle corrupted sessionStorage data', () => {
      mockSessionStorage.getItem.mockReturnValue('invalid-json');

      const token = csrfProtection.getToken();
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });
  });

  describe('Form data integration', () => {
    it('should add token to FormData', () => {
      const formData = new FormData();
      const token = csrfProtection.generateToken();

      csrfProtection.addTokenToFormData(formData);

      expect(formData.get('_token')).toBe(token);
    });

    it('should add token to headers', () => {
      const headers = { 'Content-Type': 'application/json' };
      const token = csrfProtection.generateToken();

      const updatedHeaders = csrfProtection.addTokenToHeaders(headers);

      expect(updatedHeaders['X-CSRF-Token']).toBe(token);
      expect(updatedHeaders['Content-Type']).toBe('application/json');
    });

    it('should add token to JSON payload', () => {
      const payload = { data: 'test' };
      const token = csrfProtection.generateToken();

      const updatedPayload = csrfProtection.addTokenToPayload(payload);

      expect(updatedPayload._token).toBe(token);
      expect(updatedPayload.data).toBe('test');
    });

    it('should handle empty headers object', () => {
      const token = csrfProtection.generateToken();
      const updatedHeaders = csrfProtection.addTokenToHeaders({});

      expect(updatedHeaders['X-CSRF-Token']).toBe(token);
    });
  });

  describe('Security headers validation', () => {
    it('should detect missing security headers', () => {
      const response = new Response('', {
        headers: new Headers(),
      });

      const issues = csrfProtection.validateSecurityHeaders(response);

      expect(issues.length).toBeGreaterThan(0);
      expect(issues.some((issue) => issue.includes('Missing security header'))).toBe(true);
    });

    it('should detect weak security headers', () => {
      const response = new Response('', {
        headers: new Headers({
          'Content-Security-Policy': 'default-src *', // Too permissive
          'X-Frame-Options': 'SAMEORIGIN', // Weaker than DENY
        }),
      });

      const issues = csrfProtection.validateSecurityHeaders(response);

      expect(issues.some((issue) => issue.includes('Weak security header'))).toBe(true);
    });

    it('should detect dangerous CORS headers', () => {
      const response = new Response('', {
        headers: new Headers({
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Credentials': 'true',
        }),
      });

      const issues = csrfProtection.validateSecurityHeaders(response);

      expect(issues.some((issue) => issue.includes('Dangerous header value'))).toBe(true);
    });

    it('should pass validation for secure headers', () => {
      const response = new Response('', {
        headers: new Headers({
          'Content-Security-Policy': "default-src 'self'",
          'X-Frame-Options': 'DENY',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
        }),
      });

      const issues = csrfProtection.validateSecurityHeaders(response);

      expect(issues.length).toBe(0);
    });
  });

  describe('Page security validation', () => {
    it('should warn about non-HTTPS in production', () => {
      const originalEnv = process.env.NODE_ENV;
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      process.env.NODE_ENV = 'production';
      mockWindow.location.protocol = 'http:';

      csrfProtection.initialize();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('not served over HTTPS'));

      // Restore
      process.env.NODE_ENV = originalEnv;
      mockWindow.location.protocol = 'https:';
      consoleSpy.mockRestore();
    });

    it('should detect mixed content', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      // Mock DOM with mixed content
      const mockScript = { getAttribute: jest.fn(() => 'http://example.com/script.js') };
      const mockQuerySelectorAll = jest
        .fn()
        .mockReturnValueOnce([mockScript])
        .mockReturnValueOnce([]);

      Object.defineProperty(document, 'querySelectorAll', {
        value: mockQuerySelectorAll,
        writable: true,
      });

      csrfProtection.initialize();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Mixed content detected'));

      consoleSpy.mockRestore();
    });

    it('should detect inline scripts', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      // Mock DOM with inline scripts
      const mockInlineScript = {};
      const mockQuerySelectorAll = jest
        .fn()
        .mockReturnValueOnce([]) // scripts with src
        .mockReturnValueOnce([]) // links with href
        .mockReturnValueOnce([mockInlineScript]); // inline scripts

      Object.defineProperty(document, 'querySelectorAll', {
        value: mockQuerySelectorAll,
        writable: true,
      });

      csrfProtection.initialize();

      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Inline scripts detected'));

      consoleSpy.mockRestore();
    });
  });

  describe('Cleanup', () => {
    it('should clear token and sessionStorage on cleanup', () => {
      csrfProtection.generateToken();
      csrfProtection.cleanup();

      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('csrf_token');
      expect(csrfProtection.getToken()).not.toBe(null); // Should generate new token
    });

    it('should handle sessionStorage errors gracefully', () => {
      mockSessionStorage.removeItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      expect(() => csrfProtection.cleanup()).not.toThrow();
    });
  });

  describe('Token refresh', () => {
    it('should refresh token automatically', (done) => {
      const originalSetInterval = global.setInterval;
      const mockSetInterval = jest.fn((callback, delay) => {
        // Immediately call the callback for testing
        setTimeout(callback, 0);
        return 123 as any;
      });
      global.setInterval = mockSetInterval;

      const initialToken = csrfProtection.generateToken();
      csrfProtection.initialize();

      setTimeout(() => {
        const newToken = csrfProtection.getToken();
        expect(newToken).not.toBe(initialToken);
        expect(mockSetInterval).toHaveBeenCalledWith(
          expect.any(Function),
          25 * 60 * 1000 // 25 minutes
        );

        global.setInterval = originalSetInterval;
        done();
      }, 10);
    });
  });
});
