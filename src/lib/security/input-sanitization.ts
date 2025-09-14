/**
 * Client-side input sanitization utilities
 * Provides comprehensive input cleaning and validation
 */

// Sanitization configuration
interface SanitizationConfig {
  allowHtml: boolean;
  allowedTags: string[];
  allowedAttributes: Record<string, string[]>;
  maxLength: number;
  preserveWhitespace: boolean;
}

// Default configurations for different input types
const SANITIZATION_CONFIGS: Record<string, SanitizationConfig> = {
  text: {
    allowHtml: false,
    allowedTags: [],
    allowedAttributes: {},
    maxLength: 10000,
    preserveWhitespace: false,
  },
  filename: {
    allowHtml: false,
    allowedTags: [],
    allowedAttributes: {},
    maxLength: 255,
    preserveWhitespace: false,
  },
  email: {
    allowHtml: false,
    allowedTags: [],
    allowedAttributes: {},
    maxLength: 254,
    preserveWhitespace: false,
  },
  url: {
    allowHtml: false,
    allowedTags: [],
    allowedAttributes: {},
    maxLength: 2048,
    preserveWhitespace: false,
  },
  description: {
    allowHtml: true,
    allowedTags: ['b', 'i', 'em', 'strong', 'p', 'br'],
    allowedAttributes: {},
    maxLength: 5000,
    preserveWhitespace: true,
  },
  code: {
    allowHtml: false,
    allowedTags: [],
    allowedAttributes: {},
    maxLength: 100000,
    preserveWhitespace: true,
  },
};

// Dangerous patterns to detect and remove
const DANGEROUS_PATTERNS = [
  // Script injection
  /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
  /javascript:/gi,
  /vbscript:/gi,
  /data:text\/html/gi,
  /data:application\/javascript/gi,

  // Event handlers
  /on\w+\s*=/gi,

  // Meta refresh
  /<meta[^>]*http-equiv\s*=\s*['"]*refresh/gi,

  // Form actions
  /<form[^>]*action\s*=\s*['"]*javascript:/gi,

  // Object/embed tags
  /<(object|embed|applet)[^>]*>/gi,

  // Link with javascript
  /<link[^>]*href\s*=\s*['"]*javascript:/gi,

  // Style with expression
  /style\s*=\s*['"]*[^'"]*expression\s*\(/gi,

  // Import statements (for code contexts)
  /@import\s+url\s*\(\s*['"]*javascript:/gi,
];

// Character encoding patterns
const ENCODING_PATTERNS = [
  // HTML entities
  /&[#\w]+;/g,

  // URL encoding
  /%[0-9a-fA-F]{2}/g,

  // Unicode escapes
  /\\u[0-9a-fA-F]{4}/g,

  // Hex escapes
  /\\x[0-9a-fA-F]{2}/g,
];

/**
 * Input sanitization manager
 */
export class InputSanitizer {
  private static instance: InputSanitizer;

  static getInstance(): InputSanitizer {
    if (!InputSanitizer.instance) {
      InputSanitizer.instance = new InputSanitizer();
    }
    return InputSanitizer.instance;
  }

  /**
   * Sanitize input based on type
   */
  sanitize(input: string, type: keyof typeof SANITIZATION_CONFIGS = 'text'): string {
    if (typeof input !== 'string') {
      return '';
    }

    const config = SANITIZATION_CONFIGS[type];
    let sanitized = input;

    // 1. Length check
    if (sanitized.length > config.maxLength) {
      sanitized = sanitized.substring(0, config.maxLength);
    }

    // 2. Remove dangerous patterns
    sanitized = this.removeDangerousPatterns(sanitized);

    // 3. Handle HTML content
    if (!config.allowHtml) {
      sanitized = this.stripHtml(sanitized);
    } else {
      sanitized = this.sanitizeHtml(sanitized, config);
    }

    // 4. Normalize whitespace
    if (!config.preserveWhitespace) {
      sanitized = this.normalizeWhitespace(sanitized);
    }

    // 5. Type-specific sanitization
    sanitized = this.applyTypeSpecificSanitization(sanitized, type);

    return sanitized.trim();
  }

  /**
   * Detect potentially malicious input
   */
  detectThreats(input: string): string[] {
    const threats: string[] = [];

    // Check for dangerous patterns
    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.test(input)) {
        threats.push('Potentially malicious script or code detected');
        break;
      }
    }

    // Check for excessive encoding (potential obfuscation)
    let encodingCount = 0;
    for (const pattern of ENCODING_PATTERNS) {
      const matches = input.match(pattern);
      if (matches) {
        encodingCount += matches.length;
      }
    }

    if (encodingCount > input.length * 0.1) {
      threats.push('Excessive character encoding detected (potential obfuscation)');
    }

    // Check for SQL injection patterns
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/gi,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/gi,
      /(--|\/\*|\*\/)/g,
      /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT)\b)/gi,
    ];

    for (const pattern of sqlPatterns) {
      if (pattern.test(input)) {
        threats.push('Potential SQL injection attempt detected');
        break;
      }
    }

    // Check for XSS patterns
    const xssPatterns = [
      /<[^>]*on\w+\s*=/gi,
      /javascript:/gi,
      /<script/gi,
      /<iframe/gi,
      /eval\s*\(/gi,
    ];

    for (const pattern of xssPatterns) {
      if (pattern.test(input)) {
        threats.push('Potential XSS attempt detected');
        break;
      }
    }

    // Check for path traversal
    if (input.includes('../') || input.includes('..\\')) {
      threats.push('Path traversal attempt detected');
    }

    // Check for command injection
    const commandPatterns = [/[;&|`$()]/g, /\b(cat|ls|dir|type|echo|wget|curl|nc|netcat)\b/gi];

    for (const pattern of commandPatterns) {
      if (pattern.test(input)) {
        threats.push('Potential command injection attempt detected');
        break;
      }
    }

    return threats;
  }

  /**
   * Validate input format
   */
  validateFormat(input: string, type: keyof typeof SANITIZATION_CONFIGS): boolean {
    switch (type) {
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input);

      case 'url':
        try {
          new URL(input);
          return input.startsWith('https://') || input.startsWith('https://');
        } catch {
          return false;
        }

      case 'filename':
        return !/[<>:"/\\|?*\x00-\x1f]/.test(input) && input.length <= 255;

      default:
        return true;
    }
  }

  /**
   * Sanitize for specific contexts
   */
  sanitizeForContext(
    input: string,
    context: 'html' | 'attribute' | 'css' | 'javascript' | 'url'
  ): string {
    switch (context) {
      case 'html':
        return this.sanitizeHtmlContent(input);

      case 'attribute':
        return this.sanitizeHtmlAttribute(input);

      case 'css':
        return this.sanitizeCss(input);

      case 'javascript':
        return this.sanitizeJavaScript(input);

      case 'url':
        return this.sanitizeUrl(input);

      default:
        return this.sanitize(input);
    }
  }

  private removeDangerousPatterns(input: string): string {
    let sanitized = input;

    for (const pattern of DANGEROUS_PATTERNS) {
      sanitized = sanitized.replace(pattern, '');
    }

    return sanitized;
  }

  private stripHtml(input: string): string {
    return input.replace(/<[^>]*>/g, '');
  }

  private sanitizeHtml(input: string, config: SanitizationConfig): string {
    // Simple HTML sanitization - in production, consider using DOMPurify
    let sanitized = input;

    // Remove all tags except allowed ones
    const tagPattern = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g;
    sanitized = sanitized.replace(tagPattern, (match, tagName) => {
      if (config.allowedTags.includes(tagName.toLowerCase())) {
        // Remove dangerous attributes
        return match.replace(/\s+(on\w+|style|src|href)\s*=\s*['"]*[^'"]*['"]*\s*/gi, '');
      }
      return '';
    });

    return sanitized;
  }

  private normalizeWhitespace(input: string): string {
    return input
      .replace(/\s+/g, ' ') // Collapse multiple whitespace
      .replace(/\n\s*\n/g, '\n') // Remove empty lines
      .trim();
  }

  private applyTypeSpecificSanitization(
    input: string,
    type: keyof typeof SANITIZATION_CONFIGS
  ): string {
    switch (type) {
      case 'filename':
        return input
          .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') // Replace invalid filename chars
          .replace(/^\.+/, '') // Remove leading dots
          .replace(/\.+$/, '') // Remove trailing dots
          .replace(/_{2,}/g, '_'); // Collapse multiple underscores

      case 'email':
        return input.toLowerCase().replace(/[^\w@.-]/g, '');

      case 'url':
        // Only allow http/https protocols
        if (input && !input.match(/^https?:\/\//)) {
          return `https://${input}`;
        }
        return input;

      default:
        return input;
    }
  }

  private sanitizeHtmlContent(input: string): string {
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;');
  }

  private sanitizeHtmlAttribute(input: string): string {
    return input
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private sanitizeCss(input: string): string {
    return input
      .replace(/[<>"'&]/g, '') // Remove dangerous chars
      .replace(/expression\s*\(/gi, '') // Remove CSS expressions
      .replace(/javascript:/gi, '') // Remove javascript: URLs
      .replace(/data:/gi, '') // Remove data: URLs
      .replace(/@import/gi, ''); // Remove @import
  }

  private sanitizeJavaScript(input: string): string {
    // For JavaScript context, be very restrictive
    return input
      .replace(/[<>"'&\\]/g, '') // Remove dangerous chars
      .replace(/eval\s*\(/gi, '') // Remove eval
      .replace(/Function\s*\(/gi, '') // Remove Function constructor
      .replace(/setTimeout\s*\(/gi, '') // Remove setTimeout
      .replace(/setInterval\s*\(/gi, ''); // Remove setInterval
  }

  private sanitizeUrl(input: string): string {
    try {
      const url = new URL(input);

      // Only allow safe protocols
      if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) {
        return '';
      }

      return url.toString();
    } catch {
      return '';
    }
  }
}

/**
 * React hook for input sanitization
 */
export function useInputSanitizer() {
  if (!React) {
    throw new Error('React is not available');
  }

  const sanitizer = React.useMemo(() => InputSanitizer.getInstance(), []);

  const sanitize = React.useCallback(
    (input: string, type: keyof typeof SANITIZATION_CONFIGS = 'text') => {
      return sanitizer.sanitize(input, type);
    },
    [sanitizer]
  );

  const detectThreats = React.useCallback(
    (input: string) => {
      return sanitizer.detectThreats(input);
    },
    [sanitizer]
  );

  const validateFormat = React.useCallback(
    (input: string, type: keyof typeof SANITIZATION_CONFIGS) => {
      return sanitizer.validateFormat(input, type);
    },
    [sanitizer]
  );

  const sanitizeForContext = React.useCallback(
    (input: string, context: 'html' | 'attribute' | 'css' | 'javascript' | 'url') => {
      return sanitizer.sanitizeForContext(input, context);
    },
    [sanitizer]
  );

  return {
    sanitize,
    detectThreats,
    validateFormat,
    sanitizeForContext,
  };
}

/**
 * Sanitization utility functions
 */
export const sanitizationUtils = {
  /**
   * Quick sanitization for common use cases
   */
  sanitizeText: (input: string) => InputSanitizer.getInstance().sanitize(input, 'text'),
  sanitizeFilename: (input: string) => InputSanitizer.getInstance().sanitize(input, 'filename'),
  sanitizeEmail: (input: string) => InputSanitizer.getInstance().sanitize(input, 'email'),
  sanitizeUrl: (input: string) => InputSanitizer.getInstance().sanitize(input, 'url'),

  /**
   * Threat detection
   */
  isSafe: (input: string) => InputSanitizer.getInstance().detectThreats(input).length === 0,
  getThreats: (input: string) => InputSanitizer.getInstance().detectThreats(input),

  /**
   * Format validation
   */
  isValidEmail: (input: string) => InputSanitizer.getInstance().validateFormat(input, 'email'),
  isValidUrl: (input: string) => InputSanitizer.getInstance().validateFormat(input, 'url'),
  isValidFilename: (input: string) =>
    InputSanitizer.getInstance().validateFormat(input, 'filename'),
};

// React import for hooks (conditional for test environment)
let React: any;
try {
  React = require('react');
} catch {
  // React not available in test environment
}
