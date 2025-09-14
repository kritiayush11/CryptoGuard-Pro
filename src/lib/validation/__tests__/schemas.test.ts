/**
 * Tests for Zod validation schemas
 */

import {
  textEncryptionSchema,
  keyGenerationSchema,
  hashingSchema,
  validateInput,
  sanitizedText,
  safeString,
  algorithmSchema,
  keySizeSchema,
} from '../schemas';

describe('Validation Schemas', () => {
  describe('safeString', () => {
    it('should accept valid strings', () => {
      const schema = safeString(100);
      const result = validateInput(schema, 'Hello World!');
      expect(result.success).toBe(true);
      expect(result.data).toBe('Hello World!');
    });

    it('should reject strings that are too long', () => {
      const schema = safeString(10);
      const result = validateInput(schema, 'This string is too long');
      expect(result.success).toBe(false);
      expect(result.errors?.[0]).toContain('too long');
    });

    it('should reject strings with invalid characters', () => {
      const schema = safeString(100);
      const result = validateInput(schema, 'Hello<script>alert("xss")</script>');
      expect(result.success).toBe(false);
      expect(result.errors?.[0]).toContain('invalid characters');
    });

    it('should trim whitespace', () => {
      const schema = safeString(100);
      const result = validateInput(schema, '  Hello World  ');
      expect(result.success).toBe(true);
      expect(result.data).toBe('Hello World');
    });
  });

  describe('sanitizedText', () => {
    it('should remove dangerous characters', () => {
      const schema = sanitizedText(1000);
      const result = validateInput(schema, 'Hello <script>alert("xss")</script> World');
      expect(result.success).toBe(true);
      expect(result.data).not.toContain('<script>');
      expect(result.data).not.toContain('javascript:');
    });

    it('should normalize whitespace', () => {
      const schema = sanitizedText(1000);
      const result = validateInput(schema, 'Hello    World\n\n\nTest');
      expect(result.success).toBe(true);
      expect(result.data).toBe('Hello World Test');
    });

    it('should remove data: protocols', () => {
      const schema = sanitizedText(1000);
      const result = validateInput(schema, 'Hello data:text/html,<script>alert(1)</script> World');
      expect(result.success).toBe(true);
      expect(result.data).not.toContain('data:');
    });
  });

  describe('algorithmSchema', () => {
    it('should accept valid algorithm names', () => {
      const validAlgorithms = ['AES-GCM', 'RSA-2048', 'ChaCha20-Poly1305', 'ECDSA'];

      validAlgorithms.forEach((algorithm) => {
        const result = validateInput(algorithmSchema, algorithm);
        expect(result.success).toBe(true);
        expect(result.data).toBe(algorithm);
      });
    });

    it('should reject invalid algorithm formats', () => {
      const invalidAlgorithms = ['', 'aes gcm', 'RSA/2048', 'algorithm with spaces'];

      invalidAlgorithms.forEach((algorithm) => {
        const result = validateInput(algorithmSchema, algorithm);
        expect(result.success).toBe(false);
      });
    });

    it('should reject algorithms that are too long', () => {
      const longAlgorithm = 'A'.repeat(100);
      const result = validateInput(algorithmSchema, longAlgorithm);
      expect(result.success).toBe(false);
    });
  });

  describe('keySizeSchema', () => {
    it('should accept valid key sizes', () => {
      const validSizes = [128, 192, 256, 512, 1024, 2048, 4096];

      validSizes.forEach((size) => {
        const result = validateInput(keySizeSchema, size);
        expect(result.success).toBe(true);
        expect(result.data).toBe(size);
      });
    });

    it('should reject invalid key sizes', () => {
      const invalidSizes = [64, 100, 300, 1000, 3000, 10000];

      invalidSizes.forEach((size) => {
        const result = validateInput(keySizeSchema, size);
        expect(result.success).toBe(false);
      });
    });

    it('should reject non-integer values', () => {
      const result = validateInput(keySizeSchema, 256.5);
      expect(result.success).toBe(false);
    });

    it('should reject negative values', () => {
      const result = validateInput(keySizeSchema, -256);
      expect(result.success).toBe(false);
    });
  });

  describe('textEncryptionSchema', () => {
    it('should accept valid encryption requests', () => {
      const validRequest = {
        text: 'Hello, World!',
        algorithm: 'AES-GCM',
        keySize: 256,
        mode: 'encrypt' as const,
      };

      const result = validateInput(textEncryptionSchema, validRequest);
      expect(result.success).toBe(true);
      expect(result.data?.text).toBe('Hello, World!');
      expect(result.data?.algorithm).toBe('AES-GCM');
      expect(result.data?.keySize).toBe(256);
      expect(result.data?.mode).toBe('encrypt');
    });

    it('should reject requests with invalid mode', () => {
      const invalidRequest = {
        text: 'Hello, World!',
        algorithm: 'AES-GCM',
        keySize: 256,
        mode: 'invalid',
      };

      const result = validateInput(textEncryptionSchema, invalidRequest);
      expect(result.success).toBe(false);
    });

    it('should sanitize text input', () => {
      const requestWithDangerousText = {
        text: 'Hello <script>alert("xss")</script> World',
        algorithm: 'AES-GCM',
        keySize: 256,
        mode: 'encrypt' as const,
      };

      const result = validateInput(textEncryptionSchema, requestWithDangerousText);
      expect(result.success).toBe(true);
      expect(result.data?.text).not.toContain('<script>');
    });

    it('should reject text that is too large', () => {
      const largeText = 'A'.repeat(200000); // 200KB
      const requestWithLargeText = {
        text: largeText,
        algorithm: 'AES-GCM',
        keySize: 256,
        mode: 'encrypt' as const,
      };

      const result = validateInput(textEncryptionSchema, requestWithLargeText);
      expect(result.success).toBe(false);
    });
  });

  describe('keyGenerationSchema', () => {
    it('should accept valid key generation requests', () => {
      const validRequest = {
        algorithm: 'AES-GCM',
        keySize: 256,
        name: 'Test Key',
        usage: ['encrypt', 'decrypt'] as const,
        tags: ['test', 'development'],
      };

      const result = validateInput(keyGenerationSchema, validRequest);
      expect(result.success).toBe(true);
      expect(result.data?.algorithm).toBe('AES-GCM');
      expect(result.data?.keySize).toBe(256);
      expect(result.data?.name).toBe('Test Key');
      expect(result.data?.usage).toEqual(['encrypt', 'decrypt']);
      expect(result.data?.tags).toEqual(['test', 'development']);
    });

    it('should require at least one usage', () => {
      const invalidRequest = {
        algorithm: 'AES-GCM',
        keySize: 256,
        name: 'Test Key',
        usage: [],
      };

      const result = validateInput(keyGenerationSchema, invalidRequest);
      expect(result.success).toBe(false);
    });

    it('should validate password length', () => {
      const requestWithShortPassword = {
        algorithm: 'RSA',
        keySize: 2048,
        name: 'Test Key',
        usage: ['encrypt'] as const,
        password: '123', // Too short
      };

      const result = validateInput(keyGenerationSchema, requestWithShortPassword);
      expect(result.success).toBe(false);
      expect(result.errors?.[0]).toContain('at least 8 characters');
    });

    it('should limit number of tags', () => {
      const requestWithManyTags = {
        algorithm: 'AES-GCM',
        keySize: 256,
        name: 'Test Key',
        usage: ['encrypt'] as const,
        tags: Array(15).fill('tag'), // Too many tags
      };

      const result = validateInput(keyGenerationSchema, requestWithManyTags);
      expect(result.success).toBe(false);
      expect(result.errors?.[0]).toContain('Too many tags');
    });
  });

  describe('hashingSchema', () => {
    it('should accept valid hashing requests', () => {
      const validRequest = {
        data: 'Hello, World!',
        algorithm: 'SHA-256' as const,
        outputFormat: 'hex' as const,
      };

      const result = validateInput(hashingSchema, validRequest);
      expect(result.success).toBe(true);
      expect(result.data?.data).toBe('Hello, World!');
      expect(result.data?.algorithm).toBe('SHA-256');
      expect(result.data?.outputFormat).toBe('hex');
    });

    it('should default output format to hex', () => {
      const request = {
        data: 'Hello, World!',
        algorithm: 'SHA-256' as const,
      };

      const result = validateInput(hashingSchema, request);
      expect(result.success).toBe(true);
      expect(result.data?.outputFormat).toBe('hex');
    });

    it('should reject unsupported algorithms', () => {
      const invalidRequest = {
        data: 'Hello, World!',
        algorithm: 'INVALID-HASH',
        outputFormat: 'hex' as const,
      };

      const result = validateInput(hashingSchema, invalidRequest);
      expect(result.success).toBe(false);
    });

    it('should handle large data inputs', () => {
      const largeData = 'A'.repeat(2000000); // 2MB
      const request = {
        data: largeData,
        algorithm: 'SHA-256' as const,
      };

      const result = validateInput(hashingSchema, request);
      expect(result.success).toBe(false); // Should reject data that's too large
    });
  });

  describe('Edge cases and security', () => {
    it('should handle null and undefined inputs', () => {
      const result1 = validateInput(textEncryptionSchema, null);
      const result2 = validateInput(textEncryptionSchema, undefined);

      expect(result1.success).toBe(false);
      expect(result2.success).toBe(false);
    });

    it('should handle malformed objects', () => {
      const malformedObject = {
        text: 'Hello',
        algorithm: 123, // Should be string
        mode: 'encrypt',
      };

      const result = validateInput(textEncryptionSchema, malformedObject);
      expect(result.success).toBe(false);
    });

    it('should prevent prototype pollution attempts', () => {
      const maliciousObject = {
        text: 'Hello',
        algorithm: 'AES-GCM',
        mode: 'encrypt',
        __proto__: { polluted: true },
        constructor: { prototype: { polluted: true } },
      };

      const result = validateInput(textEncryptionSchema, maliciousObject);
      // Zod should only include defined schema properties
      if (result.success) {
        expect(result.data).toHaveProperty('text');
        expect(result.data).toHaveProperty('algorithm');
        expect(result.data).toHaveProperty('mode');
        // Zod automatically strips unknown properties, so __proto__ and constructor won't be in result.data
        expect(Object.keys(result.data!)).not.toContain('__proto__');
        expect(Object.keys(result.data!)).not.toContain('constructor');
      }
    });

    it('should handle circular references gracefully', () => {
      const circularObject: any = {
        text: 'Hello',
        algorithm: 'AES-GCM',
        mode: 'encrypt',
      };
      circularObject.self = circularObject;

      // This should not crash the validation
      expect(() => {
        validateInput(textEncryptionSchema, circularObject);
      }).not.toThrow();
    });
  });
});
