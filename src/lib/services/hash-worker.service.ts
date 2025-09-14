/**
 * Web Worker-enabled Hash Service for CryptoGuard Pro
 * Provides hash operations using Web Workers for better performance
 */

import { getWorkerPool } from '../workers/worker-pool';
import { hashService } from './hash.service';
import { HashRequest, HashResult, Algorithm } from '../types/api';

export interface WorkerHashOptions {
  useWorker?: boolean;
  priority?: number;
  onProgress?: (progress: number, status?: string) => void;
}

export interface FileHashOptions extends WorkerHashOptions {
  chunkSize?: number;
}

export class HashWorkerService {
  private workerPool = getWorkerPool();
  private fallbackToAPI = true;

  /**
   * Hash text using Web Workers or fallback to API
   */
  async hashText(
    text: string,
    algorithm: string,
    salt?: string,
    options: WorkerHashOptions = {}
  ): Promise<HashResult> {
    const { useWorker = this.shouldUseWorker(text.length), priority = 0, onProgress } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        return await this.workerPool.execute<HashResult>(
          'hash',
          {
            text,
            algorithm,
            salt,
          },
          priority,
          onProgress
        );
      } catch (error) {
        console.warn('Worker hashing failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return hashService.hashText(text, algorithm, salt);
        }
        throw error;
      }
    }

    // Use API service
    return hashService.hashText(text, algorithm, salt);
  }

  /**
   * Hash file using Web Workers with progress tracking
   */
  async hashFile(
    file: File,
    algorithm: string,
    options: FileHashOptions = {}
  ): Promise<HashResult> {
    const {
      useWorker = this.shouldUseWorkerForFile(file.size),
      priority = 0,
      onProgress,
      chunkSize = 64 * 1024,
    } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        // Read file as array buffer
        const fileData = await this.readFileAsArrayBuffer(file);

        return await this.workerPool.execute<HashResult>(
          'hashFile',
          {
            fileData: new Uint8Array(fileData),
            algorithm,
            fileName: file.name,
            fileSize: file.size,
            chunkSize,
          },
          priority,
          onProgress
        );
      } catch (error) {
        console.warn('Worker file hashing failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return hashService.hashFile(file, algorithm);
        }
        throw error;
      }
    }

    // Use API service
    return hashService.hashFile(file, algorithm);
  }

  /**
   * Hash file with streaming and progress updates
   */
  async hashFileStreaming(
    file: File,
    algorithm: string,
    onProgress?: (progress: number) => void,
    options: FileHashOptions = {}
  ): Promise<HashResult> {
    const { useWorker = true, priority = 0 } = options;

    if (useWorker && this.isWorkerSupported()) {
      return this.hashFile(file, algorithm, {
        ...options,
        useWorker: true,
        priority,
        onProgress: (progress, status) => {
          if (onProgress) {
            onProgress(progress);
          }
        },
      });
    }

    // Fallback to original streaming implementation
    return hashService.hashFileStreaming(file, algorithm, onProgress);
  }

  /**
   * Hash multiple files concurrently
   */
  async hashFilesBatch(
    files: File[],
    algorithm: string,
    options: FileHashOptions & { maxConcurrent?: number } = {}
  ): Promise<
    Array<{
      file: File;
      result?: HashResult;
      error?: Error;
    }>
  > {
    const { maxConcurrent = 3, priority = 0, onProgress } = options;

    // Process files in batches to avoid overwhelming the worker pool
    const results: Array<{
      file: File;
      result?: HashResult;
      error?: Error;
    }> = [];

    for (let i = 0; i < files.length; i += maxConcurrent) {
      const batch = files.slice(i, i + maxConcurrent);

      const batchPromises = batch.map(async (file, index) => {
        try {
          const result = await this.hashFile(file, algorithm, {
            ...options,
            priority: priority - index, // Slightly different priorities
            onProgress: (progress, status) => {
              if (onProgress) {
                onProgress(progress, `${file.name}: ${status}`);
              }
            },
          });

          return { file, result };
        } catch (error) {
          return { file, error: error as Error };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Compare performance of multiple algorithms using workers
   */
  async compareAlgorithmPerformance(
    algorithms: string[],
    dataSize: number = 1024 * 1024,
    options: WorkerHashOptions = {}
  ): Promise<
    Array<{
      algorithm: string;
      dataSize: number;
      duration: number;
      throughput: number;
      usedWorker: boolean;
    }>
  > {
    const { useWorker = true, priority = 0 } = options;
    const testData = 'A'.repeat(dataSize);
    const results = [];

    for (const algorithm of algorithms) {
      try {
        const startTime = performance.now();

        if (useWorker && this.isWorkerSupported()) {
          await this.hashText(testData, algorithm, undefined, {
            useWorker: true,
            priority,
          });
        } else {
          await hashService.hashText(testData, algorithm);
        }

        const endTime = performance.now();
        const duration = endTime - startTime;
        const throughput = dataSize / (duration / 1000); // bytes per second

        results.push({
          algorithm,
          dataSize,
          duration,
          throughput,
          usedWorker: useWorker && this.isWorkerSupported(),
        });
      } catch (error) {
        console.error(`Performance test failed for ${algorithm}:`, error);
      }
    }

    return results.sort((a, b) => b.throughput - a.throughput);
  }

  /**
   * Generate multiple hashes for the same data using workers
   */
  async generateMultipleHashes(
    data: string,
    algorithms: string[],
    options: WorkerHashOptions = {}
  ): Promise<Record<string, HashResult>> {
    const { useWorker = this.shouldUseWorker(data.length), priority = 0 } = options;
    const results: Record<string, HashResult> = {};

    if (useWorker && this.isWorkerSupported()) {
      // Process algorithms concurrently using worker pool
      const tasks = algorithms.map((algorithm) => ({
        type: 'hash',
        data: { text: data, algorithm },
        priority,
      }));

      try {
        const hashResults = await this.workerPool.executeBatch<HashResult>(tasks);

        algorithms.forEach((algorithm, index) => {
          if (hashResults[index]) {
            results[algorithm] = hashResults[index];
          }
        });

        return results;
      } catch (error) {
        console.warn('Worker batch hashing failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return hashService.generateMultipleHashes(data, algorithms);
        }
        throw error;
      }
    }

    // Use API service
    return hashService.generateMultipleHashes(data, algorithms);
  }

  /**
   * Verify data against hash using workers
   */
  async verifyHash(
    data: string,
    expectedHash: string,
    algorithm: string,
    salt?: string,
    options: WorkerHashOptions = {}
  ): Promise<boolean> {
    const result = await this.hashText(data, algorithm, salt, options);
    return hashService.compareHashes(result.hash, expectedHash);
  }

  /**
   * Verify file integrity using workers
   */
  async verifyFileIntegrity(
    file: File,
    expectedChecksum: string,
    algorithm?: string,
    options: FileHashOptions = {}
  ): Promise<boolean> {
    const hashAlgorithm = algorithm || (await hashService.getRecommendedAlgorithm());
    const result = await this.hashFile(file, hashAlgorithm, options);
    return hashService.compareHashes(result.hash, expectedChecksum);
  }

  /**
   * Calculate file checksum using workers
   */
  async calculateChecksum(file: File, options: FileHashOptions = {}): Promise<string> {
    const algorithm = await hashService.getRecommendedAlgorithm();
    const result = await this.hashFile(file, algorithm, options);
    return result.hash;
  }

  /**
   * Get worker pool statistics
   */
  getWorkerStats() {
    return this.workerPool.getStats();
  }

  /**
   * Check if Web Workers are supported
   */
  isWorkerSupported(): boolean {
    return typeof Worker !== 'undefined';
  }

  /**
   * Determine if worker should be used based on data size
   */
  private shouldUseWorker(dataSize: number): boolean {
    // Use workers for data larger than 1KB to avoid overhead for small operations
    return dataSize > 1024;
  }

  /**
   * Determine if worker should be used for file operations
   */
  private shouldUseWorkerForFile(fileSize: number): boolean {
    // Use workers for files larger than 10KB
    return fileSize > 10 * 1024;
  }

  /**
   * Read file as ArrayBuffer
   */
  private readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Configure fallback behavior
   */
  setFallbackToAPI(enabled: boolean): void {
    this.fallbackToAPI = enabled;
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.workerPool.terminate();
  }

  /**
   * Wait for all operations to complete
   */
  async waitForIdle(): Promise<void> {
    return this.workerPool.waitForIdle();
  }

  /**
   * Clear all queued operations
   */
  clearQueue(): void {
    this.workerPool.clearQueue();
  }

  /**
   * Resize worker pool
   */
  resizeWorkerPool(size: number): void {
    this.workerPool.resize(size);
  }

  // Delegate methods that don't need workers
  compareHashes = hashService.compareHashes.bind(hashService);
  generateSalt = hashService.generateSalt.bind(hashService);
  getHashAlgorithms = hashService.getHashAlgorithms.bind(hashService);
  isAlgorithmSecure = hashService.isAlgorithmSecure.bind(hashService);
  getSecurityWarning = hashService.getSecurityWarning.bind(hashService);
  getRecommendedAlgorithm = hashService.getRecommendedAlgorithm.bind(hashService);
  validateHashFormat = hashService.validateHashFormat.bind(hashService);
}

// Export singleton instance
export const hashWorkerService = new HashWorkerService();
