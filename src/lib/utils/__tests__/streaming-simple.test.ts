/**
 * Simple tests for streaming utilities
 */

import { StreamPerformanceMonitor } from '../streaming';

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: jest.fn(() => Date.now()),
  },
  writable: true,
});

describe('StreamPerformanceMonitor', () => {
  it('should track performance metrics', () => {
    const monitor = new StreamPerformanceMonitor();
    monitor.start();

    // Simulate processing chunks
    monitor.recordChunk(1024);
    monitor.recordChunk(2048);
    monitor.recordChunk(512);

    const metrics = monitor.getMetrics();

    expect(metrics.bytesProcessed).toBe(3584);
    expect(metrics.chunkCount).toBe(3);
    expect(metrics.avgChunkSize).toBe(3584 / 3);
    expect(metrics.throughput).toBeGreaterThanOrEqual(0);
    expect(metrics.duration).toBeGreaterThanOrEqual(0);
  });

  it('should handle empty metrics', () => {
    const monitor = new StreamPerformanceMonitor();
    monitor.start();

    const metrics = monitor.getMetrics();

    expect(metrics.bytesProcessed).toBe(0);
    expect(metrics.chunkCount).toBe(0);
    expect(metrics.avgChunkSize).toBe(0);
  });
});
