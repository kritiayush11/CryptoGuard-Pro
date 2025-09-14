'use client';

import { useEffect, useRef } from 'react';
import { AlertCircle, AlertTriangle, Info, CheckCircle } from 'lucide-react';
import { useScreenReader } from '@/lib/hooks/useAccessibility';
import { cn } from '@/lib/utils';

export type ErrorSeverity = 'error' | 'warning' | 'info' | 'success';

interface AccessibleErrorMessageProps {
  message: string;
  severity?: ErrorSeverity;
  fieldId?: string;
  className?: string;
  announce?: boolean;
  persistent?: boolean;
  onDismiss?: () => void;
}

const severityConfig = {
  error: {
    icon: AlertCircle,
    className: 'text-destructive border-destructive/20 bg-destructive/10',
    ariaLabel: 'Error',
    role: 'alert' as const,
  },
  warning: {
    icon: AlertTriangle,
    className:
      'text-yellow-600 border-yellow-200 bg-yellow-50 dark:text-yellow-400 dark:border-yellow-800 dark:bg-yellow-900/20',
    ariaLabel: 'Warning',
    role: 'alert' as const,
  },
  info: {
    icon: Info,
    className:
      'text-blue-600 border-blue-200 bg-blue-50 dark:text-blue-400 dark:border-blue-800 dark:bg-blue-900/20',
    ariaLabel: 'Information',
    role: 'status' as const,
  },
  success: {
    icon: CheckCircle,
    className:
      'text-green-600 border-green-200 bg-green-50 dark:text-green-400 dark:border-green-800 dark:bg-green-900/20',
    ariaLabel: 'Success',
    role: 'status' as const,
  },
};

export function AccessibleErrorMessage({
  message,
  severity = 'error',
  fieldId,
  className,
  announce = true,
  persistent = false,
  onDismiss,
}: AccessibleErrorMessageProps) {
  const { announce: announceToScreenReader } = useScreenReader();
  const messageRef = useRef<HTMLDivElement>(null);
  const config = severityConfig[severity];
  const Icon = config.icon;

  // Generate unique ID for the error message

        // Use cryptographically secure random number generation
        const randomArray = new Uint32Array(1);
        crypto.getRandomValues(randomArray);
        const secureRandom = randomArray[0] / (0xffffffff + 1)
  const errorId = fieldId ? `${fieldId}-error` : `error-${secureRandom.toString(36).substr(2, 9)}`;

  useEffect(() => {
    if (announce && message) {
      const priority = severity === 'error' ? 'assertive' : 'polite';
      announceToScreenReader(`${config.ariaLabel}: ${message}`, priority);
    }
  }, [message, severity, announce, announceToScreenReader, config.ariaLabel]);

  // Auto-dismiss non-persistent messages
  useEffect(() => {
    if (!persistent && onDismiss && severity !== 'error') {
      const timer = setTimeout(() => {
        onDismiss();
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [persistent, onDismiss, severity]);

  if (!message) return null;

  return (
    <div
      ref={messageRef}
      id={errorId}
      role={config.role}
      aria-live={severity === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={cn(
        'flex items-start gap-2 rounded-md border p-3 text-sm',
        config.className,
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <div className="flex-1">
        <span className="sr-only">{config.ariaLabel}:</span>
        <p className="leading-relaxed">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="ml-2 rounded p-1 transition-colors hover:bg-black/10 dark:hover:bg-white/10"
          aria-label={`Dismiss ${config.ariaLabel.toLowerCase()}`}
        >
          <span className="sr-only">Dismiss</span>
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}

interface FieldErrorProps {
  error?: string;
  fieldId: string;
  className?: string;
}

export function FieldError({ error, fieldId, className }: FieldErrorProps) {
  if (!error) return null;

  return (
    <AccessibleErrorMessage
      message={error}
      severity="error"
      fieldId={fieldId}
      className={cn('mt-1', className)}
      announce={true}
    />
  );
}

interface FormErrorSummaryProps {
  errors: Record<string, string>;
  className?: string;
  title?: string;
}

export function FormErrorSummary({
  errors,
  className,
  title = 'Please correct the following errors:',
}: FormErrorSummaryProps) {
  const errorEntries = Object.entries(errors).filter(([, error]) => error);

  if (errorEntries.length === 0) return null;

  return (
    <div
      role="alert"
      aria-labelledby="form-errors-title"
      className={cn('rounded-md border border-destructive/20 bg-destructive/10 p-4', className)}
    >
      <h3 id="form-errors-title" className="mb-2 text-sm font-medium text-destructive">
        {title}
      </h3>
      <ul className="space-y-1 text-sm text-destructive">
        {errorEntries.map(([fieldId, error]) => (
          <li key={fieldId}>
            <a
              href={`#${fieldId}`}
              className="rounded underline hover:no-underline focus:outline-none focus:ring-2 focus:ring-destructive focus:ring-offset-2"
              onClick={(e) => {
                e.preventDefault();
                const field = document.getElementById(fieldId);
                if (field) {
                  field.focus();
                  field.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
            >
              {error}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default AccessibleErrorMessage;
