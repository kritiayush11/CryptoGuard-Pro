/**
 * Comprehensive unit tests for Hash service
 */

import { HashService } from '../hash.service';
import { apiClient } from '../../api/client';

// Mock the API client
jest.mock('../../api/client');
const mockApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('HashService', () => {
  let service: HashService;

  beforeEach(() => {
    service = new HashService();
    jest.clearAllMocks();
  });

  describe('hash', () => {
    it('should hash data using specified algorithm', async () => {
      const mockResult = {
        hash: 'abcdef123456',
        algorithm: 'SHA-256',
        timestamp: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.hash({
        data: btoa('test data'),
        algorithm: 'SHA-256',
      });

      expect(mockApiClient.post).toHaveBeenCalledWith('/hash/hash', {
        data: btoa('test data'),
        algorithm: 'SHA-256',
      });
      expect(result).toEqual(mockResult);
    });

    it('should handle different algorithms', async () => {
      const algorithms = ['SHA-256', 'SHA-512', 'MD5', 'BLAKE2b'];

      for (const algorithm of algorithms) {
        const mockResult = {
          hash: `hash_${algorithm}`,
          algorithm,
          timestamp: new Date().toISOString(),
        };

        mockApiClient.post.mockResolvedValueOnce(mockResult);

        const result = await service.hash({
          data: btoa('test data'),
          algorithm,
        });

        expect(result.algorithm).toBe(algorithm);
        expect(result.hash).toBe(`hash_${algorithm}`);
      }
    });

    it('should base64 encode input data', async () => {
      const testData = 'Hello, World! 🌍';
      const expectedEncoded = btoa(testData);

      mockApiClient.post.mockResolvedValueOnce({
        hash: 'test_hash',
        algorithm: 'SHA-256',
        timestamp: new Date().toISOString(),
      });

      await service.hash(testData, 'SHA-256');

      expect(mockApiClient.post).toHaveBeenCalledWith('/hash/hash', {
        data: expectedEncoded,
        algorithm: 'SHA-256',
      });
    });

    it('should handle empty string input', async () => {
      const mockResult = {
        hash: 'empty_hash',
        algorithm: 'SHA-256',
        timestamp: new Date().toISOString(),
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.hash('', 'SHA-256');

      expect(mockApiClient.post).toHaveBeenCalledWith('/hash/hash', {
        data: btoa(''),
        algorithm: 'SHA-256',
      });
      expect(result).toEqual(mockResult);
    });

    it('should handle API errors', async () => {
      const apiError = new Error('Hash calculation failed');
      mockApiClient.post.mockRejectedValueOnce(apiError);

      await expect(service.hash('test data', 'SHA-256')).rejects.toThrow('Hash calculation failed');
    });
  });

  describe('hashFile', () => {
    it('should hash file using multipart upload', async () => {
      const mockFile = new File(['file content'], 'test.txt', { type: 'text/plain' });
      const mockResult = {
        hash: 'file_hash_123',
        algorithm: 'SHA-256',
        filename: 'test.txt',
        size: 12,
        timestamp: new Date().toISOString(),
      };

      mockApiClient.uploadFile.mockResolvedValueOnce(mockResult);

      const result = await service.hashFile(mockFile, 'SHA-256');

      expect(mockApiClient.uploadFile).toHaveBeenCalledWith('/hash/file', mockFile, {
        algorithm: 'SHA-256',
      });
      expect(result).toEqual(mockResult);
    });

    it('should handle different file types', async () => {
      const files = [
        new File(['text content'], 'test.txt', { type: 'text/plain' }),
        new File([new ArrayBuffer(100)], 'binary.bin', { type: 'application/octet-stream' }),
        new File(['{"key": "value"}'], 'data.json', { type: 'application/json' }),
      ];

      for (const file of files) {
        const mockResult = {
          hash: `hash_${file.name}`,
          algorithm: 'SHA-256',
          filename: file.name,
          size: file.size,
          timestamp: new Date().toISOString(),
        };

        mockApiClient.uploadFile.mockResolvedValueOnce(mockResult);

        const result = await service.hashFile(file, 'SHA-256');

        expect(result.filename).toBe(file.name);
        expect(result.hash).toBe(`hash_${file.name}`);
      }
    });

    it('should handle large files', async () => {
      // Create a large file (1MB)
      const largeContent = new Array(1024 * 1024).fill('a').join('');
      const largeFile = new File([largeContent], 'large.txt', { type: 'text/plain' });

      const mockResult = {
        hash: 'large_file_hash',
        algorithm: 'SHA-256',
        filename: 'large.txt',
        size: largeFile.size,
        timestamp: new Date().toISOString(),
      };

      mockApiClient.uploadFile.mockResolvedValueOnce(mockResult);

      const result = await service.hashFile(largeFile, 'SHA-256');

      expect(result.size).toBe(largeFile.size);
      expect(result.hash).toBe('large_file_hash');
    });

    it('should handle file upload errors', async () => {
      const mockFile = new File(['content'], 'test.txt', { type: 'text/plain' });
      const uploadError = new Error('File upload failed');

      mockApiClient.uploadFile.mockRejectedValueOnce(uploadError);

      await expect(service.hashFile(mockFile, 'SHA-256')).rejects.toThrow('File upload failed');
    });
  });

  describe('compareHashes', () => {
    it('should return true for identical hashes', () => {
      const hash1 = 'abcdef123456789';
      const hash2 = 'abcdef123456789';

      const result = service.compareHashes(hash1, hash2);

      expect(result).toBe(true);
    });

    it('should return false for different hashes', () => {
      const hash1 = 'abcdef123456789';
      const hash2 = 'fedcba987654321';

      const result = service.compareHashes(hash1, hash2);

      expect(result).toBe(false);
    });

    it('should be case sensitive', () => {
      const hash1 = 'abcdef123456789';
      const hash2 = 'ABCDEF123456789';

      const result = service.compareHashes(hash1, hash2);

      expect(result).toBe(false);
    });

    it('should handle empty strings', () => {
      expect(service.compareHashes('', '')).toBe(true);
      expect(service.compareHashes('hash', '')).toBe(false);
      expect(service.compareHashes('', 'hash')).toBe(false);
    });

    it('should handle whitespace differences', () => {
      const hash1 = 'abcdef123456789';
      const hash2 = ' abcdef123456789 ';

      const result = service.compareHashes(hash1, hash2);

      expect(result).toBe(false);
    });
  });

  describe('validateHashFormat', () => {
    it('should validate SHA-256 hash format', () => {
      const validSha256 = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';
      const invalidSha256 = 'invalid_hash';

      expect(service.validateHashFormat(validSha256, 'SHA-256')).toBe(true);
      expect(service.validateHashFormat(invalidSha256, 'SHA-256')).toBe(false);
    });

    it('should validate SHA-512 hash format', () => {
      const validSha512 =
        'b109f3bbbc244eb82441917ed06d618b9008dd09b3befd1b5e07394c706a8bb980b1d7785e5976ec049b46df5f1326af5a2ea6d103fd07c95385ffab0cacbc86';
      const invalidSha512 = 'too_short';

      expect(service.validateHashFormat(validSha512, 'SHA-512')).toBe(true);
      expect(service.validateHashFormat(invalidSha512, 'SHA-512')).toBe(false);
    });

    it('should validate MD5 hash format', () => {
      const validMd5 = '5d41402abc4b2a76b9719d911017c592';
      const invalidMd5 = 'not_md5';

      expect(service.validateHashFormat(validMd5, 'MD5')).toBe(true);
      expect(service.validateHashFormat(invalidMd5, 'MD5')).toBe(false);
    });

    it('should handle unknown algorithms', () => {
      const hash = 'some_hash';

      expect(service.validateHashFormat(hash, 'UNKNOWN')).toBe(false);
    });

    it('should handle case variations', () => {
      const upperCaseHash = 'A665A45920422F9D417E4867EFDC4FB8A04A1F3FFF1FA07E998E86F7F7A27AE3';
      const lowerCaseHash = 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3';

      expect(service.validateHashFormat(upperCaseHash, 'SHA-256')).toBe(true);
      expect(service.validateHashFormat(lowerCaseHash, 'SHA-256')).toBe(true);
    });
  });

  describe('getHashLength', () => {
    it('should return correct lengths for different algorithms', () => {
      expect(service.getHashLength('SHA-256')).toBe(64);
      expect(service.getHashLength('SHA-512')).toBe(128);
      expect(service.getHashLength('MD5')).toBe(32);
      expect(service.getHashLength('SHA-1')).toBe(40);
    });

    it('should return null for unknown algorithms', () => {
      expect(service.getHashLength('UNKNOWN')).toBeNull();
    });

    it('should handle case insensitive algorithm names', () => {
      expect(service.getHashLength('sha-256')).toBe(64);
      expect(service.getHashLength('SHA-256')).toBe(64);
      expect(service.getHashLength('Sha-256')).toBe(64);
    });
  });

  describe('getSupportedAlgorithms', () => {
    it('should return list of supported hash algorithms', () => {
      const algorithms = service.getSupportedAlgorithms();

      expect(algorithms).toContain('SHA-256');
      expect(algorithms).toContain('SHA-512');
      expect(algorithms).toContain('MD5');
      expect(algorithms).toContain('SHA-1');
      expect(algorithms).toContain('BLAKE2b');
    });

    it('should return array of strings', () => {
      const algorithms = service.getSupportedAlgorithms();

      expect(Array.isArray(algorithms)).toBe(true);
      algorithms.forEach((alg) => {
        expect(typeof alg).toBe('string');
      });
    });

    it('should not return empty array', () => {
      const algorithms = service.getSupportedAlgorithms();

      expect(algorithms.length).toBeGreaterThan(0);
    });
  });

  describe('isAlgorithmDeprecated', () => {
    it('should identify deprecated algorithms', () => {
      expect(service.isAlgorithmDeprecated('MD5')).toBe(true);
      expect(service.isAlgorithmDeprecated('SHA-1')).toBe(true);
    });

    it('should identify secure algorithms', () => {
      expect(service.isAlgorithmDeprecated('SHA-256')).toBe(false);
      expect(service.isAlgorithmDeprecated('SHA-512')).toBe(false);
      expect(service.isAlgorithmDeprecated('BLAKE2b')).toBe(false);
    });

    it('should handle unknown algorithms', () => {
      expect(service.isAlgorithmDeprecated('UNKNOWN')).toBe(false);
    });

    it('should handle case insensitive algorithm names', () => {
      expect(service.isAlgorithmDeprecated('md5')).toBe(true);
      expect(service.isAlgorithmDeprecated('MD5')).toBe(true);
      expect(service.isAlgorithmDeprecated('Md5')).toBe(true);
    });
  });

  describe('Performance and Edge Cases', () => {
    it('should handle very long input strings', async () => {
      const longString = 'a'.repeat(1000000); // 1MB string
      const mockResult = {
        hash: 'long_string_hash',
        algorithm: 'SHA-256',
        timestamp: new Date().toISOString(),
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.hash(longString, 'SHA-256');

      expect(result.hash).toBe('long_string_hash');
    });

    it('should handle special characters in input', async () => {
      const specialChars = '!@#$%^&*()_+-=[]{}|;:,.<>?`~"\'\\';
      const mockResult = {
        hash: 'special_chars_hash',
        algorithm: 'SHA-256',
        timestamp: new Date().toISOString(),
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.hash(specialChars, 'SHA-256');

      expect(result.hash).toBe('special_chars_hash');
    });

    it('should handle unicode characters', async () => {
      const unicodeString = '🌍🔒💻🚀✨';
      const mockResult = {
        hash: 'unicode_hash',
        algorithm: 'SHA-256',
        timestamp: new Date().toISOString(),
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.hash(unicodeString, 'SHA-256');

      expect(result.hash).toBe('unicode_hash');
    });

    it('should handle concurrent hash operations', async () => {
      const promises = [];
      const testData = ['data1', 'data2', 'data3', 'data4', 'data5'];

      testData.forEach((data, index) => {
        const mockResult = {
          hash: `hash_${index}`,
          algorithm: 'SHA-256',
          timestamp: new Date().toISOString(),
        };

        mockApiClient.post.mockResolvedValueOnce(mockResult);
        promises.push(service.hash(data, 'SHA-256'));
      });

      const results = await Promise.all(promises);

      expect(results).toHaveLength(5);
      results.forEach((result, index) => {
        expect(result.hash).toBe(`hash_${index}`);
      });
    });

    it('should handle network timeouts gracefully', async () => {
      const timeoutError = new Error('Request timeout');
      mockApiClient.post.mockRejectedValueOnce(timeoutError);

      await expect(service.hash('test data', 'SHA-256')).rejects.toThrow('Request timeout');
    });
  });

  describe('Memory Management', () => {
    it('should not leak memory with repeated operations', async () => {
      const initialMemory = process.memoryUsage().heapUsed;

      // Perform many hash operations
      for (let i = 0; i < 100; i++) {
        const mockResult = {
          hash: `hash_${i}`,
          algorithm: 'SHA-256',
          timestamp: new Date().toISOString(),
        };

        mockApiClient.post.mockResolvedValueOnce(mockResult);
        await service.hash(`data_${i}`, 'SHA-256');
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Memory increase should be reasonable (less than 10MB)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
    });
  });
});
