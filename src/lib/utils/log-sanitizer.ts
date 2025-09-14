/**
 * Log Sanitization Utility
 * Ensures sensitive data is properly sanitized in logs
 */

interface SanitizationRule {
  pattern: RegExp;
  replacement: string;
  description: string;
}

interface SanitizationOptions {
  enableRedaction?: boolean;
  customRules?: SanitizationRule[];
  preserveStructure?: boolean;
}

export class LogSanitizer {
  private static readonly DEFAULT_RULES: SanitizationRule[] = [
    // API Keys and Tokens
    {
      pattern: /\b[A-Za-z0-9]{32,}\b/g,
      replacement: '[REDACTED_TOKEN]',
      description: 'API tokens and keys',
    },

    // JWT Tokens
    {
      pattern: /eyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.?[A-Za-z0-9-_.+/=]*/g,
      replacement: '[REDACTED_JWT]',
      description: 'JWT tokens',
    },

    // Private Keys (PEM format)
    {
      pattern:
        /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(RSA\s+)?PRIVATE\s+KEY-----/g,
      replacement: '[REDACTED_PRIVATE_KEY]',
      description: 'Private keys',
    },

    // Passwords in URLs or forms
    {
      pattern: /password[=:]\s*[^\s&]+/gi,
      replacement: 'password=[REDACTED]',
      description: 'Passwords in URLs or forms',
    },

    // Credit card numbers
    {
      pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
      replacement: '[REDACTED_CARD]',
      description: 'Credit card numbers',
    },

    // Email addresses (partial redaction)
    {
      pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
      replacement: (match: string) => {
        const [local, domain] = match.split('@');
        const redactedLocal =
          local.length > 2 ? local.substring(0, 2) + '*'.repeat(local.length - 2) : '**';
        return `${redactedLocal}@${domain}`;
      },
      description: 'Email addresses (partial)',
    },

    // IP Addresses (partial redaction)
    {
      pattern: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
      replacement: (match: string) => {
        const parts = match.split('.');
        return `${parts[0]}.${parts[1]}.*.***`;
      },
      description: 'IP addresses (partial)',
    },

    // Phone numbers
    {
      pattern: /\b\+?[\d\s\-\(\)]{10,}\b/g,
      replacement: '[REDACTED_PHONE]',
      description: 'Phone numbers',
    },

    // Social Security Numbers
    {
      pattern: /\b\d{3}-?\d{2}-?\d{4}\b/g,
      replacement: '[REDACTED_SSN]',
      description: 'Social Security Numbers',
    },

    // Cryptographic keys and hashes
    {
      pattern: /\b[a-fA-F0-9]{40,}\b/g,
      replacement: '[REDACTED_HASH]',
      description: 'Cryptographic hashes',
    },

    // Database connection strings
    {
      pattern: /(?:mongodb|mysql|postgresql|redis):\/\/[^\s]+/gi,
      replacement: '[REDACTED_DB_CONNECTION]',
      description: 'Database connection strings',
    },

    // Authorization headers
    {
      pattern: /authorization:\s*bearer\s+[^\s]+/gi,
      replacement: 'authorization: bearer [REDACTED]',
      description: 'Authorization headers',
    },
  ];

  private rules: SanitizationRule[];
  private options: Required<SanitizationOptions>;

  constructor(options: SanitizationOptions = {}) {
    this.options = {
      enableRedaction: true,
      customRules: [],
      preserveStructure: true,
      ...options,
    };

    this.rules = [...LogSanitizer.DEFAULT_RULES, ...this.options.customRules];
  }

  /**
   * Sanitize a log message or object
   */
  sanitize(input: any): any {
    if (!this.options.enableRedaction) {
      return input;
    }

    if (typeof input === 'string') {
      return this.sanitizeString(input);
    }

    if (typeof input === 'object' && input !== null) {
      return this.sanitizeObject(input);
    }

    return input;
  }

  /**
   * Sanitize a string value
   */
  private sanitizeString(str: string): string {
    let sanitized = str;

    for (const rule of this.rules) {
      if (typeof rule.replacement === 'function') {
        sanitized = sanitized.replace(rule.pattern, rule.replacement as any);
      } else {
        sanitized = sanitized.replace(rule.pattern, rule.replacement);
      }
    }

    return sanitized;
  }

  /**
   * Sanitize an object recursively
   */
  private sanitizeObject(obj: any): any {
    if (Array.isArray(obj)) {
      return obj.map((item) => this.sanitize(item));
    }

    if (obj instanceof Date || obj instanceof RegExp) {
      return obj;
    }

    const sanitized: any = {};

    for (const [key, value] of Object.entries(obj)) {
      // Check if the key itself indicates sensitive data
      const sensitiveKeys = [
        'password',
        'secret',
        'token',
        'key',
        'auth',
        'credential',
        'private',
        'confidential',
        'sensitive',
        'ssn',
        'credit',
      ];

      const isSensitiveKey = sensitiveKeys.some((sensitiveKey) =>
        key.toLowerCase().includes(sensitiveKey)
      );

      if (isSensitiveKey && typeof value === 'string') {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = this.sanitize(value);
      }
    }

    return sanitized;
  }

  /**
   * Add a custom sanitization rule
   */
  addRule(rule: SanitizationRule): void {
    this.rules.push(rule);
  }

  /**
   * Remove a rule by description
   */
  removeRule(description: string): void {
    this.rules = this.rules.filter((rule) => rule.description !== description);
  }

  /**
   * Get all active rules
   */
  getRules(): SanitizationRule[] {
    return [...this.rules];
  }

  /**
   * Create a sanitized logger wrapper
   */
  createLogger(originalLogger: any) {
    const sanitizer = this;

    return {
      log: (...args: any[]) => {
        const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
        originalLogger.log(...sanitizedArgs);
      },

      info: (...args: any[]) => {
        const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
        originalLogger.info(...sanitizedArgs);
      },

      warn: (...args: any[]) => {
        const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
        originalLogger.warn(...sanitizedArgs);
      },

      error: (...args: any[]) => {
        const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
        originalLogger.error(...sanitizedArgs);
      },

      debug: (...args: any[]) => {
        const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
        originalLogger.debug(...sanitizedArgs);
      },
    };
  }

  /**
   * Validate that a string doesn't contain sensitive data
   */
  static validateSafeForLogging(input: string): boolean {
    const sensitivePatterns = [
      /\b[A-Za-z0-9]{32,}\b/, // Long tokens
      /eyJ[A-Za-z0-9-_=]+/, // JWT tokens
      /-----BEGIN.*PRIVATE.*KEY-----/, // Private keys
      /password[=:]/i, // Password fields
      /\b(?:\d{4}[-\s]?){3}\d{4}\b/, // Credit cards
    ];

    return !sensitivePatterns.some((pattern) => pattern.test(input));
  }

  /**
   * Create a production-safe console replacement
   */
  static createProductionConsole() {
    const sanitizer = new LogSanitizer();

    if (process.env.NODE_ENV === 'production') {
      return {
        log: (...args: any[]) => {
          // In production, only log sanitized non-sensitive information
          const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
          console.log(...sanitizedArgs);
        },

        info: (...args: any[]) => {
          const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
          console.info(...sanitizedArgs);
        },

        warn: (...args: any[]) => {
          const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
          console.warn(...sanitizedArgs);
        },

        error: (...args: any[]) => {
          const sanitizedArgs = args.map((arg) => sanitizer.sanitize(arg));
          console.error(...sanitizedArgs);
        },

        debug: () => {
          // Disable debug logs in production
        },
      };
    }

    // In development, return normal console but with sanitization
    return sanitizer.createLogger(console);
  }
}

// Export a default instance
export const defaultSanitizer = new LogSanitizer();

// Export utility functions
export const sanitizeForLogging = (input: any) => defaultSanitizer.sanitize(input);
export const createSafeLogger = (logger: any) => defaultSanitizer.createLogger(logger);
export const validateSafeForLogging = LogSanitizer.validateSafeForLogging;

// Replace global console in production
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
  // Client-side production console replacement
  const safeConsole = LogSanitizer.createProductionConsole();
  Object.assign(console, safeConsole);
}
