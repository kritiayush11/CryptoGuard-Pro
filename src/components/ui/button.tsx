import * as React from 'react';
import { cn } from '@/lib/utils';
import { useScreenReader } from '@/lib/hooks/useAccessibility';

const getButtonClasses = (variant?: string, size?: string, isHighContrast?: boolean) => {
  const baseClasses =
    'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 relative';

  const variantClasses = {
    default: isHighContrast
      ? 'bg-black text-white border-2 border-black hover:bg-white hover:text-black hover:border-black'
      : 'bg-blue-600 text-white hover:bg-blue-700 active:bg-blue-800',
    destructive: isHighContrast
      ? 'bg-black text-white border-2 border-black hover:bg-white hover:text-black hover:border-black'
      : 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800',
    outline: isHighContrast
      ? 'border-2 border-black bg-white text-black hover:bg-black hover:text-white'
      : 'border border-gray-300 bg-white hover:bg-gray-50 text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600',
    secondary: isHighContrast
      ? 'bg-white text-black border-2 border-black hover:bg-black hover:text-white'
      : 'bg-gray-100 text-gray-900 hover:bg-gray-200 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700 active:bg-gray-300 dark:active:bg-gray-600',
    ghost: isHighContrast
      ? 'text-black hover:bg-black hover:text-white border-2 border-transparent hover:border-black'
      : 'hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-gray-800 dark:hover:text-white active:bg-gray-200 dark:active:bg-gray-700',
    link: isHighContrast
      ? 'text-black underline-offset-4 hover:underline focus:underline'
      : 'text-blue-600 underline-offset-4 hover:underline focus:underline active:text-blue-800',
  };

  const sizeClasses = {
    default: 'h-10 px-4 py-2 min-w-[44px]', // Ensure minimum touch target size
    sm: 'h-9 rounded-md px-3 min-w-[36px]',
    lg: 'h-11 rounded-md px-8 min-w-[44px]',
    icon: 'h-10 w-10 min-w-[44px] min-h-[44px]', // Ensure minimum touch target size
  };

  return `${baseClasses} ${variantClasses[variant as keyof typeof variantClasses] || variantClasses.default} ${sizeClasses[size as keyof typeof sizeClasses] || sizeClasses.default}`;
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  loading?: boolean;
  loadingText?: string;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  announceOnClick?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      loading = false,
      loadingText = 'Loading...',
      ariaLabel,
      ariaDescribedBy,
      announceOnClick,
      children,
      onClick,
      disabled,
      ...props
    },
    ref
  ) => {
    const { announce } = useScreenReader();
    const [isHighContrast, setIsHighContrast] = React.useState(false);

    React.useEffect(() => {
      // Check for high contrast mode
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

      // Listen for theme changes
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

    const handleClick = React.useCallback(
      (event: React.MouseEvent<HTMLButtonElement>) => {
        if (loading || disabled) return;

        if (announceOnClick) {
          announce(announceOnClick, 'polite');
        }

        onClick?.(event);
      },
      [loading, disabled, announceOnClick, announce, onClick]
    );

    const isDisabled = disabled || loading;

    return (
      <button
        className={cn(getButtonClasses(variant, size, isHighContrast), className)}
        ref={ref}
        disabled={isDisabled}
        aria-label={ariaLabel || (loading ? loadingText : undefined)}
        aria-describedby={ariaDescribedBy}
        aria-disabled={isDisabled}
        onClick={handleClick}
        {...props}
      >
        {loading && (
          <>
            <svg
              className="mr-2 h-4 w-4 animate-spin"
              xmlns="https://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span className="sr-only">{loadingText}</span>
          </>
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';

export { Button };
