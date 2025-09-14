/**
 * API integration tests using MSW (Mock Service Worker)
 */

import { apiClient } from '../client';
import { cryptoService } from '../../services/crypto.service';
import { hashService } from '../../services/hash.service';
import { server } from '../../testing/msw-server';
import { http, HttpResponse } from 'msw';

describe('API Integration Tests', () => {
  describe('Crypto API Integration', () => {
    it('should get algorithms from API', async () => {
      const algorithms = await cryptoService.getAlgorithms();

      expect(algorithms).toHaveLength(7);
      expect(algorithms[0]).toHaveProperty('id');
      expect(algorithms[0]).toHaveProperty('name');
      expect(algorithms[0]).toHaveProperty('type');
      expect(algorithms[0]).toHaveProperty('key_sizes');
    });

    it('should encrypt data via API', async () => {
      const result = await cryptoService.encrypt({
        data: btoa('test data'),
        algorithm: 'AES-GCM',
        key: 'test_key',
      });

      expect(result).toHaveProperty('encrypted_data');
      expect(result).toHaveProperty('nonce');
      expect(result).toHaveProperty('tag');
      expect(result.algorithm).toBe('AES-GCM');
    });

    it('should decrypt data via API', async () => {
      // First encrypt some data
      const encryptResult = await cryptoService.encrypt({
        data: btoa('test data'),
        algorithm: 'AES-GCM',
        key: 'test_key',
      });

      // Then decrypt it
      const decryptResult = await cryptoService.decrypt({
        encrypted_data: encryptResult.encrypted_data,
        algorithm: 'AES-GCM',
        key: 'test_key',
        nonce: encryptResult.nonce,
        tag: encryptResult.tag,
      });

      expect(decryptResult).toHaveProperty('decrypted_data');
      expect(atob(decryptResult.decrypted_data)).toBe('test data');
    });

    it('should generate key pair via API', async () => {
      const keyPair = await cryptoService.generateKey({
        algorithm: 'RSA',
        key_size: 2048,
      });

      expect(keyPair).toHaveProperty('public_key');
      expect(keyPair).toHaveProperty('private_key');
      expect(keyPair.algorithm).toBe('RSA');
      expect(keyPair.key_size).toBe(2048);
    });

    it('should handle encryption workflow end-to-end', async () => {
      // 1. Generate key
      const keyPair = await cryptoService.generateKey({
        algorithm: 'AES-GCM',
        key_size: 256,
      });

      // 2. Encrypt text
      const plaintext = 'Hello, World!';
      const encryptResult = await cryptoService.encrypt({
        data: btoa(plaintext),
        algorithm: 'AES-GCM',
        key: keyPair.private_key,
      });

      // 3. Decrypt text
      const decryptResult = await cryptoService.decrypt({
        encrypted_data: encryptResult.encrypted_data,
        algorithm: 'AES-GCM',
        key: keyPair.private_key,
        nonce: encryptResult.nonce,
        tag: encryptResult.tag,
      });

      // 4. Verify result
      expect(atob(decryptResult.decrypted_data)).toBe(plaintext);
    });
  });

  describe('Hash API Integration', () => {
    it('should hash data via API', async () => {
      const result = await hashService.hash('test data', 'SHA-256');

      expect(result).toHaveProperty('hash');
      expect(result).toHaveProperty('algorithm');
      expect(result).toHaveProperty('timestamp');
      expect(result.algorithm).toBe('SHA-256');
    });

    it('should hash file via API', async () => {
      const testFile = new File(['file content'], 'test.txt', { type: 'text/plain' });

      const result = await hashService.hashFile(testFile, 'SHA-256');

      expect(result).toHaveProperty('hash');
      expect(result).toHaveProperty('algorithm');
      expect(result).toHaveProperty('filename');
      expect(result.filename).toBe('test.txt');
    });

    it('should handle different hash algorithms', async () => {
      const testData = 'test data for hashing';
      const algorithms = ['SHA-256', 'SHA-512', 'MD5', 'BLAKE2b'];

      for (const algorithm of algorithms) {
        const result = await hashService.hash(testData, algorithm);

        expect(result.algorithm).toBe(algorithm);
        expect(result.hash).toBeTruthy();
      }
    });
  });

  describe('File Operations Integration', () => {
    it('should upload file for processing', async () => {
      const testFile = new File(['test content'], 'test.txt', { type: 'text/plain' });

      const result = await apiClient.uploadFile('/files/upload', testFile, {
        operation: 'encrypt',
        algorithm: 'AES-GCM',
      });

      expect(result).toHaveProperty('job_id');
      expect(result).toHaveProperty('status');
      expect(result.status).toBe('processing');
    });

    it('should download processed file', async () => {
      const blob = await apiClient.downloadFile('/files/download/test_job_id');

      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('application/octet-stream');
    });
  });

  describe('Network Monitoring Integration', () => {
    it('should get network statistics', async () => {
      const stats = await apiClient.get('/network/stats');

      expect(stats).toHaveProperty('bytes_received');
      expect(stats).toHaveProperty('bytes_sent');
      expect(stats).toHaveProperty('packets_received');
      expect(stats).toHaveProperty('packets_sent');
      expect(stats).toHaveProperty('active_connections');
      expect(stats).toHaveProperty('timestamp');
    });

    it('should get performance metrics', async () => {
      const metrics = await apiClient.get('/performance');

      expect(metrics).toHaveProperty('cpu_usage');
      expect(metrics).toHaveProperty('memory_usage');
      expect(metrics).toHaveProperty('disk_usage');
      expect(metrics).toHaveProperty('network_latency');
      expect(metrics).toHaveProperty('timestamp');
    });
  });

  describe('Error Handling Integration', () => {
    it('should handle API errors correctly', async () => {
      await expect(apiClient.post('/test/error')).rejects.toThrow();

      try {
        await apiClient.post('/test/error');
      } catch (error: any) {
        expect(error.status).toBe(400);
        expect(error.code).toBe('TEST_ERROR');
        expect(error.message).toBe('This is a test error');
      }
    });

    it('should handle rate limiting', async () => {
      await expect(apiClient.post('/test/rate-limit')).rejects.toThrow();

      try {
        await apiClient.post('/test/rate-limit');
      } catch (error: any) {
        expect(error.status).toBe(429);
        expect(error.code).toBe('RATE_LIMIT_EXCEEDED');
      }
    });

    it('should handle network errors', async () => {
      // Temporarily override handler to simulate network error
      server.use(
        http.get('http://localhost:8000/api/network-error', () => {
          return HttpResponse.error();
        })
      );

      await expect(apiClient.get('/network-error')).rejects.toThrow();
    });

    it('should handle timeout errors', async () => {
      // Override handler to simulate slow response
      server.use(
        http.get('http://localhost:8000/api/slow-endpoint', async () => {
          await new Promise((resolve) => setTimeout(resolve, 35000)); // Longer than default timeout
          return HttpResponse.json({ data: 'slow response' });
        })
      );

      await expect(apiClient.get('/slow-endpoint')).rejects.toThrow();
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle multiple concurrent encryption requests', async () => {
      const requests = Array.from({ length: 10 }, (_, i) =>
        cryptoService.encrypt({
          data: btoa(`test data ${i}`),
          algorithm: 'AES-GCM',
          key: 'test_key',
        })
      );

      const results = await Promise.all(requests);

      expect(results).toHaveLength(10);
      results.forEach((result, index) => {
        expect(result).toHaveProperty('encrypted_data');
        expect(result.algorithm).toBe('AES-GCM');
      });
    });

    it('should handle mixed operation types concurrently', async () => {
      const operations = [
        cryptoService.getAlgorithms(),
        cryptoService.generateKey({ algorithm: 'AES-GCM', key_size: 256 }),
        hashService.hash('test data', 'SHA-256'),
        apiClient.get('/network/stats'),
        apiClient.get('/performance'),
      ];

      const results = await Promise.all(operations);

      expect(results).toHaveLength(5);
      expect(Array.isArray(results[0])).toBe(true); // algorithms
      expect(results[1]).toHaveProperty('private_key'); // key pair
      expect(results[2]).toHaveProperty('hash'); // hash result
      expect(results[3]).toHaveProperty('bytes_received'); // network stats
      expect(results[4]).toHaveProperty('cpu_usage'); // performance metrics
    });
  });

  describe('Data Validation', () => {
    it('should validate encryption request data', async () => {
      const validRequest = {
        data: btoa('valid data'),
        algorithm: 'AES-GCM',
        key: 'valid_key',
      };

      const result = await cryptoService.encrypt(validRequest);
      expect(result).toHaveProperty('encrypted_data');
    });

    it('should validate key generation parameters', async () => {
      const validRequest = {
        algorithm: 'RSA',
        key_size: 2048,
      };

      const result = await cryptoService.generateKey(validRequest);
      expect(result.key_size).toBe(2048);
      expect(result.algorithm).toBe('RSA');
    });

    it('should validate hash request data', async () => {
      const result = await hashService.hash('valid data', 'SHA-256');
      expect(result.algorithm).toBe('SHA-256');
      expect(typeof result.hash).toBe('string');
    });
  });

  describe('Response Format Validation', () => {
    it('should return properly formatted encryption response', async () => {
      const result = await cryptoService.encrypt({
        data: btoa('test'),
        algorithm: 'AES-GCM',
        key: 'key',
      });

      // Validate response structure
      expect(typeof result.encrypted_data).toBe('string');
      expect(typeof result.nonce).toBe('string');
      expect(typeof result.tag).toBe('string');
      expect(typeof result.algorithm).toBe('string');
      expect(typeof result.key_id).toBe('string');
      expect(typeof result.timestamp).toBe('string');

      // Validate timestamp format
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });

    it('should return properly formatted hash response', async () => {
      const result = await hashService.hash('test', 'SHA-256');

      expect(typeof result.hash).toBe('string');
      expect(typeof result.algorithm).toBe('string');
      expect(typeof result.timestamp).toBe('string');

      // Validate timestamp format
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });

    it('should return properly formatted key generation response', async () => {
      const result = await cryptoService.generateKey({
        algorithm: 'RSA',
        key_size: 2048,
      });

      expect(typeof result.public_key).toBe('string');
      expect(typeof result.private_key).toBe('string');
      expect(typeof result.algorithm).toBe('string');
      expect(typeof result.key_size).toBe('number');
      expect(typeof result.key_id).toBe('string');
      expect(typeof result.created_at).toBe('string');

      // Validate timestamp format
      expect(new Date(result.created_at).toISOString()).toBe(result.created_at);
    });
  });

  describe('Performance Integration', () => {
    it('should complete encryption operations within reasonable time', async () => {
      const startTime = performance.now();

      await cryptoService.encrypt({
        data: btoa('performance test data'),
        algorithm: 'AES-GCM',
        key: 'test_key',
      });

      const duration = performance.now() - startTime;
      expect(duration).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should handle large data efficiently', async () => {
      const largeData = 'a'.repeat(10000); // 10KB
      const startTime = performance.now();

      const result = await hashService.hash(largeData, 'SHA-256');

      const duration = performance.now() - startTime;
      expect(duration).toBeLessThan(500); // Should complete within 500ms
      expect(result.hash).toBeTruthy();
    });
  });
});
