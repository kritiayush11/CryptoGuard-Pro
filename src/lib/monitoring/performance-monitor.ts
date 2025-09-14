/**
 * Application Performance Monitoring (APM) Service
 * Collects and reports performance metrics for the frontend application
 */

export interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: number;
  tags?: Record<string, string>;
  unit?: string;
}

export interface WebVitalsMetric {
  name: 'CLS' | 'FID' | 'FCP' | 'LCP' | 'TTFB';
  value: number;
  delta: number;
  id: string;
  navigationType: string;
}

export interface CustomMetric {
  name: string;
  value: number;
  tags?: Record<string, string>;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private observers: PerformanceObserver[] = [];
  private isEnabled: boolean = true;
  private reportingInterval: number = 30000; // 30 seconds
  private maxMetrics: number = 1000;

  constructor() {
    this.initializeObservers();
    this.startReporting();
  }

  /**
   * Initialize performance observers for various metrics
   */
  private initializeObservers(): void {
    if (typeof window === 'undefined') return;

    // Navigation timing observer
    if ('PerformanceObserver' in window) {
      const navObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'navigation') {
            const navEntry = entry as PerformanceNavigationTiming;
            this.recordNavigationMetrics(navEntry);
          }
        }
      });

      try {
        navObserver.observe({ entryTypes: ['navigation'] });
        this.observers.push(navObserver);
      } catch (error) {
        console.warn('Navigation timing observer not supported:', error);
      }

      // Resource timing observer
      const resourceObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'resource') {
            this.recordResourceMetric(entry as PerformanceResourceTiming);
          }
        }
      });

      try {
        resourceObserver.observe({ entryTypes: ['resource'] });
        this.observers.push(resourceObserver);
      } catch (error) {
        console.warn('Resource timing observer not supported:', error);
      }

      // Long task observer
      const longTaskObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          this.recordMetric({
            name: 'long_task_duration',
            value: entry.duration,
            timestamp: Date.now(),
            tags: { type: 'performance' },
            unit: 'ms',
          });
        }
      });

      try {
        longTaskObserver.observe({ entryTypes: ['longtask'] });
        this.observers.push(longTaskObserver);
      } catch (error) {
        console.warn('Long task observer not supported:', error);
      }
    }

    // Memory usage monitoring
    this.monitorMemoryUsage();
  }

  /**
   * Record navigation timing metrics
   */
  private recordNavigationMetrics(entry: PerformanceNavigationTiming): void {
    const metrics = [
      { name: 'dns_lookup_time', value: entry.domainLookupEnd - entry.domainLookupStart },
      { name: 'tcp_connect_time', value: entry.connectEnd - entry.connectStart },
      { name: 'ssl_time', value: entry.connectEnd - entry.secureConnectionStart },
      { name: 'ttfb', value: entry.responseStart - entry.requestStart },
      { name: 'response_time', value: entry.responseEnd - entry.responseStart },
      { name: 'dom_processing_time', value: entry.domComplete - entry.domLoading },
      { name: 'load_complete_time', value: entry.loadEventEnd - entry.navigationStart },
    ];

    metrics.forEach((metric) => {
      if (metric.value > 0) {
        this.recordMetric({
          name: metric.name,
          value: metric.value,
          timestamp: Date.now(),
          tags: { type: 'navigation' },
          unit: 'ms',
        });
      }
    });
  }

  /**
   * Record resource timing metrics
   */
  private recordResourceMetric(entry: PerformanceResourceTiming): void {
    const resourceType = this.getResourceType(entry.name);

    this.recordMetric({
      name: 'resource_load_time',
      value: entry.responseEnd - entry.startTime,
      timestamp: Date.now(),
      tags: {
        type: 'resource',
        resource_type: resourceType,
        url: entry.name,
      },
      unit: 'ms',
    });

    // Record resource size if available
    if (entry.transferSize > 0) {
      this.recordMetric({
        name: 'resource_size',
        value: entry.transferSize,
        timestamp: Date.now(),
        tags: {
          type: 'resource',
          resource_type: resourceType,
          url: entry.name,
        },
        unit: 'bytes',
      });
    }
  }

  /**
   * Monitor memory usage periodically
   */
  private monitorMemoryUsage(): void {
    if (typeof window === 'undefined' || !('performance' in window)) return;

    const checkMemory = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;

        this.recordMetric({
          name: 'memory_used',
          value: memory.usedJSHeapSize,
          timestamp: Date.now(),
          tags: { type: 'memory' },
          unit: 'bytes',
        });

        this.recordMetric({
          name: 'memory_total',
          value: memory.totalJSHeapSize,
          timestamp: Date.now(),
          tags: { type: 'memory' },
          unit: 'bytes',
        });

        this.recordMetric({
          name: 'memory_limit',
          value: memory.jsHeapSizeLimit,
          timestamp: Date.now(),
          tags: { type: 'memory' },
          unit: 'bytes',
        });
      }
    };

    // Check memory usage every 10 seconds
    setInterval(checkMemory, 10000);
    checkMemory(); // Initial check
  }

  /**
   * Get resource type from URL
   */
  private getResourceType(url: string): string {
    if (url.includes('.js')) return 'script';
    if (url.includes('.css')) return 'stylesheet';
    if (url.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) return 'image';
    if (url.includes('/api/')) return 'api';
    return 'other';
  }

  /**
   * Record a custom performance metric
   */
  public recordMetric(metric: PerformanceMetric): void {
    if (!this.isEnabled) return;

    this.metrics.push(metric);

    // Prevent memory leaks by limiting stored metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics / 2);
    }
  }

  /**
   * Record Web Vitals metrics
   */
  public recordWebVital(metric: WebVitalsMetric): void {
    this.recordMetric({
      name: `web_vital_${metric.name.toLowerCase()}`,
      value: metric.value,
      timestamp: Date.now(),
      tags: {
        type: 'web_vital',
        metric_id: metric.id,
        navigation_type: metric.navigationType,
      },
      unit: metric.name === 'CLS' ? 'score' : 'ms',
    });
  }

  /**
   * Record custom application metrics
   */
  public recordCustomMetric(metric: CustomMetric): void {
    this.recordMetric({
      name: `custom_${metric.name}`,
      value: metric.value,
      timestamp: Date.now(),
      tags: { type: 'custom', ...metric.tags },
    });
  }

  /**
   * Get current metrics
   */
  public getMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Get metrics by type
   */
  public getMetricsByType(type: string): PerformanceMetric[] {
    return this.metrics.filter((metric) => metric.tags?.type === type);
  }

  /**
   * Get performance summary
   */
  public getPerformanceSummary(): Record<string, any> {
    const summary: Record<string, any> = {};

    // Group metrics by name
    const metricGroups = this.metrics.reduce(
      (groups, metric) => {
        if (!groups[metric.name]) {
          groups[metric.name] = [];
        }
        groups[metric.name].push(metric.value);
        return groups;
      },
      {} as Record<string, number[]>
    );

    // Calculate statistics for each metric
    Object.entries(metricGroups).forEach(([name, values]) => {
      if (values.length > 0) {
        summary[name] = {
          count: values.length,
          min: Math.min(...values),
          max: Math.max(...values),
          avg: values.reduce((sum, val) => sum + val, 0) / values.length,
          latest: values[values.length - 1],
        };
      }
    });

    return summary;
  }

  /**
   * Start periodic reporting
   */
  private startReporting(): void {
    setInterval(() => {
      this.reportMetrics();
    }, this.reportingInterval);
  }

  /**
   * Report metrics to backend
   */
  private async reportMetrics(): Promise<void> {
    if (this.metrics.length === 0) return;

    try {
      const metricsToReport = [...this.metrics];
      this.metrics = []; // Clear metrics after copying

      await fetch('/api/metrics/performance', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          metrics: metricsToReport,
          timestamp: Date.now(),
          userAgent: navigator.userAgent,
          url: window.location.href,
        }),
      });
    } catch (error) {
      console.error('Failed to report performance metrics:', error);
      // Re-add metrics if reporting failed (with limit)
      if (this.metrics.length < this.maxMetrics / 2) {
        this.metrics.push(...this.metrics.slice(-100));
      }
    }
  }

  /**
   * Enable/disable monitoring
   */
  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
  }

  /**
   * Clean up observers
   */
  public destroy(): void {
    this.observers.forEach((observer) => observer.disconnect());
    this.observers = [];
    this.metrics = [];
  }
}

// Singleton instance
export const performanceMonitor = new PerformanceMonitor();

// Web Vitals integration
export function initializeWebVitals(): void {
  if (typeof window === 'undefined') return;

  // Dynamic import to avoid SSR issues
  import('web-vitals')
    .then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
      getCLS((metric) => performanceMonitor.recordWebVital(metric));
      getFID((metric) => performanceMonitor.recordWebVital(metric));
      getFCP((metric) => performanceMonitor.recordWebVital(metric));
      getLCP((metric) => performanceMonitor.recordWebVital(metric));
      getTTFB((metric) => performanceMonitor.recordWebVital(metric));
    })
    .catch((error) => {
      console.warn('Web Vitals not available:', error);
    });
}
