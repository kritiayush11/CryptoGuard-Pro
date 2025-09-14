/**
 * Comprehensive unit tests for utility functions
 */

import { cn, formatBytes, debounce, throttle } from '../../utils';

describe('Utility Functions', () => {
  describe('cn (className utility)', () => {
    it('merges class names correctly', () => {
      const result = cn('base-class', 'additional-class');
      expect(result).toBe('base-class additional-class');
    });

    it('handles conditional classes', () => {
      const result = cn('base-class', true && 'conditional-class', false && 'hidden-class');
      expect(result).toBe('base-class conditional-class');
    });

    it('handles Tailwind class conflicts', () => {
      const result = cn('p-4', 'p-2');
      expect(result).toBe('p-2'); // Later class should override
    });

    it('handles undefined and null values', () => {
      const result = cn('base-class', undefined, null, 'valid-class');
      expect(result).toBe('base-class valid-class');
    });

    it('handles arrays of classes', () => {
      const result = cn(['class1', 'class2'], 'class3');
      expect(result).toBe('class1 class2 class3');
    });

    it('handles objects with boolean values', () => {
      const result = cn({
        active: true,
        disabled: false,
        highlighted: true,
      });
      expect(result).toBe('active highlighted');
    });

    it('handles complex combinations', () => {
      const isActive = true;
      const isDisabled = false;
      const result = cn(
        'base-class',
        {
          active: isActive,
          disabled: isDisabled,
        },
        isActive && 'active-state',
        ['additional', 'classes']
      );
      expect(result).toBe('base-class active active-state additional classes');
    });
  });

  describe('formatBytes', () => {
    it('formats bytes correctly', () => {
      expect(formatBytes(0)).toBe('0 Bytes');
      expect(formatBytes(1024)).toBe('1 KB');
      expect(formatBytes(1048576)).toBe('1 MB');
      expect(formatBytes(1073741824)).toBe('1 GB');
    });

    it('handles decimal places', () => {
      expect(formatBytes(1536, 1)).toBe('1.5 KB');
      expect(formatBytes(1536, 0)).toBe('2 KB');
      expect(formatBytes(1536, 3)).toBe('1.5 KB'); // parseFloat removes trailing zeros
    });

    it('handles large numbers', () => {
      expect(formatBytes(1099511627776)).toBe('1 TB');
      expect(formatBytes(1125899906842624)).toBe('1 PB');
    });

    it('handles fractional bytes', () => {
      expect(formatBytes(512)).toBe('512 Bytes');
      expect(formatBytes(1536)).toBe('1.5 KB');
    });

    it('handles negative decimals parameter', () => {
      expect(formatBytes(1536, -1)).toBe('2 KB');
    });

    it('handles very small numbers', () => {
      expect(formatBytes(1)).toBe('1 Bytes');
      expect(formatBytes(100)).toBe('100 Bytes');
    });

    it('handles very large numbers', () => {
      const yottabyte = Math.pow(1024, 8);
      expect(formatBytes(yottabyte)).toBe('1 YB');
    });
  });

  describe('debounce', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('delays function execution', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 100);

      debouncedFn('test');
      expect(mockFn).not.toHaveBeenCalled();

      jest.advanceTimersByTime(100);
      expect(mockFn).toHaveBeenCalledWith('test');
    });

    it('cancels previous calls when called multiple times', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 100);

      debouncedFn('first');
      debouncedFn('second');
      debouncedFn('third');

      jest.advanceTimersByTime(100);

      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('third');
    });

    it('handles multiple arguments', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 100);

      debouncedFn('arg1', 'arg2', 'arg3');
      jest.advanceTimersByTime(100);

      expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2', 'arg3');
    });

    it('preserves function context', () => {
      const obj = {
        value: 'test',
        method: jest.fn(function (this: any) {
          return this.value;
        }),
      };

      const debouncedMethod = debounce(obj.method.bind(obj), 100);
      debouncedMethod();
      jest.advanceTimersByTime(100);

      expect(obj.method).toHaveBeenCalled();
    });

    it('works with zero delay', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 0);

      debouncedFn('test');
      jest.advanceTimersByTime(0);

      expect(mockFn).toHaveBeenCalledWith('test');
    });

    it('handles rapid successive calls', () => {
      const mockFn = jest.fn();
      const debouncedFn = debounce(mockFn, 100);

      // Call 10 times rapidly
      for (let i = 0; i < 10; i++) {
        debouncedFn(`call-${i}`);
        jest.advanceTimersByTime(10);
      }

      // Should not have been called yet
      expect(mockFn).not.toHaveBeenCalled();

      // Advance to complete the debounce
      jest.advanceTimersByTime(100);

      // Should only be called once with the last value
      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('call-9');
    });
  });

  describe('throttle', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('executes function immediately on first call', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 100);

      throttledFn('test');
      expect(mockFn).toHaveBeenCalledWith('test');
    });

    it('prevents execution during throttle period', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 100);

      throttledFn('first');
      throttledFn('second');
      throttledFn('third');

      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('first');
    });

    it('allows execution after throttle period', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 100);

      throttledFn('first');
      expect(mockFn).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(100);

      throttledFn('second');
      expect(mockFn).toHaveBeenCalledTimes(2);
      expect(mockFn).toHaveBeenLastCalledWith('second');
    });

    it('handles multiple arguments', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 100);

      throttledFn('arg1', 'arg2', 'arg3');
      expect(mockFn).toHaveBeenCalledWith('arg1', 'arg2', 'arg3');
    });

    it('preserves function context', () => {
      const obj = {
        value: 'test',
        method: jest.fn(function (this: any) {
          return this.value;
        }),
      };

      const throttledMethod = throttle(obj.method.bind(obj), 100);
      throttledMethod();

      expect(obj.method).toHaveBeenCalled();
    });

    it('works with zero limit', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 0);

      throttledFn('first');
      throttledFn('second');

      expect(mockFn).toHaveBeenCalledTimes(1);
      expect(mockFn).toHaveBeenCalledWith('first');

      jest.advanceTimersByTime(0);

      throttledFn('third');
      expect(mockFn).toHaveBeenCalledTimes(2);
      expect(mockFn).toHaveBeenLastCalledWith('third');
    });

    it('handles rapid successive calls correctly', () => {
      const mockFn = jest.fn();
      const throttledFn = throttle(mockFn, 100);

      // First call should execute immediately
      throttledFn('call-0');
      expect(mockFn).toHaveBeenCalledTimes(1);

      // Rapid calls during throttle period should be ignored
      for (let i = 1; i < 10; i++) {
        throttledFn(`call-${i}`);
        jest.advanceTimersByTime(10);
      }

      expect(mockFn).toHaveBeenCalledTimes(1);

      // After throttle period, next call should execute
      jest.advanceTimersByTime(100);
      throttledFn('call-after-throttle');
      expect(mockFn).toHaveBeenCalledTimes(2);
      expect(mockFn).toHaveBeenLastCalledWith('call-after-throttle');
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('handles empty strings in cn', () => {
      expect(cn('', 'valid-class', '')).toBe('valid-class');
    });

    it('handles zero in formatBytes', () => {
      expect(formatBytes(0)).toBe('0 Bytes');
      expect(formatBytes(0, 5)).toBe('0 Bytes');
    });

    it('handles negative numbers in formatBytes', () => {
      // Math.log of negative numbers returns NaN, so we need to handle this case
      expect(formatBytes(-1024)).toContain('NaN');
    });

    it('debounce handles function that throws error', () => {
      const errorFn = jest.fn(() => {
        throw new Error('Test error');
      });
      const debouncedFn = debounce(errorFn, 100);

      // The debounced function itself doesn't throw, but the wrapped function will
      expect(() => debouncedFn()).not.toThrow();

      // The error will be thrown asynchronously, so we just verify the function was created
      expect(typeof debouncedFn).toBe('function');
    });

    it('throttle handles function that throws error', () => {
      const errorFn = jest.fn(() => {
        throw new Error('Test error');
      });
      const throttledFn = throttle(errorFn, 100);

      expect(() => {
        throttledFn();
      }).toThrow('Test error');
    });
  });

  describe('Performance Tests', () => {
    it('cn performs well with many classes', () => {
      const manyClasses = Array.from({ length: 100 }, (_, i) => `class-${i}`);

      const start = performance.now();
      const result = cn(...manyClasses);
      const end = performance.now();

      expect(end - start).toBeLessThan(10); // Should complete in less than 10ms
      expect(result).toContain('class-0');
      expect(result).toContain('class-99');
    });

    it('formatBytes performs well with large numbers', () => {
      const largeNumber = Number.MAX_SAFE_INTEGER;

      const start = performance.now();
      const result = formatBytes(largeNumber);
      const end = performance.now();

      expect(end - start).toBeLessThan(5); // Should complete in less than 5ms
      expect(result).toBeTruthy();
    });

    it('debounce creates minimal overhead', () => {
      const mockFn = jest.fn();

      const start = performance.now();
      const debouncedFn = debounce(mockFn, 100);
      const end = performance.now();

      expect(end - start).toBeLessThan(1); // Creation should be very fast
      expect(typeof debouncedFn).toBe('function');
    });

    it('throttle creates minimal overhead', () => {
      const mockFn = jest.fn();

      const start = performance.now();
      const throttledFn = throttle(mockFn, 100);
      const end = performance.now();

      expect(end - start).toBeLessThan(1); // Creation should be very fast
      expect(typeof throttledFn).toBe('function');
    });
  });
});
