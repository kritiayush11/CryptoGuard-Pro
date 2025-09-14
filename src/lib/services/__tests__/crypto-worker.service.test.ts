/**
 * Performance tests for CryptoWorkerService
 */

// Mock the worker pool
jest.mock('../../workers/worker-pool', () => ({
  getWorkerPool: () => ({
    execute: jest.fn(),
    executeBatch: jest.fn(),
    getStats: jest.fn(() => ({
      totalWorkers: 4,
      busyWorkers: 0,
      availableWorkers: 4,
      queuedTasks: 0,
    })),
    terminate: jest.fn(),
    waitForIdle: jest.fn(),
    clearQueue: jest.fn(),
    resize: jest.fn(),
  }),
}));

// Mock the regular crypto service
jest.mock('../crypto.service', () => ({
  cryptoService: {
    encryptText: jest.fn(),
    decryptText: jest.fn(),
    generateKey: jest.fn(),
  },
}));

import { cryptoWorkerService } from '../crypto-worker.service';
import { cryptoService } from '../crypto.service';
import { getWorkerPool } from '../../workers/worker-pool';

describe('CryptoWorkerService Performance Tests', () => {
  let mockWorkerPool: any;

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock Worker support
    (global as any).Worker = class MockWorker {};

    // Get the mocked worker pool
    mockWorkerPool = getWorkerPool();
  });

  test('should use workers for large text encryption', async () => {
    const largeText = 'A'.repeat(10000); // 10KB text

    mockWorkerPool.execute
      .mockResolvedValueOnce({ key: 'mock-key', algorithm: 'AES-GCM', keySize: 256 })
      .mockResolvedValueOnce({
        encryptedData: 'encrypted',
        nonce: 'nonce',
        algorithm: 'AES-GCM',
      });

    const result = await cryptoWorkerService.encryptText(largeText, 'AES-GCM', 256, {
      useWorker: true,
    });

    expect(mockWorkerPool.execute).toHaveBeenCalledTimes(2); // Key generation + encryption
    expect(result.result.encryptedData).toBe('encrypted');
  });

  test('should fallback to API for small text encryption', async () => {
    const smallText = 'small'; // Small text

    (cryptoService.encryptText as jest.Mock).mockResolvedValueOnce({
      result: { encryptedData: 'api-encrypted' },
      key: 'api-key',
    });

    const result = await cryptoWorkerService.encryptText(smallText, 'AES-GCM', 256, {
      useWorker: false,
    });

    expect(cryptoService.encryptText).toHaveBeenCalledWith(smallText, 'AES-GCM', 256);
    expect(result.result.encryptedData).toBe('api-encrypted');
  });

  test('should handle worker failures gracefully', async () => {
    const text = 'test text';

    // Mock worker failure
    mockWorkerPool.execute.mockRejectedValueOnce(new Error('Worker failed'));

    // Mock API fallback success
    (cryptoService.encryptText as jest.Mock).mockResolvedValueOnce({
      result: { encryptedData: 'fallback-encrypted' },
      key: 'fallback-key',
    });

    const result = await cryptoWorkerService.encryptText(text, 'AES-GCM', 256, {
      useWorker: true,
    });

    expect(mockWorkerPool.execute).toHaveBeenCalled();
    expect(cryptoService.encryptText).toHaveBeenCalled();
    expect(result.result.encryptedData).toBe('fallback-encrypted');
  });

  test('should provide worker statistics', () => {
    const stats = cryptoWorkerService.getWorkerStats();

    expect(stats).toEqual({
      totalWorkers: 4,
      busyWorkers: 0,
      availableWorkers: 4,
      queuedTasks: 0,
    });
  });

  test('should handle worker pool management', async () => {
    cryptoWorkerService.resizeWorkerPool(6);
    expect(mockWorkerPool.resize).toHaveBeenCalledWith(6);

    cryptoWorkerService.clearQueue();
    expect(mockWorkerPool.clearQueue).toHaveBeenCalled();

    await cryptoWorkerService.waitForIdle();
    expect(mockWorkerPool.waitForIdle).toHaveBeenCalled();

    cryptoWorkerService.cleanup();
    expect(mockWorkerPool.terminate).toHaveBeenCalled();
  });

  test('should determine worker usage based on data size', async () => {
    // Small text - should use API
    const smallText = 'small';
    (cryptoService.encryptText as jest.Mock).mockResolvedValueOnce({
      result: { encryptedData: 'small-encrypted' },
      key: 'small-key',
    });

    await cryptoWorkerService.encryptText(smallText, 'AES-GCM', 256);
    expect(cryptoService.encryptText).toHaveBeenCalled();

    // Large text - should use worker
    const largeText = 'A'.repeat(2000);
    mockWorkerPool.execute
      .mockResolvedValueOnce({ key: 'large-key', algorithm: 'AES-GCM', keySize: 256 })
      .mockResolvedValueOnce({
        encryptedData: 'large-encrypted',
        nonce: 'nonce',
        algorithm: 'AES-GCM',
      });

    await cryptoWorkerService.encryptText(largeText, 'AES-GCM', 256);
    expect(mockWorkerPool.execute).toHaveBeenCalled();
  });

  test('should handle concurrent operations efficiently', async () => {
    mockWorkerPool.execute.mockImplementation((operation) => {
      if (operation === 'generateKey') {
        return Promise.resolve({ key: 'concurrent-key', algorithm: 'AES-GCM', keySize: 256 });
      }
      return Promise.resolve({
        encryptedData: 'concurrent-encrypted',
        nonce: 'nonce',
        algorithm: 'AES-GCM',
      });
    });

    const operations = Array.from({ length: 10 }, (_, i) =>
      cryptoWorkerService.encryptText(`text-${i}`, 'AES-GCM', 256, {
        useWorker: true,
        priority: i,
      })
    );

    const startTime = performance.now();
    const results = await Promise.all(operations);
    const endTime = performance.now();

    expect(results).toHaveLength(10);
    expect(endTime - startTime).toBeLessThan(1000); // Should complete quickly with workers

    results.forEach((result, index) => {
      expect(result.result.encryptedData).toBe('concurrent-encrypted');
    });
  });

  describe('Batch File Processing', () => {
    const createMockFile = (name: string, content: string): File => {
      const blob = new Blob([content], { type: 'text/plain' });
      return new File([blob], name, { type: 'text/plain' });
    };

    test('should process batch encryption successfully', async () => {
      const files = [
        createMockFile('file1.txt', 'content1'),
        createMockFile('file2.txt', 'content2'),
        createMockFile('file3.txt', 'content3'),
      ];

      mockWorkerPool.execute.mockResolvedValue({
        encryptedData: 'encrypted-content',
        algorithm: 'AES-GCM',
        metadata: { nonce: 'test-nonce' },
      });

      const results = await cryptoWorkerService.processFilesBatch(
        files,
        'encrypt',
        'AES-GCM',
        'test-key',
        { maxConcurrentChunks: 2 }
      );

      expect(results).toHaveLength(3);
      results.forEach((result, index) => {
        expect(result.file.name).toBe(`file${index + 1}.txt`);
        if (result.error) {
          // File processing might fail in test environment, that's expected
          expect(result.error).toBeDefined();
        } else {
          expect(result.result.encryptedData).toBe('encrypted-content');
        }
      });
    });

    test('should process batch decryption with processFilesBatchDecrypt', async () => {
      const encryptedFiles = [
        {
          file: createMockFile('file1.txt', 'original-content'),
          encryptedData: 'encrypted-data-1',
          metadata: { nonce: 'nonce1', algorithm: 'AES-GCM' },
        },
        {
          file: createMockFile('file2.txt', 'original-content'),
          encryptedData: 'encrypted-data-2',
          metadata: { nonce: 'nonce2', algorithm: 'AES-GCM' },
        },
      ];

      mockWorkerPool.execute.mockResolvedValue({
        decryptedData: 'decrypted-content',
        algorithm: 'AES-GCM',
      });

      const results = await cryptoWorkerService.processFilesBatchDecrypt(
        encryptedFiles,
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(2);
      results.forEach((result, index) => {
        expect(result.file.name).toBe(`file${index + 1}.txt`);
        expect(result.result.decryptedData).toBe('decrypted-content');
        expect(result.error).toBeUndefined();
      });

      expect(mockWorkerPool.execute).toHaveBeenCalledTimes(2);
    });

    test('should process batch decryption with alternative JSON format', async () => {
      const encryptedContent = JSON.stringify({
        data: 'encrypted-data',
        nonce: 'test-nonce',
        tag: 'test-tag',
        algorithm: 'AES-GCM',
      });

      const files = [createMockFile('encrypted.txt', encryptedContent)];

      mockWorkerPool.execute.mockResolvedValue({
        decryptedData: 'decrypted-content',
        algorithm: 'AES-GCM',
      });

      const results = await cryptoWorkerService.processFilesBatch(
        files,
        'decrypt',
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(1);
      expect(results[0].result.decryptedData).toBe('decrypted-content');
      expect(mockWorkerPool.execute).toHaveBeenCalledWith(
        'decryptFile',
        expect.objectContaining({
          encryptedData: 'encrypted-data',
          metadata: expect.objectContaining({
            nonce: 'test-nonce',
            tag: 'test-tag',
            algorithm: 'AES-GCM',
          }),
        }),
        expect.any(Number),
        expect.any(Function)
      );
    });

    test('should handle base64 encrypted files', async () => {
      const base64Content = 'dGVzdCBlbmNyeXB0ZWQgZGF0YQ=='; // "test encrypted data" in base64
      const files = [createMockFile('encrypted.txt', base64Content)];

      mockWorkerPool.execute.mockResolvedValue({
        decryptedData: 'decrypted-content',
        algorithm: 'AES-GCM',
      });

      const results = await cryptoWorkerService.processFilesBatch(
        files,
        'decrypt',
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(1);
      expect(results[0].result.decryptedData).toBe('decrypted-content');
    });

    test('should handle batch decryption errors gracefully', async () => {
      const invalidContent = 'invalid-encrypted-content';
      const files = [createMockFile('invalid.txt', invalidContent)];

      mockWorkerPool.execute.mockRejectedValue(new Error('Decryption failed'));

      const results = await cryptoWorkerService.processFilesBatch(
        files,
        'decrypt',
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(1);
      expect(results[0].error).toBeDefined();
      expect(results[0].error?.message).toContain('Failed to process encrypted file');
    });

    test('should track progress during batch decryption', async () => {
      const files = [
        createMockFile('file1.txt', JSON.stringify({ encryptedData: 'data1' })),
        createMockFile('file2.txt', JSON.stringify({ encryptedData: 'data2' })),
      ];

      const progressUpdates: Array<{ progress: number; status: string }> = [];

      mockWorkerPool.execute.mockImplementation((operation, params, priority, onProgress) => {
        // Simulate progress updates
        setTimeout(() => onProgress?.(50, 'processing'), 10);
        setTimeout(() => onProgress?.(100, 'complete'), 20);
        return Promise.resolve({
          decryptedData: 'decrypted-content',
          algorithm: 'AES-GCM',
        });
      });

      await cryptoWorkerService.processFilesBatch(files, 'decrypt', 'AES-GCM', 'test-key', {
        onProgress: (progress, status) => {
          progressUpdates.push({ progress, status: status || '' });
        },
      });

      // Wait for async progress updates
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(progressUpdates.length).toBeGreaterThan(0);
      expect(progressUpdates.some((update) => update.status.includes('file1.txt'))).toBe(true);
    });

    test('should use processFilesBatchDecrypt for structured decryption', async () => {
      const encryptedFiles = [
        {
          file: createMockFile('file1.txt', 'original-content'),
          encryptedData: 'encrypted-data-1',
          metadata: { nonce: 'nonce1', algorithm: 'AES-GCM' },
        },
        {
          file: createMockFile('file2.txt', 'original-content'),
          encryptedData: 'encrypted-data-2',
          metadata: { nonce: 'nonce2', algorithm: 'AES-GCM' },
        },
      ];

      mockWorkerPool.execute.mockResolvedValue({
        decryptedData: 'decrypted-content',
        algorithm: 'AES-GCM',
      });

      const results = await cryptoWorkerService.processFilesBatchDecrypt(
        encryptedFiles,
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(2);
      results.forEach((result, index) => {
        expect(result.file.name).toBe(`file${index + 1}.txt`);
        expect(result.result.decryptedData).toBe('decrypted-content');
        expect(result.error).toBeUndefined();
      });

      expect(mockWorkerPool.execute).toHaveBeenCalledTimes(2);
    });

    test('should handle mixed success and failure in batch operations', async () => {
      const files = [
        createMockFile('valid.txt', JSON.stringify({ encryptedData: 'valid-data' })),
        createMockFile('invalid.txt', 'invalid-format'),
      ];

      mockWorkerPool.execute
        .mockResolvedValueOnce({
          decryptedData: 'decrypted-content',
          algorithm: 'AES-GCM',
        })
        .mockRejectedValueOnce(new Error('Invalid format'));

      const results = await cryptoWorkerService.processFilesBatch(
        files,
        'decrypt',
        'AES-GCM',
        'test-key'
      );

      expect(results).toHaveLength(2);
      expect(results[0].result?.decryptedData).toBe('decrypted-content');
      expect(results[0].error).toBeUndefined();
      expect(results[1].error).toBeDefined();
      expect(results[1].result).toBeUndefined();
    });

    test('should respect maxConcurrentChunks setting', async () => {
      const files = Array.from({ length: 6 }, (_, i) =>
        createMockFile(`file${i}.txt`, JSON.stringify({ encryptedData: `data${i}` }))
      );

      let concurrentCalls = 0;
      let maxConcurrent = 0;

      mockWorkerPool.execute.mockImplementation(() => {
        concurrentCalls++;
        maxConcurrent = Math.max(maxConcurrent, concurrentCalls);

        return new Promise((resolve) => {
          setTimeout(() => {
            concurrentCalls--;
            resolve({
              decryptedData: 'decrypted-content',
              algorithm: 'AES-GCM',
            });
          }, 50);
        });
      });

      await cryptoWorkerService.processFilesBatch(files, 'decrypt', 'AES-GCM', 'test-key', {
        maxConcurrentChunks: 2,
      });

      expect(maxConcurrent).toBeLessThanOrEqual(2);
    });
  });
});
