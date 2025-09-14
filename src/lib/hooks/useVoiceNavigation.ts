import { useEffect, useState, useCallback, useRef } from 'react';
import { useScreenReader } from './useAccessibility';

interface VoiceCommand {
  command: string;
  aliases?: string[];
  action: () => void;
  description: string;
  category?: string;
}

interface VoiceNavigationOptions {
  enabled?: boolean;
  language?: string;
  continuous?: boolean;
  interimResults?: boolean;
}

interface VoiceNavigationState {
  isListening: boolean;
  isSupported: boolean;
  lastCommand: string;
  confidence: number;
  error: string | null;
}

/**
 * Hook for voice navigation and commands
 */
export function useVoiceNavigation(commands: VoiceCommand[], options: VoiceNavigationOptions = {}) {
  const {
    enabled = false,
    language = 'en-US',
    continuous = true,
    interimResults = false,
  } = options;

  const [state, setState] = useState<VoiceNavigationState>({
    isListening: false,
    isSupported: typeof window !== 'undefined' && 'webkitSpeechRecognition' in window,
    lastCommand: '',
    confidence: 0,
    error: null,
  });

  const recognitionRef = useRef<any>(null);
  const commandsRef = useRef<VoiceCommand[]>(commands);
  const { announce } = useScreenReader();

  // Update commands ref when commands change
  useEffect(() => {
    commandsRef.current = commands;
  }, [commands]);

  // Initialize speech recognition
  useEffect(() => {
    if (!state.isSupported || typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = continuous;
    recognition.interimResults = interimResults;
    recognition.lang = language;

    recognition.onstart = () => {
      setState((prev) => ({ ...prev, isListening: true, error: null }));
      announce('Voice navigation started. Say a command.', 'polite');
    };

    recognition.onend = () => {
      setState((prev) => ({ ...prev, isListening: false }));
    };

    recognition.onerror = (event: any) => {
      setState((prev) => ({
        ...prev,
        isListening: false,
        error: event.error,
      }));
      announce(`Voice navigation error: ${event.error}`, 'assertive');
    };

    recognition.onresult = (event: any) => {
      const result = event.results[event.results.length - 1];
      const transcript = result[0].transcript.toLowerCase().trim();
      const confidence = result[0].confidence;

      setState((prev) => ({
        ...prev,
        lastCommand: transcript,
        confidence,
      }));

      if (result.isFinal) {
        handleVoiceCommand(transcript, confidence);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [language, continuous, interimResults, announce, state.isSupported]);

  const handleVoiceCommand = useCallback(
    (transcript: string, confidence: number) => {
      // Require minimum confidence level
      if (confidence < 0.7) {
        announce('Command not recognized clearly. Please try again.', 'polite');
        return;
      }

      // Find matching command
      const matchingCommand = commandsRef.current.find((cmd) => {
        const commandText = cmd.command.toLowerCase();
        const aliases = cmd.aliases?.map((alias) => alias.toLowerCase()) || [];

        return (
          transcript.includes(commandText) || aliases.some((alias) => transcript.includes(alias))
        );
      });

      if (matchingCommand) {
        announce(`Executing: ${matchingCommand.description}`, 'polite');
        try {
          matchingCommand.action();
        } catch (error) {
          announce('Failed to execute command', 'assertive');
          console.error('Voice command execution error:', error);
        }
      } else {
        announce('Command not recognized. Say "help" for available commands.', 'polite');
      }
    },
    [announce]
  );

  const startListening = useCallback(() => {
    if (!state.isSupported || !recognitionRef.current || !enabled) return;

    try {
      recognitionRef.current.start();
    } catch (error) {
      console.error('Failed to start voice recognition:', error);
      setState((prev) => ({ ...prev, error: 'Failed to start voice recognition' }));
    }
  }, [state.isSupported, enabled]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (state.isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [state.isListening, startListening, stopListening]);

  return {
    ...state,
    startListening,
    stopListening,
    toggleListening,
  };
}

/**
 * Default voice commands for the application
 */
export const DEFAULT_VOICE_COMMANDS: VoiceCommand[] = [
  // Navigation commands
  {
    command: 'go home',
    aliases: ['home', 'go to home'],
    action: () => (window.location.href = '/'),
    description: 'Navigate to home page',
    category: 'Navigation',
  },
  {
    command: 'go to dashboard',
    aliases: ['dashboard', 'show dashboard'],
    action: () => (window.location.href = '/dashboard'),
    description: 'Navigate to dashboard',
    category: 'Navigation',
  },
  {
    command: 'go to encryption',
    aliases: ['encryption', 'encrypt', 'playground'],
    action: () => (window.location.href = '/encryption/playground'),
    description: 'Navigate to encryption playground',
    category: 'Navigation',
  },
  {
    command: 'go to keys',
    aliases: ['keys', 'key management'],
    action: () => (window.location.href = '/keys'),
    description: 'Navigate to key management',
    category: 'Navigation',
  },
  {
    command: 'go to network',
    aliases: ['network', 'network security'],
    action: () => (window.location.href = '/network'),
    description: 'Navigate to network security',
    category: 'Navigation',
  },
  {
    command: 'go to tutorials',
    aliases: ['tutorials', 'education', 'learn'],
    action: () => (window.location.href = '/education/tutorials'),
    description: 'Navigate to tutorials',
    category: 'Navigation',
  },

  // Accessibility commands
  {
    command: 'show help',
    aliases: ['help', 'keyboard shortcuts'],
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
    command: 'close dialog',
    aliases: ['close', 'cancel', 'escape'],
    action: () => {
      const modals = document.querySelectorAll('[role="dialog"][open], dialog[open]');
      modals.forEach((modal) => {
        if (modal instanceof HTMLDialogElement) {
          modal.close();
        } else {
          (modal as HTMLElement).style.display = 'none';
        }
      });
    },
    description: 'Close open dialog or modal',
    category: 'Accessibility',
  },
  {
    command: 'focus search',
    aliases: ['search', 'find'],
    action: () => {
      const searchInput = document.querySelector(
        '[role="search"] input, input[type="search"]'
      ) as HTMLInputElement;
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    },
    description: 'Focus on search input',
    category: 'Accessibility',
  },

  // Theme and display commands
  {
    command: 'toggle theme',
    aliases: ['dark mode', 'light mode', 'switch theme'],
    action: () => {
      const themeToggle = document.querySelector('[data-theme-toggle]') as HTMLButtonElement;
      if (themeToggle) {
        themeToggle.click();
      }
    },
    description: 'Toggle between dark and light theme',
    category: 'Display',
  },
  {
    command: 'increase font size',
    aliases: ['bigger text', 'larger font'],
    action: () => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'increase' } });
      document.dispatchEvent(event);
    },
    description: 'Increase font size',
    category: 'Display',
  },
  {
    command: 'decrease font size',
    aliases: ['smaller text', 'smaller font'],
    action: () => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'decrease' } });
      document.dispatchEvent(event);
    },
    description: 'Decrease font size',
    category: 'Display',
  },
  {
    command: 'reset font size',
    aliases: ['normal font', 'default font'],
    action: () => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'reset' } });
      document.dispatchEvent(event);
    },
    description: 'Reset font size to normal',
    category: 'Display',
  },

  // Page actions
  {
    command: 'scroll to top',
    aliases: ['go to top', 'top of page'],
    action: () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    description: 'Scroll to top of page',
    category: 'Navigation',
  },
  {
    command: 'scroll to bottom',
    aliases: ['go to bottom', 'bottom of page'],
    action: () => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    },
    description: 'Scroll to bottom of page',
    category: 'Navigation',
  },
];

export default useVoiceNavigation;
