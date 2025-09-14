'use client';

import React, { useState } from 'react';
import { Algorithm, EncryptionResult } from '@/lib/types/api';

interface ResultDisplayProps {
  mode: 'encrypt' | 'decrypt';
  result: EncryptionResult | null;
  outputText: string;
  algorithm: Algorithm | null;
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
      title={`Copy ${label?.toLowerCase()}`}
    >
      {copied ? '✓ Copied' : `📋 ${label || 'Copy'}`}
    </button>
  );
};

const MetadataField: React.FC<{
  label: string;
  value: string;
  copyable?: boolean;
  sensitive?: boolean;
}> = ({ label, value, copyable = false, sensitive = false }) => {
  const [showSensitive, setShowSensitive] = useState(false);

  const displayValue = sensitive && !showSensitive ? '•'.repeat(Math.min(value.length, 32)) : value;

  return (
    <div className="flex items-start justify-between border-b border-border/50 py-2 last:border-b-0">
      <div className="min-w-0 flex-1">
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </dt>
        <dd className="mt-1 break-all font-mono text-sm text-foreground">{displayValue}</dd>
      </div>
      <div className="ml-2 flex items-center gap-1">
        {sensitive && (
          <button
            onClick={() => setShowSensitive(!showSensitive)}
            className="crypto-button-secondary h-auto px-2 py-1 text-xs"
          >
            {showSensitive ? '👁️ Hide' : '👁️ Show'}
          </button>
        )}
        {copyable && <CopyButton text={value} />}
      </div>
    </div>
  );
};

const OperationSummary: React.FC<{
  mode: 'encrypt' | 'decrypt';
  algorithm: Algorithm | null;
  success: boolean;
  timestamp?: string;
}> = ({ mode, algorithm, success, timestamp }) => {
  const formatTimestamp = (ts: string) => {
    try {
      return new Date(ts).toLocaleString();
    } catch {
      return ts;
    }
  };

  return (
    <div
      className={`rounded-lg border p-4 ${
        success
          ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
          : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
      }`}
    >
      <div className="mb-2 flex items-center gap-2">
        <div className={`h-3 w-3 rounded-full ${success ? 'bg-green-500' : 'bg-red-500'}`} />
        <h4
          className={`font-medium ${
            success ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
          }`}
        >
          {mode === 'encrypt' ? 'Encryption' : 'Decryption'} {success ? 'Successful' : 'Failed'}
        </h4>
      </div>

      <div
        className={`text-sm ${
          success ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'
        }`}
      >
        {algorithm && <p>Algorithm: {algorithm.name}</p>}
        {timestamp && <p>Completed: {formatTimestamp(timestamp)}</p>}
      </div>
    </div>
  );
};

const SecurityInfo: React.FC<{ algorithm: Algorithm }> = ({ algorithm }) => {
  const getSecurityColor = (level: string) => {
    switch (level) {
      case 'high':
        return 'text-green-600 dark:text-green-400';
      case 'medium':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'low':
        return 'text-red-600 dark:text-red-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  return (
    <div className="rounded-lg border bg-accent/50 p-4">
      <h4 className="mb-2 font-medium text-foreground">Security Information</h4>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Algorithm:</dt>
          <dd className="font-medium text-foreground">{algorithm.name}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Type:</dt>
          <dd className="capitalize text-foreground">{algorithm.type}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Security Level:</dt>
          <dd className={`font-medium capitalize ${getSecurityColor(algorithm.security_level)}`}>
            {algorithm.security_level}
          </dd>
        </div>
        {algorithm.deprecated && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Status:</dt>
            <dd className="font-medium text-destructive">⚠️ Deprecated</dd>
          </div>
        )}
      </dl>
    </div>
  );
};

export const ResultDisplay: React.FC<ResultDisplayProps> = ({
  mode,
  result,
  outputText,
  algorithm,
  isProcessing,
}) => {
  const [activeTab, setActiveTab] = useState<'output' | 'metadata' | 'security'>('output');

  const hasResult = result || outputText;

  return (
    <div className="crypto-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">
          {mode === 'encrypt' ? 'Encryption' : 'Decryption'} Results
        </h3>
        {hasResult && (
          <div className="text-sm text-muted-foreground">
            {mode === 'encrypt' ? 'Encrypted' : 'Decrypted'} successfully
          </div>
        )}
      </div>

      {isProcessing && (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
            <p className="text-muted-foreground">Processing your {mode}ion request...</p>
          </div>
        </div>
      )}

      {!isProcessing && !hasResult && (
        <div className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <span className="text-2xl">🔐</span>
          </div>
          <p className="text-muted-foreground">
            {mode === 'encrypt'
              ? 'Enter text and click encrypt to see results here'
              : 'Enter encrypted text and click decrypt to see results here'}
          </p>
        </div>
      )}

      {!isProcessing && hasResult && (
        <>
          {/* Operation Summary */}
          {algorithm && (
            <div className="mb-4">
              <OperationSummary
                mode={mode}
                algorithm={algorithm}
                success={true}
                timestamp={result?.timestamp}
              />
            </div>
          )}

          {/* Tab Navigation */}
          <div className="mb-4 flex border-b border-border">
            <button
              onClick={() => setActiveTab('output')}
              className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'output'
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              Output
            </button>
            {result && (
              <button
                onClick={() => setActiveTab('metadata')}
                className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'metadata'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Metadata
              </button>
            )}
            {algorithm && (
              <button
                onClick={() => setActiveTab('security')}
                className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'security'
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
              >
                Security
              </button>
            )}
          </div>

          {/* Tab Content */}
          {activeTab === 'output' && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">
                  {mode === 'encrypt' ? 'Encrypted Data' : 'Decrypted Data'}
                </label>
                <CopyButton text={outputText} label="Copy Result" />
              </div>
              <div className="max-h-[300px] min-h-[100px] overflow-y-auto break-all rounded border bg-muted/50 p-3 font-mono text-sm">
                {outputText || 'No output available'}
              </div>
              {outputText && (
                <div className="mt-2 text-xs text-muted-foreground">
                  Length: {outputText.length} characters |{' '}
                  {new TextEncoder().encode(outputText).length} bytes
                </div>
              )}
            </div>
          )}

          {activeTab === 'metadata' && result && (
            <div>
              <h4 className="mb-3 text-sm font-medium text-foreground">Encryption Metadata</h4>
              <dl className="space-y-0 overflow-hidden rounded-lg border border-border">
                <MetadataField label="Algorithm" value={result.algorithm} copyable />
                <MetadataField label="Nonce/IV" value={result.nonce} copyable sensitive />
                {result.tag && (
                  <MetadataField label="Authentication Tag" value={result.tag} copyable sensitive />
                )}
                {result.key_id && <MetadataField label="Key ID" value={result.key_id} copyable />}
                <MetadataField
                  label="Timestamp"
                  value={new Date(result.timestamp).toLocaleString()}
                  copyable
                />
              </dl>

              <div className="mt-4 rounded border border-yellow-200 bg-yellow-50 p-3 text-sm dark:border-yellow-800 dark:bg-yellow-900/20">
                <p className="text-yellow-800 dark:text-yellow-200">
                  <strong>Important:</strong> Save the nonce/IV and authentication tag (if present)
                  along with the encrypted data. These are required for decryption.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'security' && algorithm && (
            <div className="space-y-4">
              <SecurityInfo algorithm={algorithm} />

              <div className="rounded border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
                <h4 className="mb-2 font-medium text-blue-800 dark:text-blue-200">
                  Best Practices
                </h4>
                <ul className="space-y-1 text-sm text-blue-700 dark:text-blue-300">
                  <li>• Never reuse nonces/IVs with the same key</li>
                  <li>• Store keys securely and separately from encrypted data</li>
                  <li>• Use authenticated encryption modes when available</li>
                  <li>• Regularly rotate encryption keys</li>
                  {algorithm.deprecated && (
                    <li className="text-destructive">
                      • Consider migrating to a non-deprecated algorithm
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
