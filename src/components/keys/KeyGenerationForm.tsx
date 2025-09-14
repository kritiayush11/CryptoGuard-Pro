'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { StoredKey, keyService } from '@/lib/services/key.service';
import { cryptoService } from '@/lib/services/crypto.service';
import { Algorithm } from '@/lib/types/api';
import { SecureForm, SecureInput, SecureTextarea } from '@/components/ui/secure-form';
import { keyGenerationSchema, KeyGenerationInput } from '@/lib/validation/schemas';

interface KeyGenerationFormProps {
  onKeyGenerated: (key: StoredKey) => void;
  onCancel: () => void;
}

export const KeyGenerationForm: React.FC<KeyGenerationFormProps> = ({
  onKeyGenerated,
  onCancel,
}) => {
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<Algorithm | null>(null);
  const [keySize, setKeySize] = useState<number>(256);
  const [keyName, setKeyName] = useState('');
  const [tags, setTags] = useState('');
  const [usage, setUsage] = useState<string[]>(['encrypt', 'decrypt']);
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'algorithm' | 'options' | 'confirm'>('algorithm');

  useEffect(() => {
    loadAlgorithms();
  }, []);

  useEffect(() => {
    if (selectedAlgorithm) {
      // Set default key size
      const defaultSize = selectedAlgorithm.key_sizes.includes(256)
        ? 256
        : selectedAlgorithm.key_sizes[selectedAlgorithm.key_sizes.length - 1];
      setKeySize(defaultSize);

      // Generate default name
      if (!keyName) {
        const timestamp = new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
        setKeyName(`${selectedAlgorithm.name} Key - ${timestamp}`);
      }
    }
  }, [selectedAlgorithm, keyName]);

  const loadAlgorithms = async () => {
    try {
      const algList = await cryptoService.getAlgorithms();
      setAlgorithms(algList);
    } catch (error) {
      console.error('Failed to load algorithms:', error);
      setError('Failed to load available algorithms');
    }
  };

  const handleAlgorithmSelect = (algorithm: Algorithm) => {
    setSelectedAlgorithm(algorithm);
    setStep('options');
  };

  const handleUsageToggle = (usageType: string) => {
    setUsage((prev) =>
      prev.includes(usageType) ? prev.filter((u) => u !== usageType) : [...prev, usageType]
    );
  };

  const handleGenerate = async () => {
    if (!selectedAlgorithm) return;

    try {
      setLoading(true);
      setError(null);

      const request = {
        algorithm: selectedAlgorithm.id,
        key_size: keySize,
        password: usePassword ? password : undefined,
        name: keyName.trim() || undefined,
        tags: tags
          .split(',')
          .map((tag) => tag.trim())
          .filter((tag) => tag),
        usage,
      };

      const generatedKey = await keyService.generateKey(request);
      onKeyGenerated(generatedKey);
    } catch (error) {
      console.error('Failed to generate key:', error);
      setError('Failed to generate key: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const getSecurityLevel = (algorithm: Algorithm, keySize: number) => {
    if (algorithm.deprecated) return { level: 'low', text: 'Deprecated', color: 'text-red-600' };

    if (algorithm.id.includes('AES')) {
      if (keySize >= 256) return { level: 'high', text: 'Very Strong', color: 'text-green-600' };
      if (keySize >= 192) return { level: 'medium', text: 'Strong', color: 'text-yellow-600' };
      return { level: 'low', text: 'Moderate', color: 'text-orange-600' };
    }

    if (algorithm.id.includes('RSA')) {
      if (keySize >= 4096) return { level: 'high', text: 'Very Strong', color: 'text-green-600' };
      if (keySize >= 2048) return { level: 'medium', text: 'Strong', color: 'text-yellow-600' };
      return { level: 'low', text: 'Weak', color: 'text-red-600' };
    }

    return { level: 'medium', text: 'Good', color: 'text-blue-600' };
  };

  const canProceed = () => {
    switch (step) {
      case 'algorithm':
        return selectedAlgorithm !== null;
      case 'options':
        return keyName.trim() && usage.length > 0;
      case 'confirm':
        return !usePassword || password.length >= 8;
      default:
        return false;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Generate New Key</h2>
        <button onClick={onCancel} className="crypto-button-secondary">
          Cancel
        </button>
      </div>

      {error && (
        <div className="crypto-card border-destructive/20 bg-destructive/10">
          <div className="text-destructive">⚠️ {error}</div>
        </div>
      )}

      {/* Progress Steps */}
      <div className="flex items-center justify-center space-x-4">
        {[
          { key: 'algorithm', label: 'Algorithm', icon: '🔧' },
          { key: 'options', label: 'Options', icon: '⚙️' },
          { key: 'confirm', label: 'Confirm', icon: '✅' },
        ].map((stepInfo, index) => (
          <div key={stepInfo.key} className="flex items-center">
            <div
              className={`
                flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors
                ${
                  step === stepInfo.key
                    ? 'border-primary bg-primary text-primary-foreground'
                    : index < ['algorithm', 'options', 'confirm'].indexOf(step)
                      ? 'border-green-500 bg-green-500 text-white'
                      : 'border-muted bg-muted text-muted-foreground'
                }
              `}
            >
              {stepInfo.icon}
            </div>
            <span className="ml-2 text-sm font-medium">{stepInfo.label}</span>
            {index < 2 && <div className="mx-4 h-px w-8 bg-border" />}
          </div>
        ))}
      </div>

      {/* Step Content */}
      <motion.div
        key={step}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        transition={{ duration: 0.3 }}
      >
        {step === 'algorithm' && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">
              Select Cryptographic Algorithm
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {algorithms.map((algorithm) => (
                <motion.button
                  key={algorithm.id}
                  onClick={() => handleAlgorithmSelect(algorithm)}
                  className={`
                    crypto-card border-2 p-4 text-left transition-all hover:border-primary/50
                    ${selectedAlgorithm?.id === algorithm.id ? 'border-primary bg-primary/5' : 'border-border'}
                    ${algorithm.deprecated ? 'opacity-60' : ''}
                  `}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="mb-2 flex items-start justify-between">
                    <h4 className="font-semibold text-foreground">{algorithm.name}</h4>
                    <span
                      className={`
                      rounded-full px-2 py-1 text-xs
                      ${
                        algorithm.security_level === 'high'
                          ? 'bg-green-100 text-green-800'
                          : algorithm.security_level === 'medium'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                      }
                    `}
                    >
                      {algorithm.security_level}
                    </span>
                  </div>

                  <p className="mb-2 text-sm text-muted-foreground">{algorithm.description}</p>

                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize">{algorithm.type}</span>
                    <span>Key sizes: {algorithm.key_sizes.join(', ')} bits</span>
                  </div>

                  {algorithm.deprecated && (
                    <div className="mt-2 text-xs text-destructive">
                      ⚠️ This algorithm is deprecated and not recommended for new keys
                    </div>
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {step === 'options' && selectedAlgorithm && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-foreground">Configure Key Options</h3>

            {/* Key Size */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">Key Size</label>
              <div className="flex flex-wrap gap-2">
                {selectedAlgorithm.key_sizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => setKeySize(size)}
                    className={`
                      rounded border px-4 py-2 transition-colors
                      ${
                        keySize === size
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background hover:border-primary/50'
                      }
                    `}
                  >
                    {size} bits
                  </button>
                ))}
              </div>
              <div className="mt-2">
                {(() => {
                  const security = getSecurityLevel(selectedAlgorithm, keySize);
                  return (
                    <span className={`text-sm ${security.color}`}>
                      Security Level: {security.text}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Key Name */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">Key Name</label>
              <input
                type="text"
                value={keyName}
                onChange={(e) => setKeyName(e.target.value)}
                placeholder="Enter a descriptive name for your key"
                className="crypto-input"
                required
              />
            </div>

            {/* Tags */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Tags (optional)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="production, backup, test (comma-separated)"
                className="crypto-input"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Add tags to help organize and filter your keys
              </p>
            </div>

            {/* Usage */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">
                Intended Usage
              </label>
              <div className="flex flex-wrap gap-2">
                {['encrypt', 'decrypt', 'sign', 'verify', 'keyAgreement'].map((usageType) => (
                  <label key={usageType} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={usage.includes(usageType)}
                      onChange={() => handleUsageToggle(usageType)}
                      className="rounded border-gray-300"
                    />
                    <span className="text-sm capitalize">{usageType}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 'confirm' && selectedAlgorithm && (
          <div className="space-y-6">
            <h3 className="text-lg font-semibold text-foreground">Confirm Key Generation</h3>

            {/* Summary */}
            <div className="crypto-card bg-muted/50">
              <h4 className="mb-3 font-medium text-foreground">Key Summary</h4>
              <div className="grid grid-cols-1 gap-4 text-sm md:grid-cols-2">
                <div>
                  <strong>Algorithm:</strong> {selectedAlgorithm.name}
                </div>
                <div>
                  <strong>Key Size:</strong> {keySize} bits
                </div>
                <div>
                  <strong>Type:</strong> {selectedAlgorithm.type}
                </div>
                <div>
                  <strong>Name:</strong> {keyName}
                </div>
                <div>
                  <strong>Usage:</strong> {usage.join(', ')}
                </div>
                <div>
                  <strong>Tags:</strong> {tags || 'None'}
                </div>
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
                <span className="text-sm font-medium">
                  Protect key with password (recommended for private keys)
                </span>
              </label>

              {usePassword && (
                <div>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter a strong password"
                    className="crypto-input"
                    minLength={8}
                    required
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Password must be at least 8 characters long
                  </p>
                </div>
              )}
            </div>

            {/* Security Warning */}
            <div className="crypto-card border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950/20">
              <div className="flex items-start gap-2">
                <span className="text-yellow-600">⚠️</span>
                <div className="text-sm">
                  <p className="mb-1 font-medium text-yellow-800 dark:text-yellow-200">
                    Security Reminder
                  </p>
                  <ul className="space-y-1 text-yellow-700 dark:text-yellow-300">
                    <li>• Keys are stored securely in your browser using Web Crypto API</li>
                    <li>• Private keys should never be shared or transmitted insecurely</li>
                    <li>• Consider backing up important keys to secure offline storage</li>
                    <li>• Use strong, unique passwords for key protection</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Navigation */}
      <div className="flex items-center justify-between border-t border-border pt-6">
        <div>
          {step !== 'algorithm' && (
            <button
              onClick={() => {
                const steps = ['algorithm', 'options', 'confirm'];
                const currentIndex = steps.indexOf(step);
                setStep(steps[currentIndex - 1] as typeof step);
              }}
              className="crypto-button-secondary"
            >
              Back
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {step !== 'confirm' ? (
            <button
              onClick={() => {
                const steps = ['algorithm', 'options', 'confirm'];
                const currentIndex = steps.indexOf(step);
                setStep(steps[currentIndex + 1] as typeof step);
              }}
              disabled={!canProceed()}
              className="crypto-button-primary"
            >
              Next
            </button>
          ) : (
            <button
              onClick={handleGenerate}
              disabled={loading || !canProceed()}
              className="crypto-button-primary"
            >
              {loading ? 'Generating...' : 'Generate Key'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
