'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  StoredKey,
  KeyAuditEntry,
  KeyRotationRequest,
  KeyBackupOptions,
  KeySharingRequest,
  keyService,
} from '@/lib/services/key.service';

interface KeyLifecycleManagerProps {
  keyId: string;
  onKeyUpdated: (key: StoredKey) => void;
  onClose: () => void;
}

type ActiveTab = 'audit' | 'rotation' | 'backup' | 'sharing' | 'notifications';

export const KeyLifecycleManager: React.FC<KeyLifecycleManagerProps> = ({
  keyId,
  onKeyUpdated,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [key, setKey] = useState<StoredKey | null>(null);
  const [auditLog, setAuditLog] = useState<KeyAuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Rotation state
  const [rotationInterval, setRotationInterval] = useState(90);
  const [rotationEnabled, setRotationEnabled] = useState(false);

  // Backup state
  const [backupOptions, setBackupOptions] = useState<KeyBackupOptions>({
    includePrivateKeys: false,
    encryptBackup: true,
    format: 'json',
  });
  const [backupPassword, setBackupPassword] = useState('');

  // Sharing state
  const [sharingUserId, setSharingUserId] = useState('');
  const [sharingPermissions, setSharingPermissions] = useState<string[]>(['read']);
  const [sharingExpiry, setSharingExpiry] = useState('');

  useEffect(() => {
    loadKeyData();
  }, [keyId]);

  const loadKeyData = async () => {
    try {
      setLoading(true);
      setError(null);

      const keyData = await keyService.getKey(keyId);
      if (!keyData) {
        setError('Key not found');
        return;
      }

      setKey(keyData);

      // Load audit log
      const audit = await keyService.getKeyAuditLog(keyId);
      setAuditLog(audit);

      // Set rotation state
      if (keyData.rotationSchedule) {
        setRotationEnabled(keyData.rotationSchedule.enabled);
        setRotationInterval(keyData.rotationSchedule.intervalDays);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleSetupRotation = async () => {
    try {
      setLoading(true);
      await keyService.setupKeyRotation(keyId, rotationInterval, rotationEnabled);
      await loadKeyData();
      onKeyUpdated(key!);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRotateKey = async (preserveOldKey: boolean) => {
    try {
      setLoading(true);
      const request: KeyRotationRequest = {
        keyId,
        preserveOldKey,
        notifyUsers: true,
      };

      const newKey = await keyService.rotateKey(request);
      await loadKeyData();
      onKeyUpdated(newKey);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    try {
      setLoading(true);
      const options: KeyBackupOptions = {
        ...backupOptions,
        password: backupOptions.encryptBackup ? backupPassword : undefined,
      };

      const backupData = await keyService.createKeyBackup([keyId], options);

      // Create download
      const blob = new Blob([backupData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `key-backup-${key?.name}-${new Date().toISOString().split('T')[0]}.${
        options.format
      }`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      await loadKeyData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleShareKey = async () => {
    try {
      setLoading(true);
      const request: KeySharingRequest = {
        keyId,
        userId: sharingUserId,
        permissions: sharingPermissions as any,
        expiresAt: sharingExpiry || undefined,
      };

      await keyService.shareKey(request);
      await loadKeyData();
      setSharingUserId('');
      setSharingPermissions(['read']);
      setSharingExpiry('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSharing = async (userId: string) => {
    try {
      setLoading(true);
      await keyService.revokeKeySharing(keyId, userId);
      await loadKeyData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getActionIcon = (action: KeyAuditEntry['action']) => {
    switch (action) {
      case 'created':
        return '🆕';
      case 'used':
        return '🔓';
      case 'exported':
        return '📤';
      case 'shared':
        return '👥';
      case 'rotated':
        return '🔄';
      case 'backed_up':
        return '💾';
      case 'accessed':
        return '👁️';
      case 'modified':
        return '✏️';
      case 'revoked':
        return '❌';
      default:
        return '📝';
    }
  };

  const tabs = [
    { id: 'audit' as const, label: 'Audit Log', icon: '📋' },
    { id: 'rotation' as const, label: 'Rotation', icon: '🔄' },
    { id: 'backup' as const, label: 'Backup', icon: '💾' },
    { id: 'sharing' as const, label: 'Sharing', icon: '👥' },
    { id: 'notifications' as const, label: 'Notifications', icon: '🔔' },
  ];

  if (loading && !key) {
    return (
      <div className="crypto-card">
        <div className="flex items-center justify-center p-8">
          <div className="text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
            <p className="text-muted-foreground">Loading key data...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="crypto-card">
        <div className="p-6">
          <div className="text-center text-red-600">
            <p className="mb-2 text-lg font-semibold">Error</p>
            <p>{error}</p>
            <button onClick={onClose} className="crypto-button-secondary mt-4">
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="crypto-card">
      {/* Header */}
      <div className="border-b border-border p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Key Lifecycle Management</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {key?.name} • {key?.algorithm} • {key?.keySize} bits
            </p>
          </div>
          <button onClick={onClose} className="crypto-button-secondary">
            Close
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-border">
        <nav className="flex space-x-8 px-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex items-center gap-2 border-b-2 px-1 py-4 text-sm font-medium transition-colors
                ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:border-muted-foreground hover:text-foreground'
                }
              `}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
          >
            {/* Audit Log Tab */}
            {activeTab === 'audit' && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-foreground">Audit Log</h3>
                <div className="max-h-96 space-y-2 overflow-y-auto">
                  {auditLog.length === 0 ? (
                    <p className="py-8 text-center text-muted-foreground">No audit entries found</p>
                  ) : (
                    auditLog
                      .slice()
                      .reverse()
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-start gap-3 rounded-lg bg-muted/50 p-3"
                        >
                          <span className="text-lg">{getActionIcon(entry.action)}</span>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <span className="font-medium capitalize text-foreground">
                                {entry.action.replace('_', ' ')}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDate(entry.timestamp)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-muted-foreground">{entry.details}</p>
                            {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                              <details className="mt-2">
                                <summary className="cursor-pointer text-xs text-muted-foreground">
                                  View metadata
                                </summary>
                                <pre className="mt-1 overflow-x-auto rounded bg-background p-2 text-xs">
                                  {JSON.stringify(entry.metadata, null, 2)}
                                </pre>
                              </details>
                            )}
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            )}

            {/* Rotation Tab */}
            {activeTab === 'rotation' && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-foreground">Key Rotation</h3>

                {/* Current Status */}
                <div className="crypto-card bg-muted/30">
                  <h4 className="mb-2 font-medium text-foreground">Current Status</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Status:</span>
                      <span className="ml-2 font-medium">{key?.status || 'active'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Rotation Enabled:</span>
                      <span className="ml-2 font-medium">
                        {key?.rotationSchedule?.enabled ? 'Yes' : 'No'}
                      </span>
                    </div>
                    {key?.rotationSchedule?.nextRotation && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Next Rotation:</span>
                        <span className="ml-2 font-medium">
                          {formatDate(key.rotationSchedule.nextRotation)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Rotation Schedule */}
                <div className="space-y-4">
                  <h4 className="font-medium text-foreground">Rotation Schedule</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        Rotation Interval (days)
                      </label>
                      <input
                        type="number"
                        value={rotationInterval}
                        onChange={(e) => setRotationInterval(parseInt(e.target.value) || 90)}
                        min="1"
                        max="365"
                        className="crypto-input"
                      />
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={rotationEnabled}
                          onChange={(e) => setRotationEnabled(e.target.checked)}
                          className="rounded"
                        />
                        <span className="text-sm font-medium text-foreground">
                          Enable automatic rotation
                        </span>
                      </label>
                    </div>
                  </div>
                  <button
                    onClick={handleSetupRotation}
                    disabled={loading}
                    className="crypto-button-primary"
                  >
                    Update Rotation Schedule
                  </button>
                </div>

                {/* Manual Rotation */}
                <div className="space-y-4">
                  <h4 className="font-medium text-foreground">Manual Rotation</h4>
                  <p className="text-sm text-muted-foreground">
                    Rotate this key immediately. You can choose to preserve the old key or revoke
                    it.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRotateKey(true)}
                      disabled={loading}
                      className="crypto-button-secondary"
                    >
                      Rotate & Preserve Old Key
                    </button>
                    <button
                      onClick={() => handleRotateKey(false)}
                      disabled={loading}
                      className="crypto-button-destructive"
                    >
                      Rotate & Revoke Old Key
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Backup Tab */}
            {activeTab === 'backup' && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-foreground">Key Backup</h3>

                {/* Current Status */}
                <div className="crypto-card bg-muted/30">
                  <h4 className="mb-2 font-medium text-foreground">Backup Status</h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-muted-foreground">Status:</span>
                      <span className="ml-2 font-medium capitalize">
                        {key?.backupStatus || 'none'}
                      </span>
                    </div>
                    {key?.backupConfig?.lastBackup && (
                      <div>
                        <span className="text-muted-foreground">Last Backup:</span>
                        <span className="ml-2 font-medium">
                          {formatDate(key.backupConfig.lastBackup)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Backup Options */}
                <div className="space-y-4">
                  <h4 className="font-medium text-foreground">Create Backup</h4>
                  <div className="space-y-3">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={backupOptions.includePrivateKeys}
                        onChange={(e) =>
                          setBackupOptions({
                            ...backupOptions,
                            includePrivateKeys: e.target.checked,
                          })
                        }
                        className="rounded"
                      />
                      <span className="text-sm font-medium text-foreground">
                        Include private keys
                      </span>
                    </label>

                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={backupOptions.encryptBackup}
                        onChange={(e) =>
                          setBackupOptions({
                            ...backupOptions,
                            encryptBackup: e.target.checked,
                          })
                        }
                        className="rounded"
                      />
                      <span className="text-sm font-medium text-foreground">Encrypt backup</span>
                    </label>

                    {backupOptions.encryptBackup && (
                      <div>
                        <label className="mb-2 block text-sm font-medium text-foreground">
                          Backup Password
                        </label>
                        <input
                          type="password"
                          value={backupPassword}
                          onChange={(e) => setBackupPassword(e.target.value)}
                          placeholder="Enter password for backup encryption"
                          className="crypto-input"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        Format
                      </label>
                      <select
                        value={backupOptions.format}
                        onChange={(e) =>
                          setBackupOptions({
                            ...backupOptions,
                            format: e.target.value as 'json' | 'encrypted',
                          })
                        }
                        className="crypto-input"
                      >
                        <option value="json">JSON</option>
                        <option value="encrypted">Encrypted</option>
                      </select>
                    </div>
                  </div>

                  <button
                    onClick={handleCreateBackup}
                    disabled={loading || (backupOptions.encryptBackup && !backupPassword)}
                    className="crypto-button-primary"
                  >
                    Create Backup
                  </button>
                </div>
              </div>
            )}

            {/* Sharing Tab */}
            {activeTab === 'sharing' && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-foreground">Key Sharing</h3>

                {/* Current Shares */}
                {key?.sharingConfig?.permissions && key.sharingConfig.permissions.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="font-medium text-foreground">Current Shares</h4>
                    <div className="space-y-2">
                      {key.sharingConfig.permissions.map((permission, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between rounded-lg bg-muted/50 p-3"
                        >
                          <div>
                            <div className="font-medium text-foreground">{permission.userId}</div>
                            <div className="text-sm text-muted-foreground">
                              Permissions: {permission.permissions.join(', ')}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              Granted: {formatDate(permission.grantedAt)}
                              {permission.expiresAt && (
                                <span> • Expires: {formatDate(permission.expiresAt)}</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleRevokeSharing(permission.userId)}
                            disabled={loading}
                            className="crypto-button-destructive px-3 py-1 text-sm"
                          >
                            Revoke
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Share Key */}
                <div className="space-y-4">
                  <h4 className="font-medium text-foreground">Share Key</h4>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        User ID
                      </label>
                      <input
                        type="text"
                        value={sharingUserId}
                        onChange={(e) => setSharingUserId(e.target.value)}
                        placeholder="Enter user ID to share with"
                        className="crypto-input"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        Permissions
                      </label>
                      <div className="space-y-2">
                        {['read', 'use', 'export', 'share'].map((permission) => (
                          <label key={permission} className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={sharingPermissions.includes(permission)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSharingPermissions([...sharingPermissions, permission]);
                                } else {
                                  setSharingPermissions(
                                    sharingPermissions.filter((p) => p !== permission)
                                  );
                                }
                              }}
                              className="rounded"
                            />
                            <span className="text-sm font-medium capitalize text-foreground">
                              {permission}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-medium text-foreground">
                        Expiry Date (optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={sharingExpiry}
                        onChange={(e) => setSharingExpiry(e.target.value)}
                        className="crypto-input"
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleShareKey}
                    disabled={loading || !sharingUserId || sharingPermissions.length === 0}
                    className="crypto-button-primary"
                  >
                    Share Key
                  </button>
                </div>
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-foreground">Notifications</h3>

                <div className="space-y-4">
                  <div className="crypto-card bg-muted/30">
                    <h4 className="mb-2 font-medium text-foreground">Notification Status</h4>
                    <div className="text-sm">
                      <div className="mb-2">
                        <span className="text-muted-foreground">Renewal Notified:</span>
                        <span className="ml-2 font-medium">
                          {key?.renewalNotified ? 'Yes' : 'No'}
                        </span>
                      </div>
                      {key?.expiresAt && (
                        <div>
                          <span className="text-muted-foreground">Expires:</span>
                          <span className="ml-2 font-medium">{formatDate(key.expiresAt)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-medium text-foreground">Notification Settings</h4>
                    <p className="text-sm text-muted-foreground">
                      Configure when and how you want to be notified about this key.
                    </p>

                    <div className="space-y-3">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="rounded" />
                        <span className="text-sm font-medium text-foreground">
                          Notify 30 days before expiration
                        </span>
                      </label>

                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="rounded" />
                        <span className="text-sm font-medium text-foreground">
                          Notify when rotation is due
                        </span>
                      </label>

                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="rounded" />
                        <span className="text-sm font-medium text-foreground">
                          Notify on key usage
                        </span>
                      </label>

                      <label className="flex items-center gap-2">
                        <input type="checkbox" defaultChecked className="rounded" />
                        <span className="text-sm font-medium text-foreground">
                          Notify when key is shared
                        </span>
                      </label>
                    </div>

                    <button className="crypto-button-primary mt-4">
                      Update Notification Settings
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
