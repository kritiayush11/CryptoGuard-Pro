/**
 * Performance monitoring utilities for CryptoGuard Pro
 */

import React from 'react';

export interface PerformanceMetrics {
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  memoryUsage?: {
    used: number;
    total: number;
  };
  customMetrics?: Record<string, number>;
}

export class PerformanceMonitor {
  private metrics: Map<string, PerformanceMetrics> = new Map();
  private observers: PerformanceObserver[] = [];

  constructor() {
    this.initializeObservers();
  }

  /**
   * Start measuring performance for a named operation
   */
  start(name: string, customMetrics?: Record<string, number>): void {
    const startTime = performance.now();
    const memoryUsage = this.getMemoryUsage();

    this.metrics.set(name, {
      name,
      startTime,
      memoryUsage,
      customMetrics,
    });

    // Mark the start for Performance API
    performance.mark(`${name}-start`);
  }

  /**
   * End measuring performance for a named operation
   */
  end(name: string): PerformanceMetrics | null {
    const endTime = performance.now();
    const metric = this.metrics.get(name);

    if (!metric) {
      console.warn(`Performance metric '${name}' not found`);
      return null;
    }

    const duration = endTime - metric.startTime;
    const finalMemoryUsage = this.getMemoryUsage();

    const finalMetric: PerformanceMetrics = {
      ...metric,
      endTime,
      duration,
      memoryUsage: {
        used: finalMemoryUsage.used - (metric.memoryUsage?.used || 0),
        total: finalMemoryUsage.total,
      },
    };

    this.metrics.set(name, finalMetric);

    // Mark the end and measure for Performance API
    performance.mark(`${name}-end`);
    performance.measure(name, `${name}-start`, `${name}-end`);

    return finalMetric;
  }

  /**
   * Get metrics for a specific operation
   */
  getMetrics(name: string): PerformanceMetrics | null {
    return this.metrics.get(name) || null;
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): PerformanceMetrics[] {
    return Array.from(this.metrics.values());
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics.clear();
    performance.clearMarks();
    performance.clearMeasures();
  }

  /**
   * Get current memory usage (if available)
   */
  private getMemoryUsage(): { used: number; total: number } {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      return {
        used: memory.usedJSHeapSize || 0,
        total: memory.totalJSHeapSize || 0,
      };
    }
    return { used: 0, total: 0 };
  }

  /**
   * Initialize performance observers
   */
  private initializeObservers(): void {
    if (typeof window === 'undefined') return;

    try {
      // Observe navigation timing
      const navObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          if (entry.entryType === 'navigation') {
            const navEntry = entry as PerformanceNavigationTiming;
            this.logNavigationMetrics(navEntry);
          }
        });
      });
      navObserver.observe({ entryTypes: ['navigation'] });
      this.observers.push(navObserver);

      // Observe resource loading
      const resourceObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          if (entry.entryType === 'resource') {
            this.logResourceMetrics(entry as PerformanceResourceTiming);
          }
        });
      });
      resourceObserver.observe({ entryTypes: ['resource'] });
      this.observers.push(resourceObserver);

      // Observe long tasks
      if ('PerformanceObserver' in window && 'observe' in PerformanceObserver.prototype) {
        const longTaskObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry) => {
            if (entry.entryType === 'longtask') {
              console.warn('Long task detected:', {
                duration: entry.duration,
                startTime: entry.startTime,
              });
            }
          });
        });

        try {
          longTaskObserver.observe({ entryTypes: ['longtask'] });
          this.observers.push(longTaskObserver);
        } catch (e) {
          // Long task observer not supported
        }
      }
    } catch (error) {
      console.warn('Performance observers not supported:', error);
    }
  }

  /**
   * Log navigation metrics
   */
  private logNavigationMetrics(entry: PerformanceNavigationTiming): void {
    const metrics = {
      domContentLoaded: entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart,
      loadComplete: entry.loadEventEnd - entry.loadEventStart,
      domInteractive: entry.domInteractive - entry.navigationStart,
      firstPaint: 0,
      firstContentfulPaint: 0,
    };

    // Get paint metrics if available
    const paintEntries = performance.getEntriesByType('paint');
    paintEntries.forEach((paintEntry) => {
      if (paintEntry.name === 'first-paint') {
        metrics.firstPaint = paintEntry.startTime;
      } else if (paintEntry.name === 'first-contentful-paint') {
        metrics.firstContentfulPaint = paintEntry.startTime;
      }
    });

    if (process.env.NODE_ENV === 'development') {
      console.log('Navigation metrics:', metrics);
    }
  }

  /**
   * Log resource loading metrics
   */
  private logResourceMetrics(entry: PerformanceResourceTiming): void {
    // Only log slow resources or large resources in development
    if (
      (entry.duration > 1000 || entry.transferSize > 100000) &&
      process.env.NODE_ENV === 'development'
    ) {
      console.log('Slow/Large resource:', {
        name: entry.name,
        duration: entry.duration,
        transferSize: entry.transferSize,
        type: this.getResourceType(entry.name),
      });
    }
  }

  /**
   * Determine resource type from URL
   */
  private getResourceType(url: string): string {
    if (url.includes('.js')) return 'script';
    if (url.includes('.css')) return 'stylesheet';
    if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) return 'image';
    if (url.includes('/api/')) return 'api';
    return 'other';
  }

  /**
   * Cleanup observers
   */
  cleanup(): void {
    this.observers.forEach((observer) => observer.disconnect());
    this.observers = [];
    this.clear();
  }
}

// Global performance monitor instance
export const performanceMonitor = new PerformanceMonitor();

/**
 * Decorator for measuring function performance
 */
export function measurePerformance(name?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const metricName = name || `${target.constructor.name}.${propertyKey}`;

    descriptor.value = async function (...args: any[]) {
      performanceMonitor.start(metricName);
      try {
        const result = await originalMethod.apply(this, args);
        const metrics = performanceMonitor.end(metricName);

        if (
          metrics &&
          metrics.duration &&
          metrics.duration > 100 &&
          process.env.NODE_ENV === 'development'
        ) {
          console.log(`Performance: ${metricName} took ${metrics.duration.toFixed(2)}ms`);
        }

        return result;
      } catch (error) {
        performanceMonitor.end(metricName);
        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Hook for measuring React component render performance
 */
export function usePerformanceMonitor(componentName: string) {
  React.useEffect(() => {
    performanceMonitor.start(`${componentName}-mount`);

    return () => {
      performanceMonitor.end(`${componentName}-mount`);
    };
  }, [componentName]);

  const measureRender = React.useCallback(
    (renderName: string = 'render') => {
      const metricName = `${componentName}-${renderName}`;
      performanceMonitor.start(metricName);

      return () => {
        const metrics = performanceMonitor.end(metricName);
        if (metrics && metrics.duration && metrics.duration > 16) {
          // > 1 frame at 60fps
          console.warn(`Slow render: ${metricName} took ${metrics.duration.toFixed(2)}ms`);
        }
      };
    },
    [componentName]
  );

  return { measureRender };
}

/**
 * Utility to measure streaming performance
 */
export class StreamingPerformanceMonitor {
  private startTime: number = 0;
  private bytesProcessed: number = 0;
  private chunkCount: number = 0;
  private chunkTimes: number[] = [];

  start(): void {
    this.startTime = performance.now();
    this.bytesProcessed = 0;
    this.chunkCount = 0;
    this.chunkTimes = [];
  }

  recordChunk(size: number): void {
    this.bytesProcessed += size;
    this.chunkCount++;
    this.chunkTimes.push(performance.now());
  }

  getMetrics(): {
    duration: number;
    bytesProcessed: number;
    chunkCount: number;
    throughput: number;
    avgChunkSize: number;
    avgChunkTime: number;
  } {
    const duration = performance.now() - this.startTime;
    const throughput = this.bytesProcessed / (duration / 1000);
    const avgChunkSize = this.chunkCount > 0 ? this.bytesProcessed / this.chunkCount : 0;

    let avgChunkTime = 0;
    if (this.chunkTimes.length > 1) {
      const chunkDurations = this.chunkTimes.slice(1).map((time, i) => time - this.chunkTimes[i]);
      avgChunkTime =
        chunkDurations.reduce((sum, duration) => sum + duration, 0) / chunkDurations.length;
    }

    return {
      duration,
      bytesProcessed: this.bytesProcessed,
      chunkCount: this.chunkCount,
      throughput,
      avgChunkSize,
      avgChunkTime,
    };
  }
}
