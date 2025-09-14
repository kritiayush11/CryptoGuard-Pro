/**
 * CSRF protection and security headers validation
 * Provides comprehensive client-side security measures
 */

// CSRF token management
interface CSRFTokenData {
  token: string;
  expiresAt: number;
  origin: string;
}

// Security headers configuration
interface SecurityHeaders {
  'Content-Security-Policy'?: string;
  'X-Frame-Options'?: string;
  'X-Content-Type-Options'?: string;
  'Referrer-Policy'?: string;
  'Permissions-Policy'?: string;
  'Strict-Transport-Security'?: string;
}

// Expected security headers for validation
const EXPECTED_SECURITY_HEADERS: SecurityHeaders = {
  'Content-Security-Policy': "default-src 'self'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
};

// CSRF token storage
let csrfTokenData: CSRFTokenData | null = null;

/**
 * CSRF Protection Manager
 */
export class CSRFProtection {
  private static instance: CSRFProtection;
  private tokenRefreshInterval: NodeJS.Timeout | null = null;

  static getInstance(): CSRFProtection {
    if (!CSRFProtection.instance) {
      CSRFProtection.instance = new CSRFProtection();
    }
    return CSRFProtection.instance;
  }

  /**
   * Initialize CSRF protection
   */
  initialize(): void {
    this.generateToken();
    this.startTokenRefresh();
    this.validatePageSecurity();
  }

  /**
   * Generate a new CSRF token
   */
  generateToken(): string {
    const token = this.createSecureToken();
    const expiresAt = Date.now() + 30 * 60 * 1000; // 30 minutes
    const origin = window.location.origin;

    csrfTokenData = {
      token,
      expiresAt,
      origin,
    };

    // Store in sessionStorage as backup
    try {
      sessionStorage.setItem('csrf_token', JSON.stringify(csrfTokenData));
    } catch (error) {
      console.warn('Failed to store CSRF token in sessionStorage:', error);
    }

    return token;
  }

  /**
   * Get current CSRF token
   */
  getToken(): string | null {
    // Check if current token is valid
    if (csrfTokenData && this.isTokenValid(csrfTokenData)) {
      return csrfTokenData.token;
    }

    // Try to restore from sessionStorage
    try {
      const stored = sessionStorage.getItem('csrf_token');
      if (stored) {
        const tokenData: CSRFTokenData = JSON.parse(stored);
        if (this.isTokenValid(tokenData)) {
          csrfTokenData = tokenData;
          return tokenData.token;
        }
      }
    } catch (error) {
      console.warn('Failed to restore CSRF token from sessionStorage:', error);
    }

    // Generate new token if none exists or expired
    return this.generateToken();
  }

  /**
   * Validate CSRF token
   */
  validateToken(token: string): boolean {
    if (!csrfTokenData) {
      return false;
    }

    return (
      csrfTokenData.token === token &&
      this.isTokenValid(csrfTokenData) &&
      csrfTokenData.origin === window.location.origin
    );
  }

  /**
   * Add CSRF token to form data
   */
  addTokenToFormData(formData: FormData): void {
    const token = this.getToken();
    if (token) {
      formData.append('_token', token);
    }
  }

  /**
   * Add CSRF token to request headers
   */
  addTokenToHeaders(headers: Record<string, string>): Record<string, string> {
    const token = this.getToken();
    if (token) {
      return {
        ...headers,
        'X-CSRF-Token': token,
      };
    }
    return headers;
  }

  /**
   * Add CSRF token to JSON payload
   */
  addTokenToPayload<T extends Record<string, any>>(payload: T): T & { _token: string } {
    const token = this.getToken();
    return {
      ...payload,
      _token: token || '',
    };
  }

  /**
   * Validate security headers from response
   */
  validateSecurityHeaders(response: Response): string[] {
    const issues: string[] = [];
    const headers = response.headers;

    // Check for required security headers
    for (const [headerName, expectedValue] of Object.entries(EXPECTED_SECURITY_HEADERS)) {
      const actualValue = headers.get(headerName);

      if (!actualValue) {
        issues.push(`Missing security header: ${headerName}`);
      } else if (
        expectedValue &&
        !this.isHeaderValueAcceptable(headerName, actualValue, expectedValue)
      ) {
        issues.push(`Weak security header: ${headerName}`);
      }
    }

    // Check for potentially dangerous headers
    const dangerousHeaders = ['Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials'];

    for (const headerName of dangerousHeaders) {
      const value = headers.get(headerName);
      if (value === '*') {
        issues.push(`Dangerous header value: ${headerName}: ${value}`);
      }
    }

    return issues;
  }

  /**
   * Cleanup CSRF protection
   */
  cleanup(): void {
    if (this.tokenRefreshInterval) {
      clearInterval(this.tokenRefreshInterval);
      this.tokenRefreshInterval = null;
    }

    csrfTokenData = null;

    try {
      sessionStorage.removeItem('csrf_token');
    } catch (error) {
      console.warn('Failed to remove CSRF token from sessionStorage:', error);
    }
  }

  private createSecureToken(): string {
    // Use crypto.randomUUID() if available, fallback to custom implementation
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }

    // Fallback implementation
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);

    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  private isTokenValid(tokenData: CSRFTokenData): boolean {
    return Date.now() < tokenData.expiresAt && tokenData.origin === window.location.origin;
  }

  private startTokenRefresh(): void {
    // Refresh token every 25 minutes (before 30-minute expiry)
    this.tokenRefreshInterval = setInterval(
      () => {
        this.generateToken();
      },
      25 * 60 * 1000
    );
  }

  private validatePageSecurity(): void {
    // Check if page is served over HTTPS in production
    if (process.env.NODE_ENV === 'production' && window.location.protocol !== 'https:') {
      console.warn('Security Warning: Page not served over HTTPS in production');
    }

    // Check for mixed content
    if (window.location.protocol === 'https:') {
      const scripts = document.querySelectorAll('script[src]');
      const links = document.querySelectorAll('link[href]');

      [...scripts, ...links].forEach((element) => {
        const url = element.getAttribute('src') || element.getAttribute('href');
        if (url && url.startsWith('http:')) {
          console.warn('Security Warning: Mixed content detected:', url);
        }
      });
    }

    // Check for inline scripts (potential XSS risk)
    const inlineScripts = document.querySelectorAll('script:not([src])');
    if (inlineScripts.length > 0) {
      console.warn('Security Warning: Inline scripts detected (potential XSS risk)');
    }
  }

  private isHeaderValueAcceptable(headerName: string, actual: string, expected: string): boolean {
    switch (headerName) {
      case 'Content-Security-Policy':
        // CSP can be more restrictive than expected
        return actual.includes("default-src 'self'") || actual.includes("default-src 'none'");

      case 'Strict-Transport-Security':
        // HSTS should have max-age
        return actual.includes('max-age=') && actual.includes('includeSubDomains');

      default:
        return actual === expected;
    }
  }
}

/**
 * React hook for CSRF protection
 */
export function useCSRFProtection() {
  if (!React) {
    throw new Error('React is not available');
  }

  const [token, setToken] = React.useState<string | null>(null);
  const [isInitialized, setIsInitialized] = React.useState(false);

  React.useEffect(() => {
    const csrf = CSRFProtection.getInstance();
    csrf.initialize();
    setToken(csrf.getToken());
    setIsInitialized(true);

    return () => {
      csrf.cleanup();
    };
  }, []);

  const refreshToken = React.useCallback(() => {
    const csrf = CSRFProtection.getInstance();
    const newToken = csrf.generateToken();
    setToken(newToken);
    return newToken;
  }, []);

  const validateToken = React.useCallback((tokenToValidate: string) => {
    const csrf = CSRFProtection.getInstance();
    return csrf.validateToken(tokenToValidate);
  }, []);

  const addToFormData = React.useCallback((formData: FormData) => {
    const csrf = CSRFProtection.getInstance();
    csrf.addTokenToFormData(formData);
  }, []);

  const addToHeaders = React.useCallback((headers: Record<string, string>) => {
    const csrf = CSRFProtection.getInstance();
    return csrf.addTokenToHeaders(headers);
  }, []);

  const addToPayload = React.useCallback(<T extends Record<string, any>>(payload: T) => {
    const csrf = CSRFProtection.getInstance();
    return csrf.addTokenToPayload(payload);
  }, []);

  return {
    token,
    isInitialized,
    refreshToken,
    validateToken,
    addToFormData,
    addToHeaders,
    addToPayload,
  };
}

/**
 * Security headers validator hook
 */
export function useSecurityHeadersValidator() {
  if (!React) {
    throw new Error('React is not available');
  }

  const [lastValidation, setLastValidation] = React.useState<{
    timestamp: number;
    issues: string[];
  } | null>(null);

  const validateHeaders = React.useCallback((response: Response) => {
    const csrf = CSRFProtection.getInstance();
    const issues = csrf.validateSecurityHeaders(response);

    setLastValidation({
      timestamp: Date.now(),
      issues,
    });

    if (issues.length > 0) {
      console.warn('Security header issues detected:', issues);
    }

    return issues;
  }, []);

  return {
    validateHeaders,
    lastValidation,
    hasIssues: lastValidation ? lastValidation.issues.length > 0 : false,
  };
}

/**
 * Enhanced fetch with CSRF protection and security validation
 */
export async function secureApiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const csrf = CSRFProtection.getInstance();

  // Add CSRF token to headers
  const headers = csrf.addTokenToHeaders({
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  });

  // Add CSRF token to JSON body if present
  let body = options.body;
  if (body && typeof body === 'string') {
    try {
      const jsonBody = JSON.parse(body);
      body = JSON.stringify(csrf.addTokenToPayload(jsonBody));
    } catch (error) {
      // Not JSON, leave as is
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    body,
  });

  // Validate security headers
  const headerIssues = csrf.validateSecurityHeaders(response);
  if (headerIssues.length > 0) {
    console.warn('Security header validation failed:', headerIssues);
  }

  return response;
}

/**
 * Initialize CSRF protection on app startup
 */
export function initializeCSRFProtection(): void {
  if (typeof window !== 'undefined') {
    const csrf = CSRFProtection.getInstance();
    csrf.initialize();
  }
}

// React import for hooks (conditional for test environment)
let React: any;
try {
  React = require('react');
} catch {
  // React not available in test environment
}
