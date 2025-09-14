import * as React from 'react';
import { cn } from '@/lib/utils';
import { useAriaAttributes } from '@/lib/hooks/useAccessibility';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  showLabel?: boolean;
  containerClassName?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type,
      label,
      error,
      helperText,
      showLabel = true,
      containerClassName,
      id,
      'aria-describedby': ariaDescribedBy,
      ...props
    },
    ref
  ) => {
    const { generateId } = useAriaAttributes();
    const inputId = id || generateId('input');
    const errorId = error ? generateId('error') : undefined;
    const helperTextId = helperText ? generateId('helper') : undefined;

    const describedByIds = [ariaDescribedBy, errorId, helperTextId].filter(Boolean).join(' ');

    const [isHighContrast, setIsHighContrast] = React.useState(false);

    React.useEffect(() => {
      const checkHighContrast = () => {
        const isHC =
          window.matchMedia('(prefers-contrast: high)').matches ||
          window.matchMedia('(-ms-high-contrast: active)').matches ||
          document.documentElement.getAttribute('data-theme')?.includes('high-contrast');
        setIsHighContrast(isHC);
      };

      checkHighContrast();

      const mediaQuery = window.matchMedia('(prefers-contrast: high)');
      const msMediaQuery = window.matchMedia('(-ms-high-contrast: active)');

      mediaQuery.addEventListener('change', checkHighContrast);
      msMediaQuery.addEventListener('change', checkHighContrast);

      const observer = new MutationObserver(checkHighContrast);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'class'],
      });

      return () => {
        mediaQuery.removeEventListener('change', checkHighContrast);
        msMediaQuery.removeEventListener('change', checkHighContrast);
        observer.disconnect();
      };
    }, []);

    const inputClasses = cn(
      'flex h-10 w-full rounded-md border px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
      isHighContrast
        ? 'border-2 border-black bg-white text-black focus-visible:ring-black focus-visible:border-black'
        : 'border-input bg-background focus-visible:ring-blue-500',
      error &&
        (isHighContrast ? 'border-black bg-white' : 'border-red-500 focus-visible:ring-red-500'),
      className
    );

    if (!label) {
      return (
        <input
          type={type}
          className={inputClasses}
          ref={ref}
          id={inputId}
          aria-describedby={describedByIds || undefined}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        />
      );
    }

    return (
      <div className={cn('space-y-2', containerClassName)}>
        {showLabel && (
          <label
            htmlFor={inputId}
            className={cn(
              'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
              isHighContrast ? 'text-black' : 'text-foreground'
            )}
          >
            {label}
            {props.required && (
              <span className="ml-1 text-red-500" aria-label="required">
                *
              </span>
            )}
          </label>
        )}

        <input
          type={type}
          className={inputClasses}
          ref={ref}
          id={inputId}
          aria-describedby={describedByIds || undefined}
          aria-invalid={error ? 'true' : undefined}
          {...props}
        />

        {helperText && !error && (
          <p
            id={helperTextId}
            className={cn('text-sm', isHighContrast ? 'text-black' : 'text-muted-foreground')}
          >
            {helperText}
          </p>
        )}

        {error && (
          <p
            id={errorId}
            className={cn('text-sm font-medium', isHighContrast ? 'text-black' : 'text-red-500')}
            role="alert"
            aria-live="polite"
          >
            {error}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input };
