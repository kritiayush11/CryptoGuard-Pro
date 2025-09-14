'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { SkipNavigation, HighContrastUtils } from '@/lib/utils/accessibility';

type Theme =
  | 'dark'
  | 'light'
  | 'system'
  | 'high-contrast-light'
  | 'high-contrast-dark'
  | 'colorblind-friendly-light'
  | 'colorblind-friendly-dark';

interface ThemeProviderContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  isHighContrast: boolean;
  isColorBlindFriendly: boolean;
  prefersReducedMotion: boolean;
}

const ThemeProviderContext = createContext<ThemeProviderContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
  enableHighContrast?: boolean;
  enableColorBlindSupport?: boolean;
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'cryptoguard-theme',
  enableHighContrast = true,
  enableColorBlindSupport = true,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(defaultTheme);
  const [mounted, setMounted] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem(storageKey) as Theme;
    if (stored) {
      setTheme(stored);
    }

    // Add skip navigation links
    SkipNavigation.addSkipLinks();

    // Add high contrast support if enabled
    if (enableHighContrast) {
      HighContrastUtils.addHighContrastStyles();
    }

    // Add color-blind friendly CSS custom properties
    if (enableColorBlindSupport) {
      addColorBlindFriendlyStyles();
    }

    // Add focus-visible polyfill styles
    addFocusVisibleStyles();

    // Add reduced motion styles and detection
    addReducedMotionStyles();

    // Check for reduced motion preference
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleReducedMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleReducedMotionChange);

    return () => {
      mediaQuery.removeEventListener('change', handleReducedMotionChange);
    };
  }, [storageKey, enableHighContrast, enableColorBlindSupport]);

  useEffect(() => {
    if (!mounted) return;

    const root = window.document.documentElement;
    root.classList.remove(
      'light',
      'dark',
      'high-contrast-light',
      'high-contrast-dark',
      'colorblind-friendly-light',
      'colorblind-friendly-dark'
    );

    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
      root.classList.add(systemTheme);
      root.setAttribute('data-theme', systemTheme);
    } else {
      root.classList.add(theme);
      root.setAttribute('data-theme', theme);
    }
  }, [theme, mounted]);

  const isHighContrast = theme.includes('high-contrast');
  const isColorBlindFriendly = theme.includes('colorblind-friendly');

  const value = {
    theme,
    setTheme: (theme: Theme) => {
      localStorage.setItem(storageKey, theme);
      setTheme(theme);
    },
    toggleTheme: () => {
      const newTheme = theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(storageKey, newTheme);
      setTheme(newTheme);
    },
    isHighContrast,
    isColorBlindFriendly,
    prefersReducedMotion,
  };

  if (!mounted) {
    return null;
  }

  return <ThemeProviderContext.Provider value={value}>{children}</ThemeProviderContext.Provider>;
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }

  return context;
};

function addColorBlindFriendlyStyles() {
  if (document.getElementById('colorblind-friendly-styles')) return;

  const style = document.createElement('style');
  style.id = 'colorblind-friendly-styles';
  style.textContent = `
    :root {
      /* Color-blind friendly palette */
      --cb-primary: #0173B2;
      --cb-secondary: #DE8F05;
      --cb-success: #029E73;
      --cb-warning: #CC78BC;
      --cb-error: #D55E00;
      --cb-info: #56B4E9;
      --cb-neutral: #999999;
    }
    
    [data-theme="colorblind-friendly-light"] {
      --primary: var(--cb-primary);
      --secondary: var(--cb-secondary);
      --success: var(--cb-success);
      --warning: var(--cb-warning);
      --destructive: var(--cb-error);
      --info: var(--cb-info);
      --muted: var(--cb-neutral);
      
      /* Ensure sufficient contrast */
      --foreground: #000000;
      --background: #ffffff;
      --muted-foreground: #666666;
    }
    
    [data-theme="colorblind-friendly-dark"] {
      --primary: #56B4E9;
      --secondary: #F0E442;
      --success: #009E73;
      --warning: #E69F00;
      --destructive: #D55E00;
      --info: #0173B2;
      --muted: #CCCCCC;
      
      /* Ensure sufficient contrast */
      --foreground: #ffffff;
      --background: #000000;
      --muted-foreground: #AAAAAA;
    }
    
    [data-theme="high-contrast-light"] {
      --primary: #000000;
      --secondary: #000000;
      --success: #000000;
      --warning: #000000;
      --destructive: #000000;
      --info: #000000;
      --foreground: #000000;
      --background: #ffffff;
      --muted-foreground: #000000;
      --border: #000000;
      --input: #ffffff;
      --ring: #000000;
    }
    
    [data-theme="high-contrast-dark"] {
      --primary: #ffffff;
      --secondary: #ffffff;
      --success: #ffffff;
      --warning: #ffffff;
      --destructive: #ffffff;
      --info: #ffffff;
      --foreground: #ffffff;
      --background: #000000;
      --muted-foreground: #ffffff;
      --border: #ffffff;
      --input: #000000;
      --ring: #ffffff;
    }
  `;
  document.head.appendChild(style);
}

function addFocusVisibleStyles() {
  if (document.getElementById('focus-visible-styles')) return;

  const style = document.createElement('style');
  style.id = 'focus-visible-styles';
  style.textContent = `
    /* Focus visible styles for better keyboard navigation */
    .focus-visible:focus-visible,
    [data-focus-visible-added] {
      outline: 2px solid var(--ring, #2563eb);
      outline-offset: 2px;
      border-radius: 4px;
    }
    
    /* Remove default focus styles when focus-visible is supported */
    .focus-visible:focus:not(:focus-visible) {
      outline: none;
    }
    
    /* High contrast focus styles */
    @media (prefers-contrast: high), (-ms-high-contrast: active) {
      .focus-visible:focus-visible,
      [data-focus-visible-added] {
        outline: 3px solid Highlight;
        outline-offset: 2px;
      }
    }
    
    /* Ensure focus is visible on interactive elements */
    button:focus-visible,
    input:focus-visible,
    select:focus-visible,
    textarea:focus-visible,
    a:focus-visible,
    [tabindex]:focus-visible {
      outline: 2px solid var(--ring, #2563eb);
      outline-offset: 2px;
    }
    
    /* Skip link styles */
    .skip-link {
      position: absolute;
      top: -40px;
      left: 6px;
      background: #000;
      color: #fff;
      padding: 8px 12px;
      text-decoration: none;
      z-index: 9999;
      border-radius: 4px;
      font-weight: 500;
      transition: top 0.3s ease;
    }
    
    .skip-link:focus {
      top: 6px;
    }
    
    /* Screen reader only content */
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
    
    /* Show screen reader content when focused */
    .sr-only:focus {
      position: static;
      width: auto;
      height: auto;
      padding: inherit;
      margin: inherit;
      overflow: visible;
      clip: auto;
      white-space: normal;
    }
  `;
  document.head.appendChild(style);
}

function addReducedMotionStyles() {
  if (document.getElementById('reduced-motion-styles')) return;

  const style = document.createElement('style');
  style.id = 'reduced-motion-styles';
  style.textContent = `
    /* Respect reduced motion preferences */
    @media (prefers-reduced-motion: reduce) {
      *,
      *::before,
      *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
      
      /* Keep essential animations for accessibility */
      .loading-spinner,
      .progress-indicator,
      [aria-live] {
        animation-duration: 0.3s !important;
        transition-duration: 0.3s !important;
      }
    }
    
    /* Provide alternative feedback for reduced motion users */
    @media (prefers-reduced-motion: reduce) {
      .animate-pulse {
        animation: none;
        opacity: 0.7;
      }
      
      .animate-spin {
        animation: none;
        border-left-color: transparent;
      }
      
      .animate-bounce {
        animation: none;
        transform: translateY(-2px);
      }
    }
  `;
  document.head.appendChild(style);
}
