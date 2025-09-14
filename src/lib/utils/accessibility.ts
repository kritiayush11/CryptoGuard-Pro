/**
 * Accessibility utilities for WCAG 2.1 AA compliance
 */

// ARIA live region announcer for screen readers
export class ScreenReaderAnnouncer {
  private static instance: ScreenReaderAnnouncer;
  private liveRegion: HTMLElement | null = null;

  private constructor() {
    if (typeof window !== 'undefined') {
      this.createLiveRegion();
    }
  }

  public static getInstance(): ScreenReaderAnnouncer {
    if (!ScreenReaderAnnouncer.instance) {
      ScreenReaderAnnouncer.instance = new ScreenReaderAnnouncer();
    }
    return ScreenReaderAnnouncer.instance;
  }

  private createLiveRegion(): void {
    this.liveRegion = document.createElement('div');
    this.liveRegion.setAttribute('aria-live', 'polite');
    this.liveRegion.setAttribute('aria-atomic', 'true');
    this.liveRegion.setAttribute('class', 'sr-only');
    this.liveRegion.style.position = 'absolute';
    this.liveRegion.style.left = '-10000px';
    this.liveRegion.style.width = '1px';
    this.liveRegion.style.height = '1px';
    this.liveRegion.style.overflow = 'hidden';
    document.body.appendChild(this.liveRegion);
  }

  public announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    if (typeof window === 'undefined' || !this.liveRegion) return;

    this.liveRegion.setAttribute('aria-live', priority);
    this.liveRegion.textContent = message;

    // Clear after announcement to allow repeated messages
    setTimeout(() => {
      if (this.liveRegion) {
        this.liveRegion.textContent = '';
      }
    }, 1000);
  }
}

// Focus management utilities
export class FocusManager {
  private static focusStack: HTMLElement[] = [];

  public static trapFocus(container: HTMLElement): () => void {
    const focusableElements = this.getFocusableElements(container);
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    const handleTabKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    container.addEventListener('keydown', handleTabKey);
    firstElement?.focus();

    return () => {
      container.removeEventListener('keydown', handleTabKey);
    };
  }

  public static saveFocus(): void {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement) {
      this.focusStack.push(activeElement);
    }
  }

  public static restoreFocus(): void {
    const element = this.focusStack.pop();
    if (element && element.focus) {
      element.focus();
    }
  }

  public static getFocusableElements(container: HTMLElement): HTMLElement[] {
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]',
    ].join(', ');

    return Array.from(container.querySelectorAll(focusableSelectors)) as HTMLElement[];
  }

  public static getNextFocusableElement(current: HTMLElement): HTMLElement | null {
    const focusableElements = this.getFocusableElements(document.body);
    const currentIndex = focusableElements.indexOf(current);
    return focusableElements[currentIndex + 1] || focusableElements[0];
  }

  public static getPreviousFocusableElement(current: HTMLElement): HTMLElement | null {
    const focusableElements = this.getFocusableElements(document.body);
    const currentIndex = focusableElements.indexOf(current);
    return focusableElements[currentIndex - 1] || focusableElements[focusableElements.length - 1];
  }
}

// Color contrast utilities
export class ColorContrastUtils {
  public static getContrastRatio(color1: string, color2: string): number {
    const luminance1 = this.getLuminance(color1);
    const luminance2 = this.getLuminance(color2);
    const lighter = Math.max(luminance1, luminance2);
    const darker = Math.min(luminance1, luminance2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  public static meetsWCAGAA(foreground: string, background: string, isLargeText = false): boolean {
    const ratio = this.getContrastRatio(foreground, background);
    return isLargeText ? ratio >= 3 : ratio >= 4.5;
  }

  public static meetsWCAGAAA(foreground: string, background: string, isLargeText = false): boolean {
    const ratio = this.getContrastRatio(foreground, background);
    return isLargeText ? ratio >= 4.5 : ratio >= 7;
  }

  private static getLuminance(color: string): number {
    const rgb = this.hexToRgb(color);
    if (!rgb) return 0;

    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((c) => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  private static hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : null;
  }
}

// Keyboard navigation utilities
export class KeyboardNavigation {
  public static readonly KEYS = {
    ENTER: 'Enter',
    SPACE: ' ',
    ESCAPE: 'Escape',
    TAB: 'Tab',
    ARROW_UP: 'ArrowUp',
    ARROW_DOWN: 'ArrowDown',
    ARROW_LEFT: 'ArrowLeft',
    ARROW_RIGHT: 'ArrowRight',
    HOME: 'Home',
    END: 'End',
    PAGE_UP: 'PageUp',
    PAGE_DOWN: 'PageDown',
  } as const;

  public static handleArrowNavigation(
    event: KeyboardEvent,
    elements: HTMLElement[],
    currentIndex: number,
    options: {
      orientation?: 'horizontal' | 'vertical' | 'both';
      wrap?: boolean;
      onNavigate?: (newIndex: number) => void;
    } = {}
  ): number {
    const { orientation = 'both', wrap = true, onNavigate } = options;
    let newIndex = currentIndex;

    switch (event.key) {
      case this.KEYS.ARROW_UP:
        if (orientation === 'vertical' || orientation === 'both') {
          event.preventDefault();
          newIndex =
            currentIndex > 0 ? currentIndex - 1 : wrap ? elements.length - 1 : currentIndex;
        }
        break;
      case this.KEYS.ARROW_DOWN:
        if (orientation === 'vertical' || orientation === 'both') {
          event.preventDefault();
          newIndex =
            currentIndex < elements.length - 1 ? currentIndex + 1 : wrap ? 0 : currentIndex;
        }
        break;
      case this.KEYS.ARROW_LEFT:
        if (orientation === 'horizontal' || orientation === 'both') {
          event.preventDefault();
          newIndex =
            currentIndex > 0 ? currentIndex - 1 : wrap ? elements.length - 1 : currentIndex;
        }
        break;
      case this.KEYS.ARROW_RIGHT:
        if (orientation === 'horizontal' || orientation === 'both') {
          event.preventDefault();
          newIndex =
            currentIndex < elements.length - 1 ? currentIndex + 1 : wrap ? 0 : currentIndex;
        }
        break;
      case this.KEYS.HOME:
        event.preventDefault();
        newIndex = 0;
        break;
      case this.KEYS.END:
        event.preventDefault();
        newIndex = elements.length - 1;
        break;
    }

    if (newIndex !== currentIndex) {
      elements[newIndex]?.focus();
      onNavigate?.(newIndex);
    }

    return newIndex;
  }
}

// ARIA utilities
export class AriaUtils {
  public static generateId(prefix = 'aria'): string {
    // Use cryptographically secure random number generation
    const randomArray = new Uint32Array(1);
    crypto.getRandomValues(randomArray);
    const secureRandom = randomArray[0] / (0xffffffff + 1);
    return `${prefix}-${secureRandom.toString(36).substr(2, 9)}`;
  }

  public static setAriaExpanded(element: HTMLElement, expanded: boolean): void {
    element.setAttribute('aria-expanded', expanded.toString());
  }

  public static setAriaSelected(element: HTMLElement, selected: boolean): void {
    element.setAttribute('aria-selected', selected.toString());
  }

  public static setAriaChecked(element: HTMLElement, checked: boolean | 'mixed'): void {
    element.setAttribute('aria-checked', checked.toString());
  }

  public static setAriaPressed(element: HTMLElement, pressed: boolean): void {
    element.setAttribute('aria-pressed', pressed.toString());
  }

  public static setAriaHidden(element: HTMLElement, hidden: boolean): void {
    if (hidden) {
      element.setAttribute('aria-hidden', 'true');
    } else {
      element.removeAttribute('aria-hidden');
    }
  }

  public static setAriaLabel(element: HTMLElement, label: string): void {
    element.setAttribute('aria-label', label);
  }

  public static setAriaLabelledBy(element: HTMLElement, labelledBy: string): void {
    element.setAttribute('aria-labelledby', labelledBy);
  }

  public static setAriaDescribedBy(element: HTMLElement, describedBy: string): void {
    element.setAttribute('aria-describedby', describedBy);
  }
}

// Skip navigation utilities
export class SkipNavigation {
  public static createSkipLink(targetId: string, text: string): HTMLElement {
    const skipLink = document.createElement('a');
    skipLink.href = `#${targetId}`;
    skipLink.textContent = text;
    skipLink.className = 'skip-link';
    skipLink.style.cssText = `
      position: absolute;
      top: -40px;
      left: 6px;
      background: #000;
      color: #fff;
      padding: 8px;
      text-decoration: none;
      z-index: 9999;
      border-radius: 4px;
      transition: top 0.3s;
    `;

    skipLink.addEventListener('focus', () => {
      skipLink.style.top = '6px';
    });

    skipLink.addEventListener('blur', () => {
      skipLink.style.top = '-40px';
    });

    return skipLink;
  }

  public static addSkipLinks(): void {
    if (typeof window === 'undefined') return;

    const skipLinks = [
      { targetId: 'main-content', text: 'Skip to main content' },
      { targetId: 'main-navigation', text: 'Skip to navigation' },
      { targetId: 'search', text: 'Skip to search' },
    ];

    const container = document.createElement('div');
    container.className = 'skip-navigation';
    container.setAttribute('aria-label', 'Skip navigation links');

    skipLinks.forEach(({ targetId, text }) => {
      const target = document.getElementById(targetId);
      if (target) {
        const skipLink = this.createSkipLink(targetId, text);
        container.appendChild(skipLink);
      }
    });

    if (container.children.length > 0) {
      document.body.insertBefore(container, document.body.firstChild);
    }
  }
}

// Reduced motion utilities
export class ReducedMotionUtils {
  public static prefersReducedMotion(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  public static respectReducedMotion(element: HTMLElement, animationClass: string): void {
    if (!this.prefersReducedMotion()) {
      element.classList.add(animationClass);
    }
  }
}

// High contrast mode detection
export class HighContrastUtils {
  public static isHighContrastMode(): boolean {
    if (typeof window === 'undefined') return false;

    // Check for Windows High Contrast mode
    const isWindowsHighContrast =
      window.matchMedia('(prefers-contrast: high)').matches ||
      window.matchMedia('(-ms-high-contrast: active)').matches;

    return isWindowsHighContrast;
  }

  public static addHighContrastStyles(): void {
    if (!this.isHighContrastMode()) return;

    const style = document.createElement('style');
    style.textContent = `
      .high-contrast {
        border: 2px solid !important;
        background: Window !important;
        color: WindowText !important;
      }
      
      .high-contrast:focus {
        outline: 3px solid Highlight !important;
        outline-offset: 2px !important;
      }
      
      .high-contrast button {
        border: 2px solid ButtonText !important;
        background: ButtonFace !important;
        color: ButtonText !important;
      }
      
      .high-contrast button:hover,
      .high-contrast button:focus {
        background: Highlight !important;
        color: HighlightText !important;
      }
    `;

    document.head.appendChild(style);
    document.body.classList.add('high-contrast-mode');
  }
}
