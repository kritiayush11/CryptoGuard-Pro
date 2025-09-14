/**
 * Form validation utilities with React Hook Form integration
 * Provides security-focused form handling with comprehensive validation
 */

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, UseFormProps, UseFormReturn, FieldValues, Path } from 'react-hook-form';
import { z } from 'zod';
import { validateInput, ValidationResult } from './schemas';

// Security configuration
const SECURITY_CONFIG = {
  maxSubmissionRate: 5, // Max submissions per minute
  csrfTokenExpiry: 30 * 60 * 1000, // 30 minutes
  formTimeout: 10 * 60 * 1000, // 10 minutes
  maxFieldLength: 10000,
  suspiciousPatterns: [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /data:text\/html/gi,
    /vbscript:/gi,
    /on\w+\s*=/gi,
  ],
};

// Rate limiting store (in-memory for client-side)
const submissionTracker = new Map<string, number[]>();

// CSRF token management
let csrfToken: string | null = null;
let csrfTokenExpiry: number = 0;

/**
 * Generate CSRF token
 */
export const generateCSRFToken = (): string => {
  const token = crypto.randomUUID();
  csrfToken = token;
  csrfTokenExpiry = Date.now() + SECURITY_CONFIG.csrfTokenExpiry;
  return token;
};

/**
 * Validate CSRF token
 */
export const validateCSRFToken = (token: string): boolean => {
  if (!csrfToken || Date.now() > csrfTokenExpiry) {
    return false;
  }
  return token === csrfToken;
};

/**
 * Check for suspicious input patterns
 */
export const detectSuspiciousInput = (input: string): string[] => {
  const issues: string[] = [];

  for (const pattern of SECURITY_CONFIG.suspiciousPatterns) {
    if (pattern.test(input)) {
      issues.push('Potentially malicious content detected');
      break;
    }
  }

  if (input.length > SECURITY_CONFIG.maxFieldLength) {
    issues.push('Input exceeds maximum allowed length');
  }

  // Check for excessive special characters (potential injection attempt)
  const specialCharCount = (input.match(/[<>'"&;(){}[\]]/g) || []).length;
  if (specialCharCount > input.length * 0.1) {
    issues.push('Excessive special characters detected');
  }

  return issues;
};

/**
 * Sanitize input string
 */
export const sanitizeInput = (input: string): string => {
  return input
    .replace(/[<>]/g, '') // Remove angle brackets
    .replace(/javascript:/gi, '') // Remove javascript: protocol
    .replace(/data:/gi, '') // Remove data: protocol
    .replace(/vbscript:/gi, '') // Remove vbscript: protocol
    .replace(/on\w+\s*=/gi, '') // Remove event handlers
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
};

/**
 * Rate limiting check
 */
export const checkRateLimit = (identifier: string): boolean => {
  const now = Date.now();
  const submissions = submissionTracker.get(identifier) || [];

  // Remove submissions older than 1 minute
  const recentSubmissions = submissions.filter((timestamp) => now - timestamp < 60000);

  if (recentSubmissions.length >= SECURITY_CONFIG.maxSubmissionRate) {
    return false;
  }

  recentSubmissions.push(now);
  submissionTracker.set(identifier, recentSubmissions);
  return true;
};

/**
 * Enhanced form hook with security features
 */
export function useSecureForm<T extends FieldValues>(
  schema: z.ZodSchema<T>,
  options: UseFormProps<T> & {
    enableCSRF?: boolean;
    enableRateLimit?: boolean;
    identifier?: string;
    onSecurityViolation?: (violation: string) => void;
  } = {}
): UseFormReturn<T> & {
  validateSecurity: () => boolean;
  getCSRFToken: () => string;
  sanitizeFormData: (data: T) => T;
} {
  const {
    enableCSRF = true,
    enableRateLimit = true,
    identifier = 'default',
    onSecurityViolation,
    ...formOptions
  } = options;

  const form = useForm<T>({
    resolver: zodResolver(schema),
    ...formOptions,
  });

  /**
   * Validate security constraints
   */
  const validateSecurity = (): boolean => {
    // Rate limiting check
    if (enableRateLimit && !checkRateLimit(identifier)) {
      onSecurityViolation?.('Rate limit exceeded');
      return false;
    }

    // CSRF token validation
    if (enableCSRF) {
      const formData = form.getValues();
      const token = (formData as any)._token;
      if (!token || !validateCSRFToken(token)) {
        onSecurityViolation?.('Invalid or expired CSRF token');
        return false;
      }
    }

    // Check for suspicious input in all form fields
    const formData = form.getValues();
    for (const [key, value] of Object.entries(formData)) {
      if (typeof value === 'string') {
        const issues = detectSuspiciousInput(value);
        if (issues.length > 0) {
          onSecurityViolation?.(`Suspicious input in field ${key}: ${issues.join(', ')}`);
          return false;
        }
      }
    }

    return true;
  };

  /**
   * Get CSRF token for form
   */
  const getCSRFToken = (): string => {
    if (!enableCSRF) return '';

    if (!csrfToken || Date.now() > csrfTokenExpiry) {
      return generateCSRFToken();
    }

    return csrfToken;
  };

  /**
   * Sanitize form data
   */
  const sanitizeFormData = (data: T): T => {
    const sanitized = { ...data };

    for (const [key, value] of Object.entries(sanitized)) {
      if (typeof value === 'string') {
        (sanitized as any)[key] = sanitizeInput(value);
      }
    }

    return sanitized;
  };

  return {
    ...form,
    validateSecurity,
    getCSRFToken,
    sanitizeFormData,
  };
}

/**
 * Form field validation with security checks
 */
export const createFieldValidator = <T>(
  schema: z.ZodSchema<T>,
  options: {
    sanitize?: boolean;
    detectSuspicious?: boolean;
  } = {}
) => {
  const { sanitize = true, detectSuspicious = true } = options;

  return (value: unknown): string | true => {
    // Basic type and format validation
    const validation = validateInput(schema, value);
    if (!validation.success) {
      return validation.errors?.[0] || 'Invalid input';
    }

    // Security checks for string inputs
    if (typeof value === 'string') {
      if (detectSuspicious) {
        const issues = detectSuspiciousInput(value);
        if (issues.length > 0) {
          return issues[0];
        }
      }
    }

    return true;
  };
};

/**
 * Secure form submission handler
 */
export const createSecureSubmissionHandler = <T extends FieldValues>(
  onSubmit: (data: T) => Promise<void> | void,
  options: {
    enableCSRF?: boolean;
    enableRateLimit?: boolean;
    identifier?: string;
    sanitize?: boolean;
    onSecurityViolation?: (violation: string) => void;
    onError?: (error: Error) => void;
  } = {}
) => {
  const {
    enableCSRF = true,
    enableRateLimit = true,
    identifier = 'default',
    sanitize = true,
    onSecurityViolation,
    onError,
  } = options;

  return async (data: T) => {
    try {
      // Rate limiting check
      if (enableRateLimit && !checkRateLimit(identifier)) {
        const error = new Error('Rate limit exceeded. Please wait before submitting again.');
        onSecurityViolation?.('Rate limit exceeded');
        onError?.(error);
        return;
      }

      // CSRF token validation
      if (enableCSRF) {
        const token = (data as any)._token;
        if (!token || !validateCSRFToken(token)) {
          const error = new Error('Security token is invalid or expired. Please refresh the page.');
          onSecurityViolation?.('Invalid CSRF token');
          onError?.(error);
          return;
        }
      }

      // Sanitize data if enabled
      let processedData = data;
      if (sanitize) {
        processedData = { ...data };
        for (const [key, value] of Object.entries(processedData)) {
          if (typeof value === 'string') {
            (processedData as any)[key] = sanitizeInput(value);
          }
        }
      }

      // Security validation for all string fields
      for (const [key, value] of Object.entries(processedData)) {
        if (typeof value === 'string') {
          const issues = detectSuspiciousInput(value);
          if (issues.length > 0) {
            const error = new Error(`Invalid input in field ${key}: ${issues[0]}`);
            onSecurityViolation?.(`Suspicious input in ${key}`);
            onError?.(error);
            return;
          }
        }
      }

      // Execute the actual submission
      await onSubmit(processedData);
    } catch (error) {
      console.error('Form submission error:', error);
      onError?.(error instanceof Error ? error : new Error('Unknown submission error'));
    }
  };
};

/**
 * Security-focused form component wrapper
 */
export interface SecureFormProps {
  children: React.ReactNode;
  onSubmit: (event: React.FormEvent) => void;
  className?: string;
  enableCSRF?: boolean;
  autoComplete?: 'on' | 'off';
}

/**
 * Form validation error formatter
 */
export const formatValidationErrors = (errors: string[]): string => {
  if (errors.length === 0) return '';
  if (errors.length === 1) return errors[0];

  return `Multiple validation errors:\n${errors.map((error, index) => `${index + 1}. ${error}`).join('\n')}`;
};

/**
 * Input sanitization for specific field types
 */
export const fieldSanitizers = {
  text: (value: string) => sanitizeInput(value),
  email: (value: string) => sanitizeInput(value).toLowerCase(),
  url: (value: string) => {
    const sanitized = sanitizeInput(value);
    // Only allow http/https protocols
    if (sanitized && !sanitized.match(/^https?:\/\//)) {
      return `https://${sanitized}`;
    }
    return sanitized;
  },
  filename: (value: string) => {
    return sanitizeInput(value)
      .replace(/[^a-zA-Z0-9._-]/g, '_') // Replace invalid filename chars
      .replace(/_{2,}/g, '_') // Collapse multiple underscores
      .substring(0, 255); // Limit filename length
  },
  numeric: (value: string) => {
    return value.replace(/[^0-9.-]/g, '');
  },
  alphanumeric: (value: string) => {
    return sanitizeInput(value).replace(/[^a-zA-Z0-9\s]/g, '');
  },
};

/**
 * Export security configuration for testing
 */
export const getSecurityConfig = () => ({ ...SECURITY_CONFIG });

/**
 * Reset security state (useful for testing)
 */
export const resetSecurityState = () => {
  submissionTracker.clear();
  csrfToken = null;
  csrfTokenExpiry = 0;
};
