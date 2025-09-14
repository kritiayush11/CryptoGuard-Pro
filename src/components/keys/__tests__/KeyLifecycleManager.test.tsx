/**
 * Tests for KeyLifecycleManager component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyLifecycleManager } from '../KeyLifecycleManager';
import { keyService, StoredKey } from '@/lib/services/key.service';

// Mock the key service
jest.mock('@/lib/services/key.service', () => ({
  keyService: {
    getKey: jest.fn(),
    getKeyAuditLog: jest.fn(),
    setupKeyRotation: jest.fn(),
    rotateKey: jest.fn(),
    createKeyBackup: jest.fn(),
    shareKey: jest.fn(),
    revokeKeySharing: jest.fn(),
  },
}));

const mockKeyService = keyService as jest.Mocked<typeof keyService>;

const mockKey: StoredKey = {
  id: 'test-key-id',
  name: 'Test Key',
  algorithm: 'AES-GCM',
  keySize: 256,
  type: 'symmetric',
  createdAt: '2024-01-01T00:00:00Z',
  expiresAt: '2024-12-31T23:59:59Z',
  tags: ['test'],
  usage: ['encrypt', 'decrypt'],
  metadata: {},
  status: 'active',
  auditLog: [
    {
      id: 'audit-1',
      timestamp: '2024-01-01T00:00:00Z',
      action: 'created',
      details: 'Key created',
    },
    {
      id: 'audit-2',
      timestamp: '2024-01-02T00:00:00Z',
      action: 'used',
      details: 'Key used for encryption',
    },
  ],
  backupStatus: 'none',
  rotationSchedule: {
    enabled: false,
    intervalDays: 90,
  },
};

describe('KeyLifecycleManager', () => {
  const mockOnKeyUpdated = jest.fn();
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockKeyService.getKey.mockResolvedValue(mockKey);
    mockKeyService.getKeyAuditLog.mockResolvedValue(mockKey.auditLog);
  });

  it('should render key information', async () => {
    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Key Lifecycle Management')).toBeInTheDocument();
      expect(screen.getByText(/Test Key • AES-GCM • 256 bits/)).toBeInTheDocument();
    });
  });

  it('should display audit log by default', async () => {
    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Audit Log')).toBeInTheDocument();
      expect(screen.getByText('Key created')).toBeInTheDocument();
      expect(screen.getByText('Key used for encryption')).toBeInTheDocument();
    });
  });

  it('should switch between tabs', async () => {
    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Audit Log')).toBeInTheDocument();
    });

    // Click on Rotation tab
    fireEvent.click(screen.getByText('Rotation'));

    await waitFor(() => {
      expect(screen.getByText('Key Rotation')).toBeInTheDocument();
      expect(screen.getByText('Current Status')).toBeInTheDocument();
    });

    // Click on Backup tab
    fireEvent.click(screen.getByText('Backup'));

    await waitFor(() => {
      expect(screen.getByText('Key Backup')).toBeInTheDocument();
      expect(screen.getByText('Backup Status')).toBeInTheDocument();
    });
  });

  it('should handle rotation schedule setup', async () => {
    mockKeyService.setupKeyRotation.mockResolvedValue();

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to rotation tab
    fireEvent.click(screen.getByText('Rotation'));

    await waitFor(() => {
      expect(screen.getByText('Key Rotation')).toBeInTheDocument();
    });

    // Update rotation interval
    const intervalInput = screen.getByDisplayValue('90');
    fireEvent.change(intervalInput, { target: { value: '60' } });

    // Enable rotation
    const enableCheckbox = screen.getByLabelText('Enable automatic rotation');
    fireEvent.click(enableCheckbox);

    // Update schedule
    const updateButton = screen.getByText('Update Rotation Schedule');
    fireEvent.click(updateButton);

    await waitFor(() => {
      expect(mockKeyService.setupKeyRotation).toHaveBeenCalledWith('test-key-id', 60, true);
    });
  });

  it('should handle manual key rotation', async () => {
    const rotatedKey = { ...mockKey, id: 'new-key-id', name: 'Test Key (Rotated)' };
    mockKeyService.rotateKey.mockResolvedValue(rotatedKey);

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to rotation tab
    fireEvent.click(screen.getByText('Rotation'));

    await waitFor(() => {
      expect(screen.getByText('Manual Rotation')).toBeInTheDocument();
    });

    // Click rotate and preserve
    const rotateButton = screen.getByText('Rotate & Preserve Old Key');
    fireEvent.click(rotateButton);

    await waitFor(() => {
      expect(mockKeyService.rotateKey).toHaveBeenCalledWith({
        keyId: 'test-key-id',
        preserveOldKey: true,
        notifyUsers: true,
      });
      expect(mockOnKeyUpdated).toHaveBeenCalledWith(rotatedKey);
    });
  });

  it('should handle backup creation', async () => {
    mockKeyService.createKeyBackup.mockResolvedValue('backup-data');

    // Mock URL.createObjectURL and related functions
    const mockCreateObjectURL = jest.fn(() => 'mock-url');
    const mockRevokeObjectURL = jest.fn();
    const mockClick = jest.fn();
    const mockAppendChild = jest.fn();
    const mockRemoveChild = jest.fn();

    Object.defineProperty(URL, 'createObjectURL', { value: mockCreateObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { value: mockRevokeObjectURL });

    const mockAnchor = {
      href: '',
      download: '',
      click: mockClick,
    };

    jest.spyOn(document, 'createElement').mockReturnValue(mockAnchor as any);
    jest.spyOn(document.body, 'appendChild').mockImplementation(mockAppendChild);
    jest.spyOn(document.body, 'removeChild').mockImplementation(mockRemoveChild);

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to backup tab
    fireEvent.click(screen.getByText('Backup'));

    await waitFor(() => {
      expect(screen.getByText('Key Backup')).toBeInTheDocument();
    });

    // Configure backup options
    const includePrivateKeysCheckbox = screen.getByLabelText('Include private keys');
    fireEvent.click(includePrivateKeysCheckbox);

    const encryptBackupCheckbox = screen.getByLabelText('Encrypt backup');
    fireEvent.click(encryptBackupCheckbox);

    // Enter password
    const passwordInput = screen.getByPlaceholderText('Enter password for backup encryption');
    fireEvent.change(passwordInput, { target: { value: 'test-password' } });

    // Create backup
    const createBackupButton = screen.getByText('Create Backup');
    fireEvent.click(createBackupButton);

    await waitFor(() => {
      expect(mockKeyService.createKeyBackup).toHaveBeenCalledWith(['test-key-id'], {
        includePrivateKeys: true,
        encryptBackup: true,
        password: 'test-password',
        format: 'json',
      });
      expect(mockCreateObjectURL).toHaveBeenCalled();
      expect(mockClick).toHaveBeenCalled();
    });
  });

  it('should handle key sharing', async () => {
    mockKeyService.shareKey.mockResolvedValue();

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to sharing tab
    fireEvent.click(screen.getByText('Sharing'));

    await waitFor(() => {
      expect(screen.getByText('Key Sharing')).toBeInTheDocument();
    });

    // Enter user ID
    const userIdInput = screen.getByPlaceholderText('Enter user ID to share with');
    fireEvent.change(userIdInput, { target: { value: 'user123' } });

    // Select permissions
    const usePermissionCheckbox = screen.getByLabelText('Use');
    fireEvent.click(usePermissionCheckbox);

    // Share key
    const shareButton = screen.getByText('Share Key');
    fireEvent.click(shareButton);

    await waitFor(() => {
      expect(mockKeyService.shareKey).toHaveBeenCalledWith({
        keyId: 'test-key-id',
        userId: 'user123',
        permissions: ['read', 'use'],
        expiresAt: undefined,
      });
    });
  });

  it('should handle sharing revocation', async () => {
    const keyWithSharing = {
      ...mockKey,
      sharingConfig: {
        enabled: true,
        permissions: [
          {
            userId: 'user123',
            permissions: ['read', 'use'],
            grantedAt: '2024-01-01T00:00:00Z',
          },
        ],
      },
    };

    mockKeyService.getKey.mockResolvedValue(keyWithSharing);
    mockKeyService.revokeKeySharing.mockResolvedValue();

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to sharing tab
    fireEvent.click(screen.getByText('Sharing'));

    await waitFor(() => {
      expect(screen.getByText('Current Shares')).toBeInTheDocument();
      expect(screen.getByText('user123')).toBeInTheDocument();
    });

    // Revoke sharing
    const revokeButton = screen.getByText('Revoke');
    fireEvent.click(revokeButton);

    await waitFor(() => {
      expect(mockKeyService.revokeKeySharing).toHaveBeenCalledWith('test-key-id', 'user123');
    });
  });

  it('should handle close action', async () => {
    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Close')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Close'));

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should display error when key is not found', async () => {
    mockKeyService.getKey.mockResolvedValue(null);

    render(
      <KeyLifecycleManager
        keyId="non-existent-key"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Error')).toBeInTheDocument();
      expect(screen.getByText('Key not found')).toBeInTheDocument();
    });
  });

  it('should display loading state', () => {
    mockKeyService.getKey.mockImplementation(() => new Promise(() => {})); // Never resolves

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Loading key data...')).toBeInTheDocument();
  });

  it('should handle service errors gracefully', async () => {
    mockKeyService.setupKeyRotation.mockRejectedValue(new Error('Service error'));

    render(
      <KeyLifecycleManager
        keyId="test-key-id"
        onKeyUpdated={mockOnKeyUpdated}
        onClose={mockOnClose}
      />
    );

    // Switch to rotation tab
    fireEvent.click(screen.getByText('Rotation'));

    await waitFor(() => {
      expect(screen.getByText('Update Rotation Schedule')).toBeInTheDocument();
    });

    // Try to update schedule
    const updateButton = screen.getByText('Update Rotation Schedule');
    fireEvent.click(updateButton);

    await waitFor(() => {
      // Error should be handled gracefully (component should still be functional)
      expect(screen.getByText('Update Rotation Schedule')).toBeInTheDocument();
    });
  });
});
