'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useKeyboardShortcuts, DEFAULT_SHORTCUTS } from '@/lib/hooks/useKeyboardShortcuts';
import { useFontScaling } from '@/lib/hooks/useFontScaling';
import { useVoiceNavigation, DEFAULT_VOICE_COMMANDS } from '@/lib/hooks/useVoiceNavigation';
import { KeyboardShortcutsHelp } from '@/components/ui/keyboard-shortcuts-help';

interface AccessibilityContextType {
  keyboardShortcutsEnabled: boolean;
  voiceNavigationEnabled: boolean;
  showKeyboardHelp: boolean;
  setShowKeyboardHelp: (show: boolean) => void;
  toggleKeyboardShortcuts: () => void;
  toggleVoiceNavigation: () => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | undefined>(undefined);

export function useAccessibilityContext() {
  const context = useContext(AccessibilityContext);
  if (context === undefined) {
    throw new Error('useAccessibilityContext must be used within an AccessibilityProvider');
  }
  return context;
}

interface AccessibilityProviderProps {
  children: React.ReactNode;
}

export function AccessibilityProvider({ children }: AccessibilityProviderProps) {
  const [keyboardShortcutsEnabled, setKeyboardShortcutsEnabled] = useState(true);
  const [voiceNavigationEnabled, setVoiceNavigationEnabled] = useState(false);
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);

  // Initialize font scaling
  useFontScaling();

  // Set up keyboard shortcuts with help dialog integration
  const shortcutsWithHelp = [
    ...DEFAULT_SHORTCUTS,
    {
      key: '?',
      shiftKey: true,
      action: () => setShowKeyboardHelp(true),
      description: 'Show keyboard shortcuts help',
      category: 'Accessibility',
    },
  ];

  useKeyboardShortcuts(shortcutsWithHelp, { enabled: keyboardShortcutsEnabled });

  // Set up voice navigation
  useVoiceNavigation(DEFAULT_VOICE_COMMANDS, { enabled: voiceNavigationEnabled });

  // Add CSS custom properties for font scaling
  useEffect(() => {
    // Add CSS for skip links
    const skipLinkStyles = `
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
        transition: top 0.3s ease;
        font-size: 14px;
        font-weight: 500;
      }
      
      .skip-link:focus {
        top: 6px;
        outline: 2px solid #fff;
        outline-offset: 2px;
      }
      
      .skip-navigation {
        position: relative;
        z-index: 10000;
      }
      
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
      
      /* Font scaling CSS variables */
      :root {
        --font-scale: 1;
      }
      
      [data-font-size="xs"] {
        --font-scale: 0.75;
      }
      
      [data-font-size="sm"] {
        --font-scale: 0.875;
      }
      
      [data-font-size="base"] {
        --font-scale: 1;
      }
      
      [data-font-size="lg"] {
        --font-scale: 1.125;
      }
      
      [data-font-size="xl"] {
        --font-scale: 1.25;
      }
      
      [data-font-size="xxl"] {
        --font-scale: 1.5;
      }
      
      /* Apply font scaling to text elements */
      body {
        font-size: calc(1rem * var(--font-scale));
      }
      
      h1 { font-size: calc(2.25rem * var(--font-scale)); }
      h2 { font-size: calc(1.875rem * var(--font-scale)); }
      h3 { font-size: calc(1.5rem * var(--font-scale)); }
      h4 { font-size: calc(1.25rem * var(--font-scale)); }
      h5 { font-size: calc(1.125rem * var(--font-scale)); }
      h6 { font-size: calc(1rem * var(--font-scale)); }
      
      .text-xs { font-size: calc(0.75rem * var(--font-scale)); }
      .text-sm { font-size: calc(0.875rem * var(--font-scale)); }
      .text-base { font-size: calc(1rem * var(--font-scale)); }
      .text-lg { font-size: calc(1.125rem * var(--font-scale)); }
      .text-xl { font-size: calc(1.25rem * var(--font-scale)); }
      .text-2xl { font-size: calc(1.5rem * var(--font-scale)); }
      .text-3xl { font-size: calc(1.875rem * var(--font-scale)); }
      .text-4xl { font-size: calc(2.25rem * var(--font-scale)); }
      
      /* High contrast mode support */
      @media (prefers-contrast: high) {
        .high-contrast-border {
          border: 2px solid !important;
        }
        
        .high-contrast-focus:focus {
          outline: 3px solid Highlight !important;
          outline-offset: 2px !important;
        }
      }
      
      /* Reduced motion support */
      @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
          scroll-behavior: auto !important;
        }
      }
      
      /* Focus visible styles */
      .focus-visible:focus-visible {
        outline: 2px solid #2563eb;
        outline-offset: 2px;
        border-radius: 4px;
      }
      
      /* Ensure minimum touch target size on mobile */
      @media (max-width: 768px) {
        button,
        [role="button"],
        input[type="button"],
        input[type="submit"],
        input[type="reset"],
        a {
          min-height: 44px;
          min-width: 44px;
        }
      }
    `;

    const styleElement = document.createElement('style');
    styleElement.textContent = skipLinkStyles;
    document.head.appendChild(styleElement);

    return () => {
      document.head.removeChild(styleElement);
    };
  }, []);

  // Add focus-visible polyfill behavior
  useEffect(() => {
    let hadKeyboardEvent = false;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' || e.key === 'Shift') {
        hadKeyboardEvent = true;
      }
    };

    const handleMouseDown = () => {
      hadKeyboardEvent = false;
    };

    const handleFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (hadKeyboardEvent && target) {
        target.classList.add('focus-visible');
      }
    };

    const handleBlur = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (target) {
        target.classList.remove('focus-visible');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('focusin', handleFocus);
    document.addEventListener('focusout', handleBlur);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('focusin', handleFocus);
      document.removeEventListener('focusout', handleBlur);
    };
  }, []);

  const toggleKeyboardShortcuts = () => {
    setKeyboardShortcutsEnabled(!keyboardShortcutsEnabled);
  };

  const toggleVoiceNavigation = () => {
    setVoiceNavigationEnabled(!voiceNavigationEnabled);
  };

  const contextValue: AccessibilityContextType = {
    keyboardShortcutsEnabled,
    voiceNavigationEnabled,
    showKeyboardHelp,
    setShowKeyboardHelp,
    toggleKeyboardShortcuts,
    toggleVoiceNavigation,
  };

  return (
    <AccessibilityContext.Provider value={contextValue}>
      {children}

      {/* Global Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp
        shortcuts={shortcutsWithHelp}
        isOpen={showKeyboardHelp}
        onClose={() => setShowKeyboardHelp(false)}
      />
    </AccessibilityContext.Provider>
  );
}

export default AccessibilityProvider;
