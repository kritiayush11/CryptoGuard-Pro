/**
 * Client-side rate limiting awareness and user feedback
 * Provides rate limiting detection and user-friendly feedback
 */

import { ApiError } from '../api/errors';

// Rate limiting configuration
interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  blockDurationMs: number;
}

interface RateLimitInfo {
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

interface RateLimitState {
  isLimited: boolean;
  info: RateLimitInfo | null;
  lastUpdate: number;
}

// Default rate limit configurations for different endpoints
const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  '/api/crypto/encrypt': { maxRequests: 10, windowMs: 60000, blockDurationMs: 60000 },
  '/api/crypto/decrypt': { maxRequests: 10, windowMs: 60000, blockDurationMs: 60000 },
  '/api/crypto/keygen': { maxRequests: 5, windowMs: 60000, blockDurationMs: 120000 },
  '/api/hash/hash': { maxRequests: 20, windowMs: 60000, blockDurationMs: 30000 },
  '/api/files/upload': { maxRequests: 3, windowMs: 60000, blockDurationMs: 180000 },
  '/api/network/scan': { maxRequests: 2, windowMs: 300000, blockDurationMs: 300000 },
  default: { maxRequests: 30, windowMs: 60000, blockDurationMs: 60000 },
};

// Client-side rate limit tracking
const rateLimitStates = new Map<string, RateLimitState>();
const requestHistory = new Map<string, number[]>();

/**
 * Rate limiting manager class
 */
export class RateLimitManager {
  private static instance: RateLimitManager;
  private listeners: Set<(endpoint: string, state: RateLimitState) => void> = new Set();

  static getInstance(): RateLimitManager {
    if (!RateLimitManager.instance) {
      RateLimitManager.instance = new RateLimitManager();
    }
    return RateLimitManager.instance;
  }

  /**
   * Track a request to an endpoint
   */
  trackRequest(endpoint: string): boolean {
    const config = this.getConfigForEndpoint(endpoint);
    const now = Date.now();

    // Get or create request history for this endpoint
    const history = requestHistory.get(endpoint) || [];

    // Remove old requests outside the window
    const validRequests = history.filter((timestamp) => now - timestamp < config.windowMs);

    // Check if we're at the limit
    if (validRequests.length >= config.maxRequests) {
      this.updateRateLimitState(endpoint, {
        isLimited: true,
        info: {
          remaining: 0,
          resetTime: Math.min(...validRequests) + config.windowMs,
          retryAfter: config.blockDurationMs,
        },
        lastUpdate: now,
      });
      return false;
    }

    // Add current request
    validRequests.push(now);
    requestHistory.set(endpoint, validRequests);

    // Update state
    this.updateRateLimitState(endpoint, {
      isLimited: false,
      info: {
        remaining: config.maxRequests - validRequests.length,
        resetTime: Math.min(...validRequests) + config.windowMs,
      },
      lastUpdate: now,
    });

    return true;
  }

  /**
   * Handle rate limit response from server
   */
  handleRateLimitResponse(endpoint: string, error: ApiError): void {
    if (error.status === 429) {
      const retryAfter = this.parseRetryAfter(error.details?.headers?.['retry-after']);
      const now = Date.now();

      this.updateRateLimitState(endpoint, {
        isLimited: true,
        info: {
          remaining: 0,
          resetTime: now + retryAfter * 1000,
          retryAfter: retryAfter * 1000,
        },
        lastUpdate: now,
      });
    }
  }

  /**
   * Get current rate limit state for an endpoint
   */
  getRateLimitState(endpoint: string): RateLimitState {
    const state = rateLimitStates.get(endpoint);
    if (!state) {
      const config = this.getConfigForEndpoint(endpoint);
      return {
        isLimited: false,
        info: {
          remaining: config.maxRequests,
          resetTime: Date.now() + config.windowMs,
        },
        lastUpdate: Date.now(),
      };
    }

    // Check if rate limit has expired
    if (state.isLimited && state.info?.resetTime && Date.now() > state.info.resetTime) {
      const updatedState = {
        ...state,
        isLimited: false,
        info: {
          ...state.info,
          remaining: this.getConfigForEndpoint(endpoint).maxRequests,
        },
      };
      this.updateRateLimitState(endpoint, updatedState);
      return updatedState;
    }

    return state;
  }

  /**
   * Check if an endpoint is currently rate limited
   */
  isRateLimited(endpoint: string): boolean {
    const state = this.getRateLimitState(endpoint);
    return state.isLimited;
  }

  /**
   * Get time until rate limit resets (in milliseconds)
   */
  getTimeUntilReset(endpoint: string): number {
    const state = this.getRateLimitState(endpoint);
    if (!state.info?.resetTime) return 0;

    return Math.max(0, state.info.resetTime - Date.now());
  }

  /**
   * Subscribe to rate limit state changes
   */
  subscribe(callback: (endpoint: string, state: RateLimitState) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Clear rate limit state for an endpoint
   */
  clearRateLimit(endpoint: string): void {
    rateLimitStates.delete(endpoint);
    requestHistory.delete(endpoint);

    const config = this.getConfigForEndpoint(endpoint);
    this.updateRateLimitState(endpoint, {
      isLimited: false,
      info: {
        remaining: config.maxRequests,
        resetTime: Date.now() + config.windowMs,
      },
      lastUpdate: Date.now(),
    });
  }

  /**
   * Get user-friendly rate limit message
   */
  getRateLimitMessage(endpoint: string): string {
    const state = this.getRateLimitState(endpoint);

    if (!state.isLimited) {
      return `${state.info?.remaining || 0} requests remaining`;
    }

    const timeUntilReset = this.getTimeUntilReset(endpoint);
    const minutes = Math.ceil(timeUntilReset / 60000);
    const seconds = Math.ceil(timeUntilReset / 1000);

    if (minutes > 1) {
      return `Rate limited. Try again in ${minutes} minutes`;
    } else if (seconds > 0) {
      return `Rate limited. Try again in ${seconds} seconds`;
    } else {
      return 'Rate limit expired. You can try again now';
    }
  }

  private getConfigForEndpoint(endpoint: string): RateLimitConfig {
    // Normalize endpoint path
    const normalizedEndpoint = endpoint.split('?')[0]; // Remove query params
    return DEFAULT_RATE_LIMITS[normalizedEndpoint] || DEFAULT_RATE_LIMITS.default;
  }

  private updateRateLimitState(endpoint: string, state: RateLimitState): void {
    rateLimitStates.set(endpoint, state);
    this.listeners.forEach((callback) => callback(endpoint, state));
  }

  private parseRetryAfter(retryAfter: string | undefined): number {
    if (!retryAfter) return 60; // Default to 60 seconds

    const seconds = parseInt(retryAfter, 10);
    return isNaN(seconds) ? 60 : seconds;
  }
}

/**
 * React hook for rate limiting awareness
 */
export function useRateLimit(endpoint: string) {
  if (!React) {
    throw new Error('React is not available');
  }

  const [state, setState] = React.useState<RateLimitState>(() =>
    RateLimitManager.getInstance().getRateLimitState(endpoint)
  );

  React.useEffect(() => {
    const manager = RateLimitManager.getInstance();

    const unsubscribe = manager.subscribe((updatedEndpoint, updatedState) => {
      if (updatedEndpoint === endpoint) {
        setState(updatedState);
      }
    });

    // Update state immediately
    setState(manager.getRateLimitState(endpoint));

    return unsubscribe;
  }, [endpoint]);

  const trackRequest = React.useCallback(() => {
    return RateLimitManager.getInstance().trackRequest(endpoint);
  }, [endpoint]);

  const clearRateLimit = React.useCallback(() => {
    RateLimitManager.getInstance().clearRateLimit(endpoint);
  }, [endpoint]);

  const getMessage = React.useCallback(() => {
    return RateLimitManager.getInstance().getRateLimitMessage(endpoint);
  }, [endpoint, state]);

  const getTimeUntilReset = React.useCallback(() => {
    return RateLimitManager.getInstance().getTimeUntilReset(endpoint);
  }, [endpoint, state]);

  return {
    isLimited: state.isLimited,
    remaining: state.info?.remaining || 0,
    resetTime: state.info?.resetTime || 0,
    trackRequest,
    clearRateLimit,
    getMessage,
    getTimeUntilReset,
  };
}

/**
 * Rate limit aware fetch wrapper
 */
export async function rateLimitedFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const manager = RateLimitManager.getInstance();

  // Check client-side rate limit
  if (manager.isRateLimited(endpoint)) {
    const message = manager.getRateLimitMessage(endpoint);
    throw new ApiError(message, 429, 'RATE_LIMITED');
  }

  // Track the request
  if (!manager.trackRequest(endpoint)) {
    const message = manager.getRateLimitMessage(endpoint);
    throw new ApiError(message, 429, 'RATE_LIMITED');
  }

  try {
    const response = await fetch(endpoint, options);

    // Handle server-side rate limiting
    if (response.status === 429) {
      const error = new ApiError('Rate limit exceeded', 429, 'RATE_LIMITED', {
        headers: Object.fromEntries(response.headers.entries()),
      });
      manager.handleRateLimitResponse(endpoint, error);
      throw error;
    }

    return response;
  } catch (error) {
    if (error instanceof ApiError && error.status === 429) {
      manager.handleRateLimitResponse(endpoint, error);
    }
    throw error;
  }
}

// React import for the hook (conditional for test environment)
let React: any;
try {
  React = require('react');
} catch {
  // React not available in test environment
}
