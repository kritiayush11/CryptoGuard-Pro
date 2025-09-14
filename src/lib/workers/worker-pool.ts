/**
 * Worker Pool Manager for CryptoGuard Pro
 * Manages a pool of Web Workers for concurrent cryptographic operations
 */

export interface WorkerTask {
  id: string;
  type: string;
  data: any;
  priority: number;
  resolve: (result: any) => void;
  reject: (error: Error) => void;
  onProgress?: (progress: number, status?: string) => void;
}

export interface WorkerInstance {
  worker: Worker;
  busy: boolean;
  currentTask?: WorkerTask;
}

export class WorkerPool {
  private workers: WorkerInstance[] = [];
  private taskQueue: WorkerTask[] = [];
  private maxWorkers: number;
  private workerScript: string;
  private taskIdCounter = 0;

  constructor(
    maxWorkers: number = navigator.hardwareConcurrency || 4,
    workerScript: string = '/workers/crypto-worker.js'
  ) {
    this.maxWorkers = Math.min(maxWorkers, 8); // Cap at 8 workers
    this.workerScript = workerScript;
    this.initializeWorkers();
  }

  private initializeWorkers(): void {
    for (let i = 0; i < this.maxWorkers; i++) {
      this.createWorker();
    }
  }

  private createWorker(): WorkerInstance {
    const worker = new Worker(this.workerScript);
    const workerInstance: WorkerInstance = {
      worker,
      busy: false,
    };

    worker.onmessage = (event) => {
      this.handleWorkerMessage(workerInstance, event);
    };

    worker.onerror = (error) => {
      this.handleWorkerError(workerInstance, error);
    };

    this.workers.push(workerInstance);
    return workerInstance;
  }

  private handleWorkerMessage(workerInstance: WorkerInstance, event: MessageEvent): void {
    const { id, type, result, error, progress, status } = event.data;
    const task = workerInstance.currentTask;

    if (!task || task.id !== id) {
      console.warn('Received message for unknown task:', id);
      return;
    }

    switch (type) {
      case 'success':
        task.resolve(result);
        this.completeTask(workerInstance);
        break;

      case 'error':
        task.reject(new Error(error.message));
        this.completeTask(workerInstance);
        break;

      case 'progress':
        if (task.onProgress) {
          task.onProgress(progress, status);
        }
        break;

      default:
        console.warn('Unknown message type:', type);
    }
  }

  private handleWorkerError(workerInstance: WorkerInstance, error: ErrorEvent): void {
    console.error('Worker error:', error);

    if (workerInstance.currentTask) {
      workerInstance.currentTask.reject(new Error(`Worker error: ${error.message}`));
      this.completeTask(workerInstance);
    }

    // Replace the failed worker
    this.replaceWorker(workerInstance);
  }

  private completeTask(workerInstance: WorkerInstance): void {
    workerInstance.busy = false;
    workerInstance.currentTask = undefined;
    this.processQueue();
  }

  private replaceWorker(failedWorker: WorkerInstance): void {
    const index = this.workers.indexOf(failedWorker);
    if (index !== -1) {
      failedWorker.worker.terminate();
      this.workers[index] = this.createWorker();
    }
  }

  private processQueue(): void {
    if (this.taskQueue.length === 0) {
      return;
    }

    const availableWorker = this.workers.find((w) => !w.busy);
    if (!availableWorker) {
      return;
    }

    // Sort queue by priority (higher priority first)
    this.taskQueue.sort((a, b) => b.priority - a.priority);

    const task = this.taskQueue.shift();
    if (!task) {
      return;
    }

    this.executeTask(availableWorker, task);
  }

  private executeTask(workerInstance: WorkerInstance, task: WorkerTask): void {
    workerInstance.busy = true;
    workerInstance.currentTask = task;

    workerInstance.worker.postMessage({
      id: task.id,
      type: task.type,
      data: task.data,
    });
  }

  /**
   * Execute a task using the worker pool
   */
  execute<T>(
    type: string,
    data: any,
    priority: number = 0,
    onProgress?: (progress: number, status?: string) => void
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const task: WorkerTask = {
        id: `task_${++this.taskIdCounter}`,
        type,
        data: { ...data, id: `task_${this.taskIdCounter}` },
        priority,
        resolve,
        reject,
        onProgress,
      };

      this.taskQueue.push(task);
      this.processQueue();
    });
  }

  /**
   * Execute multiple tasks concurrently
   */
  async executeBatch<T>(
    tasks: Array<{
      type: string;
      data: any;
      priority?: number;
      onProgress?: (progress: number, status?: string) => void;
    }>
  ): Promise<T[]> {
    const promises = tasks.map((task) =>
      this.execute<T>(task.type, task.data, task.priority || 0, task.onProgress)
    );

    return Promise.all(promises);
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    totalWorkers: number;
    busyWorkers: number;
    availableWorkers: number;
    queuedTasks: number;
  } {
    const busyWorkers = this.workers.filter((w) => w.busy).length;

    return {
      totalWorkers: this.workers.length,
      busyWorkers,
      availableWorkers: this.workers.length - busyWorkers,
      queuedTasks: this.taskQueue.length,
    };
  }

  /**
   * Clear all queued tasks
   */
  clearQueue(): void {
    this.taskQueue.forEach((task) => {
      task.reject(new Error('Task cancelled'));
    });
    this.taskQueue = [];
  }

  /**
   * Terminate all workers and clean up
   */
  terminate(): void {
    this.clearQueue();
    this.workers.forEach((workerInstance) => {
      workerInstance.worker.terminate();
    });
    this.workers = [];
  }

  /**
   * Resize the worker pool
   */
  resize(newSize: number): void {
    const targetSize = Math.min(Math.max(newSize, 1), 8);

    if (targetSize > this.workers.length) {
      // Add workers
      const workersToAdd = targetSize - this.workers.length;
      for (let i = 0; i < workersToAdd; i++) {
        this.createWorker();
      }
    } else if (targetSize < this.workers.length) {
      // Remove workers (only idle ones)
      const workersToRemove = this.workers.length - targetSize;
      let removed = 0;

      for (let i = this.workers.length - 1; i >= 0 && removed < workersToRemove; i--) {
        const worker = this.workers[i];
        if (!worker.busy) {
          worker.worker.terminate();
          this.workers.splice(i, 1);
          removed++;
        }
      }
    }

    this.maxWorkers = targetSize;
  }

  /**
   * Check if worker pool is idle
   */
  isIdle(): boolean {
    return this.workers.every((w) => !w.busy) && this.taskQueue.length === 0;
  }

  /**
   * Wait for all tasks to complete
   */
  async waitForIdle(): Promise<void> {
    return new Promise((resolve) => {
      const checkIdle = () => {
        if (this.isIdle()) {
          resolve();
        } else {
          setTimeout(checkIdle, 100);
        }
      };
      checkIdle();
    });
  }
}

// Global worker pool instance
let globalWorkerPool: WorkerPool | null = null;

/**
 * Get the global worker pool instance
 */
export function getWorkerPool(): WorkerPool {
  if (!globalWorkerPool) {
    globalWorkerPool = new WorkerPool();
  }
  return globalWorkerPool;
}

/**
 * Initialize worker pool with custom settings
 */
export function initializeWorkerPool(maxWorkers?: number, workerScript?: string): WorkerPool {
  if (globalWorkerPool) {
    globalWorkerPool.terminate();
  }
  globalWorkerPool = new WorkerPool(maxWorkers, workerScript);
  return globalWorkerPool;
}

/**
 * Cleanup global worker pool
 */
export function cleanupWorkerPool(): void {
  if (globalWorkerPool) {
    globalWorkerPool.terminate();
    globalWorkerPool = null;
  }
}
