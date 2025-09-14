import { useEffect, useState, useCallback } from 'react';

export type FontSize = 'xs' | 'sm' | 'base' | 'lg' | 'xl' | 'xxl';

interface FontScaleConfig {
  xs: number;
  sm: number;
  base: number;
  lg: number;
  xl: number;
  xxl: number;
}

const FONT_SCALES: FontScaleConfig = {
  xs: 0.75,
  sm: 0.875,
  base: 1,
  lg: 1.125,
  xl: 1.25,
  xxl: 1.5,
};

const STORAGE_KEY = 'cryptoguard-font-size';

/**
 * Hook for managing responsive font scaling with accessibility support
 */
export function useFontScaling() {
  const [fontSize, setFontSize] = useState<FontSize>('base');
  const [isLoading, setIsLoading] = useState(true);

  // Load saved font size from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') {
      setIsLoading(false);
      return;
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEY) as FontSize;
      if (saved && saved in FONT_SCALES) {
        setFontSize(saved);
      }
    } catch (error) {
      console.warn('Failed to load font size preference:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Apply font size to document root
  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;

    const scale = FONT_SCALES[fontSize];
    document.documentElement.style.setProperty('--font-scale', scale.toString());
    document.documentElement.setAttribute('data-font-size', fontSize);

    // Save to localStorage
    try {
      localStorage.setItem(STORAGE_KEY, fontSize);
    } catch (error) {
      console.warn('Failed to save font size preference:', error);
    }
  }, [fontSize, isLoading]);

  // Listen for custom font size change events (from keyboard shortcuts)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleFontSizeChange = (
      event: CustomEvent<{ direction: 'increase' | 'decrease' | 'reset' }>
    ) => {
      const { direction } = event.detail;

      if (direction === 'reset') {
        setFontSize('base');
        return;
      }

      const sizes: FontSize[] = ['xs', 'sm', 'base', 'lg', 'xl', 'xxl'];
      const currentIndex = sizes.indexOf(fontSize);

      if (direction === 'increase' && currentIndex < sizes.length - 1) {
        setFontSize(sizes[currentIndex + 1]);
      } else if (direction === 'decrease' && currentIndex > 0) {
        setFontSize(sizes[currentIndex - 1]);
      }
    };

    document.addEventListener('font-size-change', handleFontSizeChange as EventListener);
    return () =>
      document.removeEventListener('font-size-change', handleFontSizeChange as EventListener);
  }, [fontSize]);

  const increaseFontSize = useCallback(() => {
    const sizes: FontSize[] = ['xs', 'sm', 'base', 'lg', 'xl', 'xxl'];
    const currentIndex = sizes.indexOf(fontSize);
    if (currentIndex < sizes.length - 1) {
      setFontSize(sizes[currentIndex + 1]);
    }
  }, [fontSize]);

  const decreaseFontSize = useCallback(() => {
    const sizes: FontSize[] = ['xs', 'sm', 'base', 'lg', 'xl', 'xxl'];
    const currentIndex = sizes.indexOf(fontSize);
    if (currentIndex > 0) {
      setFontSize(sizes[currentIndex - 1]);
    }
  }, [fontSize]);

  const resetFontSize = useCallback(() => {
    setFontSize('base');
  }, []);

  const setFontSizeByName = useCallback((size: FontSize) => {
    if (size in FONT_SCALES) {
      setFontSize(size);
    }
  }, []);

  const getFontSizeLabel = useCallback((size: FontSize): string => {
    const labels: Record<FontSize, string> = {
      xs: 'Extra Small',
      sm: 'Small',
      base: 'Normal',
      lg: 'Large',
      xl: 'Extra Large',
      xxl: 'Extra Extra Large',
    };
    return labels[size];
  }, []);

  const canIncrease = fontSize !== 'xxl';
  const canDecrease = fontSize !== 'xs';
  const scale = FONT_SCALES[fontSize];

  return {
    fontSize,
    scale,
    isLoading,
    canIncrease,
    canDecrease,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    setFontSize: setFontSizeByName,
    getFontSizeLabel,
  };
}

/**
 * Hook for responsive text sizing based on font scale
 */
export function useResponsiveText() {
  const { scale } = useFontScaling();

  const getScaledSize = useCallback(
    (baseSize: number): number => {
      return baseSize * scale;
    },
    [scale]
  );

  const getScaledClass = useCallback((baseClass: string): string => {
    // Map base Tailwind classes to scaled versions
    const classMap: Record<string, Record<FontSize, string>> = {
      'text-xs': {
        xs: 'text-[10px]',
        sm: 'text-[11px]',
        base: 'text-xs',
        lg: 'text-sm',
        xl: 'text-base',
        xxl: 'text-lg',
      },
      'text-sm': {
        xs: 'text-xs',
        sm: 'text-xs',
        base: 'text-sm',
        lg: 'text-base',
        xl: 'text-lg',
        xxl: 'text-xl',
      },
      'text-base': {
        xs: 'text-sm',
        sm: 'text-sm',
        base: 'text-base',
        lg: 'text-lg',
        xl: 'text-xl',
        xxl: 'text-2xl',
      },
      'text-lg': {
        xs: 'text-base',
        sm: 'text-base',
        base: 'text-lg',
        lg: 'text-xl',
        xl: 'text-2xl',
        xxl: 'text-3xl',
      },
      'text-xl': {
        xs: 'text-lg',
        sm: 'text-lg',
        base: 'text-xl',
        lg: 'text-2xl',
        xl: 'text-3xl',
        xxl: 'text-4xl',
      },
    };

    const { fontSize } = useFontScaling();
    return classMap[baseClass]?.[fontSize] || baseClass;
  }, []);

  return {
    getScaledSize,
    getScaledClass,
    scale,
  };
}

export default useFontScaling;
