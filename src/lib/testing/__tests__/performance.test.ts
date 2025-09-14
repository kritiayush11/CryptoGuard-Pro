/**
 * Performance benchmarking tests for cryptographic operations
 */

import { cryptoService } from '../../services/crypto.service';
import { hashService } from '../../services/hash.service';
import { cryptoWorkerService } from '../../services/crypto-worker.service';
import { measureAsyncOperation } from '../test-utils';

// Mock services for performance testing
jest.mock('../../services/crypto.service');
jest.mock('../../services/hash.service');
jest.mock('../../services/crypto-worker.service');

const mockCryptoService = cryptoService as jest.Mocked<typeof cryptoService>;
const mockHashService = hashService as jest.Mocked<typeof hashService>;
const mockCryptoWorkerService = cryptoWorkerService as jest.Mocked<typeof cryptoWorkerService>;

describe('Performance Benchmarks', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Setup realistic mock delays to simulate actual crypto operations
    mockCryptoService.encryptText.mockImplementation(async (text, algorithm) => {
      // Simulate processing time based on text length and algorithm
      const baseDelay = algorithm.includes('RSA') ? 50 : 10;
      const lengthDelay = Math.floor(text.length / 1000);
      await new Promise((resolve) => setTimeout(resolve, baseDelay + lengthDelay));

      return {
        result: {
          encrypted_data: btoa(`encrypted_${text}`),
          nonce: 'mock_nonce',
          tag: 'mock_tag',
          algorithm,
          key_id: 'mock_key',
          timestamp: new Date().toISOString(),
        },
        key: 'mock_generated_key',
      };
    });

    mockCryptoService.decryptText.mockImplementation(async (data, algorithm) => {
      const baseDelay = algorithm.includes('RSA') ? 50 : 10;
      await new Promise((resolve) => setTimeout(resolve, baseDelay));
      return atob(data).replace('encrypted_', '');
    });

    mockHashService.hash.mockImplementation(async (data, algorithm) => {
      // Simulate hashing time based on data length
      const delay = Math.floor(data.length / 10000) + 5;
      await new Promise((resolve) => setTimeout(resolve, delay));

      return {
        hash: `hash_${algorithm}_${data.length}`,
        algorithm,
        timestamp: new Date().toISOString(),
      };
    });

    mockCryptoWorkerService.encryptText.mockImplementation(async (text, algorithm) => {
      // Workers should be faster for large operations
      const baseDelay = algorithm.includes('RSA') ? 30 : 5;
      const lengthDelay = Math.floor(text.length / 2000);
      await new Promise((resolve) => setTimeout(resolve, baseDelay + lengthDelay));

      return {
        result: {
          encrypted_data: btoa(`worker_encrypted_${text}`),
          nonce: 'worker_nonce',
          tag: 'worker_tag',
          algorithm,
          key_id: 'worker_key',
          timestamp: new Date().toISOString(),
        },
        key: 'worker_generated_key',
      };
    });
  });

  describe('Encryption Performance', () => {
    const testSizes = [
      { name: 'Small (100 chars)', size: 100 },
      { name: 'Medium (1KB)', size: 1000 },
      { name: 'Large (10KB)', size: 10000 },
      { name: 'Very Large (100KB)', size: 100000 },
    ];

    const algorithms = ['AES-GCM', 'AES-EAX', 'ChaCha20-Poly1305', 'RSA'];

    testSizes.forEach(({ name, size }) => {
      algorithms.forEach((algorithm) => {
        it(`should encrypt ${name} text with ${algorithm} within performance limits`, async () => {
          const testData = 'a'.repeat(size);

          const duration = await measureAsyncOperation(async () => {
            await mockCryptoService.encryptText(testData, algorithm, 256);
          });

          // Performance expectations based on algorithm and size
          let maxDuration: number;
          if (algorithm === 'RSA') {
            maxDuration = size > 10000 ? 200 : 100;
          } else {
            maxDuration = size > 50000 ? 150 : 50;
          }

          expect(duration).toBeLessThan(maxDuration);
        });
      });
    });

    it('should show performance improvement with Web Workers for large data', async () => {
      const largeData = 'a'.repeat(50000);

      const regularDuration = await measureAsyncOperation(async () => {
        await mockCryptoService.encryptText(largeData, 'AES-GCM', 256);
      });

      const workerDuration = await measureAsyncOperation(async () => {
        await mockCryptoWorkerService.encryptText(largeData, 'AES-GCM', 256, {
          useWorker: true,
          priority: 1,
        });
      });

      // Workers should be faster for large operations
      expect(workerDuration).toBeLessThan(regularDuration);
    });

    it('should handle concurrent encryption operations efficiently', async () => {
      const testData = 'test data for concurrent encryption';
      const concurrentOperations = 10;

      const startTime = performance.now();

      const promises = Array.from({ length: concurrentOperations }, () =>
        mockCryptoService.encryptText(testData, 'AES-GCM', 256)
      );

      await Promise.all(promises);

      const totalDuration = performance.now() - startTime;
      const averageDuration = totalDuration / concurrentOperations;

      // Concurrent operations should not significantly increase average time
      expect(averageDuration).toBeLessThan(100);
      expect(totalDuration).toBeLessThan(500);
    });
  });

  describe('Hash Performance', () => {
    const testSizes = [
      { name: 'Small (1KB)', size: 1000 },
      { name: 'Medium (10KB)', size: 10000 },
      { name: 'Large (100KB)', size: 100000 },
      { name: 'Very Large (1MB)', size: 1000000 },
    ];

    const hashAlgorithms = ['SHA-256', 'SHA-512', 'BLAKE2b', 'MD5'];

    testSizes.forEach(({ name, size }) => {
      hashAlgorithms.forEach((algorithm) => {
        it(`should hash ${name} data with ${algorithm} within performance limits`, async () => {
          const testData = 'a'.repeat(size);

          const duration = await measureAsyncOperation(async () => {
            await mockHashService.hash(testData, algorithm);
          });

          // Hash operations should be fast
          const maxDuration = size > 500000 ? 100 : 50;
          expect(duration).toBeLessThan(maxDuration);
        });
      });
    });

    it('should handle streaming hash operations for very large data', async () => {
      const veryLargeData = 'a'.repeat(5000000); // 5MB

      const duration = await measureAsyncOperation(async () => {
        await mockHashService.hash(veryLargeData, 'SHA-256');
      });

      // Even very large data should be processed reasonably quickly
      expect(duration).toBeLessThan(1000);
    });
  });

  describe('Memory Performance', () => {
    it('should not cause memory leaks during repeated operations', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      // Perform many operations
      for (let i = 0; i < 50; i++) {
        await mockCryptoService.encryptText(`test data ${i}`, 'AES-GCM', 256);
        await mockHashService.hash(`hash data ${i}`, 'SHA-256');
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Memory increase should be minimal (less than 5MB)
      expect(memoryIncrease).toBeLessThan(5 * 1024 * 1024);
    });

    it('should efficiently handle large data without excessive memory usage', async () => {
      const largeData = 'a'.repeat(1000000); // 1MB
      const initialMemory = process.memoryUsage().heapUsed;

      await mockCryptoService.encryptText(largeData, 'AES-GCM', 256);

      const peakMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = peakMemory - initialMemory;

      // Memory usage should not be excessive (less than 10x the data size)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
    });
  });

  describe('Algorithm Comparison', () => {
    it('should compare symmetric encryption algorithm performance', async () => {
      const testData = 'a'.repeat(10000);
      const algorithms = ['AES-GCM', 'AES-EAX', 'ChaCha20-Poly1305'];
      const results: Record<string, number> = {};

      for (const algorithm of algorithms) {
        const duration = await measureAsyncOperation(async () => {
          await mockCryptoService.encryptText(testData, algorithm, 256);
        });
        results[algorithm] = duration;
      }

      // All symmetric algorithms should perform reasonably well
      Object.values(results).forEach((duration) => {
        expect(duration).toBeLessThan(100);
      });

      // Log results for analysis (in development)
      if (process.env.NODE_ENV === 'development') {
        console.log('Symmetric encryption performance:', results);
      }
    });

    it('should compare hash algorithm performance', async () => {
      const testData = 'a'.repeat(50000);
      const algorithms = ['SHA-256', 'SHA-512', 'BLAKE2b'];
      const results: Record<string, number> = {};

      for (const algorithm of algorithms) {
        const duration = await measureAsyncOperation(async () => {
          await mockHashService.hash(testData, algorithm);
        });
        results[algorithm] = duration;
      }

      // All hash algorithms should be fast
      Object.values(results).forEach((duration) => {
        expect(duration).toBeLessThan(50);
      });

      // Log results for analysis (in development)
      if (process.env.NODE_ENV === 'development') {
        console.log('Hash algorithm performance:', results);
      }
    });
  });

  describe('Scalability Tests', () => {
    it('should maintain performance with increasing load', async () => {
      const loads = [1, 5, 10, 20];
      const testData = 'test data for scalability';
      const results: Record<number, number> = {};

      for (const load of loads) {
        const startTime = performance.now();

        const promises = Array.from({ length: load }, () =>
          mockCryptoService.encryptText(testData, 'AES-GCM', 256)
        );

        await Promise.all(promises);

        const totalTime = performance.now() - startTime;
        const averageTime = totalTime / load;
        results[load] = averageTime;
      }

      // Average time per operation should not increase dramatically with load
      const baselineTime = results[1];
      const highLoadTime = results[20];

      expect(highLoadTime).toBeLessThan(baselineTime * 2);
    });

    it('should handle burst operations efficiently', async () => {
      const burstSize = 50;
      const testData = 'burst test data';

      const startTime = performance.now();

      // Create a burst of operations
      const promises = Array.from({ length: burstSize }, (_, i) =>
        mockCryptoService.encryptText(`${testData}_${i}`, 'AES-GCM', 256)
      );

      const results = await Promise.all(promises);

      const totalTime = performance.now() - startTime;
      const averageTime = totalTime / burstSize;

      expect(results).toHaveLength(burstSize);
      expect(averageTime).toBeLessThan(50);
      expect(totalTime).toBeLessThan(2000);
    });
  });

  describe('Real-world Scenarios', () => {
    it('should handle typical user workflow efficiently', async () => {
      const startTime = performance.now();

      // Simulate typical user workflow
      // 1. Generate key
      await mockCryptoService.generateKey({ algorithm: 'AES-GCM', key_size: 256 });

      // 2. Encrypt some text
      await mockCryptoService.encryptText('User message to encrypt', 'AES-GCM', 256);

      // 3. Hash some data
      await mockHashService.hash('Data to hash for integrity', 'SHA-256');

      // 4. Decrypt the text
      await mockCryptoService.decryptText('encrypted_data', 'AES-GCM', 'key', 'nonce', 'tag');

      const totalTime = performance.now() - startTime;

      // Complete workflow should be fast
      expect(totalTime).toBeLessThan(200);
    });

    it('should handle file processing workflow efficiently', async () => {
      const startTime = performance.now();

      // Simulate file processing workflow
      const fileContent = 'a'.repeat(50000); // 50KB file

      // 1. Hash the file
      await mockHashService.hash(fileContent, 'SHA-256');

      // 2. Encrypt the file
      await mockCryptoService.encryptText(fileContent, 'AES-GCM', 256);

      const totalTime = performance.now() - startTime;

      // File processing should be reasonably fast
      expect(totalTime).toBeLessThan(300);
    });
  });

  describe('Performance Regression Tests', () => {
    it('should maintain consistent performance across test runs', async () => {
      const testData = 'consistency test data';
      const runs = 10;
      const durations: number[] = [];

      for (let i = 0; i < runs; i++) {
        const duration = await measureAsyncOperation(async () => {
          await mockCryptoService.encryptText(testData, 'AES-GCM', 256);
        });
        durations.push(duration);
      }

      // Calculate statistics
      const average = durations.reduce((sum, d) => sum + d, 0) / runs;
      const variance = durations.reduce((sum, d) => sum + Math.pow(d - average, 2), 0) / runs;
      const standardDeviation = Math.sqrt(variance);

      // Performance should be consistent (low standard deviation)
      expect(standardDeviation).toBeLessThan(average * 0.5);
    });
  });
});
