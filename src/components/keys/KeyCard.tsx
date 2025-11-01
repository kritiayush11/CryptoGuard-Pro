'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { StoredKey, keyService, KeyExportOptions } from '@/lib/services/key.service';

interface KeyCardProps {
  keyData: StoredKey;
  selected: boolean;
  onSelect: (selected: boolean) => void;
  onDeleted: () => void;
  onUpdated: (key: StoredKey) => void;
  onManageLifecycle?: (keyId: string) => void;
}

export const KeyCard: React.FC<KeyCardProps> = ({
  keyData,
  selected,
  onSelect,
  onDeleted,
  onUpdated,
  onManageLifecycle,
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const [showKeyMaterial, setShowKeyMaterial] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(keyData.name);
  const [editTags, setEditTags] = useState(keyData.tags.join(', '));
  const [loading, setLoading] = useState(false);
  const [fullKey, setFullKey] = useState<StoredKey | null>(null);

  const getKeyTypeIcon = (type: string) => {
    switch (type) {
      case 'symmetric':
        return '🔐';
      case 'asymmetric':
        return '🔏';
      default:
        return '🔑';
    }
  };

  const getAlgorithmColor = (algorithm: string) => {
    if (algorithm.includes('AES')) return 'text-blue-600';
    if (algorithm.includes('RSA')) return 'text-green-600';
    if (algorithm.includes('ECC')) return 'text-purple-600';
    if (algorithm.includes('ChaCha20')) return 'text-orange-600';
    return 'text-gray-600';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleLoadFullKey = async () => {
    if (fullKey) return;

    try {
      setLoading(true);
      const loadedKey = await keyService.getKey(keyData.id);
      setFullKey(loadedKey);
    } catch (error) {
      console.error('Failed to load key material:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async (format: 'pem' | 'jwk' | 'raw', includePrivate: boolean = false) => {
    try {
      setLoading(true);
      const options: KeyExportOptions = {
        format,
        includePrivate,
      };

      const exportedKey = await keyService.exportKey(keyData.id, options);

      // Create download
      const blob = new Blob([exportedKey], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${keyData.name}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export key:', error);
      alert('Failed to export key: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      // You could add a toast notification here
      process.env.NODE_ENV === 'development' && console.log(`${label} copied to clipboard`);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const handleSaveEdit = async () => {
    try {
      setLoading(true);
      const updatedKey = await keyService.updateKey(keyData.id, {
        name: editName.trim(),
        tags: editTags
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag),
      });
      onUpdated(updatedKey);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to update key:', error);
      alert('Failed to update key: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete the key "${keyData.name}"? This action cannot be undone.`
    );

    if (confirmed) {
      try {
        setLoading(true);
        await keyService.deleteKey(keyData.id);
        onDeleted();
      } catch (error) {
        console.error('Failed to delete key:', error);
        alert('Failed to delete key: ' + (error as Error).message);
      } finally {
        setLoading(false);
      }
    }
  };

  const isExpiringSoon =
    keyData.expiresAt &&
    new Date(keyData.expiresAt).getTime() - Date.now() < 30 * 24 * 60 * 60 * 1000;

  const isExpired = keyData.expiresAt && new Date(keyData.expiresAt).getTime() < Date.now();

  const needsRotation =
    keyData.rotationSchedule?.enabled &&
    keyData.rotationSchedule.nextRotation &&
    new Date(keyData.rotationSchedule.nextRotation).getTime() < Date.now();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'text-green-600';
      case 'expired':
        return 'text-red-600';
      case 'revoked':
        return 'text-red-600';
      case 'pending_renewal':
        return 'text-orange-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <motion.div
      layout
      className={`
        crypto-card border-2 transition-all duration-200
        ${selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
        ${isExpired ? 'border-red-500/50 bg-red-50/50 dark:bg-red-950/20' : ''}
        ${isExpiringSoon && !isExpired ? 'border-orange-500/50 bg-orange-50/50 dark:bg-orange-950/20' : ''}
        ${needsRotation ? 'border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-950/20' : ''}
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex flex-1 items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            onChange={(e) => onSelect(e.target.checked)}
            className="mt-1 rounded border-gray-300"
          />

          <div className="flex-1">
            <div className="mb-1 flex items-center gap-2">
              <span className="text-lg">{getKeyTypeIcon(keyData.type)}</span>
              {isEditing ? (
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="crypto-input text-lg font-semibold"
                  autoFocus
                />
              ) : (
                <h3 className="text-lg font-semibold text-foreground">{keyData.name}</h3>
              )}
              {isExpired && <span className="text-sm text-red-500">❌ Expired</span>}
              {isExpiringSoon && !isExpired && (
                <span className="text-sm text-orange-500">⚠️ Expiring Soon</span>
              )}
              {needsRotation && <span className="text-sm text-yellow-600">🔄 Rotation Due</span>}
            </div>

            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className={`font-medium ${getAlgorithmColor(keyData.algorithm)}`}>
                {keyData.algorithm}
              </span>
              <span>{keyData.keySize} bits</span>
              <span className="capitalize">{keyData.type}</span>
              <span className={`font-medium ${getStatusColor(keyData.status || 'active')}`}>
                {(keyData.status || 'active').replace('_', ' ')}
              </span>
              <span>{formatDate(keyData.createdAt)}</span>
              {keyData.usageCount && <span>Used {keyData.usageCount} times</span>}
            </div>

            {/* Tags */}
            <div className="mt-2 flex items-center gap-2">
              {isEditing ? (
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="Enter tags separated by commas"
                  className="crypto-input text-sm"
                />
              ) : (
                keyData.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button
                onClick={handleSaveEdit}
                disabled={loading}
                className="crypto-button-primary px-3 py-1 text-sm"
              >
                Save
              </button>
              <button
                onClick={() => {
                  setIsEditing(false);
                  setEditName(keyData.name);
                  setEditTags(keyData.tags.join(', '));
                }}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                {showDetails ? 'Hide' : 'Details'}
              </button>
              <button
                onClick={() => setIsEditing(true)}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                Edit
              </button>
              {onManageLifecycle && (
                <button
                  onClick={() => onManageLifecycle(keyData.id)}
                  className="crypto-button-primary px-3 py-1 text-sm"
                >
                  Manage
                </button>
              )}
              <button
                onClick={handleDelete}
                disabled={loading}
                className="crypto-button-destructive px-3 py-1 text-sm"
              >
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {/* Details Panel */}
      {showDetails && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="mt-4 space-y-4 border-t border-border pt-4"
        >
          {/* Key Information */}
          <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
            <div>
              <strong>Key ID:</strong> {keyData.id}
            </div>
            <div>
              <strong>Usage:</strong> {keyData.usage.join(', ')}
            </div>
            {keyData.expiresAt && (
              <div>
                <strong>Expires:</strong> {formatDate(keyData.expiresAt)}
              </div>
            )}
            <div>
              <strong>Created:</strong> {formatDate(keyData.createdAt)}
            </div>
          </div>

          {/* Export Options */}
          <div className="space-y-2">
            <h4 className="font-medium text-foreground">Export Options</h4>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleExport('pem')}
                disabled={loading || keyData.type !== 'asymmetric'}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                Export PEM
              </button>
              <button
                onClick={() => handleExport('jwk')}
                disabled={loading}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                Export JWK
              </button>
              <button
                onClick={() => handleExport('raw')}
                disabled={loading}
                className="crypto-button-secondary px-3 py-1 text-sm"
              >
                Export Raw
              </button>
              {keyData.type === 'asymmetric' && (
                <button
                  onClick={() => handleExport('pem', true)}
                  disabled={loading}
                  className="crypto-button-secondary px-3 py-1 text-sm text-orange-600"
                >
                  Export Private Key
                </button>
              )}
            </div>
          </div>

          {/* Key Material */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-foreground">Key Material</h4>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleLoadFullKey}
                  disabled={loading}
                  className="crypto-button-secondary px-3 py-1 text-sm"
                >
                  {loading ? 'Loading...' : 'Load Key'}
                </button>
                {fullKey && (
                  <button
                    onClick={() => setShowKeyMaterial(!showKeyMaterial)}
                    className="crypto-button-secondary px-3 py-1 text-sm"
                  >
                    {showKeyMaterial ? 'Hide' : 'Show'}
                  </button>
                )}
              </div>
            </div>

            {fullKey && showKeyMaterial && (
              <div className="space-y-2">
                {fullKey.publicKey && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-sm font-medium">Public Key:</label>
                      <button
                        onClick={() => handleCopyToClipboard(fullKey.publicKey!, 'Public key')}
                        className="crypto-button-secondary px-2 py-1 text-xs"
                      >
                        Copy
                      </button>
                    </div>
                    <textarea
                      value={fullKey.publicKey}
                      readOnly
                      className="crypto-input h-24 resize-none font-mono text-xs"
                    />
                  </div>
                )}

                {fullKey.privateKey && (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-sm font-medium text-orange-600">Private Key:</label>
                      <button
                        onClick={() => handleCopyToClipboard(fullKey.privateKey!, 'Private key')}
                        className="crypto-button-secondary px-2 py-1 text-xs"
                      >
                        Copy
                      </button>
                    </div>
                    <textarea
                      value={fullKey.privateKey}
                      readOnly
                      className="crypto-input h-24 resize-none border-orange-300 font-mono text-xs"
                    />
                    <p className="mt-1 text-xs text-orange-600">
                      ⚠️ Keep private keys secure and never share them
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};
