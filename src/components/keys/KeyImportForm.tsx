'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { StoredKey, keyService, KeyImportOptions } from '@/lib/services/key.service';

interface KeyImportFormProps {
  onKeyImported: (key: StoredKey) => void;
  onCancel: () => void;
}

export const KeyImportForm: React.FC<KeyImportFormProps> = ({ onKeyImported, onCancel }) => {
  const [format, setFormat] = useState<'pem' | 'jwk' | 'raw'>('pem');
  const [keyData, setKeyData] = useState('');
  const [keyName, setKeyName] = useState('');
  const [tags, setTags] = useState('');
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setKeyData(content);

      // Auto-detect format based on file extension or content
      if (file.name.endsWith('.pem') || content.includes('BEGIN')) {
        setFormat('pem');
      } else if (file.name.endsWith('.jwk') || content.trim().startsWith('{')) {
        setFormat('jwk');
      } else {
        setFormat('raw');
      }

      // Generate default name from filename
      if (!keyName) {
        const baseName = file.name.replace(/\.[^/.]+$/, '');
        setKeyName(`Imported ${baseName}`);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  };

  const validateKeyData = () => {
    if (!keyData.trim()) {
      return 'Key data is required';
    }

    switch (format) {
      case 'pem':
        if (!keyData.includes('BEGIN') || !keyData.includes('END')) {
          return 'Invalid PEM format. Key should contain BEGIN and END markers.';
        }
        break;
      case 'jwk':
        try {
          const parsed = JSON.parse(keyData);
          if (!parsed.kty) {
            return 'Invalid JWK format. Missing key type (kty) field.';
          }
        } catch {
          return 'Invalid JWK format. Key data should be valid JSON.';
        }
        break;
      case 'raw':
        if (keyData.length < 16) {
          return 'Raw key data seems too short. Please verify the key is complete.';
        }
        break;
    }

    return null;
  };

  const handleImport = async () => {
    const validationError = validateKeyData();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const options: KeyImportOptions = {
        format,
        password: usePassword ? password : undefined,
        name: keyName.trim() || undefined,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag),
      };

      const importedKey = await keyService.importKey(keyData, options);
      onKeyImported(importedKey);
    } catch (error) {
      console.error('Failed to import key:', error);
      setError('Failed to import key: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getFormatDescription = (fmt: string) => {
    switch (fmt) {
      case 'pem':
        return 'Privacy-Enhanced Mail format (-----BEGIN ... -----END)';
      case 'jwk':
        return 'JSON Web Key format (JSON object with key parameters)';
      case 'raw':
        return 'Raw key material (base64 or hexadecimal string)';
      default:
        return '';
    }
  };

  const getFormatExample = (fmt: string) => {
    switch (fmt) {
      case 'pem':
        return `-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...
-----END PRIVATE KEY-----`;
      case 'jwk':
        return `{
  "kty": "RSA",
  "use": "enc",
  "n": "0vx7agoebGcQSuuPiLJXZptN9nndrQmbXEps2aiAFbWhM78LhWx4cbbfAAtVT86zwu1RK7aPFFxuhDR1L6tSoc_BJECPebWKRXjBZCiFV4n3oknjhMstn64tZ_2W-5JsGY4Hc5n9yBXArwl93lqt7_RN5w6Cf0h4QyQ5v-65YGjQR0_FDW2QvzqY368QQMicAtaSqzs8KJZgnYb9c7d0zgdAZHzu6qMQvRL5hajrn1n91CbOpbISD08qNLyrdkt-bFTWhAI4vMQFh6WeZu0fM4lFd2NcRwr3XPksINHaQ-G_xBniIqbw0Ls1jF44-csFCur-kEgU8awapJzKnqDKgw",
  "e": "AQAB",
  "d": "X4cTteJY_gn4FYPsXB8rdXix5vwsg1FLN5E3EaG6RJoVH-HLLKD9M7dx5oo7GURknchnrRweUkC7hT5fJLM0WbFAKNLWYdKsHVPjjYeeiDm6aaHGhPaq4FkuKvdQs4Mm9hgHvYnDi5BkOvl0mnIUbMYSNlHa8S3o2WdguTdZxkOyHPgHMvqJuQzaGTO2S0VKNsfHDGqyGPiU2txB-2C4ht7u5Cp6s1-UI2BQ2eZw-7lCiDwjNtgySi5r_iFCOzdHwIjzVx-pkCwvx7h-mw6V_t9kLQR2_-zE9Oc8Ck1VgEsvLhyYi6qkw1jGinbqz9wHMTk1hOTgHwNBaZpVH6VSRw"
}`;
      case 'raw':
        return 'YWJjZGVmZ2hpamtsbW5vcHFyc3R1dnd4eXowMTIzNDU2Nzg5';
      default:
        return '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Import Key</h2>
        <button onClick={onCancel} className="crypto-button-secondary">
          Cancel
        </button>
      </div>

      {error && (
        <div className="crypto-card border-destructive/20 bg-destructive/10">
          <div className="text-destructive">⚠️ {error}</div>
        </div>
      )}

      {/* Format Selection */}
      <div>
        <label className="mb-3 block text-sm font-medium text-foreground">Key Format</label>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            { value: 'pem' as const, label: 'PEM', icon: '📄' },
            { value: 'jwk' as const, label: 'JWK', icon: '🔧' },
            { value: 'raw' as const, label: 'Raw', icon: '📝' },
          ].map((fmt) => (
            <button
              key={fmt.value}
              onClick={() => setFormat(fmt.value)}
              className={`
                crypto-card border-2 p-4 text-left transition-all hover:border-primary/50
                ${format === fmt.value ? 'border-primary bg-primary/5' : 'border-border'}
              `}
            >
              <div className="mb-2 flex items-center gap-2">
                <span className="text-lg">{fmt.icon}</span>
                <span className="font-semibold">{fmt.label}</span>
              </div>
              <p className="text-xs text-muted-foreground">{getFormatDescription(fmt.value)}</p>
            </button>
          ))}
        </div>
      </div>

      {/* File Upload / Drag & Drop */}
      <div>
        <label className="mb-2 block text-sm font-medium text-foreground">Key Data</label>

        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`
            rounded-lg border-2 border-dashed p-6 text-center transition-colors
            ${dragOver ? 'border-primary bg-primary/5' : 'border-border'}
          `}
        >
          <div className="mb-2 text-4xl">📁</div>
          <p className="mb-2 text-sm text-muted-foreground">Drag and drop a key file here, or</p>
          <input
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
            accept=".pem,.key,.pub,.jwk,.json,.txt"
            className="hidden"
            id="key-file-input"
          />
          <label htmlFor="key-file-input" className="crypto-button-secondary cursor-pointer">
            Choose File
          </label>
        </div>
      </div>

      {/* Key Data Input */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium text-foreground">Or paste key data directly:</label>
          {format && (
            <button
              onClick={() => setKeyData(getFormatExample(format))}
              className="crypto-button-secondary px-2 py-1 text-xs"
            >
              Use Example
            </button>
          )}
        </div>

        <textarea
          value={keyData}
          onChange={(e) => setKeyData(e.target.value)}
          placeholder={`Paste your ${format.toUpperCase()} key data here...`}
          className="crypto-input min-h-[200px] resize-y font-mono text-sm"
          required
        />

        {keyData && (
          <div className="mt-2 text-xs text-muted-foreground">
            Key data length: {keyData.length} characters
          </div>
        )}
      </div>

      {/* Key Metadata */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">Key Name</label>
          <input
            type="text"
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder="Enter a descriptive name"
            className="crypto-input"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">Tags (optional)</label>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="imported, production, backup"
            className="crypto-input"
          />
        </div>
      </div>

      {/* Password Protection */}
      <div>
        <label className="mb-4 flex items-center gap-2">
          <input
            type="checkbox"
            checked={usePassword}
            onChange={(e) => setUsePassword(e.target.checked)}
            className="rounded border-gray-300"
          />
          <span className="text-sm font-medium">Key is password protected</span>
        </label>

        {usePassword && (
          <div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter key password"
              className="crypto-input"
              required
            />
          </div>
        )}
      </div>

      {/* Format Help */}
      {format && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="crypto-card bg-muted/50"
        >
          <h4 className="mb-2 font-medium text-foreground">
            {format.toUpperCase()} Format Example:
          </h4>
          <pre className="overflow-x-auto rounded border bg-background p-3 text-xs">
            {getFormatExample(format)}
          </pre>
        </motion.div>
      )}

      {/* Security Warning */}
      <div className="crypto-card border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/20">
        <div className="flex items-start gap-2">
          <span className="text-yellow-600">⚠️</span>
          <div className="text-sm">
            <p className="mb-1 font-medium text-yellow-800 dark:text-yellow-200">
              Security Warning
            </p>
            <ul className="space-y-1 text-yellow-700 dark:text-yellow-300">
              <li>• Only import keys from trusted sources</li>
              <li>• Verify key integrity before importing</li>
              <li>• Private keys should be kept secure and never shared</li>
              <li>• Consider the security of the source where you obtained this key</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-4 border-t border-border pt-6">
        <button onClick={onCancel} className="crypto-button-secondary">
          Cancel
        </button>
        <button
          onClick={handleImport}
          disabled={loading || !keyData.trim() || !keyName.trim()}
          className="crypto-button-primary"
        >
          {loading ? 'Importing...' : 'Import Key'}
        </button>
      </div>
    </div>
  );
};
