/**
 * Unit tests for Crypto service
 */

import { CryptoService } from '../crypto.service';
import { apiClient } from '../../api/client';
import { Algorithm, AlgorithmType, SecurityLevel } from '../../types/api';

// Mock the API client
jest.mock('../../api/client');
const mockApiClient = apiClient as jest.Mocked<typeof apiClient>;

describe('CryptoService', () => {
  let service: CryptoService;

  const mockAlgorithms: Algorithm[] = [
    {
      id: 'aes-gcm',
      name: 'AES-GCM',
      type: AlgorithmType.SYMMETRIC,
      key_sizes: [128, 192, 256],
      description: 'AES with GCM mode',
      security_level: SecurityLevel.HIGH,
    },
    {
      id: 'rsa',
      name: 'RSA',
      type: AlgorithmType.ASYMMETRIC,
      key_sizes: [1024, 2048, 4096],
      description: 'RSA encryption',
      security_level: SecurityLevel.HIGH,
    },
    {
      id: 'md5',
      name: 'MD5',
      type: AlgorithmType.HASH,
      key_sizes: [],
      description: 'MD5 hash function',
      security_level: SecurityLevel.LOW,
      deprecated: true,
    },
  ];

  beforeEach(() => {
    service = new CryptoService();
    jest.clearAllMocks();
  });

  describe('getAlgorithms', () => {
    it('should fetch algorithms from API', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getAlgorithms();

      expect(mockApiClient.get).toHaveBeenCalledWith('/algorithms');
      expect(result).toEqual(mockAlgorithms);
    });
  });

  describe('encrypt', () => {
    it('should encrypt data', async () => {
      const request = {
        data: 'dGVzdCBkYXRh', // base64 encoded "test data"
        algorithm: 'aes-gcm',
        key_size: 256,
      };

      const mockResult = {
        encrypted_data: 'encrypted_base64_data',
        nonce: 'nonce_data',
        tag: 'tag_data',
        algorithm: 'aes-gcm',
        key_id: 'key123',
        timestamp: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.encrypt(request);

      expect(mockApiClient.post).toHaveBeenCalledWith('/crypto/encrypt', request);
      expect(result).toEqual(mockResult);
    });
  });

  describe('decrypt', () => {
    it('should decrypt data', async () => {
      const request = {
        encrypted_data: 'encrypted_base64_data',
        algorithm: 'aes-gcm',
        key: 'key_data',
        nonce: 'nonce_data',
        tag: 'tag_data',
      };

      const mockResult = {
        decrypted_data: 'dGVzdCBkYXRh', // base64 encoded "test data"
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.decrypt(request);

      expect(mockApiClient.post).toHaveBeenCalledWith('/crypto/decrypt', request);
      expect(result).toEqual(mockResult);
    });
  });

  describe('generateKey', () => {
    it('should generate key pair', async () => {
      const request = {
        algorithm: 'rsa',
        key_size: 2048,
      };

      const mockResult = {
        public_key: 'public_key_data',
        private_key: 'private_key_data',
        algorithm: 'rsa',
        key_size: 2048,
        key_id: 'key123',
        created_at: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.generateKey(request);

      expect(mockApiClient.post).toHaveBeenCalledWith('/crypto/keygen', request);
      expect(result).toEqual(mockResult);
    });
  });

  describe('encryptText', () => {
    it('should encrypt text with automatic key generation', async () => {
      const mockKeyPair = {
        public_key: 'public_key_data',
        private_key: 'private_key_data',
        algorithm: 'aes-gcm',
        key_size: 256,
        key_id: 'key123',
        created_at: '2024-01-01T00:00:00Z',
      };

      const mockEncryptionResult = {
        encrypted_data: 'encrypted_base64_data',
        nonce: 'nonce_data',
        tag: 'tag_data',
        algorithm: 'aes-gcm',
        key_id: 'key123',
        timestamp: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post
        .mockResolvedValueOnce(mockKeyPair) // generateKey call
        .mockResolvedValueOnce(mockEncryptionResult); // encrypt call

      const result = await service.encryptText('hello world', 'aes-gcm', 256);

      expect(mockApiClient.post).toHaveBeenCalledTimes(2);
      expect(mockApiClient.post).toHaveBeenNthCalledWith(1, '/crypto/keygen', {
        algorithm: 'aes-gcm',
        key_size: 256,
      });
      expect(mockApiClient.post).toHaveBeenNthCalledWith(2, '/crypto/encrypt', {
        data: btoa('hello world'),
        algorithm: 'aes-gcm',
        key: 'private_key_data',
      });

      expect(result.result).toEqual(mockEncryptionResult);
      expect(result.key).toBe('private_key_data');
    });
  });

  describe('decryptText', () => {
    it('should decrypt text and decode result', async () => {
      const mockResult = {
        decrypted_data: btoa('hello world'), // base64 encoded
      };

      mockApiClient.post.mockResolvedValueOnce(mockResult);

      const result = await service.decryptText(
        'encrypted_data',
        'aes-gcm',
        'key_data',
        'nonce_data',
        'tag_data'
      );

      expect(mockApiClient.post).toHaveBeenCalledWith('/crypto/decrypt', {
        encrypted_data: 'encrypted_data',
        algorithm: 'aes-gcm',
        key: 'key_data',
        nonce: 'nonce_data',
        tag: 'tag_data',
      });

      expect(result).toBe('hello world');
    });
  });

  describe('getAlgorithm', () => {
    it('should find algorithm by ID', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getAlgorithm('aes-gcm');

      expect(result).toEqual(mockAlgorithms[0]);
    });

    it('should return null for unknown algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getAlgorithm('unknown');

      expect(result).toBeNull();
    });
  });

  describe('getAlgorithmsByType', () => {
    it('should filter algorithms by type', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getAlgorithmsByType('symmetric');

      expect(result).toEqual([mockAlgorithms[0]]);
    });
  });

  describe('validateAlgorithmKeySize', () => {
    it('should validate supported key size', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.validateAlgorithmKeySize('aes-gcm', 256);

      expect(result).toBe(true);
    });

    it('should reject unsupported key size', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.validateAlgorithmKeySize('aes-gcm', 512);

      expect(result).toBe(false);
    });

    it('should return false for unknown algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.validateAlgorithmKeySize('unknown', 256);

      expect(result).toBe(false);
    });
  });

  describe('getRecommendedKeySize', () => {
    it('should return largest key size as recommended', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getRecommendedKeySize('aes-gcm');

      expect(result).toBe(256);
    });

    it('should return null for algorithm with no key sizes', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getRecommendedKeySize('md5');

      expect(result).toBeNull();
    });

    it('should return null for unknown algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.getRecommendedKeySize('unknown');

      expect(result).toBeNull();
    });
  });

  describe('isAlgorithmDeprecated', () => {
    it('should identify deprecated algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.isAlgorithmDeprecated('md5');

      expect(result).toBe(true);
    });

    it('should identify non-deprecated algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.isAlgorithmDeprecated('aes-gcm');

      expect(result).toBe(false);
    });

    it('should return false for unknown algorithm', async () => {
      mockApiClient.get.mockResolvedValueOnce(mockAlgorithms);

      const result = await service.isAlgorithmDeprecated('unknown');

      expect(result).toBe(false);
    });
  });
});
