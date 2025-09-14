import { renderHook, act } from '@testing-library/react';
import { useKeyboardShortcuts } from '../useKeyboardShortcuts';

// Mock keyboard event
const createKeyboardEvent = (key: string, options: Partial<KeyboardEvent> = {}) => {
  return new KeyboardEvent('keydown', {
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...options,
  });
};

describe('useKeyboardShortcuts', () => {
  let mockAction: jest.Mock;

  beforeEach(() => {
    mockAction = jest.fn();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should execute shortcut action when matching key combination is pressed', () => {
    const shortcuts = [
      {
        key: 'h',
        altKey: true,
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    const event = createKeyboardEvent('h', { altKey: true });
    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).toHaveBeenCalledTimes(1);
  });

  it('should not execute action when shortcut is disabled', () => {
    const shortcuts = [
      {
        key: 'h',
        altKey: true,
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts, { enabled: false }));

    const event = createKeyboardEvent('h', { altKey: true });
    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).not.toHaveBeenCalled();
  });

  it('should not execute action when typing in form elements', () => {
    const shortcuts = [
      {
        key: 'h',
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    // Create input element and focus it
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    const event = createKeyboardEvent('h');
    Object.defineProperty(event, 'target', { value: input });

    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).not.toHaveBeenCalled();

    document.body.removeChild(input);
  });

  it('should match shortcuts with multiple modifier keys', () => {
    const shortcuts = [
      {
        key: 't',
        ctrlKey: true,
        shiftKey: true,
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    const event = createKeyboardEvent('t', { ctrlKey: true, shiftKey: true });
    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).toHaveBeenCalledTimes(1);
  });

  it('should not match shortcuts with incorrect modifier keys', () => {
    const shortcuts = [
      {
        key: 't',
        ctrlKey: true,
        shiftKey: true,
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    // Missing shiftKey
    const event = createKeyboardEvent('t', { ctrlKey: true });
    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).not.toHaveBeenCalled();
  });

  it('should prevent default when preventDefault is true', () => {
    const shortcuts = [
      {
        key: 'h',
        action: mockAction,
        description: 'Test shortcut',
        preventDefault: true,
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    const event = createKeyboardEvent('h');
    const preventDefaultSpy = jest.spyOn(event, 'preventDefault');

    act(() => {
      document.dispatchEvent(event);
    });

    expect(preventDefaultSpy).toHaveBeenCalled();
    expect(mockAction).toHaveBeenCalled();
  });

  it('should handle case-insensitive key matching', () => {
    const shortcuts = [
      {
        key: 'H',
        action: mockAction,
        description: 'Test shortcut',
      },
    ];

    renderHook(() => useKeyboardShortcuts(shortcuts));

    const event = createKeyboardEvent('h');
    act(() => {
      document.dispatchEvent(event);
    });

    expect(mockAction).toHaveBeenCalledTimes(1);
  });
});
