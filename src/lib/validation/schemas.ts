/**
 * Comprehensive Zod validation schemas for CryptoGuard Pro
 * Provides type-safe validation with security-focused patterns
 */

import { z } from 'zod';

// Base validation patterns
const SAFE_STRING_PATTERN = /^[a-zA-Z0-9\s\-_.,!?@#$%^&*()+=[\]{}|\\:";'<>?/~`]*$/;
const ALGORITHM_PATTERN = /^[A-Z0-9\-_]+$/i;
const HEX_PATTERN = /^[0-9a-fA-F]*$/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Security-focused string validation
export const safeString = (maxLength: number = 1000) =>
  z
    .string()
    .max(maxLength, `Input too long (max ${maxLength} characters)`)
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim());

export const sanitizedText = (maxLength: number = 10000) =>
  z
    .string()
    .max(maxLength, `Text too long (max ${maxLength} characters)`)
    .transform((str) => {
      // Remove potentially dangerous characters and normalize whitespace
      return str
        .replace(/[<>]/g, '') // Remove angle brackets
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/data:/gi, '') // Remove data: protocol
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim();
    });

// Cryptographic validation schemas
export const algorithmSchema = z
  .string()
  .min(1, 'Algorithm is required')
  .max(50, 'Algorithm name too long')
  .regex(ALGORITHM_PATTERN, 'Invalid algorithm format');

export const keySizeSchema = z
  .number()
  .int('Key size must be an integer')
  .min(128, 'Key size too small (minimum 128 bits)')
  .max(8192, 'Key size too large (maximum 8192 bits)')
  .refine((size) => [128, 192, 256, 512, 1024, 2048, 4096, 8192].includes(size), {
    message: 'Invalid key size',
  });

export const hexDataSchema = z
  .string()
  .regex(HEX_PATTERN, 'Invalid hexadecimal format')
  .max(1048576, 'Data too large'); // 1MB limit

export const base64DataSchema = z
  .string()
  .regex(BASE64_PATTERN, 'Invalid base64 format')
  .max(1398101, 'Data too large'); // ~1MB base64 encoded

// Text processing schemas
export const textEncryptionSchema = z.object({
  text: z
    .string()
    .max(100000, 'Text too long (max 100KB)')
    .transform((str) => {
      return str
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .replace(/data:/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    }),
  algorithm: algorithmSchema,
  keySize: keySizeSchema.optional(),
  key: z.string().optional(),
  mode: z.enum(['encrypt', 'decrypt']),
});

export const fileProcessingSchema = z.object({
  fileName: z
    .string()
    .max(255, 'Filename too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  fileSize: z
    .number()
    .int()
    .min(1, 'File cannot be empty')
    .max(100 * 1024 * 1024, 'File too large (max 100MB)'),
  fileType: z
    .string()
    .max(100, 'File type too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  algorithm: algorithmSchema,
  operation: z.enum(['encrypt', 'decrypt', 'hash']),
});

// Key management schemas
export const keyGenerationSchema = z.object({
  algorithm: algorithmSchema,
  keySize: keySizeSchema,
  name: z
    .string()
    .min(1, 'Key name is required')
    .max(100, 'Name too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  tags: z
    .array(
      z
        .string()
        .max(50, 'Tag too long')
        .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
        .transform((str) => str.trim())
    )
    .max(10, 'Too many tags')
    .optional()
    .default([]),
  usage: z
    .array(z.enum(['encrypt', 'decrypt', 'sign', 'verify', 'keyAgreement']))
    .min(1, 'At least one usage must be specified')
    .max(5, 'Too many usage types'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long')
    .optional(),
  expiresIn: z
    .number()
    .int()
    .min(1, 'Expiration must be at least 1 day')
    .max(3650, 'Expiration cannot exceed 10 years')
    .optional(), // Days
});

export const keyImportSchema = z.object({
  keyData: z.string().min(1, 'Key data is required').max(10000, 'Key data too large'),
  format: z.enum(['pem', 'jwk', 'raw', 'pkcs8', 'spki']),
  name: z
    .string()
    .min(1, 'Key name is required')
    .max(100, 'Name too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  password: z.string().max(128, 'Password too long').optional(),
  tags: z
    .array(
      z
        .string()
        .max(50, 'Tag too long')
        .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
        .transform((str) => str.trim())
    )
    .max(10, 'Too many tags')
    .optional()
    .default([]),
});

// Hash function schemas
export const hashingSchema = z.object({
  data: z.union([
    z
      .string()
      .max(1000000, 'Data too long (max 1MB)')
      .transform((str) => {
        return str
          .replace(/[<>]/g, '')
          .replace(/javascript:/gi, '')
          .replace(/data:/gi, '')
          .replace(/\s+/g, ' ')
          .trim();
      }),
    hexDataSchema,
    base64DataSchema,
  ]),
  algorithm: z.enum(['SHA-256', 'SHA-512', 'BLAKE2b', 'MD5', 'Argon2']),
  outputFormat: z.enum(['hex', 'base64']).default('hex'),
});

// Network security schemas
export const networkMonitoringSchema = z.object({
  interface: z
    .string()
    .max(50, 'Interface name too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim())
    .optional(),
  duration: z
    .number()
    .int()
    .min(1, 'Duration must be at least 1 second')
    .max(3600, 'Duration cannot exceed 1 hour')
    .default(60),
  includeProcesses: z.boolean().default(false),
});

export const certificateValidationSchema = z.object({
  hostname: z
    .string()
    .min(1, 'Hostname is required')
    .max(253, 'Hostname too long')
    .regex(/^[a-zA-Z0-9.-]+$/, 'Invalid hostname format'),
  port: z
    .number()
    .int()
    .min(1, 'Port must be at least 1')
    .max(65535, 'Port cannot exceed 65535')
    .default(443),
  timeout: z
    .number()
    .int()
    .min(1, 'Timeout must be at least 1 second')
    .max(30, 'Timeout cannot exceed 30 seconds')
    .default(10),
});

// User input schemas
export const userFeedbackSchema = z.object({
  type: z.enum(['bug', 'feature', 'improvement', 'question']),
  title: z
    .string()
    .min(1, 'Title is required')
    .max(100, 'Title too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description too long')
    .transform((str) => {
      return str
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .replace(/data:/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    }),
  email: z
    .string()
    .regex(EMAIL_PATTERN, 'Invalid email format')
    .max(254, 'Email too long')
    .optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
});

// Rate limiting schemas
export const rateLimitSchema = z.object({
  endpoint: z
    .string()
    .max(100, 'Endpoint too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim()),
  method: z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH']),
  limit: z.number().int().min(1).max(1000),
  window: z.number().int().min(1).max(3600), // seconds
});

// Security event schemas
export const securityEventSchema = z.object({
  type: z.enum([
    'authentication_failure',
    'rate_limit_exceeded',
    'invalid_input',
    'suspicious_activity',
    'key_operation',
    'file_operation',
  ]),
  severity: z.enum(['info', 'warning', 'error', 'critical']),
  message: z
    .string()
    .max(500, 'Message too long')
    .transform((str) => {
      return str
        .replace(/[<>]/g, '')
        .replace(/javascript:/gi, '')
        .replace(/data:/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
    }),
  metadata: z.record(z.unknown()).optional(),
  userAgent: z
    .string()
    .max(500, 'User agent too long')
    .regex(SAFE_STRING_PATTERN, 'Contains invalid characters')
    .transform((str) => str.trim())
    .optional(),
  ipAddress: z
    .string()
    .regex(
      /^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$|^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/,
      'Invalid IP format'
    )
    .optional(),
});

// Form validation helpers
export const createFormSchema = <T extends z.ZodRawShape>(shape: T) => {
  return z.object({
    ...shape,
    _token: z.string().optional(), // CSRF token
    _timestamp: z.number().optional(), // Request timestamp
  });
};

// Validation result types
export type ValidationResult<T> = {
  success: boolean;
  data?: T;
  errors?: string[];
};

// Validation utility functions
export const validateInput = <T>(schema: z.ZodSchema<T>, input: unknown): ValidationResult<T> => {
  try {
    const result = schema.parse(input);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        errors: error.errors.map((err) => `${err.path.join('.')}: ${err.message}`),
      };
    }
    return {
      success: false,
      errors: ['Validation failed with unknown error'],
    };
  }
};

export const validateInputAsync = async <T>(
  schema: z.ZodSchema<T>,
  input: unknown
): Promise<ValidationResult<T>> => {
  try {
    const result = await schema.parseAsync(input);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        success: false,
        errors: error.errors.map((err) => `${err.path.join('.')}: ${err.message}`),
      };
    }
    return {
      success: false,
      errors: ['Validation failed with unknown error'],
    };
  }
};

// Export all schemas as a collection
export const schemas = {
  textEncryption: textEncryptionSchema,
  fileProcessing: fileProcessingSchema,
  keyGeneration: keyGenerationSchema,
  keyImport: keyImportSchema,
  hashing: hashingSchema,
  networkMonitoring: networkMonitoringSchema,
  certificateValidation: certificateValidationSchema,
  userFeedback: userFeedbackSchema,
  rateLimit: rateLimitSchema,
  securityEvent: securityEventSchema,
} as const;

// Type exports
export type TextEncryptionInput = z.infer<typeof textEncryptionSchema>;
export type FileProcessingInput = z.infer<typeof fileProcessingSchema>;
export type KeyGenerationInput = z.infer<typeof keyGenerationSchema>;
export type KeyImportInput = z.infer<typeof keyImportSchema>;
export type HashingInput = z.infer<typeof hashingSchema>;
export type NetworkMonitoringInput = z.infer<typeof networkMonitoringSchema>;
export type CertificateValidationInput = z.infer<typeof certificateValidationSchema>;
export type UserFeedbackInput = z.infer<typeof userFeedbackSchema>;
export type SecurityEventInput = z.infer<typeof securityEventSchema>;
