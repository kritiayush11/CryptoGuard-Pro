/**
 * Secure form components with comprehensive validation and security features
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useForm, UseFormReturn, FieldValues, Path } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import { useSecureForm, createSecureSubmissionHandler } from '@/lib/validation/form-utils';
import { useCSRFProtection } from '@/lib/security/csrf-protection';
import { useRateLimit } from '@/lib/security/rate-limiting';
import { useInputSanitizer } from '@/lib/security/input-sanitization';

// Security status indicator
interface SecurityStatusProps {
  level: 'secure' | 'warning' | 'danger';
  message: string;
  details?: string[];
}

const SecurityStatus: React.FC<SecurityStatusProps> = ({ level, message, details }) => {
  const [showDetails, setShowDetails] = useState(false);

  const getStatusColor = () => {
    switch (level) {
      case 'secure':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'warning':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'danger':
        return 'text-red-600 bg-red-50 border-red-200';
    }
  };

  const getStatusIcon = () => {
    switch (level) {
      case 'secure':
        return '🔒';
      case 'warning':
        return '⚠️';
      case 'danger':
        return '🚨';
    }
  };

  return (
    <div className={`rounded-lg border p-3 ${getStatusColor()}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span>{getStatusIcon()}</span>
          <span className="text-sm font-medium">{message}</span>
        </div>
        {details && details.length > 0 && (
          <button
            type="button"
            onClick={() => setShowDetails(!showDetails)}
            className="text-xs underline hover:no-underline"
          >
            {showDetails ? 'Hide' : 'Show'} Details
          </button>
        )}
      </div>

      <AnimatePresence>
        {showDetails && details && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-2 space-y-1"
          >
            {details.map((detail, index) => (
              <div key={index} className="text-xs">
                • {detail}
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// Rate limit indicator
interface RateLimitIndicatorProps {
  endpoint: string;
  className?: string;
}

const RateLimitIndicator: React.FC<RateLimitIndicatorProps> = ({ endpoint, className = '' }) => {
  const { isLimited, remaining, getMessage, getTimeUntilReset } = useRateLimit(endpoint);
  const [timeLeft, setTimeLeft] = useState(0);

  useEffect(() => {
    if (isLimited) {
      const updateTimer = () => {
        const time = getTimeUntilReset();
        setTimeLeft(time);

        if (time <= 0) {
          // Rate limit has expired, stop the timer
          return;
        }

        setTimeout(updateTimer, 1000);
      };

      updateTimer();
    }
  }, [isLimited, getTimeUntilReset]);

  if (!isLimited && remaining > 5) {
    return null; // Don't show indicator when plenty of requests remain
  }

  const formatTime = (ms: number) => {
    const seconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${seconds}s`;
  };

  return (
    <div className={`text-sm ${className}`}>
      {isLimited ? (
        <div className="flex items-center gap-2 text-red-600">
          <span>🚫</span>
          <span>Rate limited - retry in {formatTime(timeLeft)}</span>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-yellow-600">
          <span>⏳</span>
          <span>{remaining} requests remaining</span>
        </div>
      )}
    </div>
  );
};

// Secure input field with validation
interface SecureInputProps {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'password' | 'url' | 'tel';
  placeholder?: string;
  required?: boolean;
  form: UseFormReturn<any>;
  sanitizationType?: 'text' | 'email' | 'url' | 'filename';
  showSecurityStatus?: boolean;
  className?: string;
}

export const SecureInput: React.FC<SecureInputProps> = ({
  name,
  label,
  type = 'text',
  placeholder,
  required = false,
  form,
  sanitizationType = 'text',
  showSecurityStatus = false,
  className = '',
}) => {
  const { sanitize, detectThreats } = useInputSanitizer();
  const [securityStatus, setSecurityStatus] = useState<SecurityStatusProps | null>(null);

  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = form;

  const fieldValue = watch(name);

  // Real-time security validation
  useEffect(() => {
    if (fieldValue && showSecurityStatus) {
      const threats = detectThreats(fieldValue);

      if (threats.length > 0) {
        setSecurityStatus({
          level: 'danger',
          message: 'Security issues detected',
          details: threats,
        });
      } else if (fieldValue.length > 1000) {
        setSecurityStatus({
          level: 'warning',
          message: 'Input is very long',
          details: ['Consider shortening your input for better performance'],
        });
      } else {
        setSecurityStatus({
          level: 'secure',
          message: 'Input appears safe',
        });
      }
    } else {
      setSecurityStatus(null);
    }
  }, [fieldValue, showSecurityStatus, detectThreats]);

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const value = e.target.value;
    if (value) {
      const sanitized = sanitize(value, sanitizationType);
      if (sanitized !== value) {
        setValue(name, sanitized);
      }
    }
  };

  const error = errors[name];

  return (
    <div className={`space-y-2 ${className}`}>
      <label htmlFor={name} className="block text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <input
        id={name}
        type={type}
        placeholder={placeholder}
        className={`
          crypto-input
          ${error ? 'border-red-500 focus:border-red-500' : ''}
          ${securityStatus?.level === 'danger' ? 'border-red-300' : ''}
          ${securityStatus?.level === 'warning' ? 'border-yellow-300' : ''}
          ${securityStatus?.level === 'secure' ? 'border-green-300' : ''}
        `}
        {...register(name, { required })}
        onBlur={handleBlur}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-invalid={error ? 'true' : 'false'}
      />

      {error && (
        <div id={`${name}-error`} className="text-sm text-red-600">
          {error.message as string}
        </div>
      )}

      {securityStatus && showSecurityStatus && <SecurityStatus {...securityStatus} />}
    </div>
  );
};

// Secure textarea with validation
interface SecureTextareaProps {
  name: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  form: UseFormReturn<any>;
  sanitizationType?: 'text' | 'description' | 'code';
  showSecurityStatus?: boolean;
  maxLength?: number;
  className?: string;
}

export const SecureTextarea: React.FC<SecureTextareaProps> = ({
  name,
  label,
  placeholder,
  required = false,
  rows = 4,
  form,
  sanitizationType = 'text',
  showSecurityStatus = false,
  maxLength,
  className = '',
}) => {
  const { sanitize, detectThreats } = useInputSanitizer();
  const [securityStatus, setSecurityStatus] = useState<SecurityStatusProps | null>(null);
  const [charCount, setCharCount] = useState(0);

  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = form;

  const fieldValue = watch(name) || '';

  useEffect(() => {
    setCharCount(fieldValue.length);

    if (fieldValue && showSecurityStatus) {
      const threats = detectThreats(fieldValue);

      if (threats.length > 0) {
        setSecurityStatus({
          level: 'danger',
          message: 'Security issues detected',
          details: threats,
        });
      } else if (maxLength && fieldValue.length > maxLength * 0.9) {
        setSecurityStatus({
          level: 'warning',
          message: 'Approaching character limit',
          details: [`${fieldValue.length}/${maxLength} characters used`],
        });
      } else {
        setSecurityStatus({
          level: 'secure',
          message: 'Input appears safe',
        });
      }
    } else {
      setSecurityStatus(null);
    }
  }, [fieldValue, showSecurityStatus, maxLength, detectThreats]);

  const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    if (value) {
      const sanitized = sanitize(value, sanitizationType);
      if (sanitized !== value) {
        setValue(name, sanitized);
      }
    }
  };

  const error = errors[name];

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <label htmlFor={name} className="block text-sm font-medium text-foreground">
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </label>
        {maxLength && (
          <span
            className={`text-xs ${charCount > maxLength * 0.9 ? 'text-red-500' : 'text-muted-foreground'}`}
          >
            {charCount}/{maxLength}
          </span>
        )}
      </div>

      <textarea
        id={name}
        rows={rows}
        placeholder={placeholder}
        maxLength={maxLength}
        className={`
          crypto-input resize-y
          ${error ? 'border-red-500 focus:border-red-500' : ''}
          ${securityStatus?.level === 'danger' ? 'border-red-300' : ''}
          ${securityStatus?.level === 'warning' ? 'border-yellow-300' : ''}
          ${securityStatus?.level === 'secure' ? 'border-green-300' : ''}
        `}
        {...register(name, { required })}
        onBlur={handleBlur}
        aria-describedby={error ? `${name}-error` : undefined}
        aria-invalid={error ? 'true' : 'false'}
      />

      {error && (
        <div id={`${name}-error`} className="text-sm text-red-600">
          {error.message as string}
        </div>
      )}

      {securityStatus && showSecurityStatus && <SecurityStatus {...securityStatus} />}
    </div>
  );
};

// Secure form wrapper
interface SecureFormProps<T extends FieldValues> {
  schema: z.ZodSchema<T>;
  onSubmit: (data: T) => Promise<void> | void;
  children: React.ReactNode;
  endpoint?: string;
  className?: string;
  enableCSRF?: boolean;
  enableRateLimit?: boolean;
  showSecurityIndicators?: boolean;
}

export function SecureForm<T extends FieldValues>({
  schema,
  onSubmit,
  children,
  endpoint = '/api/default',
  className = '',
  enableCSRF = true,
  enableRateLimit = true,
  showSecurityIndicators = true,
}: SecureFormProps<T>) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [securityViolations, setSecurityViolations] = useState<string[]>([]);

  const { token: csrfToken, isInitialized } = useCSRFProtection();
  const { isLimited } = useRateLimit(endpoint);

  const form = useSecureForm(schema, {
    enableCSRF,
    enableRateLimit,
    identifier: endpoint,
    onSecurityViolation: (violation) => {
      setSecurityViolations((prev) => [...prev, violation]);
    },
  });

  const handleSubmit = createSecureSubmissionHandler(
    async (data: T) => {
      setIsSubmitting(true);
      setSubmitError(null);
      setSecurityViolations([]);

      try {
        await onSubmit(data);
      } catch (error) {
        setSubmitError(error instanceof Error ? error.message : 'Submission failed');
      } finally {
        setIsSubmitting(false);
      }
    },
    {
      enableCSRF,
      enableRateLimit,
      identifier: endpoint,
      onSecurityViolation: (violation) => {
        setSecurityViolations((prev) => [...prev, violation]);
      },
      onError: (error) => {
        setSubmitError(error.message);
      },
    }
  );

  // Add CSRF token to form if enabled
  useEffect(() => {
    if (enableCSRF && isInitialized && csrfToken) {
      form.setValue('_token' as Path<T>, csrfToken as any);
    }
  }, [enableCSRF, isInitialized, csrfToken, form]);

  const canSubmit = !isSubmitting && !isLimited && securityViolations.length === 0;

  return (
    <form
      onSubmit={form.handleSubmit(handleSubmit)}
      className={`space-y-6 ${className}`}
      noValidate
    >
      {/* Security indicators */}
      {showSecurityIndicators && (
        <div className="space-y-2">
          {enableCSRF && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>{isInitialized ? '🔒' : '⏳'}</span>
              <span>CSRF Protection: {isInitialized ? 'Active' : 'Initializing'}</span>
            </div>
          )}

          {enableRateLimit && <RateLimitIndicator endpoint={endpoint} />}
        </div>
      )}

      {/* Security violations */}
      {securityViolations.length > 0 && (
        <SecurityStatus
          level="danger"
          message="Security violations detected"
          details={securityViolations}
        />
      )}

      {/* Submit error */}
      {submitError && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-600">
          <div className="flex items-center gap-2">
            <span>❌</span>
            <span className="text-sm font-medium">Submission Error</span>
          </div>
          <div className="mt-1 text-sm">{submitError}</div>
        </div>
      )}

      {/* Form content */}
      {React.Children.map(children, (child) => {
        if (
          React.isValidElement(child) &&
          (child.type === SecureInput || child.type === SecureTextarea)
        ) {
          return React.cloneElement(child, { form } as any);
        }
        return child;
      })}

      {/* Submit button */}
      <div className="flex items-center justify-end gap-4">
        <button
          type="submit"
          disabled={!canSubmit}
          className={`
            crypto-button-primary
            ${!canSubmit ? 'cursor-not-allowed opacity-50' : ''}
          `}
        >
          {isSubmitting ? (
            <div className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
              Submitting...
            </div>
          ) : (
            'Submit'
          )}
        </button>
      </div>
    </form>
  );
}
