import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ScreenReaderAnnouncer,
  FocusManager,
  AriaUtils,
  ReducedMotionUtils,
  HighContrastUtils,
} from '@/lib/utils/accessibility';

// Hook for screen reader announcements
export function useScreenReader() {
  const announcer = useRef<ScreenReaderAnnouncer>();

  useEffect(() => {
    announcer.current = ScreenReaderAnnouncer.getInstance();
  }, []);

  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    announcer.current?.announce(message, priority);
  }, []);

  return { announce };
}

// Hook for focus management
export function useFocusManagement() {
  const saveFocus = useCallback(() => {
    FocusManager.saveFocus();
  }, []);

  const restoreFocus = useCallback(() => {
    FocusManager.restoreFocus();
  }, []);

  const trapFocus = useCallback((container: HTMLElement) => {
    return FocusManager.trapFocus(container);
  }, []);

  return { saveFocus, restoreFocus, trapFocus };
}

// Hook for ARIA attributes management
export function useAriaAttributes() {
  const generateId = useCallback((prefix?: string) => {
    return AriaUtils.generateId(prefix);
  }, []);

  const setExpanded = useCallback((element: HTMLElement, expanded: boolean) => {
    AriaUtils.setAriaExpanded(element, expanded);
  }, []);

  const setSelected = useCallback((element: HTMLElement, selected: boolean) => {
    AriaUtils.setAriaSelected(element, selected);
  }, []);

  const setChecked = useCallback((element: HTMLElement, checked: boolean | 'mixed') => {
    AriaUtils.setAriaChecked(element, checked);
  }, []);

  const setPressed = useCallback((element: HTMLElement, pressed: boolean) => {
    AriaUtils.setAriaPressed(element, pressed);
  }, []);

  const setHidden = useCallback((element: HTMLElement, hidden: boolean) => {
    AriaUtils.setAriaHidden(element, hidden);
  }, []);

  const setLabel = useCallback((element: HTMLElement, label: string) => {
    AriaUtils.setAriaLabel(element, label);
  }, []);

  const setLabelledBy = useCallback((element: HTMLElement, labelledBy: string) => {
    AriaUtils.setAriaLabelledBy(element, labelledBy);
  }, []);

  const setDescribedBy = useCallback((element: HTMLElement, describedBy: string) => {
    AriaUtils.setAriaDescribedBy(element, describedBy);
  }, []);

  return {
    generateId,
    setExpanded,
    setSelected,
    setChecked,
    setPressed,
    setHidden,
    setLabel,
    setLabelledBy,
    setDescribedBy,
  };
}

// Hook for keyboard navigation
export function useKeyboardNavigation<T extends HTMLElement>(
  elements: T[],
  options: {
    orientation?: 'horizontal' | 'vertical' | 'both';
    wrap?: boolean;
    initialIndex?: number;
  } = {}
) {
  const [currentIndex, setCurrentIndex] = useState(options.initialIndex || 0);
  const { orientation = 'both', wrap = true } = options;

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const newIndex = KeyboardNavigation.handleArrowNavigation(event, elements, currentIndex, {
        orientation,
        wrap,
        onNavigate: setCurrentIndex,
      });
      return newIndex;
    },
    [elements, currentIndex, orientation, wrap]
  );

  const focusIndex = useCallback(
    (index: number) => {
      if (index >= 0 && index < elements.length) {
        elements[index]?.focus();
        setCurrentIndex(index);
      }
    },
    [elements]
  );

  return {
    currentIndex,
    setCurrentIndex,
    handleKeyDown,
    focusIndex,
  };
}

// Hook for reduced motion preferences
export function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const respectReducedMotion = useCallback((element: HTMLElement, animationClass: string) => {
    ReducedMotionUtils.respectReducedMotion(element, animationClass);
  }, []);

  return { prefersReducedMotion, respectReducedMotion };
}

// Hook for high contrast mode
export function useHighContrast() {
  const [isHighContrast, setIsHighContrast] = useState(false);

  useEffect(() => {
    const checkHighContrast = () => {
      setIsHighContrast(HighContrastUtils.isHighContrastMode());
    };

    checkHighContrast();

    // Check for changes in contrast preference
    const mediaQuery = window.matchMedia('(prefers-contrast: high)');
    const msMediaQuery = window.matchMedia('(-ms-high-contrast: active)');

    const handleChange = () => checkHighContrast();

    mediaQuery.addEventListener('change', handleChange);
    msMediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      msMediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    if (isHighContrast) {
      HighContrastUtils.addHighContrastStyles();
    }
  }, [isHighContrast]);

  return { isHighContrast };
}

// Hook for managing focus visible state
export function useFocusVisible() {
  const [isFocusVisible, setIsFocusVisible] = useState(false);
  const [isKeyboardUser, setIsKeyboardUser] = useState(false);

  useEffect(() => {
    let hadKeyboardEvent = false;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key === 'Shift') {
        hadKeyboardEvent = true;
        setIsKeyboardUser(true);
      }
    };

    const handleMouseDown = () => {
      hadKeyboardEvent = false;
      setIsKeyboardUser(false);
    };

    const handleFocus = () => {
      if (hadKeyboardEvent) {
        setIsFocusVisible(true);
      }
    };

    const handleBlur = () => {
      setIsFocusVisible(false);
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

  return { isFocusVisible, isKeyboardUser };
}

// Hook for managing live regions
export function useLiveRegion() {
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'polite' | 'assertive'>('polite');
  const { announce } = useScreenReader();

  const announceMessage = useCallback(
    (newMessage: string, newPriority: 'polite' | 'assertive' = 'polite') => {
      setMessage(newMessage);
      setPriority(newPriority);
      announce(newMessage, newPriority);
    },
    [announce]
  );

  return {
    message,
    priority,
    announceMessage,
  };
}

// Import KeyboardNavigation from accessibility utils
import { KeyboardNavigation } from '@/lib/utils/accessibility';
