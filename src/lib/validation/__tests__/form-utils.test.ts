/**
 * Tests for form validation utilities
 */

// Remove Jest globals import as it's not needed with modern Jest setup
import { z } from 'zod';
import {
  generateCSRFToken,
  validateCSRFToken,
  detectSuspiciousInput,
  sanitizeInput,
  checkRateLimit,
  createFieldValidator,
  createSecureSubmissionHandler,
  resetSecurityState,
} from '../form-utils';

describe('Form Validation Utils', () => {
  beforeEach(() => {
    resetSecurityState();
  });

  afterEach(() => {
    resetSecurityState();
  });

  describe('CSRF Token Management', () => {
    it('should generate valid CSRF tokens', () => {
      const token1 = generateCSRFToken();
      const token2 = generateCSRFToken();

      expect(token1).toBeDefined();
      expect(token2).toBeDefined();
      expect(typeof token1).toBe('string');
      expect(typeof token2).toBe('string');
      expect(token1).not.toBe(token2);
    });

    it('should validate correct CSRF tokens', () => {
      const token = generateCSRFToken();
      const isValid = validateCSRFToken(token);

      expect(isValid).toBe(true);
    });

    it('should reject invalid CSRF tokens', () => {
      generateCSRFToken();
      const isValid = validateCSRFToken('invalid-token');

      expect(isValid).toBe(false);
    });

    it('should reject expired CSRF tokens', () => {
      const token = generateCSRFToken();

      // Mock time to simulate expiration
      const originalNow = Date.now;
      Date.now = jest.fn(() => originalNow() + 31 * 60 * 1000); // 31 minutes later

      const isValid = validateCSRFToken(token);
      expect(isValid).toBe(false);

      // Restore
      Date.now = originalNow;
    });

    it('should reject tokens when no token exists', () => {
      const isValid = validateCSRFToken('any-token');
      expect(isValid).toBe(false);
    });
  });

  describe('Suspicious Input Detection', () => {
    it('should detect script injection attempts', () => {
      const maliciousInputs = [
        '<script>alert("xss")</script>',
        'javascript:alert(1)',
        'vbscript:msgbox(1)',
        'data:text/html,<script>alert(1)</script>',
      ];

      maliciousInputs.forEach((input) => {
        const issues = detectSuspiciousInput(input);
        expect(issues.length).toBeGreaterThan(0);
        expect(issues[0]).toContain('malicious');
      });
    });

    it('should detect event handlers', () => {
      const inputs = ['onload="alert(1)"', 'onclick="malicious()"', 'onmouseover="evil()"'];

      inputs.forEach((input) => {
        const issues = detectSuspiciousInput(input);
        expect(issues.length).toBeGreaterThan(0);
      });
    });

    it('should detect excessive length', () => {
      const longInput = 'A'.repeat(20000);
      const issues = detectSuspiciousInput(longInput);

      expect(issues.length).toBeGreaterThan(0);
      expect(issues.some((issue) => issue.includes('maximum allowed length'))).toBe(true);
    });

    it('should detect excessive special characters', () => {
      const specialInput = '<>&"\'(){}[]'.repeat(100);
      const issues = detectSuspiciousInput(specialInput);

      expect(issues.length).toBeGreaterThan(0);
      expect(issues.some((issue) => issue.includes('special characters'))).toBe(true);
    });

    it('should not flag safe inputs', () => {
      const safeInputs = [
        'Hello, World!',
        'This is a normal sentence with punctuation.',
        'user@example.com',
        'Some text with (parentheses) and "quotes".',
      ];

      safeInputs.forEach((input) => {
        const issues = detectSuspiciousInput(input);
        expect(issues.length).toBe(0);
      });
    });
  });

  describe('Input Sanitization', () => {
    it('should remove dangerous patterns', () => {
      const input = 'Hello <script>alert("xss")</script> World';
      const sanitized = sanitizeInput(input);

      expect(sanitized).not.toContain('<script>');
      expect(sanitized).not.toContain('alert');
      expect(sanitized).toContain('Hello');
      expect(sanitized).toContain('World');
    });

    it('should remove dangerous protocols', () => {
      const input = 'Click javascript:alert(1) here';
      const sanitized = sanitizeInput(input);

      expect(sanitized).not.toContain('javascript:');
      expect(sanitized).toContain('Click');
      expect(sanitized).toContain('here');
    });

    it('should normalize whitespace', () => {
      const input = 'Hello    World\n\n\nTest';
      const sanitized = sanitizeInput(input);

      expect(sanitized).toBe('Hello World Test');
    });

    it('should trim input', () => {
      const input = '  Hello World  ';
      const sanitized = sanitizeInput(input);

      expect(sanitized).toBe('Hello World');
    });

    it('should handle empty strings', () => {
      const sanitized = sanitizeInput('');
      expect(sanitized).toBe('');
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests within limit', () => {
      const identifier = 'test-user';

      for (let i = 0; i < 5; i++) {
        const allowed = checkRateLimit(identifier);
        expect(allowed).toBe(true);
      }
    });

    it('should block requests exceeding limit', () => {
      const identifier = 'test-user';

      // Make 5 requests (at the limit)
      for (let i = 0; i < 5; i++) {
        checkRateLimit(identifier);
      }

      // 6th request should be blocked
      const allowed = checkRateLimit(identifier);
      expect(allowed).toBe(false);
    });

    it('should reset rate limit after time window', () => {
      const identifier = 'test-user';

      // Exhaust rate limit
      for (let i = 0; i < 5; i++) {
        checkRateLimit(identifier);
      }

      // Mock time passage
      const originalNow = Date.now;
      Date.now = jest.fn(() => originalNow() + 61000); // 61 seconds later

      const allowed = checkRateLimit(identifier);
      expect(allowed).toBe(true);

      // Restore
      Date.now = originalNow;
    });

    it('should handle different identifiers separately', () => {
      const user1 = 'user1';
      const user2 = 'user2';

      // Exhaust limit for user1
      for (let i = 0; i < 5; i++) {
        checkRateLimit(user1);
      }

      // user2 should still be allowed
      const allowed = checkRateLimit(user2);
      expect(allowed).toBe(true);
    });
  });

  describe('Field Validator', () => {
    it('should create validator that accepts valid input', () => {
      const schema = z.string().min(1).max(10);
      const validator = createFieldValidator(schema);

      const result = validator('hello');
      expect(result).toBe(true);
    });

    it('should create validator that rejects invalid input', () => {
      const schema = z.string().min(5);
      const validator = createFieldValidator(schema);

      const result = validator('hi');
      expect(typeof result).toBe('string');
      expect(result).toContain('at least 5');
    });

    it('should detect suspicious input when enabled', () => {
      const schema = z.string();
      const validator = createFieldValidator(schema, { detectSuspicious: true });

      const result = validator('<script>alert(1)</script>');
      expect(typeof result).toBe('string');
      expect(result).toContain('malicious');
    });

    it('should not detect suspicious input when disabled', () => {
      const schema = z.string();
      const validator = createFieldValidator(schema, { detectSuspicious: false });

      const result = validator('<script>alert(1)</script>');
      expect(result).toBe(true);
    });
  });

  describe('Secure Submission Handler', () => {
    it('should call onSubmit for valid data', async () => {
      const mockOnSubmit = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit);

      const data = { name: 'John', email: 'john@example.com' };
      await handler(data);

      expect(mockOnSubmit).toHaveBeenCalledWith(data);
    });

    it('should sanitize data when enabled', async () => {
      const mockOnSubmit = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit, { sanitize: true });

      const data = { name: 'John <script>alert(1)</script>' };
      await handler(data);

      expect(mockOnSubmit).toHaveBeenCalledWith({
        name: expect.not.stringContaining('<script>'),
      });
    });

    it('should validate CSRF token when enabled', async () => {
      const mockOnSubmit = jest.fn();
      const mockOnError = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit, {
        enableCSRF: true,
        onError: mockOnError,
      });

      const data = { name: 'John', _token: 'invalid-token' };
      await handler(data);

      expect(mockOnSubmit).not.toHaveBeenCalled();
      expect(mockOnError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Security token'),
        })
      );
    });

    it('should check rate limiting when enabled', async () => {
      const mockOnSubmit = jest.fn();
      const mockOnError = jest.fn();
      const identifier = 'test-form';

      // Exhaust rate limit
      for (let i = 0; i < 5; i++) {
        checkRateLimit(identifier);
      }

      const handler = createSecureSubmissionHandler(mockOnSubmit, {
        enableRateLimit: true,
        identifier,
        onError: mockOnError,
      });

      const data = { name: 'John' };
      await handler(data);

      expect(mockOnSubmit).not.toHaveBeenCalled();
      expect(mockOnError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Rate limit exceeded'),
        })
      );
    });

    it('should detect threats in input data', async () => {
      const mockOnSubmit = jest.fn();
      const mockOnError = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit, {
        onError: mockOnError,
      });

      const data = { name: '<script>alert(1)</script>' };
      await handler(data);

      expect(mockOnSubmit).not.toHaveBeenCalled();
      expect(mockOnError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Invalid input'),
        })
      );
    });

    it('should handle submission errors', async () => {
      const mockOnSubmit = jest.fn().mockRejectedValue(new Error('Submission failed'));
      const mockOnError = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit, {
        onError: mockOnError,
      });

      const data = { name: 'John' };
      await handler(data);

      expect(mockOnError).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Submission failed',
        })
      );
    });

    it('should handle nested object sanitization', async () => {
      const mockOnSubmit = jest.fn();
      const handler = createSecureSubmissionHandler(mockOnSubmit, { sanitize: true });

      const data = {
        user: {
          name: 'John <script>alert(1)</script>',
          profile: {
            bio: 'Hello javascript:alert(1) world',
          },
        },
      };

      await handler(data);

      const sanitizedData = mockOnSubmit.mock.calls[0][0];
      expect(sanitizedData.user.name).not.toContain('<script>');
      expect(sanitizedData.user.profile.bio).not.toContain('javascript:');
    });
  });

  describe('Security Configuration', () => {
    it('should have reasonable default limits', () => {
      const config = require('../form-utils').getSecurityConfig();

      expect(config.maxSubmissionRate).toBeGreaterThan(0);
      expect(config.csrfTokenExpiry).toBeGreaterThan(0);
      expect(config.formTimeout).toBeGreaterThan(0);
      expect(config.maxFieldLength).toBeGreaterThan(0);
      expect(Array.isArray(config.suspiciousPatterns)).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle null and undefined inputs', () => {
      expect(sanitizeInput(null as any)).toBe('');
      expect(sanitizeInput(undefined as any)).toBe('');

      expect(detectSuspiciousInput(null as any)).toEqual([]);
      expect(detectSuspiciousInput(undefined as any)).toEqual([]);
    });

    it('should handle non-string inputs', () => {
      expect(sanitizeInput(123 as any)).toBe('');
      expect(sanitizeInput({} as any)).toBe('');
      expect(sanitizeInput([] as any)).toBe('');
    });

    it('should handle very long inputs efficiently', () => {
      const longInput = 'A'.repeat(50000);
      const start = Date.now();

      const sanitized = sanitizeInput(longInput);
      const threats = detectSuspiciousInput(longInput);

      const duration = Date.now() - start;

      expect(duration).toBeLessThan(1000); // Should complete within 1 second
      expect(sanitized).toBeDefined();
      expect(Array.isArray(threats)).toBe(true);
    });

    it('should handle Unicode characters properly', () => {
      const unicodeInput = 'Hello 世界 🌍 café naïve résumé';
      const sanitized = sanitizeInput(unicodeInput);

      expect(sanitized).toContain('世界');
      expect(sanitized).toContain('🌍');
      expect(sanitized).toContain('café');
    });
  });
});
