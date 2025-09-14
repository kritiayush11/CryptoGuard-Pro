import { renderHook, act } from '@testing-library/react';
import { useFontScaling } from '../useFontScaling';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('useFontScaling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);

    // Mock document.documentElement
    Object.defineProperty(document.documentElement, 'style', {
      value: {
        setProperty: jest.fn(),
      },
      writable: true,
    });

    Object.defineProperty(document.documentElement, 'setAttribute', {
      value: jest.fn(),
      writable: true,
    });
  });

  it('should initialize with base font size by default', () => {
    const { result } = renderHook(() => useFontScaling());

    expect(result.current.fontSize).toBe('base');
    expect(result.current.scale).toBe(1);
  });

  it('should load saved font size from localStorage', () => {
    localStorageMock.getItem.mockReturnValue('lg');

    const { result } = renderHook(() => useFontScaling());

    // Wait for useEffect to run
    act(() => {
      // Trigger re-render after localStorage load
    });

    expect(result.current.fontSize).toBe('lg');
    expect(result.current.scale).toBe(1.125);
  });

  it('should increase font size when possible', () => {
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      result.current.increaseFontSize();
    });

    expect(result.current.fontSize).toBe('lg');
    expect(result.current.scale).toBe(1.125);
  });

  it('should decrease font size when possible', () => {
    localStorageMock.getItem.mockReturnValue('lg');
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      result.current.decreaseFontSize();
    });

    expect(result.current.fontSize).toBe('base');
    expect(result.current.scale).toBe(1);
  });

  it('should not increase beyond maximum size', () => {
    localStorageMock.getItem.mockReturnValue('xxl');
    const { result } = renderHook(() => useFontScaling());

    expect(result.current.canIncrease).toBe(false);

    act(() => {
      result.current.increaseFontSize();
    });

    expect(result.current.fontSize).toBe('xxl');
  });

  it('should not decrease below minimum size', () => {
    localStorageMock.getItem.mockReturnValue('xs');
    const { result } = renderHook(() => useFontScaling());

    expect(result.current.canDecrease).toBe(false);

    act(() => {
      result.current.decreaseFontSize();
    });

    expect(result.current.fontSize).toBe('xs');
  });

  it('should reset to base font size', () => {
    localStorageMock.getItem.mockReturnValue('xl');
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      result.current.resetFontSize();
    });

    expect(result.current.fontSize).toBe('base');
    expect(result.current.scale).toBe(1);
  });

  it('should set font size by name', () => {
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      result.current.setFontSize('xl');
    });

    expect(result.current.fontSize).toBe('xl');
    expect(result.current.scale).toBe(1.25);
  });

  it('should provide correct font size labels', () => {
    const { result } = renderHook(() => useFontScaling());

    expect(result.current.getFontSizeLabel('xs')).toBe('Extra Small');
    expect(result.current.getFontSizeLabel('sm')).toBe('Small');
    expect(result.current.getFontSizeLabel('base')).toBe('Normal');
    expect(result.current.getFontSizeLabel('lg')).toBe('Large');
    expect(result.current.getFontSizeLabel('xl')).toBe('Extra Large');
    expect(result.current.getFontSizeLabel('xxl')).toBe('Extra Extra Large');
  });

  it('should save font size to localStorage', () => {
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      result.current.setFontSize('lg');
    });

    expect(localStorageMock.setItem).toHaveBeenCalledWith('cryptoguard-font-size', 'lg');
  });

  it('should handle localStorage errors gracefully', () => {
    localStorageMock.getItem.mockImplementation(() => {
      throw new Error('localStorage error');
    });

    const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

    const { result } = renderHook(() => useFontScaling());

    expect(result.current.fontSize).toBe('base');
    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to load font size preference:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  it('should respond to custom font size change events', () => {
    const { result } = renderHook(() => useFontScaling());

    act(() => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'increase' } });
      document.dispatchEvent(event);
    });

    expect(result.current.fontSize).toBe('lg');

    act(() => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'decrease' } });
      document.dispatchEvent(event);
    });

    expect(result.current.fontSize).toBe('base');

    act(() => {
      result.current.setFontSize('xl');
    });

    act(() => {
      const event = new CustomEvent('font-size-change', { detail: { direction: 'reset' } });
      document.dispatchEvent(event);
    });

    expect(result.current.fontSize).toBe('base');
  });
});
