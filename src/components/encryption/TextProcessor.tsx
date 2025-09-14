'use client';

import React, { useState } from 'react';
import { useInputSanitizer } from '@/lib/security/input-sanitization';
import { sanitizationUtils } from '@/lib/security/input-sanitization';

interface TextProcessorProps {
  mode: 'encrypt' | 'decrypt';
  inputText: string;
  onInputChange: (text: string) => void;
  outputText: string;
  onProcess: () => void;
  isProcessing: boolean;
  disabled: boolean;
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

const PasteButton: React.FC<{ onPaste: (text: string) => void }> = ({ onPaste }) => {
  const [pasting, setPasting] = useState(false);

  const handlePaste = async () => {
    try {
      setPasting(true);
      const text = await navigator.clipboard.readText();
      onPaste(text);
    } catch (error) {
      console.error('Failed to paste:', error);
    } finally {
      setPasting(false);
    }
  };

  return (
    <button
      onClick={handlePaste}
      className="crypto-button-secondary h-auto px-2 py-1 text-xs"
      disabled={pasting}
      title="Paste from clipboard"
    >
      {pasting ? 'Pasting...' : '📋 Paste'}
    </button>
  );
};

const TextStats: React.FC<{ text: string }> = ({ text }) => {
  const stats = {
    characters: text.length,
    words: text.trim() ? text.trim().split(/\s+/).length : 0,
    lines: text.split('\n').length,
    bytes: new TextEncoder().encode(text).length,
  };

  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <span>{stats.characters} chars</span>
      <span>{stats.words} words</span>
      <span>{stats.lines} lines</span>
      <span>{stats.bytes} bytes</span>
    </div>
  );
};

const SampleTexts = [
  {
    name: 'Simple Text',
    content: 'Hello, World! This is a test message for encryption.',
  },
  {
    name: 'Lorem Ipsum',
    content:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.',
  },
  {
    name: 'JSON Data',
    content: JSON.stringify(
      {
        user: 'john_doe',
        email: 'john@example.com',
        data: { secret: 'confidential_information', timestamp: '2024-01-15T10:30:00Z' },
      },
      null,
      2
    ),
  },
  {
    name: 'Sensitive Data',
    content: 'Credit Card: 4532-1234-5678-9012\nSSN: 123-45-6789\nPassword: MySecretPassword123!',
  },
];

export const TextProcessor: React.FC<TextProcessorProps> = ({
  mode,
  inputText,
  onInputChange,
  outputText,
  onProcess,
  isProcessing,
  disabled,
}) => {
  const [showSamples, setShowSamples] = useState(false);
  const [securityWarnings, setSecurityWarnings] = useState<string[]>([]);
  const { detectThreats, sanitize } = useInputSanitizer();

  const handleSampleSelect = (sample: (typeof SampleTexts)[0]) => {
    onInputChange(sample.content);
    setShowSamples(false);
  };

  const handleInputChange = (text: string) => {
    // Detect security threats
    const threats = detectThreats(text);
    setSecurityWarnings(threats);

    // Sanitize input if threats are detected
    if (threats.length > 0) {
      const sanitized = sanitize(text, 'text');
      onInputChange(sanitized);
    } else {
      onInputChange(text);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      if (!disabled && !isProcessing) {
        onProcess();
      }
    }
  };

  return (
    <div className="crypto-card">
      <h3 className="mb-4 text-lg font-semibold text-foreground">
        Text {mode === 'encrypt' ? 'Encryption' : 'Decryption'}
      </h3>

      {/* Input Section */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium text-foreground">
            {mode === 'encrypt' ? 'Plain Text' : 'Encrypted Text'}
          </label>
          <div className="flex items-center gap-2">
            {mode === 'encrypt' && (
              <button
                onClick={() => setShowSamples(!showSamples)}
                className="crypto-button-secondary h-auto px-2 py-1 text-xs"
              >
                📝 Samples
              </button>
            )}
            <PasteButton onPaste={onInputChange} />
            <CopyButton text={inputText} label="Copy Input" />
          </div>
        </div>

        {/* Sample Text Dropdown */}
        {showSamples && mode === 'encrypt' && (
          <div className="mb-2 rounded border bg-accent/50 p-2">
            <div className="mb-2 text-xs text-muted-foreground">Sample texts:</div>
            <div className="grid grid-cols-2 gap-1">
              {SampleTexts.map((sample) => (
                <button
                  key={sample.name}
                  onClick={() => handleSampleSelect(sample)}
                  className="rounded border bg-background p-2 text-left text-xs text-foreground hover:bg-accent"
                >
                  {sample.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <textarea
          value={inputText}
          onChange={(e) => handleInputChange(e.target.value)}
          onKeyDown={handleKeyPress}
          placeholder={
            mode === 'encrypt' ? 'Enter text to encrypt...' : 'Enter encrypted text to decrypt...'
          }
          className={`
            crypto-input min-h-[120px] resize-y font-mono text-sm
            ${securityWarnings.length > 0 ? 'border-red-300 bg-red-50' : ''}
          `}
          disabled={isProcessing}
          aria-label={mode === 'encrypt' ? 'Text to encrypt' : 'Encrypted text to decrypt'}
          aria-describedby={`${mode}-input-help`}
          maxLength={100000}
        />
        <div id={`${mode}-input-help`} className="sr-only">
          {mode === 'encrypt'
            ? 'Enter the plain text you want to encrypt. Use Ctrl+Enter to process.'
            : 'Enter the encrypted text you want to decrypt. Use Ctrl+Enter to process.'}
        </div>

        {inputText && (
          <div className="mt-2">
            <TextStats text={inputText} />
          </div>
        )}

        {/* Security warnings */}
        {securityWarnings.length > 0 && (
          <div className="mt-2 rounded border border-red-200 bg-red-50 p-2">
            <div className="flex items-center gap-2 text-red-600">
              <span>⚠️</span>
              <span className="text-sm font-medium">Security Issues Detected</span>
            </div>
            <ul className="mt-1 space-y-1 text-xs text-red-700">
              {securityWarnings.map((warning, index) => (
                <li key={index}>• {warning}</li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-red-600">
              Input has been automatically sanitized for security.
            </p>
          </div>
        )}
      </div>

      {/* Process Button */}
      <div className="mb-6">
        <button
          onClick={onProcess}
          className="crypto-button-primary w-full"
          disabled={disabled || isProcessing || !inputText.trim()}
        >
          {isProcessing ? (
            <div className="flex items-center justify-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground" />
              {mode === 'encrypt' ? 'Encrypting...' : 'Decrypting...'}
            </div>
          ) : (
            `${mode === 'encrypt' ? 'Encrypt' : 'Decrypt'} Text`
          )}
        </button>

        {disabled && !isProcessing && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Please select an algorithm and provide a key to continue
          </p>
        )}

        <p className="mt-2 text-center text-xs text-muted-foreground">
          Tip: Press Ctrl+Enter to {mode}
        </p>
      </div>

      {/* Output Section */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium text-foreground">
            {mode === 'encrypt' ? 'Encrypted Text' : 'Decrypted Text'}
          </label>
          <div className="flex items-center gap-2">
            <CopyButton text={outputText} label="Copy Output" />
            {outputText && (
              <button
                onClick={() => onInputChange(outputText)}
                className="crypto-button-secondary h-auto px-2 py-1 text-xs"
                title="Use output as input"
              >
                ↩️ Use as Input
              </button>
            )}
          </div>
        </div>

        <textarea
          value={outputText}
          readOnly
          placeholder={
            mode === 'encrypt'
              ? 'Encrypted text will appear here...'
              : 'Decrypted text will appear here...'
          }
          className="crypto-input min-h-[120px] resize-y bg-muted/50 font-mono text-sm"
          aria-label={mode === 'encrypt' ? 'Encrypted result' : 'Decrypted result'}
          aria-describedby={`${mode}-output-help`}
        />
        <div id={`${mode}-output-help`} className="sr-only">
          {mode === 'encrypt'
            ? 'This area displays the encrypted result of your input text.'
            : 'This area displays the decrypted result of your input text.'}
        </div>

        {outputText && (
          <div className="mt-2">
            <TextStats text={outputText} />
          </div>
        )}
      </div>

      {/* Processing Indicator */}
      {isProcessing && (
        <div className="mt-4 rounded border border-primary/20 bg-primary/10 p-3">
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            <span className="text-sm text-primary">Processing your {mode}ion request...</span>
          </div>
        </div>
      )}
    </div>
  );
};
