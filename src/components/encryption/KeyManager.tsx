'use client';

import React, { useState } from 'react';
import { Algorithm } from '@/lib/types/api';

interface KeyManagerProps {
  selectedAlgorithm: Algorithm | null;
  keySize: number;
  onKeySizeChange: (size: number) => void;
  customKey: string;
  onCustomKeyChange: (key: string) => void;
  useCustomKey: boolean;
  onUseCustomKeyChange: (use: boolean) => void;
  generatedKey: string;
  onGenerateKey: () => void;
  isProcessing: boolean;
}

const CopyButton: React.FC<{ text: string; label?: string }> = ({ text, label = 'Copy' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  return (
    <button
      onClick={handleCopy}
      className="crypto-button-secondary h-auto px-2 py-1 text-xs"
      disabled={!text}
      title={`Copy ${label.toLowerCase()}`}
    >
      {copied ? '✓ Copied' : `📋 ${label}`}
    </button>
  );
};

const KeyStrengthIndicator: React.FC<{ keySize: number; algorithm: string }> = ({
  keySize,
  algorithm,
}) => {
  const getStrength = () => {
    if (algorithm.includes('AES')) {
      if (keySize >= 256) return { level: 'high', text: 'Very Strong', color: 'text-green-600' };
      if (keySize >= 192) return { level: 'medium', text: 'Strong', color: 'text-yellow-600' };
      return { level: 'low', text: 'Moderate', color: 'text-orange-600' };
    }

    if (algorithm.includes('RSA')) {
      if (keySize >= 4096) return { level: 'high', text: 'Very Strong', color: 'text-green-600' };
      if (keySize >= 2048) return { level: 'medium', text: 'Strong', color: 'text-yellow-600' };
      return { level: 'low', text: 'Weak', color: 'text-red-600' };
    }

    if (algorithm.includes('ChaCha20')) {
      return { level: 'high', text: 'Very Strong', color: 'text-green-600' };
    }

    return { level: 'medium', text: 'Good', color: 'text-blue-600' };
  };

  const strength = getStrength();

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">Strength:</span>
      <span className={`text-xs font-medium ${strength.color}`}>{strength.text}</span>
    </div>
  );
};

export const KeyManager: React.FC<KeyManagerProps> = ({
  selectedAlgorithm,
  keySize,
  onKeySizeChange,
  customKey,
  onCustomKeyChange,
  useCustomKey,
  onUseCustomKeyChange,
  generatedKey,
  onGenerateKey,
  isProcessing,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [keyValidationError, setKeyValidationError] = useState<string | null>(null);

  const validateCustomKey = (key: string) => {
    if (!key) {
      setKeyValidationError(null);
      return;
    }

    if (!selectedAlgorithm) {
      setKeyValidationError('Please select an algorithm first');
      return;
    }

    // Basic validation - check if it looks like a valid key format
    const trimmedKey = key.trim();

    if (selectedAlgorithm.type === 'symmetric') {
      // For symmetric keys, check if it's base64 or hex
      const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
      const hexRegex = /^[0-9a-fA-F]+$/;

      if (!base64Regex.test(trimmedKey) && !hexRegex.test(trimmedKey)) {
        setKeyValidationError('Key should be in base64 or hexadecimal format');
        return;
      }

      // Check approximate length for common key sizes
      const expectedLengths = {
        128: [22, 24, 32], // base64 and hex lengths
        192: [32, 48],
        256: [44, 64],
      };

      const expected = expectedLengths[keySize as keyof typeof expectedLengths];
      if (expected && !expected.some((len) => Math.abs(trimmedKey.length - len) <= 2)) {
        setKeyValidationError(`Key length doesn't match expected size for ${keySize}-bit key`);
        return;
      }
    } else if (selectedAlgorithm.type === 'asymmetric') {
      // For asymmetric keys, check if it looks like PEM format
      if (!trimmedKey.includes('BEGIN') || !trimmedKey.includes('END')) {
        setKeyValidationError('Asymmetric key should be in PEM format');
        return;
      }
    }

    setKeyValidationError(null);
  };

  const handleCustomKeyChange = (key: string) => {
    onCustomKeyChange(key);
    validateCustomKey(key);
  };

  const formatKeyDisplay = (key: string) => {
    if (!key) return '';

    if (key.length > 100) {
      return showKey ? key : `${key.substring(0, 50)}...${key.substring(key.length - 50)}`;
    }

    return showKey ? key : '•'.repeat(Math.min(key.length, 50));
  };

  return (
    <div className="crypto-card">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Key Management</h3>

      {/* Key Size Selection */}
      {selectedAlgorithm && (
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-foreground">Key Size</label>
          <div className="flex flex-wrap gap-2">
            {selectedAlgorithm.key_sizes.map((size) => (
              <button
                key={size}
                onClick={() => onKeySizeChange(size)}
                className={`
                  rounded px-3 py-1 text-sm font-medium transition-colors
                  ${
                    keySize === size
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                  }
                `}
                disabled={isProcessing}
              >
                {size} bits
              </button>
            ))}
          </div>
          {selectedAlgorithm && (
            <div className="mt-2">
              <KeyStrengthIndicator keySize={keySize} algorithm={selectedAlgorithm.id} />
            </div>
          )}
        </div>
      )}

      {/* Key Source Selection */}
      <div className="mb-4">
        <label className="mb-2 block text-sm font-medium text-foreground">Key Source</label>
        <div className="space-y-2">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={!useCustomKey}
              onChange={() => onUseCustomKeyChange(false)}
              className="text-primary"
              disabled={isProcessing}
            />
            <span className="text-sm">Generate new key</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={useCustomKey}
              onChange={() => onUseCustomKeyChange(true)}
              className="text-primary"
              disabled={isProcessing}
            />
            <span className="text-sm">Use custom key</span>
          </label>
        </div>
      </div>

      {/* Key Generation */}
      {!useCustomKey && (
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-medium text-foreground">Generated Key</label>
            <div className="flex items-center gap-2">
              {generatedKey && (
                <>
                  <button
                    onClick={() => setShowKey(!showKey)}
                    className="crypto-button-secondary h-auto px-2 py-1 text-xs"
                  >
                    {showKey ? '👁️ Hide' : '👁️ Show'}
                  </button>
                  <CopyButton text={generatedKey} label="Copy Key" />
                </>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={onGenerateKey}
              className="crypto-button-primary w-full"
              disabled={!selectedAlgorithm || isProcessing}
            >
              {isProcessing ? 'Generating...' : 'Generate New Key'}
            </button>

            {generatedKey && (
              <div className="break-all rounded border bg-muted p-3 font-mono text-xs">
                {formatKeyDisplay(generatedKey)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Key Input */}
      {useCustomKey && (
        <div className="mb-4">
          <label className="mb-2 block text-sm font-medium text-foreground">Custom Key</label>
          <div className="space-y-2">
            <textarea
              value={customKey}
              onChange={(e) => handleCustomKeyChange(e.target.value)}
              placeholder={
                selectedAlgorithm?.type === 'asymmetric'
                  ? 'Enter PEM formatted key...'
                  : 'Enter base64 or hexadecimal key...'
              }
              className="crypto-input min-h-[100px] font-mono text-xs"
              disabled={isProcessing}
            />

            {keyValidationError && (
              <div className="text-xs text-destructive">⚠️ {keyValidationError}</div>
            )}

            {customKey && !keyValidationError && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Key length: {customKey.trim().length} characters</span>
                <CopyButton text={customKey} label="Copy" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Key Information */}
      {selectedAlgorithm && (
        <div className="rounded border bg-accent/50 p-3 text-sm">
          <h4 className="mb-2 font-medium text-foreground">Key Requirements</h4>
          <ul className="space-y-1 text-muted-foreground">
            <li>• Algorithm: {selectedAlgorithm.name}</li>
            <li>• Type: {selectedAlgorithm.type}</li>
            <li>• Key size: {keySize} bits</li>
            {selectedAlgorithm.type === 'symmetric' && <li>• Format: Base64 or hexadecimal</li>}
            {selectedAlgorithm.type === 'asymmetric' && <li>• Format: PEM (PKCS#1 or PKCS#8)</li>}
          </ul>
        </div>
      )}
    </div>
  );
};
