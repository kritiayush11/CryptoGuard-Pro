/**
 * Performance tests for HashWorkerService
 */

// Mock the worker pool
const mockWorkerPool = {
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
};

jest.mock('../../workers/worker-pool', () => ({
  getWorkerPool: () => mockWorkerPool,
}));

// Mock the regular hash service
const mockHashService = {
  hashText: jest.fn(),
  hashFile: jest.fn(),
  hashFileStreaming: jest.fn(),
  compareHashes: jest.fn(),
  generateMultipleHashes: jest.fn(),
  getRecommendedAlgorithm: jest.fn(),
};

jest.mock('../hash.service', () => ({
  hashService: mockHashService,
}));

import { hashWorkerService } from '../hash-worker.service';

describe('HashWorkerService Performance Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mock Worker support
    (global as any).Worker = class MockWorker {};
  });

  test('should use workers for large text hashing', async () => {
    const largeText = 'A'.repeat(10000); // 10KB text

    mockWorkerPool.execute.mockResolvedValueOnce({
      hash: 'worker-hash',
      algorithm: 'sha256',
      timestamp: new Date().toISOString(),
    });

    const result = await hashWorkerService.hashText(largeText, 'sha256', undefined, {
      useWorker: true,
    });

    expect(mockWorkerPool.execute).toHaveBeenCalledWith(
      'hash',
      { text: largeText, algorithm: 'sha256', salt: undefined },
      0,
      undefined
    );
    expect(result.hash).toBe('worker-hash');
  });

  test('should fallback to API for small text hashing', async () => {
    const smallText = 'small'; // Small text

    mockHashService.hashText.mockResolvedValueOnce({
      hash: 'api-hash',
      algorithm: 'sha256',
      timestamp: new Date().toISOString(),
    });

    const result = await hashWorkerService.hashText(smallText, 'sha256', undefined, {
      useWorker: false,
    });

    expect(mockHashService.hashText).toHaveBeenCalledWith(smallText, 'sha256', undefined);
    expect(result.hash).toBe('api-hash');
  });

  test('should handle file hashing with progress tracking', async () => {
    const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });

    let progressCallback: ((progress: number, status?: string) => void) | undefined;

    mockWorkerPool.execute.mockImplementation((type, data, priority, onProgress) => {
      progressCallback = onProgress;

      // Simulate progress updates
      setTimeout(() => {
        if (progressCallback) {
          progressCallback(25, 'Reading file...');
          progressCallback(50, 'Processing chunks...');
          progressCallback(75, 'Finalizing hash...');
          progressCallback(100, 'Complete');
        }
      }, 10);

      return Promise.resolve({
        hash: 'file-hash',
        algorithm: 'sha256',
        timestamp: new Date().toISOString(),
      });
    });

    const progressUpdates: Array<{ progress: number; status?: string }> = [];

    const result = await hashWorkerService.hashFile(mockFile, 'sha256', {
      onProgress: (progress, status) => {
        progressUpdates.push({ progress, status });
      },
    });

    expect(result.hash).toBe('file-hash');
    expect(progressUpdates.length).toBeGreaterThan(0);
    expect(progressUpdates[progressUpdates.length - 1].progress).toBe(100);
  });

  test('should generate multiple hashes concurrently', async () => {
    const data = 'test data';
    const algorithms = ['sha256', 'sha512', 'md5'];

    mockWorkerPool.executeBatch.mockResolvedValueOnce([
      { hash: 'sha256-hash', algorithm: 'sha256', timestamp: new Date().toISOString() },
      { hash: 'sha512-hash', algorithm: 'sha512', timestamp: new Date().toISOString() },
      { hash: 'md5-hash', algorithm: 'md5', timestamp: new Date().toISOString() },
    ]);

    const results = await hashWorkerService.generateMultipleHashes(data, algorithms, {
      useWorker: true,
    });

    expect(mockWorkerPool.executeBatch).toHaveBeenCalledWith([
      { type: 'hash', data: { text: data, algorithm: 'sha256' }, priority: 0 },
      { type: 'hash', data: { text: data, algorithm: 'sha512' }, priority: 0 },
      { type: 'hash', data: { text: data, algorithm: 'md5' }, priority: 0 },
    ]);

    expect(results).toEqual({
      sha256: { hash: 'sha256-hash', algorithm: 'sha256', timestamp: expect.any(String) },
      sha512: { hash: 'sha512-hash', algorithm: 'sha512', timestamp: expect.any(String) },
      md5: { hash: 'md5-hash', algorithm: 'md5', timestamp: expect.any(String) },
    });
  });

  test('should handle worker failures gracefully', async () => {
    const text = 'test text';

    // Mock worker failure
    mockWorkerPool.execute.mockRejectedValueOnce(new Error('Worker failed'));

    // Mock API fallback success
    mockHashService.hashText.mockResolvedValueOnce({
      hash: 'fallback-hash',
      algorithm: 'sha256',
      timestamp: new Date().toISOString(),
    });

    const result = await hashWorkerService.hashText(text, 'sha256', undefined, {
      useWorker: true,
    });

    expect(mockWorkerPool.execute).toHaveBeenCalled();
    expect(mockHashService.hashText).toHaveBeenCalled();
    expect(result.hash).toBe('fallback-hash');
  });

  test('should verify file integrity using workers', async () => {
    const mockFile = new File(['test content'], 'test.txt');
    const expectedChecksum = 'expected-hash';

    mockWorkerPool.execute.mockResolvedValueOnce({
      hash: expectedChecksum,
      algorithm: 'sha256',
      timestamp: new Date().toISOString(),
    });

    mockHashService.compareHashes.mockReturnValueOnce(true);

    const isValid = await hashWorkerService.verifyFileIntegrity(
      mockFile,
      expectedChecksum,
      'sha256',
      { useWorker: true }
    );

    expect(isValid).toBe(true);
    expect(mockHashService.compareHashes).toHaveBeenCalledWith(expectedChecksum, expectedChecksum);
  });

  test('should handle concurrent hash operations efficiently', async () => {
    mockWorkerPool.execute.mockImplementation((type, data) =>
      Promise.resolve({
        hash: `hash-${data.text}`,
        algorithm: data.algorithm,
        timestamp: new Date().toISOString(),
      })
    );

    const operations = Array.from({ length: 20 }, (_, i) =>
      hashWorkerService.hashText(`text-${i}`, 'sha256', undefined, {
        useWorker: true,
        priority: i % 3, // Vary priorities
      })
    );

    const startTime = performance.now();
    const results = await Promise.all(operations);
    const endTime = performance.now();

    expect(results).toHaveLength(20);
    expect(endTime - startTime).toBeLessThan(1000); // Should complete quickly with workers

    results.forEach((result, index) => {
      expect(result.hash).toBe(`hash-text-${index}`);
      expect(result.algorithm).toBe('sha256');
    });
  });
});
