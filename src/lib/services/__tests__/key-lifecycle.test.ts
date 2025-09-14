/**
 * Tests for key lifecycle management functionality
 */

import {
  keyService,
  StoredKey,
  KeyRotationRequest,
  KeyBackupOptions,
  KeySharingRequest,
} from '../key.service';
import { keyNotificationService } from '../key-notification.service';
import { KeyGenerationRequest } from '../../types/api';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock IndexedDB
const mockIndexedDB = {
  open: jest.fn(),
  deleteDatabase: jest.fn(),
};
Object.defineProperty(window, 'indexedDB', { value: mockIndexedDB });

// Mock API client
jest.mock('../../api/client', () => ({
  apiClient: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

describe('Key Lifecycle Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  describe('Key Audit Logging', () => {
    it('should add audit entries when key is created', async () => {
      const mockKeyPair = {
        key_id: 'test-key-id',
        algorithm: 'AES-GCM',
        key_size: 256,
        symmetric_key: 'mock-key',
        created_at: new Date().toISOString(),
      };

      const { apiClient } = require('../../api/client');
      apiClient.post.mockResolvedValue(mockKeyPair);

      const key = await keyService.generateKey({
        algorithm: 'AES-GCM' as any,
        key_size: 256,
        name: 'Test Key',
      });

      expect(key.auditLog).toBeDefined();
      expect(key.auditLog.length).toBe(1);
      expect(key.auditLog[0].action).toBe('created');
      expect(key.auditLog[0].details).toContain('Key created with algorithm AES-GCM');
    });

    it('should track key usage', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      await keyService.trackKeyUsage('test-key', 'encryption', { dataSize: 1024 });

      expect(localStorageMock.setItem).toHaveBeenCalled();
      const savedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      const updatedKey = savedData['test-key'];

      expect(updatedKey.usageCount).toBe(1);
      expect(updatedKey.lastUsed).toBeDefined();
    });

    it('should retrieve audit log for a key', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [
          {
            id: 'audit-1',
            timestamp: new Date().toISOString(),
            action: 'created',
            details: 'Key created',
          },
        ],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const auditLog = await keyService.getKeyAuditLog('test-key');

      expect(auditLog).toHaveLength(1);
      expect(auditLog[0].action).toBe('created');
    });
  });

  describe('Key Rotation', () => {
    it('should setup key rotation schedule', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      await keyService.setupKeyRotation('test-key', 90, true);

      expect(localStorageMock.setItem).toHaveBeenCalled();
      const savedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      const updatedKey = savedData['test-key'];

      expect(updatedKey.rotationSchedule).toBeDefined();
      expect(updatedKey.rotationSchedule.enabled).toBe(true);
      expect(updatedKey.rotationSchedule.intervalDays).toBe(90);
      expect(updatedKey.rotationSchedule.nextRotation).toBeDefined();
    });

    it('should rotate a key and preserve old key', async () => {
      const mockOldKey: StoredKey = {
        id: 'old-key',
        name: 'Old Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
        rotationSchedule: {
          enabled: true,
          intervalDays: 90,
          nextRotation: new Date().toISOString(),
        },
      };

      const mockNewKeyPair = {
        key_id: 'new-key-id',
        algorithm: 'AES-GCM',
        key_size: 256,
        symmetric_key: 'new-mock-key',
        created_at: new Date().toISOString(),
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'old-key': mockOldKey }));
      const { apiClient } = require('../api/client');
      apiClient.post.mockResolvedValue(mockNewKeyPair);

      const request: KeyRotationRequest = {
        keyId: 'old-key',
        preserveOldKey: true,
        notifyUsers: true,
      };

      const newKey = await keyService.rotateKey(request);

      expect(newKey.id).toBe('new-key-id');
      expect(newKey.name).toContain('Rotated');
      expect(newKey.tags).toContain('rotated');
      expect(newKey.rotationSchedule).toBeDefined();
    });

    it('should rotate a key and revoke old key', async () => {
      const mockOldKey: StoredKey = {
        id: 'old-key',
        name: 'Old Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      const mockNewKeyPair = {
        key_id: 'new-key-id',
        algorithm: 'AES-GCM',
        key_size: 256,
        symmetric_key: 'new-mock-key',
        created_at: new Date().toISOString(),
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'old-key': mockOldKey }));
      const { apiClient } = require('../../api/client');
      apiClient.post.mockResolvedValue(mockNewKeyPair);

      const request: KeyRotationRequest = {
        keyId: 'old-key',
        preserveOldKey: false,
        notifyUsers: true,
      };

      const newKey = await keyService.rotateKey(request);

      expect(newKey.id).toBe('new-key-id');
      expect(localStorageMock.setItem).toHaveBeenCalled();
    });
  });

  describe('Key Backup and Recovery', () => {
    it('should create key backup', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        publicKey: 'public-key-data',
        privateKey: 'private-key-data',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const options: KeyBackupOptions = {
        includePrivateKeys: true,
        encryptBackup: false,
        format: 'json',
      };

      const backupData = await keyService.createKeyBackup(['test-key'], options);

      expect(backupData).toBeDefined();
      const parsed = JSON.parse(backupData);
      expect(parsed.version).toBe('1.0');
      expect(parsed.keys).toHaveLength(1);
      expect(parsed.keys[0].privateKey).toBe('private-key-data');
    });

    it('should create encrypted backup', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        publicKey: 'public-key-data',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const options: KeyBackupOptions = {
        includePrivateKeys: false,
        encryptBackup: true,
        password: 'test-password',
        format: 'json',
      };

      const backupData = await keyService.createKeyBackup(['test-key'], options);

      expect(backupData).toBeDefined();
      // Should be base64 encoded when encrypted
      expect(() => JSON.parse(backupData)).toThrow();
    });

    it('should restore keys from backup', async () => {
      const backupData = {
        version: '1.0',
        timestamp: new Date().toISOString(),
        keys: [
          {
            id: 'original-key',
            name: 'Original Key',
            algorithm: 'AES-GCM',
            keySize: 256,
            type: 'symmetric',
            publicKey: 'public-key-data',
            createdAt: new Date().toISOString(),
            tags: ['original'],
            usage: ['encrypt'],
            metadata: {},
            status: 'active',
            auditLog: [],
            backupStatus: 'completed',
          },
        ],
      };

      localStorageMock.getItem.mockReturnValue('{}');

      const restoredKeys = await keyService.restoreFromBackup(JSON.stringify(backupData));

      expect(restoredKeys).toHaveLength(1);
      expect(restoredKeys[0].name).toContain('(Restored)');
      expect(restoredKeys[0].tags).toContain('restored');
      expect(restoredKeys[0].id).not.toBe('original-key'); // Should have new ID
    });
  });

  describe('Key Sharing', () => {
    it('should share key with user', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      const request: KeySharingRequest = {
        keyId: 'test-key',
        userId: 'user123',
        permissions: ['read', 'use'],
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      };

      await keyService.shareKey(request);

      expect(localStorageMock.setItem).toHaveBeenCalled();
      const savedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      const updatedKey = savedData['test-key'];

      expect(updatedKey.sharingConfig).toBeDefined();
      expect(updatedKey.sharingConfig.permissions).toHaveLength(1);
      expect(updatedKey.sharingConfig.permissions[0].userId).toBe('user123');
      expect(updatedKey.sharingConfig.permissions[0].permissions).toEqual(['read', 'use']);
    });

    it('should revoke key sharing', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
        sharingConfig: {
          enabled: true,
          permissions: [
            {
              userId: 'user123',
              permissions: ['read', 'use'],
              grantedAt: new Date().toISOString(),
            },
          ],
        },
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      await keyService.revokeKeySharing('test-key', 'user123');

      expect(localStorageMock.setItem).toHaveBeenCalled();
      const savedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      const updatedKey = savedData['test-key'];

      expect(updatedKey.sharingConfig.permissions).toHaveLength(0);
    });
  });

  describe('Key Status Management', () => {
    it('should update key status', async () => {
      const mockKey: StoredKey = {
        id: 'test-key',
        name: 'Test Key',
        algorithm: 'AES-GCM',
        keySize: 256,
        type: 'symmetric',
        createdAt: new Date().toISOString(),
        tags: [],
        usage: ['encrypt'],
        metadata: {},
        status: 'active',
        auditLog: [],
        backupStatus: 'none',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify({ 'test-key': mockKey }));

      await keyService.updateKeyStatus('test-key', 'expired');

      expect(localStorageMock.setItem).toHaveBeenCalled();
      const savedData = JSON.parse(localStorageMock.setItem.mock.calls[0][1]);
      const updatedKey = savedData['test-key'];

      expect(updatedKey.status).toBe('expired');
    });

    it('should get keys needing attention', async () => {
      const now = new Date();
      const expiringSoon = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000); // 15 days
      const expired = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000); // 1 day ago
      const needsRotation = new Date(now.getTime() - 1 * 60 * 60 * 1000); // 1 hour ago

      const mockKeys = {
        'expiring-key': {
          id: 'expiring-key',
          name: 'Expiring Key',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: now.toISOString(),
          expiresAt: expiringSoon.toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'active',
          auditLog: [],
          backupStatus: 'none',
        },
        'expired-key': {
          id: 'expired-key',
          name: 'Expired Key',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: now.toISOString(),
          expiresAt: expired.toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'active',
          auditLog: [],
          backupStatus: 'none',
        },
        'rotation-key': {
          id: 'rotation-key',
          name: 'Rotation Key',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: now.toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'active',
          auditLog: [],
          backupStatus: 'none',
          rotationSchedule: {
            enabled: true,
            intervalDays: 90,
            nextRotation: needsRotation.toISOString(),
          },
        },
        'backup-key': {
          id: 'backup-key',
          name: 'Backup Key',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: now.toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'active',
          auditLog: [],
          backupStatus: 'pending',
          backupConfig: {
            enabled: true,
            location: 'local',
            encrypted: true,
          },
        },
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockKeys));

      const keysNeedingAttention = await keyService.getKeysNeedingAttention();

      expect(keysNeedingAttention.expiring).toHaveLength(1);
      expect(keysNeedingAttention.expired).toHaveLength(1);
      expect(keysNeedingAttention.needingRotation).toHaveLength(1);
      expect(keysNeedingAttention.needingBackup).toHaveLength(1);
    });
  });

  describe('Key Statistics', () => {
    it('should get enhanced key statistics', async () => {
      const mockKeys = {
        key1: {
          id: 'key1',
          name: 'Key 1',
          algorithm: 'AES-GCM',
          keySize: 256,
          type: 'symmetric',
          createdAt: new Date().toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'active',
          auditLog: [],
          backupStatus: 'completed',
        },
        key2: {
          id: 'key2',
          name: 'Key 2',
          algorithm: 'RSA',
          keySize: 2048,
          type: 'asymmetric',
          createdAt: new Date().toISOString(),
          tags: [],
          usage: ['encrypt'],
          metadata: {},
          status: 'expired',
          auditLog: [],
          backupStatus: 'none',
        },
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(mockKeys));

      const stats = await keyService.getKeyStats();

      expect(stats.total).toBe(2);
      expect(stats.byType.symmetric).toBe(1);
      expect(stats.byType.asymmetric).toBe(1);
      expect(stats.byAlgorithm['AES-GCM']).toBe(1);
      expect(stats.byAlgorithm['RSA']).toBe(1);
      expect(stats.byStatus.active).toBe(1);
      expect(stats.byStatus.expired).toBe(1);
      expect(stats.backupStatus.completed).toBe(1);
      expect(stats.backupStatus.none).toBe(1);
    });
  });
});

describe('Key Notification Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
  });

  it('should load default settings', () => {
    const settings = keyNotificationService.getSettings();

    expect(settings.expirationWarningDays).toBe(30);
    expect(settings.rotationReminderDays).toBe(7);
    expect(settings.enableBrowserNotifications).toBe(true);
    expect(settings.enableInAppNotifications).toBe(true);
  });

  it('should update notification settings', async () => {
    await keyNotificationService.updateSettings({
      expirationWarningDays: 14,
      enableEmailNotifications: true,
    });

    const settings = keyNotificationService.getSettings();
    expect(settings.expirationWarningDays).toBe(14);
    expect(settings.enableEmailNotifications).toBe(true);
  });

  it('should create custom notification', () => {
    keyNotificationService.createNotification(
      'test-key',
      'Test Key',
      'security',
      'warning',
      'Security Alert',
      'Key may be compromised',
      true,
      [{ id: 'rotate', label: 'Rotate Key', action: 'rotate', primary: true }]
    );

    const notifications = keyNotificationService.getNotifications();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].title).toBe('Security Alert');
    expect(notifications[0].actionRequired).toBe(true);
  });

  it('should mark notification as read', () => {
    keyNotificationService.createNotification(
      'test-key',
      'Test Key',
      'info',
      'info',
      'Test Notification',
      'Test message'
    );

    const notifications = keyNotificationService.getNotifications();
    const notificationId = notifications[0].id;

    keyNotificationService.markAsRead(notificationId);

    const updatedNotifications = keyNotificationService.getNotifications();
    expect(updatedNotifications[0].read).toBe(true);
  });

  it('should dismiss notification', () => {
    keyNotificationService.createNotification(
      'test-key',
      'Test Key',
      'info',
      'info',
      'Test Notification',
      'Test message'
    );

    const notifications = keyNotificationService.getNotifications();
    const notificationId = notifications[0].id;

    keyNotificationService.dismissNotification(notificationId);

    const updatedNotifications = keyNotificationService.getNotifications();
    expect(updatedNotifications).toHaveLength(0);
  });

  it('should get unread notifications', () => {
    keyNotificationService.createNotification(
      'test-key-1',
      'Test Key 1',
      'info',
      'info',
      'Notification 1',
      'Message 1'
    );

    keyNotificationService.createNotification(
      'test-key-2',
      'Test Key 2',
      'warning',
      'warning',
      'Notification 2',
      'Message 2'
    );

    const notifications = keyNotificationService.getNotifications();
    keyNotificationService.markAsRead(notifications[0].id);

    const unreadNotifications = keyNotificationService.getUnreadNotifications();
    expect(unreadNotifications).toHaveLength(1);
    expect(unreadNotifications[0].title).toBe('Notification 2');
  });
});
