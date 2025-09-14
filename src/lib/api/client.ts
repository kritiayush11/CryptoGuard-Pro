/**
 * Base API client for CryptoGuard Pro
 * Provides HTTP client with error handling, retry logic, and request/response interceptors
 * Enhanced with comprehensive security features
 */

import { ApiClientConfig, ErrorResponse } from '../types/api';
import { CSRFProtection } from '../security/csrf-protection';
import { RateLimitManager } from '../security/rate-limiting';
import { InputSanitizer } from '../security/input-sanitization';
import { validateInput, ValidationResult } from '../validation/schemas';
import { ApiError, NetworkError, TimeoutError, ValidationError } from './errors';

export class ApiClient {
  private config: ApiClientConfig;
  private abortController: AbortController | null = null;
  private csrfProtection: CSRFProtection;
  private rateLimitManager: RateLimitManager;
  private inputSanitizer: InputSanitizer;

  constructor(config: Partial<ApiClientConfig> = {}) {
    this.config = {
      baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api',
      timeout: 30000, // 30 seconds
      retryAttempts: 3,
      retryDelay: 1000, // 1 second
      ...config,
    };

    // Initialize security components with lazy loading to avoid circular dependencies
    this.initializeSecurityComponents();
  }

  private initializeSecurityComponents() {
    try {
      this.csrfProtection = CSRFProtection.getInstance();
      this.rateLimitManager = RateLimitManager.getInstance();
      this.inputSanitizer = InputSanitizer.getInstance();
    } catch (error) {
      console.warn('Security components initialization deferred:', error);
      // Initialize with null and lazy load when needed
      this.csrfProtection = null as any;
      this.rateLimitManager = null as any;
      this.inputSanitizer = null as any;
    }
  }

  private ensureRateLimitManager(): RateLimitManager {
    if (!this.rateLimitManager) {
      try {
        this.rateLimitManager = RateLimitManager.getInstance();
      } catch (error) {
        console.warn('RateLimitManager not available:', error);
        // Return a mock implementation
        return {
          isRateLimited: () => false,
          trackRequest: () => true,
          getRateLimitMessage: () => '',
          handleRateLimitResponse: () => {},
          getTimeUntilReset: () => 0,
          clearRateLimit: () => {},
        } as any;
      }
    }
    return this.rateLimitManager;
  }

  /**
   * Make HTTP request with retry logic and error handling
   * Enhanced with security features
   */
  async request<T>(
    endpoint: string,
    options: RequestInit = {},
    skipRetry: boolean = false
  ): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    let lastError: Error;

    // Security checks before making request
    await this.performSecurityChecks(endpoint, options);

    const maxAttempts = skipRetry ? 1 : this.config.retryAttempts;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Rate limiting check
        const rateLimitManager = this.ensureRateLimitManager();
        if (rateLimitManager.isRateLimited(endpoint)) {
          throw new ApiError(rateLimitManager.getRateLimitMessage(endpoint), 429, 'RATE_LIMITED');
        }

        // Track request for rate limiting
        rateLimitManager.trackRequest(endpoint);

        this.abortController = new AbortController();

        const timeoutId = setTimeout(() => {
          this.abortController?.abort();
        }, this.config.timeout);

        // Add security headers
        const secureHeaders = this.addSecurityHeaders(
          (options.headers as Record<string, string>) || {}
        );

        const response = await fetch(url, {
          ...options,
          signal: this.abortController.signal,
          headers: secureHeaders,
        });

        clearTimeout(timeoutId);

        // Validate security headers in response
        this.validateResponseSecurity(response);

        if (!response.ok) {
          await this.handleErrorResponse(response, endpoint);
        }

        const data = await response.json();
        return data as T;
      } catch (error) {
        lastError = this.handleRequestError(error, endpoint);

        // Don't retry on certain errors
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500 &&
          error.status !== 429
        ) {
          throw lastError;
        }

        // Don't retry on the last attempt
        if (attempt === maxAttempts) {
          throw lastError;
        }

        // Wait before retrying
        await this.delay(this.config.retryDelay * attempt);
      }
    }

    throw lastError!;
  }

  /**
   * GET request
   */
  async get<T>(endpoint: string, params?: Record<string, string>): Promise<T> {
    const url = new URL(endpoint, this.config.baseUrl);
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    return this.request<T>(url.pathname + url.search);
  }

  /**
   * POST request with security enhancements
   */
  async post<T>(endpoint: string, data?: any): Promise<T> {
    let processedData = data;

    if (data) {
      // Sanitize input data
      processedData = this.sanitizeRequestData(data);

      // Add CSRF token
      processedData = this.csrfProtection.addTokenToPayload(processedData);
    }

    return this.request<T>(endpoint, {
      method: 'POST',
      body: processedData ? JSON.stringify(processedData) : undefined,
    });
  }

  /**
   * PUT request with security enhancements
   */
  async put<T>(endpoint: string, data?: any): Promise<T> {
    let processedData = data;

    if (data) {
      // Sanitize input data
      processedData = this.sanitizeRequestData(data);

      // Add CSRF token
      processedData = this.csrfProtection.addTokenToPayload(processedData);
    }

    return this.request<T>(endpoint, {
      method: 'PUT',
      body: processedData ? JSON.stringify(processedData) : undefined,
    });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
    });
  }

  /**
   * Upload file with multipart form data
   */
  async uploadFile<T>(
    endpoint: string,
    file: File,
    additionalData?: Record<string, string>
  ): Promise<T> {
    const formData = new FormData();
    formData.append('file', file);

    if (additionalData) {
      Object.entries(additionalData).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }

    return this.request<T>(
      endpoint,
      {
        method: 'POST',
        body: formData,
        headers: {
          // Don't set Content-Type for FormData, let browser set it with boundary
        },
      },
      true
    ); // Skip retry for file uploads
  }

  /**
   * Download file as blob
   */
  async downloadFile(endpoint: string): Promise<Blob> {
    const url = `${this.config.baseUrl}${endpoint}`;

    this.abortController = new AbortController();
    const timeoutId = setTimeout(() => {
      this.abortController?.abort();
    }, this.config.timeout);

    try {
      const response = await fetch(url, {
        signal: this.abortController.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        await this.handleErrorResponse(response);
      }

      return await response.blob();
    } catch (error) {
      throw this.handleRequestError(error);
    }
  }

  /**
   * Cancel ongoing request
   */
  cancel(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }

  /**
   * Handle error responses from the API
   */
  private async handleErrorResponse(response: Response, endpoint?: string): Promise<never> {
    let errorData: ErrorResponse;

    try {
      errorData = await response.json();
    } catch {
      // If we can't parse the error response, create a generic one
      errorData = {
        error: {
          code: 'UNKNOWN_ERROR',
          message: response.statusText || 'Unknown error occurred',
          status_code: response.status,
          timestamp: new Date().toISOString(),
        },
      };
    }

    // Handle rate limiting
    if (response.status === 429 && endpoint) {
      const apiError = new ApiError(
        errorData.error.message,
        errorData.error.status_code,
        errorData.error.code,
        { ...errorData.error, headers: Object.fromEntries(response.headers.entries()) }
      );
      this.ensureRateLimitManager().handleRateLimitResponse(endpoint, apiError);
    }

    throw new ApiError(
      errorData.error.message,
      errorData.error.status_code,
      errorData.error.code,
      errorData.error
    );
  }

  /**
   * Handle request errors (network, timeout, etc.)
   */
  private handleRequestError(error: any, endpoint?: string): Error {
    if (error.name === 'AbortError') {
      return new TimeoutError('Request was aborted due to timeout');
    }

    if (error instanceof ApiError) {
      // Handle rate limiting errors
      if (error.status === 429 && endpoint) {
        this.ensureRateLimitManager().handleRateLimitResponse(endpoint, error);
      }
      return error;
    }

    if (error instanceof TypeError && error.message.includes('fetch')) {
      return new NetworkError('Backend API unavailable - using offline mode', error);
    }

    return new NetworkError('An unexpected error occurred', error);
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Update client configuration
   */
  updateConfig(config: Partial<ApiClientConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): ApiClientConfig {
    return { ...this.config };
  }

  /**
   * Perform security checks before making request
   */
  private async performSecurityChecks(endpoint: string, options: RequestInit): Promise<void> {
    // Check if we're in a secure context for sensitive operations
    if (this.isSensitiveEndpoint(endpoint) && !this.isSecureContext()) {
      throw new ApiError(
        'Sensitive operations require a secure context (HTTPS)',
        400,
        'INSECURE_CONTEXT'
      );
    }

    // Validate request body for suspicious content
    if (options.body && typeof options.body === 'string') {
      try {
        const bodyData = JSON.parse(options.body);
        this.validateRequestData(bodyData);
      } catch (error) {
        // Not JSON or validation failed
        if (error instanceof Error && error.message.includes('threat')) {
          throw new ApiError(error.message, 400, 'INVALID_INPUT');
        }
      }
    }
  }

  /**
   * Add security headers to request
   */
  private addSecurityHeaders(headers: Record<string, string>): Record<string, string> {
    const secureHeaders = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...headers,
    };

    // Add CSRF token to headers
    return this.csrfProtection.addTokenToHeaders(secureHeaders);
  }

  /**
   * Validate response security headers
   */
  private validateResponseSecurity(response: Response): void {
    const issues = this.csrfProtection.validateSecurityHeaders(response);
    if (issues.length > 0) {
      console.warn('Security header validation issues:', issues);
    }
  }

  /**
   * Sanitize request data
   */
  private sanitizeRequestData(data: any): any {
    if (typeof data !== 'object' || data === null) {
      return data;
    }

    const sanitized = { ...data };

    for (const [key, value] of Object.entries(sanitized)) {
      if (typeof value === 'string') {
        // Detect threats in input
        const threats = this.inputSanitizer.detectThreats(value);
        if (threats.length > 0) {
          throw new Error(`Security threat detected in field ${key}: ${threats[0]}`);
        }

        // Sanitize the input
        sanitized[key] = this.inputSanitizer.sanitize(value, 'text');
      } else if (typeof value === 'object' && value !== null) {
        // Recursively sanitize nested objects
        sanitized[key] = this.sanitizeRequestData(value);
      }
    }

    return sanitized;
  }

  /**
   * Validate request data for security issues
   */
  private validateRequestData(data: any): void {
    if (typeof data !== 'object' || data === null) {
      return;
    }

    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'string') {
        const threats = this.inputSanitizer.detectThreats(value);
        if (threats.length > 0) {
          throw new Error(`Security threat detected in field ${key}: ${threats[0]}`);
        }
      } else if (typeof value === 'object' && value !== null) {
        this.validateRequestData(value);
      }
    }
  }

  /**
   * Check if endpoint handles sensitive data
   */
  private isSensitiveEndpoint(endpoint: string): boolean {
    const sensitivePatterns = [
      '/crypto/keygen',
      '/crypto/encrypt',
      '/crypto/decrypt',
      '/files/upload',
      '/auth/',
      '/keys/',
    ];

    return sensitivePatterns.some((pattern) => endpoint.includes(pattern));
  }

  /**
   * Check if we're in a secure context
   */
  private isSecureContext(): boolean {
    if (typeof window === 'undefined') {
      return true; // Server-side is considered secure
    }

    return window.isSecureContext || window.location.protocol === 'https:';
  }

  /**
   * Get rate limit information for endpoint
   */
  getRateLimitInfo(endpoint: string) {
    const rateLimitManager = this.ensureRateLimitManager();
    return {
      isLimited: rateLimitManager.isRateLimited(endpoint),
      timeUntilReset: rateLimitManager.getTimeUntilReset(endpoint),
      message: rateLimitManager.getRateLimitMessage(endpoint),
    };
  }

  /**
   * Clear rate limit for endpoint
   */
  clearRateLimit(endpoint: string): void {
    this.ensureRateLimitManager().clearRateLimit(endpoint);
  }
}

// Default API client instance
export const apiClient = new ApiClient();
