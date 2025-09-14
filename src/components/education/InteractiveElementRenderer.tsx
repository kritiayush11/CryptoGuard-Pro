'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Key, Hash, Shield, CheckCircle, Copy, RefreshCw, Eye, EyeOff } from 'lucide-react';
import { InteractiveElement } from '@/lib/services';
import { cryptoService, hashService, keyService } from '@/lib/services';

interface InteractiveElementRendererProps {
  element: InteractiveElement;
  onComplete: (elementId: string, completionData?: Record<string, any>) => void;
}

// Encryption Demo Component
function EncryptionDemo({
  element,
  onComplete,
}: {
  element: InteractiveElement;
  onComplete: (data?: Record<string, any>) => void;
}) {
  const [plaintext, setPlaintext] = useState(element.config.sample_text || 'Hello, World!');
  const [encryptedData, setEncryptedData] = useState<string>('');
  const [decryptedData, setDecryptedData] = useState<string>('');
  const [key, setKey] = useState<string>('');
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEncrypt = async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await cryptoService.encrypt({
        data: plaintext,
        algorithm: element.config.algorithm || 'aes-gcm',
        key_size: element.config.key_size || 256,
      });

      setEncryptedData(result.encrypted_data);
      // Key is generated separately for educational purposes
      setKey('Generated key for demonstration');

      if (element.required) {
        onComplete({
          action: 'encrypt',
          algorithm: element.config.algorithm,
          plaintext_length: plaintext.length,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Encryption failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDecrypt = async () => {
    if (!encryptedData || !key) return;

    try {
      setLoading(true);
      setError(null);

      const result = await cryptoService.decrypt({
        encrypted_data: encryptedData,
        key,
        algorithm: element.config.algorithm || 'aes-gcm',
        nonce: 'demo-nonce', // For educational purposes
      });

      setDecryptedData(result.decrypted_data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decryption failed');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium">Plaintext</label>
          <Textarea
            value={plaintext}
            onChange={(e) => setPlaintext(e.target.value)}
            placeholder="Enter text to encrypt..."
            className="min-h-[100px]"
          />
          <Button onClick={handleEncrypt} disabled={loading || !plaintext} className="mt-2 w-full">
            <Shield className="mr-2 h-4 w-4" />
            {loading ? 'Encrypting...' : 'Encrypt'}
          </Button>
        </div>

        <div>
          <label className="mb-2 block text-sm font-medium">Encrypted Data</label>
          <Textarea
            value={encryptedData}
            readOnly
            placeholder="Encrypted data will appear here..."
            className="min-h-[100px] font-mono text-xs"
          />
          <div className="mt-2 flex space-x-2">
            <Button
              onClick={handleDecrypt}
              disabled={loading || !encryptedData || !key}
              variant="outline"
              className="flex-1"
            >
              <Key className="mr-2 h-4 w-4" />
              {loading ? 'Decrypting...' : 'Decrypt'}
            </Button>
            <Button
              onClick={() => copyToClipboard(encryptedData)}
              disabled={!encryptedData}
              variant="outline"
              size="sm"
            >
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {key && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="block text-sm font-medium">Encryption Key</label>
            <Button onClick={() => setShowKey(!showKey)} variant="ghost" size="sm">
              {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
          </div>
          <Input value={showKey ? key : '•'.repeat(32)} readOnly className="font-mono text-xs" />
        </div>
      )}

      {decryptedData && (
        <div>
          <label className="mb-2 block text-sm font-medium">Decrypted Data</label>
          <Textarea
            value={decryptedData}
            readOnly
            className="min-h-[100px] bg-green-50 dark:bg-green-900/20"
          />
          {decryptedData === plaintext && (
            <Alert className="mt-2">
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                Success! The decrypted data matches the original plaintext.
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

// Key Generation Component
function KeyGeneration({
  element,
  onComplete,
}: {
  element: InteractiveElement;
  onComplete: (data?: Record<string, any>) => void;
}) {
  const [keyPair, setKeyPair] = useState<{ publicKey: string; privateKey: string } | null>(null);
  const [keySize, setKeySize] = useState(element.config.key_size || 2048);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerateKeys = async () => {
    try {
      setLoading(true);
      setError(null);

      const result = await keyService.generateKey({
        algorithm: element.config.algorithm || 'rsa',
        key_size: keySize,
      });

      setKeyPair({
        publicKey: result.publicKey || 'Generated public key',
        privateKey: result.privateKey || 'Generated private key',
      });

      if (element.required) {
        onComplete({
          action: 'key_generation',
          algorithm: element.config.algorithm,
          key_size: keySize,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Key generation failed');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center space-x-4">
        <div>
          <label className="mb-2 block text-sm font-medium">Key Size</label>
          <select
            value={keySize}
            onChange={(e) => setKeySize(Number(e.target.value))}
            className="rounded-md border px-3 py-2"
          >
            <option value={1024}>1024 bits</option>
            <option value={2048}>2048 bits</option>
            <option value={4096}>4096 bits</option>
          </select>
        </div>
        <div className="flex-1">
          <Button onClick={handleGenerateKeys} disabled={loading} className="mt-6">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Generating...' : 'Generate Key Pair'}
          </Button>
        </div>
      </div>

      {keyPair && (
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="block text-sm font-medium">Public Key</label>
              <Button
                onClick={() => copyToClipboard(keyPair.publicKey)}
                variant="outline"
                size="sm"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <Textarea
              value={keyPair.publicKey}
              readOnly
              className="min-h-[200px] font-mono text-xs"
            />
            <Badge variant="secondary" className="mt-2">
              Safe to share publicly
            </Badge>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="block text-sm font-medium">Private Key</label>
              <Button
                onClick={() => copyToClipboard(keyPair.privateKey)}
                variant="outline"
                size="sm"
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <Textarea
              value={keyPair.privateKey}
              readOnly
              className="min-h-[200px] bg-red-50 font-mono text-xs dark:bg-red-900/20"
            />
            <Badge variant="destructive" className="mt-2">
              Keep secret!
            </Badge>
          </div>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

// Hash Comparison Component
function HashComparison({
  element,
  onComplete,
}: {
  element: InteractiveElement;
  onComplete: (data?: Record<string, any>) => void;
}) {
  const [input, setInput] = useState(
    element.config.sample_text || 'The quick brown fox jumps over the lazy dog'
  );
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const algorithms = element.config.algorithms || ['sha256', 'sha512', 'blake2b'];

  const handleHashAll = async () => {
    try {
      setLoading(true);
      setError(null);

      const results: Record<string, string> = {};

      for (const algorithm of algorithms) {
        const result = await hashService.hash({
          data: input,
          algorithm,
        });
        results[algorithm] = result.hash;
      }

      setHashes(results);

      if (element.required) {
        onComplete({
          action: 'hash_comparison',
          algorithms,
          input_length: input.length,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hashing failed');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium">Input Text</label>
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter text to hash..."
          className="min-h-[100px]"
        />
        <Button onClick={handleHashAll} disabled={loading || !input} className="mt-2">
          <Hash className="mr-2 h-4 w-4" />
          {loading ? 'Hashing...' : 'Generate Hashes'}
        </Button>
      </div>

      {Object.keys(hashes).length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium">Hash Results:</h4>
          {algorithms.map((algorithm: string) => (
            <div key={algorithm} className="rounded-lg border p-3">
              <div className="mb-2 flex items-center justify-between">
                <Badge variant="outline">{algorithm.toUpperCase()}</Badge>
                <Button
                  onClick={() => copyToClipboard(hashes[algorithm] || '')}
                  variant="ghost"
                  size="sm"
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <code className="block break-all rounded bg-gray-100 p-2 font-mono text-xs dark:bg-gray-800">
                {hashes[algorithm]}
              </code>
              <div className="mt-1 text-xs text-gray-500">
                Length: {hashes[algorithm]?.length || 0} characters
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

export function InteractiveElementRenderer({
  element,
  onComplete,
}: InteractiveElementRendererProps) {
  const [completed, setCompleted] = useState(false);

  const handleComplete = (completionData?: Record<string, any>) => {
    setCompleted(true);
    onComplete(element.id, completionData);
  };

  const renderContent = () => {
    switch (element.type) {
      case 'encryption_demo':
        return <EncryptionDemo element={element} onComplete={handleComplete} />;
      case 'key_generation':
        return <KeyGeneration element={element} onComplete={handleComplete} />;
      case 'hash_comparison':
        return <HashComparison element={element} onComplete={handleComplete} />;
      default:
        return (
          <div className="py-8 text-center">
            <p className="text-gray-500">
              Interactive element type &quot;{element.type}&quot; not implemented yet.
            </p>
            {element.required && (
              <Button onClick={() => handleComplete()} className="mt-4">
                Mark as Complete
              </Button>
            )}
          </div>
        );
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <span>{element.title}</span>
          {completed && <CheckCircle className="h-5 w-5 text-green-600" />}
        </CardTitle>
        <CardDescription>{element.description}</CardDescription>
      </CardHeader>
      <CardContent>{renderContent()}</CardContent>
    </Card>
  );
}
