/**
 * Tests for KeyService
 */

import { KeyService, StoredKey, KeyFilter } from '../key.service';
import { apiClient } from '../../api/client';

// Mock the API client
jest.mock('../../api/client');
const mockApiClient = apiClient as jest.Mocked<typeof apiClient>;

// Mock Web Crypto API
const mockCrypto = {
  subtle: {
    generateKey: jest.fn(),
    encrypt: jest.fn(),
    decrypt: jest.fn(),
    exportKey: jest.fn(),
    importKey: jest.fn(),
  },
  getRandomValues: jest.fn(),
};

Object.defineProperty(global, 'crypto', {
  value: mockCrypto,
});

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

Object.defineProperty(global, 'localStorage', {
  value: mockLocalStorage,
});

// Mock sessionStorage
const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

Object.defineProperty(global, 'sessionStorage', {
  value: mockSessionStorage,
});

// Mock IndexedDB
const mockIndexedDB = {
  open: jest.fn(),
};

Object.defineProperty(global, 'indexedDB', {
  value: mockIndexedDB,
});

describe('KeyService', () => {
  let keyService: KeyService;

  beforeEach(() => {
    keyService = new KeyService();
    jest.clearAllMocks();

    // Setup default mocks
    mockLocalStorage.getItem.mockReturnValue('{}');
    mockCrypto.getRandomValues.mockReturnValue(new Uint8Array(12));
  });

  describe('generateKey', () => {
    it('should generate a new key successfully', async () => {
      const mockKeyPair = {
        key_id: 'test-key-id',
        public_key: 'mock-public-key',
        private_key: 'mock-private-key',
        algorithm: 'RSA',
        key_size: 2048,
        created_at: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post.mockResolvedValue(mockKeyPair);

      const request = {
        algorithm: 'RSA',
        key_size: 2048,
        name: 'Test Key',
        tags: ['test'],
        usage: ['encrypt', 'decrypt'],
      };

      const result = await keyService.generateKey(request);

      expect(mockApiClient.post).toHaveBeenCalledWith('/crypto/keygen', {
        algorithm: 'RSA',
        key_size: 2048,
        password: undefined,
      });

      expect(result).toMatchObject({
        id: 'test-key-id',
        name: 'Test Key',
        algorithm: 'RSA',
        keySize: 2048,
        type: 'asymmetric',
        tags: ['test'],
        usage: ['encrypt', 'decrypt'],
      });

      expect(mockLocalStorage.setItem).toHaveBeenCalled();
    });

    it('should handle key generation errors', async () => {
      mockApiClient.post.mockRejectedValue(new Error('API Error'));

      const request = {
        algorithm: 'RSA',
        key_size: 2048,
      };

      await expect(keyService.generateKey(request)).rejects.toThrow('API Error');
    });

    it('should generate default name when not provided', async () => {
      const mockKeyPair = {
        key_id: 'test-key-id',
        public_key: 'mock-public-key',
        algorithm: 'AES-GCM',
        key_size: 256,
        created_at: '2024-01-01T00:00:00Z',
      };

      mockApiClient.post.mockResolvedValue(mockKeyPair);

      const request = {
        algorithm: 'AES-GCM',
        key_size: 256,
      };

      const result = await keyService.generateKey(request);

      expect(result.name).toMatch(/AES-GCM-256-\d+/);
      expect(result.type).toBe('symmetric');
    });
  });

  describe('listKeys', () => {
    const mockKeys: Record<string, StoredKey> = {
      key1: {
        id: 'key1',
        name: 'Test Key 1',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: '2024-01-01T00:00:00Z',
        tags: ['test', 'symmetric'],
        usage: ['encrypt'],
        metadata: {},
      },
      key2: {
        id: 'key2',
        name: 'Test Key 2',
        algorithm: 'RSA',
        keySize: 2048,
        type: 'asymmetric',
        createdAt: '2024-01-02T00:00:00Z',
        tags: ['production'],
        usage: ['sign'],
        metadata: {},
      },
    };

    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockKeys));
    });

    it('should list all keys without filter', async () => {
      const result = await keyService.listKeys();

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('key2'); // Should be sorted by creation date desc
      expect(result[1].id).toBe('key1');
    });

    it('should filter keys by algorithm', async () => {
      const filter: KeyFilter = { algorithm: 'AES-GCM' };
      const result = await keyService.listKeys(filter);

      expect(result).toHaveLength(1);
      expect(result[0].algorithm).toBe('AES-GCM');
    });

    it('should filter keys by type', async () => {
      const filter: KeyFilter = { type: 'asymmetric' };
      const result = await keyService.listKeys(filter);

      expect(result).toHaveLength(1);
      expect(result[0].type).toBe('asymmetric');
    });

    it('should filter keys by tags', async () => {
      const filter: KeyFilter = { tags: ['production'] };
      const result = await keyService.listKeys(filter);

      expect(result).toHaveLength(1);
      expect(result[0].tags).toContain('production');
    });

    it('should filter keys by search term', async () => {
      const filter: KeyFilter = { search: 'Test Key 1' };
      const result = await keyService.listKeys(filter);

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Test Key 1');
    });

    it('should handle empty storage', async () => {
      mockLocalStorage.getItem.mockReturnValue(null);
      const result = await keyService.listKeys();

      expect(result).toHaveLength(0);
    });
  });

  describe('getKey', () => {
    it('should get a specific key by ID', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: '2024-01-01T00:00:00Z',
        tags: ['test'],
        usage: ['encrypt'],
        metadata: {},
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const result = await keyService.getKey('test-key');

      expect(result).toMatchObject(mockKey);
    });

    it('should return null for non-existent key', async () => {
      mockLocalStorage.getItem.mockReturnValue('{}');

      const result = await keyService.getKey('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('deleteKey', () => {
    it('should delete a key successfully', async () => {
      const mockKeys = {
        key1: { id: 'key1', name: 'Key 1' },
        key2: { id: 'key2', name: 'Key 2' },
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockKeys));

      await keyService.deleteKey('key1');

      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'cryptoguard_keys',
        JSON.stringify({ key2: { id: 'key2', name: 'Key 2' } })
      );
    });

    it('should handle deletion errors gracefully', async () => {
      mockLocalStorage.getItem.mockImplementation(() => {
        throw new Error('Storage error');
      });

      await expect(keyService.deleteKey('key1')).rejects.toThrow('Failed to delete key');
    });
  });

  describe('exportKey', () => {
    const mockKey: StoredKey = {
      id: 'test-key',
      name: 'Test Key',
      algorithm: 'RSA',
      keySize: 2048,
      type: 'asymmetric',
      publicKey: '-----BEGIN PUBLIC KEY-----\nMOCK_PUBLIC_KEY\n-----END PUBLIC KEY-----',
      privateKey: '-----BEGIN PRIVATE KEY-----\nMOCK_PRIVATE_KEY\n-----END PRIVATE KEY-----',
      createdAt: '2024-01-01T00:00:00Z',
      tags: ['test'],
      usage: ['encrypt'],
      metadata: {},
    };

    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));
    });

    it('should export key in PEM format', async () => {
      const result = await keyService.exportKey('test-key', {
        format: 'pem',
        includePrivate: false,
      });

      expect(result).toBe(mockKey.publicKey);
    });

    it('should export private key in PEM format when requested', async () => {
      const result = await keyService.exportKey('test-key', {
        format: 'pem',
        includePrivate: true,
      });

      expect(result).toBe(mockKey.privateKey);
    });

    it('should export key in JWK format', async () => {
      const result = await keyService.exportKey('test-key', {
        format: 'jwk',
        includePrivate: false,
      });

      const parsed = JSON.parse(result);
      expect(parsed.kty).toBe('RSA');
      expect(parsed.alg).toBe('RSA');
    });

    it('should throw error for non-existent key', async () => {
      mockLocalStorage.getItem.mockReturnValue('{}');

      await expect(
        keyService.exportKey('non-existent', { format: 'pem', includePrivate: false })
      ).rejects.toThrow('Key not found');
    });
  });

  describe('importKey', () => {
    it('should import PEM key successfully', async () => {
      const pemKey = '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----';

      const result = await keyService.importKey(pemKey, {
        format: 'pem',
        name: 'Imported Key',
        tags: ['imported'],
      });

      expect(result.name).toBe('Imported Key');
      expect(result.tags).toContain('imported');
      expect(result.type).toBe('asymmetric');
      expect(mockLocalStorage.setItem).toHaveBeenCalled();
    });

    it('should import JWK key successfully', async () => {
      const jwkKey = JSON.stringify({
        kty: 'RSA',
        alg: 'RS256',
        n: 'mock-modulus',
        e: 'AQAB',
      });

      const result = await keyService.importKey(jwkKey, {
        format: 'jwk',
        name: 'JWK Key',
      });

      expect(result.name).toBe('JWK Key');
      expect(result.algorithm).toBe('RSA');
    });

    it('should handle import errors', async () => {
      const invalidKey = 'invalid-key-data';

      await expect(keyService.importKey(invalidKey, { format: 'pem' })).rejects.toThrow(
        'Failed to import key'
      );
    });
  });

  describe('updateKey', () => {
    it('should update key metadata successfully', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Old Name',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: '2024-01-01T00:00:00Z',
        tags: ['old'],
        usage: ['encrypt'],
        metadata: {},
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const result = await keyService.updateKey('test-key', {
        name: 'New Name',
        tags: ['new', 'updated'],
      });

      expect(result.name).toBe('New Name');
      expect(result.tags).toEqual(['new', 'updated']);
      expect(mockLocalStorage.setItem).toHaveBeenCalled();
    });

    it('should throw error for non-existent key', async () => {
      mockLocalStorage.getItem.mockReturnValue('{}');

      await expect(keyService.updateKey('non-existent', { name: 'New Name' })).rejects.toThrow(
        'Key not found'
      );
    });
  });

  describe('getKeyStats', () => {
    it('should return correct key statistics', async () => {
      const mockKeys: Record<string, StoredKey> = {
        key1: {
          id: 'key1',
          name: 'Key 1',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: '2024-01-01T00:00:00Z',
          tags: [],
          usage: [],
          metadata: {},
        },
        key2: {
          id: 'key2',
          name: 'Key 2',
          algorithm: 'RSA',
          keySize: 2048,
          type: 'asymmetric',
          createdAt: '2024-01-01T00:00:00Z',
          expiresAt: '2024-12-31T23:59:59Z', // Expiring soon
          tags: [],
          usage: [],
          metadata: {},
        },
        key3: {
          id: 'key3',
          name: 'Key 3',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: '2024-01-01T00:00:00Z',
          tags: [],
          usage: [],
          metadata: {},
        },
      };

      mockLocalStorage.getItem.mockReturnValue(JSON.stringify(mockKeys));

      const stats = await keyService.getKeyStats();

      expect(stats.total).toBe(3);
      expect(stats.byType.symmetric).toBe(2);
      expect(stats.byType.asymmetric).toBe(1);
      expect(stats.byAlgorithm['AES-GCM']).toBe(2);
      expect(stats.byAlgorithm['RSA']).toBe(1);
      expect(stats.expiringSoon).toBe(1);
    });
  });
});
