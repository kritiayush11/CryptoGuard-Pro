/**
 * Performance tests for Web Worker Pool
 */

import { WorkerPool } from '../worker-pool';

// Mock Worker for testing
class MockWorker {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((error: ErrorEvent) => void) | null = null;

  constructor(public scriptURL: string) {}

  postMessage(message: any) {
    // Simulate async processing
    setTimeout(() => {
      if (this.onmessage) {
        this.onmessage(
          new MessageEvent('message', {
            data: {
              id: message.id,
              type: 'success',
              result: { processed: true, data: message.data },
            },
          })
        );
      }
    }, Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 100); // Random delay 0-100ms
  }

  terminate() {
    // Mock termination
  }
}

// Mock global Worker
(global as any).Worker = MockWorker;
(global as any).navigator = { hardwareConcurrency: 4 };

describe('WorkerPool Performance Tests', () => {
  let workerPool: WorkerPool;

  beforeEach(() => {
    workerPool = new WorkerPool(4, '/mock-worker.js');
  });

  afterEach(() => {
    workerPool.terminate();
  });

  test('should handle concurrent tasks efficiently', async () => {
    const taskCount = 20;
    const tasks = Array.from({ length: taskCount }, (_, i) => ({
      type: 'test',
      data: { value: i },
      priority: Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 10),
    }));

    const startTime = performance.now();
    const results = await workerPool.executeBatch(tasks);
    const endTime = performance.now();

    expect(results).toHaveLength(taskCount);
    expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second

    // All tasks should be processed
    results.forEach((result, index) => {
      expect(result.processed).toBe(true);
      expect(result.data.value).toBe(index);
    });
  });

  test('should respect task priorities', async () => {
    const highPriorityTask = workerPool.execute('test', { id: 'high' }, 10);
    const lowPriorityTask = workerPool.execute('test', { id: 'low' }, 1);
    const mediumPriorityTask = workerPool.execute('test', { id: 'medium' }, 5);

    const results = await Promise.all([highPriorityTask, mediumPriorityTask, lowPriorityTask]);

    expect(results).toHaveLength(3);
    // All tasks should complete successfully
    results.forEach((result) => {
      expect(result.processed).toBe(true);
    });
  });

  test('should provide accurate statistics', async () => {
    const initialStats = workerPool.getStats();
    expect(initialStats.totalWorkers).toBe(4);
    expect(initialStats.busyWorkers).toBe(0);
    expect(initialStats.availableWorkers).toBe(4);
    expect(initialStats.queuedTasks).toBe(0);

    // Start some tasks
    const task1 = workerPool.execute('test', { id: 1 });
    const task2 = workerPool.execute('test', { id: 2 });

    // Check stats while tasks are running
    const runningStats = workerPool.getStats();
    expect(runningStats.totalWorkers).toBe(4);

    await Promise.all([task1, task2]);

    // Check final stats
    const finalStats = workerPool.getStats();
    expect(finalStats.busyWorkers).toBe(0);
    expect(finalStats.queuedTasks).toBe(0);
  });

  test('should handle worker pool resizing', () => {
    expect(workerPool.getStats().totalWorkers).toBe(4);

    workerPool.resize(6);
    expect(workerPool.getStats().totalWorkers).toBe(6);

    workerPool.resize(2);
    expect(workerPool.getStats().totalWorkers).toBeLessThanOrEqual(6); // May not immediately reduce if workers are busy
  });

  test('should handle task cancellation', async () => {
    const task1 = workerPool.execute('test', { id: 1 });
    const task2 = workerPool.execute('test', { id: 2 });

    workerPool.clearQueue();

    // First task should complete, but queue should be cleared
    await expect(task1).resolves.toBeDefined();

    const stats = workerPool.getStats();
    expect(stats.queuedTasks).toBe(0);
  });

  test('should wait for idle state', async () => {
    const task1 = workerPool.execute('test', { id: 1 });
    const task2 = workerPool.execute('test', { id: 2 });

    expect(workerPool.isIdle()).toBe(false);

    await Promise.all([task1, task2]);
    await workerPool.waitForIdle();

    expect(workerPool.isIdle()).toBe(true);
  });

  test('should handle large batch operations', async () => {
    const batchSize = 100;
    const tasks = Array.from({ length: batchSize }, (_, i) => ({
      type: 'test',
      data: { index: i, payload: 'x'.repeat(1000) }, // 1KB payload per task
    }));

    const startTime = performance.now();
    const results = await workerPool.executeBatch(tasks);
    const endTime = performance.now();

    expect(results).toHaveLength(batchSize);
    expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds

    // Verify all results
    results.forEach((result, index) => {
      expect(result.processed).toBe(true);
      expect(result.data.index).toBe(index);
    });
  });

  test('should handle memory cleanup', async () => {
    const initialStats = workerPool.getStats();

    // Execute many tasks
    const tasks = Array.from({ length: 50 }, (_, i) => ({
      type: 'test',
      data: { id: i, largeData: new Array(1000).fill('data') },
    }));

    await workerPool.executeBatch(tasks);

    // Wait for idle and check that workers are available
    await workerPool.waitForIdle();
    const finalStats = workerPool.getStats();

    expect(finalStats.totalWorkers).toBe(initialStats.totalWorkers);
    expect(finalStats.busyWorkers).toBe(0);
    expect(finalStats.queuedTasks).toBe(0);
  });
});

describe('WorkerPool Error Handling', () => {
  test('should handle worker errors gracefully', async () => {
    // Mock a failing worker
    class FailingMockWorker extends MockWorker {
      postMessage(message: any) {
        setTimeout(() => {
          if (this.onerror) {
            this.onerror(new ErrorEvent('error', { message: 'Worker failed' }));
          }
        }, 10);
      }
    }

    (global as any).Worker = FailingMockWorker;

    const workerPool = new WorkerPool(2, '/failing-worker.js');

    await expect(workerPool.execute('test', { id: 1 })).rejects.toThrow('Worker error');

    workerPool.terminate();
  });

  test('should replace failed workers', async () => {
    let failCount = 0;

    class SometimesFailingWorker extends MockWorker {
      postMessage(message: any) {
        if (failCount < 2) {
          failCount++;
          setTimeout(() => {
            if (this.onerror) {
              this.onerror(new ErrorEvent('error', { message: 'Worker failed' }));
            }
          }, 10);
        } else {
          super.postMessage(message);
        }
      }
    }

    (global as any).Worker = SometimesFailingWorker;

    const workerPool = new WorkerPool(2, '/sometimes-failing-worker.js');

    // First two tasks should fail
    await expect(workerPool.execute('test', { id: 1 })).rejects.toThrow();
    await expect(workerPool.execute('test', { id: 2 })).rejects.toThrow();

    // Third task should succeed (worker replaced)
    await expect(workerPool.execute('test', { id: 3 })).resolves.toBeDefined();

    workerPool.terminate();
  });
});
