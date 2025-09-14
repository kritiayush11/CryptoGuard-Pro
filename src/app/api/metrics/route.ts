import { NextResponse } from 'next/server';

// Simple metrics collection for monitoring
class MetricsCollector {
  private static instance: MetricsCollector;
  private metrics: Map<string, number> = new Map();
  private startTime: number = Date.now();

  static getInstance(): MetricsCollector {
    if (!MetricsCollector.instance) {
      MetricsCollector.instance = new MetricsCollector();
    }
    return MetricsCollector.instance;
  }

  increment(metric: string, value: number = 1) {
    const current = this.metrics.get(metric) || 0;
    this.metrics.set(metric, current + value);
  }

  set(metric: string, value: number) {
    this.metrics.set(metric, value);
  }

  get(metric: string): number {
    return this.metrics.get(metric) || 0;
  }

  getAll(): Record<string, number> {
    const result: Record<string, number> = {};
    this.metrics.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  getUptime(): number {
    return Date.now() - this.startTime;
  }
}

const metricsCollector = MetricsCollector.getInstance();

export async function GET() {
  try {
    // Collect system metrics
    const memoryUsage = process.memoryUsage();
    const uptime = metricsCollector.getUptime();

    // Update memory metrics
    metricsCollector.set('memory_heap_used_bytes', memoryUsage.heapUsed);
    metricsCollector.set('memory_heap_total_bytes', memoryUsage.heapTotal);
    metricsCollector.set('memory_external_bytes', memoryUsage.external);
    metricsCollector.set('memory_rss_bytes', memoryUsage.rss);

    // Update uptime
    metricsCollector.set('uptime_seconds', Math.floor(uptime / 1000));

    // Increment request counter
    metricsCollector.increment('http_requests_total');
    metricsCollector.increment('http_requests_metrics_total');

    // Get all metrics
    const allMetrics = metricsCollector.getAll();

    // Format as Prometheus metrics
    const prometheusMetrics = Object.entries(allMetrics)
      .map(([key, value]) => {
        // Add help and type information for key metrics
        let output = '';

        if (key === 'http_requests_total') {
          output += '# HELP http_requests_total Total number of HTTP requests\n';
          output += '# TYPE http_requests_total counter\n';
        } else if (key === 'memory_heap_used_bytes') {
          output += '# HELP memory_heap_used_bytes Memory heap used in bytes\n';
          output += '# TYPE memory_heap_used_bytes gauge\n';
        } else if (key === 'uptime_seconds') {
          output += '# HELP uptime_seconds Application uptime in seconds\n';
          output += '# TYPE uptime_seconds gauge\n';
        }

        output += `${key} ${value}\n`;
        return output;
      })
      .join('');

    // Add additional Node.js specific metrics
    const additionalMetrics = `
# HELP nodejs_version_info Node.js version information
# TYPE nodejs_version_info gauge
nodejs_version_info{version="${process.version}"} 1

# HELP process_cpu_user_seconds_total Total user CPU time spent in seconds
# TYPE process_cpu_user_seconds_total counter
process_cpu_user_seconds_total ${process.cpuUsage().user / 1000000}

# HELP process_cpu_system_seconds_total Total system CPU time spent in seconds
# TYPE process_cpu_system_seconds_total counter
process_cpu_system_seconds_total ${process.cpuUsage().system / 1000000}

# HELP process_start_time_seconds Start time of the process since unix epoch in seconds
# TYPE process_start_time_seconds gauge
process_start_time_seconds ${Math.floor((Date.now() - uptime) / 1000)}
`;

    const fullMetrics = prometheusMetrics + additionalMetrics;

    return new NextResponse(fullMetrics, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Error generating metrics:', error);
    return NextResponse.json({ error: 'Failed to generate metrics' }, { status: 500 });
  }
}

// Note: MetricsCollector is available through getInstance() method
