'use client';

import React from 'react';
import { Algorithm, FileOperation } from '@/lib/types/api';

export interface BatchControlsProps {
  algorithms: Algorithm[];
  selectedAlgorithm: Algorithm | null;
  onAlgorithmChange: (algorithm: Algorithm) => void;
  keySize: number;
  onKeySizeChange: (size: number) => void;
  password: string;
  onPasswordChange: (password: string) => void;
  usePassword: boolean;
  onUsePasswordChange: (use: boolean) => void;
  operation: FileOperation;
  onOperationChange: (operation: FileOperation) => void;
  disabled?: boolean;
}

export const BatchControls: React.FC<BatchControlsProps> = ({
  algorithms,
  selectedAlgorithm,
  onAlgorithmChange,
  keySize,
  onKeySizeChange,
  password,
  onPasswordChange,
  usePassword,
  onUsePasswordChange,
  operation,
  onOperationChange,
  disabled = false,
}) => {
  const getOperationIcon = (op: FileOperation): string => {
    switch (op) {
      case FileOperation.ENCRYPT:
        return '🔒';
      case FileOperation.DECRYPT:
        return '🔓';
      case FileOperation.HASH:
        return '#️⃣';
      default:
        return '📁';
    }
  };

  const getSecurityLevelColor = (level: string): string => {
    switch (level.toLowerCase()) {
      case 'high':
        return 'text-green-600 dark:text-green-400';
      case 'medium':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'low':
        return 'text-red-600 dark:text-red-400';
      default:
        return 'text-muted-foreground';
    }
  };

  const getSecurityLevelIcon = (level: string): string => {
    switch (level.toLowerCase()) {
      case 'high':
        return '🛡️';
      case 'medium':
        return '⚠️';
      case 'low':
        return '🔓';
      default:
        return '❓';
    }
  };

  return (
    <div className="crypto-card">
      <h3 className="mb-4 text-lg font-semibold text-foreground">Batch Processing Configuration</h3>

      <div className="space-y-4">
        {/* Operation Selection */}
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">Operation</label>
          <div className="grid grid-cols-3 gap-2">
            {Object.values(FileOperation).map((op) => (
              <button
                key={op}
                onClick={() => onOperationChange(op)}
                disabled={disabled}
                className={`
                  flex items-center justify-center gap-2 rounded-lg border p-3 transition-all
                  ${
                    operation === op
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'
                  }
                  ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
                `}
              >
                <span className="text-lg">{getOperationIcon(op)}</span>
                <span className="text-sm font-medium capitalize">{op}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Algorithm Selection */}
        <div>
          <label className="mb-2 block text-sm font-medium text-foreground">Algorithm</label>
          <select
            value={selectedAlgorithm?.id || ''}
            onChange={(e) => {
              const algorithm = algorithms.find((alg) => alg.id === e.target.value);
              if (algorithm) onAlgorithmChange(algorithm);
            }}
            disabled={disabled}
            className="crypto-input w-full"
          >
            <option value="">Select an algorithm</option>
            {algorithms.map((algorithm) => (
              <option key={algorithm.id} value={algorithm.id}>
                {algorithm.name} ({algorithm.type})
              </option>
            ))}
          </select>

          {/* Algorithm info */}
          {selectedAlgorithm && (
            <div className="mt-2 rounded-lg bg-muted/50 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">
                  {selectedAlgorithm.name}
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-sm">
                    {getSecurityLevelIcon(selectedAlgorithm.security_level)}
                  </span>
                  <span
                    className={`text-sm font-medium ${getSecurityLevelColor(selectedAlgorithm.security_level)}`}
                  >
                    {selectedAlgorithm.security_level.toUpperCase()}
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{selectedAlgorithm.description}</p>
              {selectedAlgorithm.deprecated && (
                <div className="mt-2 rounded border border-yellow-300 bg-yellow-100 p-2 text-xs text-yellow-800 dark:border-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-200">
                  ⚠️ This algorithm is deprecated and should not be used for new applications.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Key Size Selection */}
        {selectedAlgorithm && selectedAlgorithm.key_sizes.length > 1 && (
          <div>
            <label className="mb-2 block text-sm font-medium text-foreground">
              Key Size (bits)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {selectedAlgorithm.key_sizes.map((size) => (
                <button
                  key={size}
                  onClick={() => onKeySizeChange(size)}
                  disabled={disabled}
                  className={`
                    rounded-lg border p-2 text-sm font-medium transition-all
                    ${
                      keySize === size
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground'
                    }
                    ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
                  `}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Password Protection */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <input
              type="checkbox"
              id="usePassword"
              checked={usePassword}
              onChange={(e) => onUsePasswordChange(e.target.checked)}
              disabled={disabled}
              className="crypto-checkbox"
            />
            <label htmlFor="usePassword" className="text-sm font-medium text-foreground">
              Password Protection
            </label>
          </div>

          {usePassword && (
            <div className="space-y-2">
              <input
                type="password"
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                placeholder="Enter password for encryption"
                disabled={disabled}
                className="crypto-input w-full"
              />
              <p className="text-xs text-muted-foreground">
                Password will be used to derive encryption keys. Make sure to remember it for
                decryption.
              </p>
            </div>
          )}
        </div>

        {/* Processing Info */}
        {selectedAlgorithm && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-900/20">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-blue-600 dark:text-blue-400">ℹ️</span>
              <h4 className="text-sm font-medium text-blue-800 dark:text-blue-200">
                Processing Information
              </h4>
            </div>
            <div className="space-y-1 text-xs text-blue-700 dark:text-blue-300">
              <p>• Files will be processed using {selectedAlgorithm.name}</p>
              <p>• Key size: {keySize} bits</p>
              <p>• Operation: {operation.charAt(0).toUpperCase() + operation.slice(1)}</p>
              {usePassword && <p>• Password protection enabled</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
