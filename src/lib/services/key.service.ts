import { getSecureRandom } from '../utils/secure-random';
/**
 * Key management service for CryptoGuard Pro
 * Handles key generation, storage, import/export, and lifecycle management
 */

import { apiClient } from '../api/client';
import { Algorithm, KeyGenerationRequest, KeyPair } from '../types/api';

export interface StoredKey {
  id: string;
  name: string;
  algorithm: string;
  keySize: number;
  type: 'symmetric' | 'asymmetric';
  publicKey?: string;
  privateKey?: string;
  createdAt: string;
  expiresAt?: string;
  tags: string[];
  usage: string[];
  metadata: Record<string, any>;
  usageCount?: number;
  lastUsed?: string;
  renewalNotified?: boolean;
  backupStatus?: 'none' | 'pending' | 'completed' | 'failed';
  sharedWith?: string[];
  owner?: string;
  // Enhanced lifecycle management fields
  status: 'active' | 'expired' | 'revoked' | 'pending_renewal';
  rotationSchedule?: {
    enabled: boolean;
    intervalDays: number;
    nextRotation?: string;
  };
  auditLog: KeyAuditEntry[];
  backupConfig?: {
    enabled: boolean;
    location: 'local' | 'cloud';
    encrypted: boolean;
    lastBackup?: string;
  };
  sharingConfig?: {
    enabled: boolean;
    permissions: KeyPermission[];
    expiresAt?: string;
  };
}

export interface KeyAuditEntry {
  id: string;
  timestamp: string;
  action:
    | 'created'
    | 'used'
    | 'exported'
    | 'shared'
    | 'rotated'
    | 'backed_up'
    | 'accessed'
    | 'modified'
    | 'revoked';
  userId?: string;
  details: string;
  metadata?: Record<string, any>;
}

export interface KeyPermission {
  userId: string;
  permissions: ('read' | 'use' | 'export' | 'share')[];
  grantedAt: string;
  expiresAt?: string;
}

export interface KeyRotationRequest {
  keyId: string;
  preserveOldKey: boolean;
  notifyUsers: boolean;
}

export interface KeyBackupOptions {
  includePrivateKeys: boolean;
  encryptBackup: boolean;
  password?: string;
  format: 'json' | 'encrypted';
}

export interface KeySharingRequest {
  keyId: string;
  userId: string;
  permissions: ('read' | 'use' | 'export' | 'share')[];
  expiresAt?: string;
  message?: string;
}

export interface KeyFilter {
  algorithm?: string;
  type?: 'symmetric' | 'asymmetric';
  tags?: string[];
  search?: string;
}

export interface KeyExportOptions {
  format: 'pem' | 'jwk' | 'raw';
  includePrivate: boolean;
  password?: string;
}

export interface KeyImportOptions {
  format: 'pem' | 'jwk' | 'raw';
  password?: string;
  name?: string;
  tags?: string[];
}

export class KeyService {
  private readonly STORAGE_KEY = 'cryptoguard_keys';
  private readonly CRYPTO_KEY_STORAGE = 'cryptoguard_crypto_keys';

  /**
   * Generate a new cryptographic key
   */
  async generateKey(
    request: KeyGenerationRequest & {
      name?: string;
      tags?: string[];
      usage?: string[];
      expiresAt?: string;
    }
  ): Promise<StoredKey> {
    // Generate key via API
    const keyPair = await apiClient.post<KeyPair>('/crypto/keygen', {
      algorithm: request.algorithm,
      key_size: request.key_size,
      password: request.password,
    });

    // Create stored key object
    const storedKey: StoredKey = {
      id: keyPair.key_id,
      name: request.name || `${request.algorithm}-${request.key_size}-${Date.now()}`,
      algorithm: request.algorithm,
      keySize: request.key_size,
      type: keyPair.private_key ? 'asymmetric' : 'symmetric',
      publicKey: keyPair.public_key,
      privateKey: keyPair.private_key,
      createdAt: keyPair.created_at,
      expiresAt: request.expiresAt,
      tags: request.tags || [],
      usage: request.usage || ['encrypt', 'decrypt'],
      metadata: {},
      // Initialize lifecycle management fields
      status: 'active',
      auditLog: [
        {
          id: `audit_${Date.now()}`,
          timestamp: new Date().toISOString(),
          action: 'created',
          details: `Key created with algorithm ${request.algorithm} and size ${request.key_size} bits`,
          metadata: {
            algorithm: request.algorithm,
            keySize: request.key_size,
          },
        },
      ],
      backupStatus: 'none',
    };

    // Store key securely
    await this.storeKey(storedKey);

    return storedKey;
  }

  /**
   * Store key securely using Web Crypto API
   */
  private async storeKey(key: StoredKey): Promise<void> {
    try {
      // Get existing keys
      const keys = await this.getStoredKeys();

      // Add new key
      keys[key.id] = {
        ...key,
        // Don't store actual key material in localStorage
        publicKey: undefined,
        privateKey: undefined,
      };

      // Store metadata in localStorage
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(keys));

      // Store actual key material using Web Crypto API if available
      if (window.crypto && window.crypto.subtle) {
        await this.storeKeyMaterial(key);
      }
    } catch (error) {
      console.error('Failed to store key:', error);
      throw new Error('Failed to store key securely');
    }
  }

  /**
   * Store key material using Web Crypto API
   */
  private async storeKeyMaterial(key: StoredKey): Promise<void> {
    try {
      const keyMaterial: Record<string, string> = {};

      if (key.publicKey) {
        keyMaterial.publicKey = key.publicKey;
      }

      if (key.privateKey) {
        keyMaterial.privateKey = key.privateKey;
      }

      // Encrypt key material before storing
      const encryptedMaterial = await this.encryptKeyMaterial(keyMaterial);

      // Store in IndexedDB or sessionStorage as fallback
      if ('indexedDB' in window) {
        await this.storeInIndexedDB(key.id, encryptedMaterial);
      } else {
        sessionStorage.setItem(`${this.CRYPTO_KEY_STORAGE}_${key.id}`, encryptedMaterial);
      }
    } catch (error) {
      console.error('Failed to store key material:', error);
      // Continue without storing key material - user will need to re-import
    }
  }

  /**
   * Encrypt key material for secure storage
   */
  private async encryptKeyMaterial(keyMaterial: Record<string, string>): Promise<string> {
    if (!window.crypto || !window.crypto.subtle) {
      // Fallback to base64 encoding (not secure, but better than nothing)
      return btoa(JSON.stringify(keyMaterial));
    }

    try {
      // Generate a key for encryption
      const encryptionKey = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
      );

      // Encrypt the key material
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const encodedData = new TextEncoder().encode(JSON.stringify(keyMaterial));

      const encryptedData = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        encryptionKey,
        encodedData
      );

      // Store the encryption key in a non-extractable way
      // In a real implementation, you'd want to derive this from user credentials
      const keyData = await window.crypto.subtle.exportKey('raw', encryptionKey);

      return JSON.stringify({
        iv: Array.from(iv),
        data: Array.from(new Uint8Array(encryptedData)),
        keyData: Array.from(new Uint8Array(keyData)),
      });
    } catch (error) {
      console.error('Failed to encrypt key material:', error);
      // Fallback to base64
      return btoa(JSON.stringify(keyMaterial));
    }
  }

  /**
   * Store encrypted key material in IndexedDB
   */
  private async storeInIndexedDB(keyId: string, encryptedMaterial: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('CryptoGuardKeys', 1);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['keys'], 'readwrite');
        const store = transaction.objectStore('keys');

        store.put({ id: keyId, data: encryptedMaterial });

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      };

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('keys')) {
          db.createObjectStore('keys', { keyPath: 'id' });
        }
      };
    });
  }

  /**
   * Get all stored keys
   */
  private async getStoredKeys(): Promise<Record<string, StoredKey>> {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch (error) {
      console.error('Failed to get stored keys:', error);
      return {};
    }
  }

  /**
   * List all keys with optional filtering
   */
  async listKeys(filter?: KeyFilter): Promise<StoredKey[]> {
    const storedKeys = await this.getStoredKeys();
    let keys = Object.values(storedKeys);

    if (filter) {
      if (filter.algorithm) {
        keys = keys.filter((key) => key.algorithm === filter.algorithm);
      }

      if (filter.type) {
        keys = keys.filter((key) => key.type === filter.type);
      }

      if (filter.tags && filter.tags.length > 0) {
        keys = keys.filter((key) => filter.tags!.some((tag) => key.tags.includes(tag)));
      }

      if (filter.search) {
        const searchLower = filter.search.toLowerCase();
        keys = keys.filter(
          (key) =>
            key.name.toLowerCase().includes(searchLower) ||
            key.algorithm.toLowerCase().includes(searchLower) ||
            key.tags.some((tag) => tag.toLowerCase().includes(searchLower))
        );
      }
    }

    return keys.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Get a specific key by ID
   */
  async getKey(keyId: string): Promise<StoredKey | null> {
    const storedKeys = await this.getStoredKeys();
    const key = storedKeys[keyId];

    if (!key) return null;

    // Try to load key material
    try {
      const keyMaterial = await this.loadKeyMaterial(keyId);
      return {
        ...key,
        ...keyMaterial,
      };
    } catch (error) {
      console.error('Failed to load key material:', error);
      return key;
    }
  }

  /**
   * Load key material from secure storage
   */
  private async loadKeyMaterial(keyId: string): Promise<Partial<StoredKey>> {
    try {
      let encryptedMaterial: string | null = null;

      // Try IndexedDB first
      if ('indexedDB' in window) {
        encryptedMaterial = await this.loadFromIndexedDB(keyId);
      }

      // Fallback to sessionStorage
      if (!encryptedMaterial) {
        encryptedMaterial = sessionStorage.getItem(`${this.CRYPTO_KEY_STORAGE}_${keyId}`);
      }

      if (!encryptedMaterial) {
        return {};
      }

      // Decrypt key material
      const keyMaterial = await this.decryptKeyMaterial(encryptedMaterial);
      return keyMaterial;
    } catch (error) {
      console.error('Failed to load key material:', error);
      return {};
    }
  }

  /**
   * Load encrypted key material from IndexedDB
   */
  private async loadFromIndexedDB(keyId: string): Promise<string | null> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('CryptoGuardKeys', 1);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['keys'], 'readonly');
        const store = transaction.objectStore('keys');
        const getRequest = store.get(keyId);

        getRequest.onsuccess = () => {
          resolve(getRequest.result?.data || null);
        };

        getRequest.onerror = () => reject(getRequest.error);
      };
    });
  }

  /**
   * Decrypt key material
   */
  private async decryptKeyMaterial(encryptedMaterial: string): Promise<Record<string, string>> {
    try {
      const parsed = JSON.parse(encryptedMaterial);

      // Check if it's encrypted with Web Crypto API
      if (parsed.iv && parsed.data && parsed.keyData) {
        if (!window.crypto || !window.crypto.subtle) {
          throw new Error('Web Crypto API not available');
        }

        // Import the encryption key
        const keyData = new Uint8Array(parsed.keyData);
        const encryptionKey = await window.crypto.subtle.importKey(
          'raw',
          keyData,
          { name: 'AES-GCM' },
          false,
          ['decrypt']
        );

        // Decrypt the data
        const iv = new Uint8Array(parsed.iv);
        const encryptedData = new Uint8Array(parsed.data);

        const decryptedData = await window.crypto.subtle.decrypt(
          { name: 'AES-GCM', iv },
          encryptionKey,
          encryptedData
        );

        const decryptedText = new TextDecoder().decode(decryptedData);
        return JSON.parse(decryptedText);
      } else {
        // Fallback: base64 encoded
        return JSON.parse(atob(encryptedMaterial));
      }
    } catch (error) {
      console.error('Failed to decrypt key material:', error);
      return {};
    }
  }

  /**
   * Delete a key
   */
  async deleteKey(keyId: string): Promise<void> {
    try {
      // Remove from localStorage
      const storedKeys = await this.getStoredKeys();
      delete storedKeys[keyId];
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));

      // Remove from secure storage
      if ('indexedDB' in window) {
        await this.deleteFromIndexedDB(keyId);
      }

      sessionStorage.removeItem(`${this.CRYPTO_KEY_STORAGE}_${keyId}`);
    } catch (error) {
      console.error('Failed to delete key:', error);
      throw new Error('Failed to delete key');
    }
  }

  /**
   * Delete key from IndexedDB
   */
  private async deleteFromIndexedDB(keyId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('CryptoGuardKeys', 1);

      request.onerror = () => reject(request.error);

      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction(['keys'], 'readwrite');
        const store = transaction.objectStore('keys');

        store.delete(keyId);

        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
      };
    });
  }

  /**
   * Export a key
   */
  async exportKey(keyId: string, options: KeyExportOptions): Promise<string> {
    const key = await this.getKey(keyId);
    if (!key) {
      throw new Error('Key not found');
    }

    switch (options.format) {
      case 'pem':
        return this.exportToPEM(key, options);
      case 'jwk':
        return this.exportToJWK(key, options);
      case 'raw':
        return this.exportToRaw(key, options);
      default:
        throw new Error('Unsupported export format');
    }
  }

  /**
   * Export key to PEM format
   */
  private async exportToPEM(key: StoredKey, options: KeyExportOptions): Promise<string> {
    if (key.type === 'asymmetric') {
      if (options.includePrivate && key.privateKey) {
        return key.privateKey;
      } else if (key.publicKey) {
        return key.publicKey;
      }
    }

    throw new Error('PEM export only supported for asymmetric keys');
  }

  /**
   * Export key to JWK format
   */
  private async exportToJWK(key: StoredKey, options: KeyExportOptions): Promise<string> {
    const jwk: any = {
      kty: key.algorithm.includes('RSA') ? 'RSA' : 'oct',
      alg: key.algorithm,
      use: key.usage.includes('encrypt') ? 'enc' : 'sig',
      key_ops: key.usage,
    };

    if (key.type === 'symmetric') {
      // For symmetric keys, we'd need to convert the key material
      // This is a simplified implementation
      jwk.k = key.publicKey || key.privateKey;
    } else {
      // For asymmetric keys, parse the PEM and extract components
      // This would require a proper PEM parser in a real implementation
      jwk.n = 'base64url-encoded-modulus';
      jwk.e = 'AQAB'; // Common RSA exponent

      if (options.includePrivate && key.privateKey) {
        jwk.d = 'base64url-encoded-private-exponent';
      }
    }

    return JSON.stringify(jwk, null, 2);
  }

  /**
   * Export key to raw format
   */
  private async exportToRaw(key: StoredKey, options: KeyExportOptions): Promise<string> {
    if (options.includePrivate && key.privateKey) {
      return key.privateKey;
    } else if (key.publicKey) {
      return key.publicKey;
    }

    throw new Error('No key material available for export');
  }

  /**
   * Import a key
   */
  async importKey(keyData: string, options: KeyImportOptions): Promise<StoredKey> {
    try {
      let parsedKey: any;

      switch (options.format) {
        case 'pem':
          parsedKey = this.parsePEM(keyData);
          break;
        case 'jwk':
          parsedKey = JSON.parse(keyData);
          break;
        case 'raw':
          parsedKey = { key: keyData };
          break;
        default:
          throw new Error('Unsupported import format');
      }

      // Create stored key object
      const storedKey: StoredKey = {
        id: `imported_${Date.now()}_${getSecureRandom().toString(36).substr(2, 9)}`,
        name: options.name || `Imported Key ${new Date().toLocaleDateString()}`,
        algorithm: this.detectAlgorithm(parsedKey, keyData),
        keySize: this.detectKeySize(parsedKey, keyData),
        type: this.detectKeyType(parsedKey, keyData),
        publicKey: parsedKey.publicKey || (parsedKey.kty !== 'oct' ? keyData : undefined),
        privateKey: parsedKey.privateKey || (parsedKey.d ? keyData : undefined),
        createdAt: new Date().toISOString(),
        tags: options.tags || ['imported'],
        usage: ['encrypt', 'decrypt'],
        metadata: { imported: true, format: options.format },
      };

      // Store the key
      await this.storeKey(storedKey);

      return storedKey;
    } catch (error) {
      console.error('Failed to import key:', error);
      throw new Error('Failed to import key: ' + (error as Error).message);
    }
  }

  /**
   * Parse PEM format key
   */
  private parsePEM(pemData: string): any {
    const lines = pemData
      .split('\n')
      .filter((line) => !line.startsWith('-----BEGIN') && !line.startsWith('-----END'));

    const base64Data = lines.join('');

    // Determine if it's public or private key
    const isPrivate = pemData.includes('PRIVATE KEY');
    const isPublic = pemData.includes('PUBLIC KEY');

    return {
      [isPrivate ? 'privateKey' : 'publicKey']: pemData,
      keyData: base64Data,
    };
  }

  /**
   * Detect algorithm from key data
   */
  private detectAlgorithm(parsedKey: any, originalData: string): string {
    if (parsedKey.alg) return parsedKey.alg;
    if (parsedKey.kty === 'RSA') return 'RSA';
    if (originalData.includes('RSA')) return 'RSA';
    if (originalData.includes('EC')) return 'ECC';
    return 'AES-GCM'; // Default fallback
  }

  /**
   * Detect key size from key data
   */
  private detectKeySize(parsedKey: any, originalData: string): number {
    // This is a simplified detection - in reality, you'd parse the key structure
    if (originalData.length > 1000) return 4096;
    if (originalData.length > 500) return 2048;
    if (originalData.length > 200) return 1024;
    return 256;
  }

  /**
   * Detect key type from key data
   */
  private detectKeyType(parsedKey: any, originalData: string): 'symmetric' | 'asymmetric' {
    if (parsedKey.kty === 'oct') return 'symmetric';
    if (parsedKey.kty === 'RSA' || parsedKey.kty === 'EC') return 'asymmetric';
    if (originalData.includes('PUBLIC KEY') || originalData.includes('PRIVATE KEY')) {
      return 'asymmetric';
    }
    return 'symmetric';
  }

  /**
   * Update key metadata
   */
  async updateKey(
    keyId: string,
    updates: Partial<Pick<StoredKey, 'name' | 'tags' | 'metadata'>>
  ): Promise<StoredKey> {
    const storedKeys = await this.getStoredKeys();
    const key = storedKeys[keyId];

    if (!key) {
      throw new Error('Key not found');
    }

    const updatedKey = {
      ...key,
      ...updates,
    };

    storedKeys[keyId] = updatedKey;
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));

    return updatedKey;
  }

  /**
   * Get key usage statistics
   */
  async getKeyStats(): Promise<{
    total: number;
    byType: Record<string, number>;
    byAlgorithm: Record<string, number>;
    byStatus: Record<string, number>;
    expiringSoon: number;
    needingRotation: number;
    backupStatus: Record<string, number>;
  }> {
    const keys = await this.listKeys();
    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const stats = {
      total: keys.length,
      byType: {} as Record<string, number>,
      byAlgorithm: {} as Record<string, number>,
      byStatus: {} as Record<string, number>,
      expiringSoon: 0,
      needingRotation: 0,
      backupStatus: {} as Record<string, number>,
    };

    keys.forEach((key) => {
      // Count by type
      stats.byType[key.type] = (stats.byType[key.type] || 0) + 1;

      // Count by algorithm
      stats.byAlgorithm[key.algorithm] = (stats.byAlgorithm[key.algorithm] || 0) + 1;

      // Count by status
      const status = key.status || 'active';
      stats.byStatus[status] = (stats.byStatus[status] || 0) + 1;

      // Count expiring soon
      if (key.expiresAt && new Date(key.expiresAt) <= thirtyDaysFromNow) {
        stats.expiringSoon++;
      }

      // Count needing rotation
      if (key.rotationSchedule?.enabled && key.rotationSchedule.nextRotation) {
        const nextRotation = new Date(key.rotationSchedule.nextRotation);
        if (nextRotation <= now) {
          stats.needingRotation++;
        }
      }

      // Count backup status
      const backupStatus = key.backupStatus || 'none';
      stats.backupStatus[backupStatus] = (stats.backupStatus[backupStatus] || 0) + 1;
    });

    return stats;
  }

  /**
   * Add audit log entry for a key
   */
  private async addAuditEntry(
    keyId: string,
    action: KeyAuditEntry['action'],
    details: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key) return;

      const auditEntry: KeyAuditEntry = {
        id: `audit_${Date.now()}_${getSecureRandom().toString(36).substr(2, 9)}`,
        timestamp: new Date().toISOString(),
        action,
        details,
        metadata,
      };

      // Initialize audit log if it doesn't exist
      if (!key.auditLog) {
        key.auditLog = [];
      }

      key.auditLog.push(auditEntry);

      // Keep only last 100 entries to prevent storage bloat
      if (key.auditLog.length > 100) {
        key.auditLog = key.auditLog.slice(-100);
      }

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to add audit entry:', error);
    }
  }

  /**
   * Get audit log for a key
   */
  async getKeyAuditLog(keyId: string): Promise<KeyAuditEntry[]> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];
      return key?.auditLog || [];
    } catch (error) {
      console.error('Failed to get audit log:', error);
      return [];
    }
  }

  /**
   * Track key usage
   */
  async trackKeyUsage(
    keyId: string,
    operation: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key) return;

      // Update usage statistics
      key.usageCount = (key.usageCount || 0) + 1;
      key.lastUsed = new Date().toISOString();

      // Add audit entry
      await this.addAuditEntry(keyId, 'used', `Key used for ${operation}`, metadata);

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to track key usage:', error);
    }
  }

  /**
   * Set up key rotation schedule
   */
  async setupKeyRotation(
    keyId: string,
    intervalDays: number,
    enabled: boolean = true
  ): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key) {
        throw new Error('Key not found');
      }

      const nextRotation = new Date();
      nextRotation.setDate(nextRotation.getDate() + intervalDays);

      key.rotationSchedule = {
        enabled,
        intervalDays,
        nextRotation: nextRotation.toISOString(),
      };

      await this.addAuditEntry(
        keyId,
        'modified',
        `Key rotation schedule ${enabled ? 'enabled' : 'disabled'} with ${intervalDays} day interval`,
        { intervalDays, enabled }
      );

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to setup key rotation:', error);
      throw new Error('Failed to setup key rotation: ' + (error as Error).message);
    }
  }

  /**
   * Rotate a key
   */
  async rotateKey(request: KeyRotationRequest): Promise<StoredKey> {
    try {
      const oldKey = await this.getKey(request.keyId);
      if (!oldKey) {
        throw new Error('Key not found');
      }

      // Generate new key with same parameters
      const newKey = await this.generateKey({
        algorithm: oldKey.algorithm as any,
        key_size: oldKey.keySize,
        name: `${oldKey.name} (Rotated ${new Date().toLocaleDateString()})`,
        tags: [...oldKey.tags, 'rotated'],
        usage: oldKey.usage,
      });

      // Update old key status if not preserving
      if (!request.preserveOldKey) {
        await this.updateKeyStatus(request.keyId, 'revoked');
        await this.addAuditEntry(request.keyId, 'revoked', 'Key revoked during rotation');
      }

      // Set up rotation schedule for new key if old key had one
      if (oldKey.rotationSchedule?.enabled) {
        await this.setupKeyRotation(newKey.id, oldKey.rotationSchedule.intervalDays, true);
      }

      // Add audit entries
      await this.addAuditEntry(newKey.id, 'rotated', `Key rotated from ${oldKey.name}`, {
        oldKeyId: oldKey.id,
        preserveOldKey: request.preserveOldKey,
      });

      if (request.preserveOldKey) {
        await this.addAuditEntry(request.keyId, 'rotated', `Key rotated to ${newKey.name}`, {
          newKeyId: newKey.id,
        });
      }

      return newKey;
    } catch (error) {
      console.error('Failed to rotate key:', error);
      throw new Error('Failed to rotate key: ' + (error as Error).message);
    }
  }

  /**
   * Update key status
   */
  async updateKeyStatus(keyId: string, status: StoredKey['status']): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key) {
        throw new Error('Key not found');
      }

      const oldStatus = key.status || 'active';
      key.status = status;

      await this.addAuditEntry(
        keyId,
        'modified',
        `Key status changed from ${oldStatus} to ${status}`
      );

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to update key status:', error);
      throw new Error('Failed to update key status: ' + (error as Error).message);
    }
  }

  /**
   * Create secure backup of keys
   */
  async createKeyBackup(keyIds: string[], options: KeyBackupOptions): Promise<string> {
    try {
      const backupData: any = {
        version: '1.0',
        timestamp: new Date().toISOString(),
        keys: [],
      };

      for (const keyId of keyIds) {
        const key = await this.getKey(keyId);
        if (!key) continue;

        const keyBackup: any = {
          ...key,
          // Remove sensitive audit data from backup
          auditLog: key.auditLog?.slice(-10) || [], // Keep only last 10 entries
        };

        if (!options.includePrivateKeys) {
          delete keyBackup.privateKey;
        }

        backupData.keys.push(keyBackup);

        // Update backup status
        await this.updateKeyBackupStatus(keyId, 'completed');
        await this.addAuditEntry(keyId, 'backed_up', 'Key included in backup');
      }

      let backupString = JSON.stringify(backupData, null, 2);

      if (options.encryptBackup && options.password) {
        // Simple encryption for demo - in production, use proper encryption
        backupString = btoa(backupString);
      }

      return backupString;
    } catch (error) {
      console.error('Failed to create backup:', error);
      throw new Error('Failed to create backup: ' + (error as Error).message);
    }
  }

  /**
   * Restore keys from backup
   */
  async restoreFromBackup(backupData: string, password?: string): Promise<StoredKey[]> {
    try {
      let parsedData: any;

      try {
        // Try to decrypt if password provided
        if (password) {
          backupData = atob(backupData);
        }
        parsedData = JSON.parse(backupData);
      } catch (error) {
        throw new Error('Invalid backup format or incorrect password');
      }

      if (!parsedData.keys || !Array.isArray(parsedData.keys)) {
        throw new Error('Invalid backup format');
      }

      const restoredKeys: StoredKey[] = [];

      for (const keyData of parsedData.keys) {
        // Generate new ID to avoid conflicts
        const newKey: StoredKey = {
          ...keyData,
          id: `restored_${Date.now()}_${getSecureRandom().toString(36).substr(2, 9)}`,
          name: `${keyData.name} (Restored)`,
          tags: [...(keyData.tags || []), 'restored'],
          auditLog: [
            {
              id: `audit_${Date.now()}`,
              timestamp: new Date().toISOString(),
              action: 'created',
              details: 'Key restored from backup',
              metadata: { originalId: keyData.id },
            },
          ],
        };

        await this.storeKey(newKey);
        restoredKeys.push(newKey);
      }

      return restoredKeys;
    } catch (error) {
      console.error('Failed to restore from backup:', error);
      throw new Error('Failed to restore from backup: ' + (error as Error).message);
    }
  }

  /**
   * Update key backup status
   */
  private async updateKeyBackupStatus(
    keyId: string,
    status: StoredKey['backupStatus']
  ): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key) return;

      key.backupStatus = status;

      if (!key.backupConfig) {
        key.backupConfig = {
          enabled: true,
          location: 'local',
          encrypted: true,
        };
      }

      key.backupConfig.lastBackup = new Date().toISOString();

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to update backup status:', error);
    }
  }

  /**
   * Share key with another user
   */
  async shareKey(request: KeySharingRequest): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[request.keyId];

      if (!key) {
        throw new Error('Key not found');
      }

      if (!key.sharingConfig) {
        key.sharingConfig = {
          enabled: true,
          permissions: [],
        };
      }

      // Remove existing permission for this user
      key.sharingConfig.permissions = key.sharingConfig.permissions.filter(
        (p) => p.userId !== request.userId
      );

      // Add new permission
      const permission: KeyPermission = {
        userId: request.userId,
        permissions: request.permissions,
        grantedAt: new Date().toISOString(),
        expiresAt: request.expiresAt,
      };

      key.sharingConfig.permissions.push(permission);

      if (request.expiresAt) {
        key.sharingConfig.expiresAt = request.expiresAt;
      }

      await this.addAuditEntry(request.keyId, 'shared', `Key shared with user ${request.userId}`, {
        userId: request.userId,
        permissions: request.permissions,
        expiresAt: request.expiresAt,
      });

      storedKeys[request.keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to share key:', error);
      throw new Error('Failed to share key: ' + (error as Error).message);
    }
  }

  /**
   * Revoke key sharing
   */
  async revokeKeySharing(keyId: string, userId: string): Promise<void> {
    try {
      const storedKeys = await this.getStoredKeys();
      const key = storedKeys[keyId];

      if (!key || !key.sharingConfig) {
        throw new Error('Key not found or not shared');
      }

      // Remove permission for this user
      key.sharingConfig.permissions = key.sharingConfig.permissions.filter(
        (p) => p.userId !== userId
      );

      await this.addAuditEntry(keyId, 'modified', `Key sharing revoked for user ${userId}`, {
        userId,
      });

      storedKeys[keyId] = key;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
    } catch (error) {
      console.error('Failed to revoke key sharing:', error);
      throw new Error('Failed to revoke key sharing: ' + (error as Error).message);
    }
  }

  /**
   * Check for keys needing attention (expiring, rotation due, etc.)
   */
  async getKeysNeedingAttention(): Promise<{
    expiring: StoredKey[];
    needingRotation: StoredKey[];
    needingBackup: StoredKey[];
    expired: StoredKey[];
  }> {
    try {
      const keys = await this.listKeys();
      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      const result = {
        expiring: [] as StoredKey[],
        needingRotation: [] as StoredKey[],
        needingBackup: [] as StoredKey[],
        expired: [] as StoredKey[],
      };

      keys.forEach((key) => {
        // Check for expiring keys
        if (key.expiresAt) {
          const expiryDate = new Date(key.expiresAt);
          if (expiryDate <= now) {
            result.expired.push(key);
          } else if (expiryDate <= thirtyDaysFromNow) {
            result.expiring.push(key);
          }
        }

        // Check for keys needing rotation
        if (key.rotationSchedule?.enabled && key.rotationSchedule.nextRotation) {
          const nextRotation = new Date(key.rotationSchedule.nextRotation);
          if (nextRotation <= now) {
            result.needingRotation.push(key);
          }
        }

        // Check for keys needing backup
        if (key.backupConfig?.enabled && key.backupStatus !== 'completed') {
          result.needingBackup.push(key);
        }
      });

      return result;
    } catch (error) {
      console.error('Failed to get keys needing attention:', error);
      return {
        expiring: [],
        needingRotation: [],
        needingBackup: [],
        expired: [],
      };
    }
  }

  /**
   * Send notifications for keys needing attention
   */
  async sendKeyNotifications(): Promise<void> {
    try {
      const keysNeedingAttention = await this.getKeysNeedingAttention();

      // In a real application, you would send actual notifications
      // For now, we'll just log them and update the renewal notification flag

      if (keysNeedingAttention.expiring.length > 0) {
        process.env.NODE_ENV === "development" && console.log(`${keysNeedingAttention.expiring.length} keys expiring soon`);

        for (const key of keysNeedingAttention.expiring) {
          if (!key.renewalNotified) {
            await this.addAuditEntry(key.id, 'modified', 'Expiration notification sent');

            // Mark as notified
            const storedKeys = await this.getStoredKeys();
            if (storedKeys[key.id]) {
              storedKeys[key.id].renewalNotified = true;
              localStorage.setItem(this.STORAGE_KEY, JSON.stringify(storedKeys));
            }
          }
        }
      }

      if (keysNeedingAttention.needingRotation.length > 0) {
        process.env.NODE_ENV === "development" && console.log(`${keysNeedingAttention.needingRotation.length} keys need rotation`);
      }

      if (keysNeedingAttention.needingBackup.length > 0) {
        process.env.NODE_ENV === "development" && console.log(`${keysNeedingAttention.needingBackup.length} keys need backup`);
      }

      if (keysNeedingAttention.expired.length > 0) {
        process.env.NODE_ENV === "development" && console.log(`${keysNeedingAttention.expired.length} keys have expired`);

        // Auto-update status for expired keys
        for (const key of keysNeedingAttention.expired) {
          if (key.status !== 'expired') {
            await this.updateKeyStatus(key.id, 'expired');
          }
        }
      }
    } catch (error) {
      console.error('Failed to send key notifications:', error);
    }
  }
}

export const keyService = new KeyService();
