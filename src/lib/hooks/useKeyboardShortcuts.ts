import { useEffect, useCallback, useRef } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  metaKey?: boolean;
  action: () => void;
  description: string;
  category?: string;
  preventDefault?: boolean;
}

export interface KeyboardShortcutOptions {
  enabled?: boolean;
  preventDefault?: boolean;
  stopPropagation?: boolean;
}

/**
 * Hook for managing keyboard shortcuts with accessibility support
 */
export function useKeyboardShortcuts(
  shortcuts: KeyboardShortcut[],
  options: KeyboardShortcutOptions = {}
) {
  const { enabled = true, preventDefault = true, stopPropagation = false } = options;
  const shortcutsRef = useRef<KeyboardShortcut[]>(shortcuts);
  const enabledRef = useRef(enabled);

  // Update refs when props change
  useEffect(() => {
    shortcutsRef.current = shortcuts;
    enabledRef.current = enabled;
  }, [shortcuts, enabled]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabledRef.current) return;

      // Don't trigger shortcuts when user is typing in form elements
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.contentEditable === 'true'
      ) {
        return;
      }

      const matchingShortcut = shortcutsRef.current.find((shortcut) => {
        return (
          shortcut.key.toLowerCase() === event.key.toLowerCase() &&
          !!shortcut.ctrlKey === event.ctrlKey &&
          !!shortcut.altKey === event.altKey &&
          !!shortcut.shiftKey === event.shiftKey &&
          !!shortcut.metaKey === event.metaKey
        );
      });

      if (matchingShortcut) {
        if (preventDefault || matchingShortcut.preventDefault) {
          event.preventDefault();
        }
        if (stopPropagation) {
          event.stopPropagation();
        }
        matchingShortcut.action();
      }
    },
    [preventDefault, stopPropagation]
  );

  useEffect(() => {
    if (enabled) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [enabled, handleKeyDown]);

  return {
    shortcuts: shortcutsRef.current,
    enabled: enabledRef.current,
  };
}

/**
 * Hook for displaying keyboard shortcuts help
 */
export function useKeyboardShortcutsHelp() {
  const formatShortcut = useCallback((shortcut: KeyboardShortcut): string => {
    const parts: string[] = [];

    if (shortcut.ctrlKey) parts.push('Ctrl');
    if (shortcut.altKey) parts.push('Alt');
    if (shortcut.shiftKey) parts.push('Shift');
    if (shortcut.metaKey) parts.push('Cmd');

    parts.push(shortcut.key.toUpperCase());

    return parts.join(' + ');
  }, []);

  const groupShortcutsByCategory = useCallback((shortcuts: KeyboardShortcut[]) => {
    return shortcuts.reduce(
      (groups, shortcut) => {
        const category = shortcut.category || 'General';
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(shortcut);
        return groups;
      },
      {} as Record<string, KeyboardShortcut[]>
    );
  }, []);

  return {
    formatShortcut,
    groupShortcutsByCategory,
  };
}

/**
 * Default keyboard shortcuts for the application
 */
export const DEFAULT_SHORTCUTS: KeyboardShortcut[] = [
  // Navigation shortcuts
  {
    key: 'h',
    altKey: true,
    action: () => (window.location.href = '/'),
    description: 'Go to home page',
    category: 'Navigation',
  },
  {
    key: 'd',
    altKey: true,
    action: () => (window.location.href = '/dashboard'),
    description: 'Go to dashboard',
    category: 'Navigation',
  },
  {
    key: 'e',
    altKey: true,
    action: () => (window.location.href = '/encryption/playground'),
    description: 'Go to encryption playground',
    category: 'Navigation',
  },
  {
    key: 'k',
    altKey: true,
    action: () => (window.location.href = '/keys'),
    description: 'Go to key management',
    category: 'Navigation',
  },
  {
    key: 'n',
    altKey: true,
    action: () => (window.location.href = '/network'),
    description: 'Go to network security',
    category: 'Navigation',
  },
  {
    key: 't',
    altKey: true,
    action: () => (window.location.href = '/education/tutorials'),
    description: 'Go to tutorials',
    category: 'Navigation',
  },

  // Accessibility shortcuts
  {
    key: '?',
    shiftKey: true,
    action: () => {
      const helpDialog = document.getElementById('keyboard-shortcuts-help');
      if (helpDialog) {
        (helpDialog as any).showModal?.();
      }
    },
    description: 'Show keyboard shortcuts help',
    category: 'Accessibility',
  },
  {
    key: 'Escape',
    action: () => {
      // Close any open modals or dialogs
      const modals = document.querySelectorAll('[role="dialog"][open], dialog[open]');
      modals.forEach((modal) => {
        if (modal instanceof HTMLDialogElement) {
          modal.close();
        } else {
          (modal as HTMLElement).style.display = 'none';
        }
      });
    },
    description: 'Close modal or dialog',
    category: 'Accessibility',
  },
  {
    key: 'f',
    ctrlKey: true,
    action: () => {
      const searchInput = document.querySelector(
        '[role="search"] input, input[type="search"]'
      ) as HTMLInputElement;
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    },
    description: 'Focus search input',
    category: 'Accessibility',
  },

  // Theme and display shortcuts
  {
    key: 't',
    ctrlKey: true,
    shiftKey: true,
    action: () => {
      // Toggle theme
      const themeToggle = document.querySelector('[data-theme-toggle]') as HTMLButtonElement;
      if (themeToggle) {
        themeToggle.click();
      }
    },
    description: 'Toggle dark/light theme',
    category: 'Display',
  },
  {
    key: '=',
    ctrlKey: true,
    action: () => {
      // Increase font size
      const event = new CustomEvent('font-size-change', { detail: { direction: 'increase' } });
      document.dispatchEvent(event);
    },
    description: 'Increase font size',
    category: 'Display',
  },
  {
    key: '-',
    ctrlKey: true,
    action: () => {
      // Decrease font size
      const event = new CustomEvent('font-size-change', { detail: { direction: 'decrease' } });
      document.dispatchEvent(event);
    },
    description: 'Decrease font size',
    category: 'Display',
  },
  {
    key: '0',
    ctrlKey: true,
    action: () => {
      // Reset font size
      const event = new CustomEvent('font-size-change', { detail: { direction: 'reset' } });
      document.dispatchEvent(event);
    },
    description: 'Reset font size',
    category: 'Display',
  },
];
