/**
 * Security initialization for CryptoGuard Pro
 * Sets up all security measures on app startup
 */

import { CSRFProtection } from './csrf-protection';
import { RateLimitManager } from './rate-limiting';
import { InputSanitizer } from './input-sanitization';
import { auditService, sessionService, securityMonitorService } from '../services';

/**
 * Initialize all security systems
 */
export function initializeSecurity(): void {
  if (typeof window === 'undefined') {
    // Server-side - no initialization needed
    return;
  }

  try {
    // Initialize CSRF protection
    const csrfProtection = CSRFProtection.getInstance();
    csrfProtection.initialize();

    // Initialize rate limiting
    const rateLimitManager = RateLimitManager.getInstance();
    // Rate limiting is initialized on first use

    // Initialize input sanitizer
    const inputSanitizer = InputSanitizer.getInstance();
    // Input sanitizer is initialized on first use

    // Initialize audit service
    auditService.logEvent('security_event', 'security_init_started', true);

    // Initialize session service
    sessionService.initialize();

    // Initialize security monitoring
    securityMonitorService.startMonitoring();

    // Set up global error handlers for security events
    setupGlobalErrorHandlers();

    // Set up security monitoring
    setupSecurityMonitoring();

    process.env.NODE_ENV === 'development' &&
      console.log('🔒 Security systems initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize security systems:', error);
  }
}

/**
 * Set up global error handlers for security-related events
 */
function setupGlobalErrorHandlers(): void {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    if (event.reason?.name === 'SecurityError') {
      console.warn('🚨 Security error detected:', event.reason.message);
      // Could send to monitoring service
    }
  });

  // Handle general errors
  window.addEventListener('error', (event) => {
    if (event.error?.name === 'SecurityError') {
      console.warn('🚨 Security error detected:', event.error.message);
      // Could send to monitoring service
    }
  });

  // Handle CSP violations
  document.addEventListener('securitypolicyviolation', (event) => {
    console.warn('🚨 Content Security Policy violation:', {
      violatedDirective: event.violatedDirective,
      blockedURI: event.blockedURI,
      documentURI: event.documentURI,
      lineNumber: event.lineNumber,
    });
    // Could send to monitoring service
  });
}

/**
 * Set up security monitoring and periodic checks
 */
function setupSecurityMonitoring(): void {
  // Check for security context periodically
  setInterval(
    () => {
      if (!window.isSecureContext && window.location.protocol !== 'https:') {
        console.warn('⚠️ Application is not running in a secure context');
      }
    },
    5 * 60 * 1000
  ); // Check every 5 minutes

  // Monitor for suspicious activity
  let suspiciousActivityCount = 0;
  const originalFetch = window.fetch;

  window.fetch = async function (...args) {
    try {
      return await originalFetch.apply(this, args);
    } catch (error) {
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        suspiciousActivityCount++;

        if (suspiciousActivityCount > 10) {
          console.warn('🚨 High number of failed requests detected - possible attack');
          suspiciousActivityCount = 0; // Reset counter
        }
      }
      throw error;
    }
  };

  // Monitor for DOM manipulation attempts
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const element = node as Element;

            // Check for suspicious script tags
            if (element.tagName === 'SCRIPT' && !element.hasAttribute('src')) {
              console.warn('🚨 Inline script detected:', element.textContent?.substring(0, 100));
            }

            // Check for suspicious iframes
            if (element.tagName === 'IFRAME') {
              const src = element.getAttribute('src');
              if (src && (src.startsWith('javascript:') || src.startsWith('data:'))) {
                console.warn('🚨 Suspicious iframe detected:', src);
              }
            }
          }
        });
      }
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Clean up observer on page unload
  window.addEventListener('beforeunload', () => {
    observer.disconnect();
  });
}

/**
 * Clean up security systems
 */
export function cleanupSecurity(): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const csrfProtection = CSRFProtection.getInstance();
    csrfProtection.cleanup();

    // Cleanup audit and monitoring services
    sessionService.cleanup();
    securityMonitorService.cleanup();

    auditService.logEvent('security_event', 'security_cleanup_completed', true);

    process.env.NODE_ENV === 'development' && console.log('🔒 Security systems cleaned up');
  } catch (error) {
    console.error('❌ Failed to cleanup security systems:', error);
  }
}

/**
 * Get security status information
 */
export function getSecurityStatus(): {
  isSecureContext: boolean;
  csrfProtected: boolean;
  httpsEnabled: boolean;
  securityHeaders: string[];
} {
  if (typeof window === 'undefined') {
    return {
      isSecureContext: true,
      csrfProtected: false,
      httpsEnabled: true,
      securityHeaders: [],
    };
  }

  const csrfProtection = CSRFProtection.getInstance();

  return {
    isSecureContext: window.isSecureContext,
    csrfProtected: !!csrfProtection.getToken(),
    httpsEnabled: window.location.protocol === 'https:',
    securityHeaders: [], // Would be populated from last response
  };
}

/**
 * Validate current security configuration
 */
export function validateSecurityConfiguration(): {
  isValid: boolean;
  issues: string[];
  recommendations: string[];
} {
  const issues: string[] = [];
  const recommendations: string[] = [];

  if (typeof window === 'undefined') {
    return { isValid: true, issues, recommendations };
  }

  // Check secure context
  if (!window.isSecureContext) {
    issues.push('Application is not running in a secure context');
    recommendations.push('Ensure the application is served over HTTPS');
  }

  // Check HTTPS
  if (window.location.protocol !== 'https:' && process.env.NODE_ENV === 'production') {
    issues.push('Application is not using HTTPS in production');
    recommendations.push('Configure HTTPS for production deployment');
  }

  // Check for mixed content
  const scripts = document.querySelectorAll('script[src]');
  const links = document.querySelectorAll('link[href]');

  [...scripts, ...links].forEach((element) => {
    const url = element.getAttribute('src') || element.getAttribute('href');
    if (url && url.startsWith('http:') && window.location.protocol === 'https:') {
      issues.push('Mixed content detected');
      recommendations.push('Ensure all resources are loaded over HTTPS');
    }
  });

  // Check for inline scripts
  const inlineScripts = document.querySelectorAll('script:not([src])');
  if (inlineScripts.length > 0) {
    issues.push('Inline scripts detected');
    recommendations.push('Move inline scripts to external files and implement CSP');
  }

  // Check CSP
  const cspMeta = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
  if (!cspMeta) {
    recommendations.push('Consider implementing Content Security Policy');
  }

  return {
    isValid: issues.length === 0,
    issues,
    recommendations,
  };
}

/**
 * Security event logger
 */
export class SecurityEventLogger {
  private static instance: SecurityEventLogger;
  private events: Array<{
    timestamp: number;
    type: string;
    message: string;
    details?: any;
  }> = [];

  static getInstance(): SecurityEventLogger {
    if (!SecurityEventLogger.instance) {
      SecurityEventLogger.instance = new SecurityEventLogger();
    }
    return SecurityEventLogger.instance;
  }

  log(type: string, message: string, details?: any): void {
    const event = {
      timestamp: Date.now(),
      type,
      message,
      details,
    };

    this.events.push(event);

    // Keep only last 100 events
    if (this.events.length > 100) {
      this.events.shift();
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔒 Security Event [${type}]:`, message, details);
    }
  }

  getEvents(type?: string): typeof this.events {
    if (type) {
      return this.events.filter((event) => event.type === type);
    }
    return [...this.events];
  }

  clearEvents(): void {
    this.events = [];
  }
}

// Export singleton instance
export const securityLogger = SecurityEventLogger.getInstance();
