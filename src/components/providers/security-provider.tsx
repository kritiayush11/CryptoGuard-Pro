/**
 * Security provider component
 * Initializes and manages security systems for the application
 */

'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  initializeSecurity,
  cleanupSecurity,
  getSecurityStatus,
  validateSecurityConfiguration,
} from '@/lib/security/security-init';

interface SecurityContextType {
  isInitialized: boolean;
  securityStatus: {
    isSecureContext: boolean;
    csrfProtected: boolean;
    httpsEnabled: boolean;
    securityHeaders: string[];
  };
  securityValidation: {
    isValid: boolean;
    issues: string[];
    recommendations: string[];
  };
  refreshSecurityStatus: () => void;
}

const SecurityContext = createContext<SecurityContextType | undefined>(undefined);

export function useSecurityContext() {
  const context = useContext(SecurityContext);
  if (context === undefined) {
    throw new Error('useSecurityContext must be used within a SecurityProvider');
  }
  return context;
}

interface SecurityProviderProps {
  children: React.ReactNode;
}

export function SecurityProvider({ children }: SecurityProviderProps) {
  const [isInitialized, setIsInitialized] = useState(false);
  const [securityStatus, setSecurityStatus] = useState(getSecurityStatus());
  const [securityValidation, setSecurityValidation] = useState(validateSecurityConfiguration());

  const refreshSecurityStatus = () => {
    setSecurityStatus(getSecurityStatus());
    setSecurityValidation(validateSecurityConfiguration());
  };

  useEffect(() => {
    // Initialize security systems
    initializeSecurity();
    setIsInitialized(true);

    // Initial status check
    refreshSecurityStatus();

    // Set up periodic security status checks
    const statusInterval = setInterval(refreshSecurityStatus, 60000); // Every minute

    // Cleanup on unmount
    return () => {
      clearInterval(statusInterval);
      cleanupSecurity();
    };
  }, []);

  // Show security warnings in development
  useEffect(() => {
    if (process.env.NODE_ENV === 'development' && securityValidation.issues.length > 0) {
      console.warn('🚨 Security issues detected:', securityValidation.issues);
      console.info('💡 Security recommendations:', securityValidation.recommendations);
    }
  }, [securityValidation]);

  const contextValue: SecurityContextType = {
    isInitialized,
    securityStatus,
    securityValidation,
    refreshSecurityStatus,
  };

  return (
    <SecurityContext.Provider value={contextValue}>
      {children}
      {/* Security status indicator for development */}
      {process.env.NODE_ENV === 'development' && <SecurityStatusIndicator />}
    </SecurityContext.Provider>
  );
}

/**
 * Development-only security status indicator
 */
function SecurityStatusIndicator() {
  const { securityStatus, securityValidation } = useSecurityContext();
  const [isVisible, setIsVisible] = useState(false);

  // Only show if there are issues
  const hasIssues = !securityValidation.isValid || !securityStatus.isSecureContext;

  if (!hasIssues) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <button
        onClick={() => setIsVisible(!isVisible)}
        className={`
          rounded-full p-2 text-white shadow-lg transition-colors
          ${hasIssues ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'}
        `}
        title="Security Status"
      >
        🔒
      </button>

      {isVisible && (
        <div className="absolute bottom-12 right-0 w-80 rounded-lg border bg-white p-4 shadow-xl">
          <h3 className="mb-2 font-semibold text-gray-900">Security Status</h3>

          <div className="space-y-2 text-sm">
            <div
              className={`flex items-center gap-2 ${securityStatus.isSecureContext ? 'text-green-600' : 'text-red-600'}`}
            >
              <span>{securityStatus.isSecureContext ? '✅' : '❌'}</span>
              <span>Secure Context</span>
            </div>

            <div
              className={`flex items-center gap-2 ${securityStatus.httpsEnabled ? 'text-green-600' : 'text-red-600'}`}
            >
              <span>{securityStatus.httpsEnabled ? '✅' : '❌'}</span>
              <span>HTTPS Enabled</span>
            </div>

            <div
              className={`flex items-center gap-2 ${securityStatus.csrfProtected ? 'text-green-600' : 'text-red-600'}`}
            >
              <span>{securityStatus.csrfProtected ? '✅' : '❌'}</span>
              <span>CSRF Protected</span>
            </div>
          </div>

          {securityValidation.issues.length > 0 && (
            <div className="mt-3">
              <h4 className="font-medium text-red-600">Issues:</h4>
              <ul className="mt-1 space-y-1 text-xs text-red-700">
                {securityValidation.issues.map((issue, index) => (
                  <li key={index}>• {issue}</li>
                ))}
              </ul>
            </div>
          )}

          {securityValidation.recommendations.length > 0 && (
            <div className="mt-3">
              <h4 className="font-medium text-blue-600">Recommendations:</h4>
              <ul className="mt-1 space-y-1 text-xs text-blue-700">
                {securityValidation.recommendations.map((rec, index) => (
                  <li key={index}>• {rec}</li>
                ))}
              </ul>
            </div>
          )}

          <button
            onClick={() => setIsVisible(false)}
            className="mt-3 w-full rounded bg-gray-100 px-3 py-1 text-xs text-gray-700 hover:bg-gray-200"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
