'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, RotateCcw, Eye, EyeOff, AlertTriangle, Shield } from 'lucide-react';

interface BlockData {
  plaintext: string;
  ciphertext: string;
  iv?: string;
  counter?: number;
}

interface ModeVisualization {
  mode: string;
  blocks: BlockData[];
  key: string;
  iv: string;
  description: string;
  securityLevel: 'low' | 'medium' | 'high';
  vulnerabilities: string[];
  advantages: string[];
}

const BLOCK_SIZE = 8; // Simplified 8-character blocks for visualization

// Simple XOR encryption for demonstration
const xorEncrypt = (plaintext: string, key: string): string => {
  let result = '';
  for (let i = 0; i < plaintext.length; i++) {
    const charCode = plaintext.charCodeAt(i) ^ key.charCodeAt(i % key.length);
    result += String.fromCharCode(charCode);
  }
  return result;
};

const xorDecrypt = (ciphertext: string, key: string): string => {
  return xorEncrypt(ciphertext, key); // XOR is its own inverse
};

// Convert string to hex for display
const toHex = (str: string): string => {
  return str
    .split('')
    .map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'))
    .join('');
};

// Pad plaintext to block size
const padText = (text: string, blockSize: number): string => {
  const padding = blockSize - (text.length % blockSize);
  return text + ' '.repeat(padding);
};

// Split text into blocks
const splitIntoBlocks = (text: string, blockSize: number): string[] => {
  const blocks = [];
  for (let i = 0; i < text.length; i += blockSize) {
    blocks.push(text.substr(i, blockSize));
  }
  return blocks;
};

export function BlockCipherModesVisualization() {
  const [plaintext, setPlaintext] = useState(
    'HELLO WORLD! THIS IS A SECRET MESSAGE FOR TESTING BLOCK CIPHER MODES.'
  );
  const [key, setKey] = useState('SECRETKEY123');
  const [selectedModes, setSelectedModes] = useState<string[]>(['ECB', 'CBC']);
  const [visualizations, setVisualizations] = useState<ModeVisualization[]>([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [showHex, setShowHex] = useState(false);

  const modes = [
    {
      id: 'ECB',
      name: 'Electronic Codebook (ECB)',
      description: 'Each block is encrypted independently with the same key',
      securityLevel: 'low' as const,
      vulnerabilities: [
        'Identical plaintext blocks produce identical ciphertext blocks',
        'Patterns in plaintext are preserved in ciphertext',
        'Vulnerable to block replay attacks',
      ],
      advantages: [
        'Simple to implement',
        'Blocks can be encrypted in parallel',
        'No error propagation',
      ],
    },
    {
      id: 'CBC',
      name: 'Cipher Block Chaining (CBC)',
      description: 'Each block is XORed with the previous ciphertext block before encryption',
      securityLevel: 'high' as const,
      vulnerabilities: [
        'Sequential encryption (cannot parallelize)',
        'Error in one block affects next block',
        'Requires secure IV',
      ],
      advantages: [
        'Identical plaintext blocks produce different ciphertext',
        'Good diffusion properties',
        'Widely supported and standardized',
      ],
    },
    {
      id: 'CTR',
      name: 'Counter (CTR)',
      description: 'Encrypts a counter value and XORs with plaintext',
      securityLevel: 'high' as const,
      vulnerabilities: [
        'Counter values must never repeat',
        'Requires secure nonce/IV',
        'Stream cipher properties (bit-flipping attacks)',
      ],
      advantages: ['Can be parallelized', 'No padding required', 'Random access to blocks'],
    },
    {
      id: 'GCM',
      name: 'Galois/Counter Mode (GCM)',
      description: 'CTR mode with built-in authentication',
      securityLevel: 'high' as const,
      vulnerabilities: [
        'Complex implementation',
        'Catastrophic failure if nonce is reused',
        'Timing attack vulnerabilities',
      ],
      advantages: ['Authenticated encryption', 'High performance', 'Parallelizable'],
    },
  ];

  const generateIV = (): string => {
    return Math.random() // OK for educational/demo purposes // OK for educational/demo purposes.toString(36).substring(2, 10).toUpperCase();
  };

  const encryptECB = (blocks: string[], key: string): BlockData[] => {
    return blocks.map((block) => ({
      plaintext: block,
      ciphertext: xorEncrypt(block, key),
    }));
  };

  const encryptCBC = (blocks: string[], key: string, iv: string): BlockData[] => {
    const result: BlockData[] = [];
    let previousCiphertext = iv;

    blocks.forEach((block) => {
      const xoredBlock = xorEncrypt(block, previousCiphertext);
      const ciphertext = xorEncrypt(xoredBlock, key);
      result.push({
        plaintext: block,
        ciphertext,
        iv: previousCiphertext,
      });
      previousCiphertext = ciphertext;
    });

    return result;
  };

  const encryptCTR = (blocks: string[], key: string, nonce: string): BlockData[] => {
    return blocks.map((block, index) => {
      const counter = nonce + index.toString().padStart(4, '0');
      const keystream = xorEncrypt(counter, key);
      const ciphertext = xorEncrypt(block, keystream);
      return {
        plaintext: block,
        ciphertext,
        counter: index,
      };
    });
  };

  const encryptGCM = (blocks: string[], key: string, nonce: string): BlockData[] => {
    // Simplified GCM (just CTR mode for visualization)
    const ctrResult = encryptCTR(blocks, key, nonce);
    // In real GCM, we would also compute authentication tag
    return ctrResult.map((block) => ({
      ...block,
      iv: nonce, // Store nonce as IV for display
    }));
  };

  const encryptWithMode = (mode: string, blocks: string[], key: string): ModeVisualization => {
    const modeInfo = modes.find((m) => m.id === mode)!;
    const iv = generateIV();

    let encryptedBlocks: BlockData[] = [];

    switch (mode) {
      case 'ECB':
        encryptedBlocks = encryptECB(blocks, key);
        break;
      case 'CBC':
        encryptedBlocks = encryptCBC(blocks, key, iv);
        break;
      case 'CTR':
        encryptedBlocks = encryptCTR(blocks, key, iv);
        break;
      case 'GCM':
        encryptedBlocks = encryptGCM(blocks, key, iv);
        break;
    }

    return {
      mode,
      blocks: encryptedBlocks,
      key,
      iv,
      description: modeInfo.description,
      securityLevel: modeInfo.securityLevel,
      vulnerabilities: modeInfo.vulnerabilities,
      advantages: modeInfo.advantages,
    };
  };

  const performEncryption = () => {
    const paddedText = padText(plaintext, BLOCK_SIZE);
    const blocks = splitIntoBlocks(paddedText, BLOCK_SIZE);

    const newVisualizations = selectedModes.map((mode) => encryptWithMode(mode, blocks, key));

    setVisualizations(newVisualizations);
    setCurrentStep(0);
  };

  const reset = () => {
    setVisualizations([]);
    setCurrentStep(0);
    setIsAnimating(false);
  };

  const getSecurityColor = (level: string) => {
    switch (level) {
      case 'low':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'high':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const renderBlock = (block: BlockData, index: number, mode: string, isHighlighted: boolean) => {
    const displayText = showHex ? toHex(block.ciphertext) : block.ciphertext;

    return (
      <div
        key={index}
        className={`rounded-lg border p-3 transition-all duration-300 ${
          isHighlighted
            ? 'bg-blue-50 ring-2 ring-blue-400 dark:bg-blue-900/20'
            : 'bg-gray-50 dark:bg-gray-800'
        }`}
      >
        <div className="mb-1 text-xs text-gray-500">Block {index + 1}</div>
        <div className="space-y-2">
          <div>
            <div className="text-xs font-medium text-gray-600 dark:text-gray-400">Plaintext:</div>
            <div className="rounded border bg-white p-1 font-mono text-sm dark:bg-gray-700">
              {block.plaintext}
            </div>
          </div>

          {mode === 'CBC' && block.iv && (
            <div>
              <div className="text-xs font-medium text-gray-600 dark:text-gray-400">
                {index === 0 ? 'IV:' : 'Previous Cipher:'}
              </div>
              <div className="rounded border bg-yellow-50 p-1 font-mono text-xs dark:bg-yellow-900/20">
                {showHex ? toHex(block.iv) : block.iv}
              </div>
            </div>
          )}

          {mode === 'CTR' && block.counter !== undefined && (
            <div>
              <div className="text-xs font-medium text-gray-600 dark:text-gray-400">Counter:</div>
              <div className="rounded border bg-blue-50 p-1 font-mono text-xs dark:bg-blue-900/20">
                {block.counter}
              </div>
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-gray-600 dark:text-gray-400">Ciphertext:</div>
            <div className="rounded border bg-gray-100 p-1 font-mono text-sm dark:bg-gray-600">
              {displayText}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderModeVisualization = (viz: ModeVisualization) => {
    const modeInfo = modes.find((m) => m.id === viz.mode)!;

    return (
      <Card key={viz.mode} className="w-full">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              {viz.mode === 'ECB' ? (
                <AlertTriangle className="h-5 w-5 text-red-500" />
              ) : (
                <Shield className="h-5 w-5 text-green-500" />
              )}
              {modeInfo.name}
            </CardTitle>
            <Badge className={getSecurityColor(viz.securityLevel)}>
              {viz.securityLevel.toUpperCase()} Security
            </Badge>
          </div>
          <CardDescription>{viz.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Blocks Grid */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {viz.blocks.map((block, index) =>
              renderBlock(block, index, viz.mode, isAnimating && index === currentStep)
            )}
          </div>

          {/* Pattern Analysis for ECB */}
          {viz.mode === 'ECB' && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
              <h4 className="mb-2 font-medium text-red-800 dark:text-red-200">Pattern Analysis:</h4>
              <div className="text-sm text-red-700 dark:text-red-300">
                {(() => {
                  const patterns = new Map<string, number[]>();
                  viz.blocks.forEach((block, index) => {
                    const cipher = showHex ? toHex(block.ciphertext) : block.ciphertext;
                    if (!patterns.has(cipher)) {
                      patterns.set(cipher, []);
                    }
                    patterns.get(cipher)!.push(index + 1);
                  });

                  const duplicates = Array.from(patterns.entries()).filter(
                    ([_, indices]) => indices.length > 1
                  );

                  if (duplicates.length > 0) {
                    return (
                      <div>
                        <p className="mb-2">⚠️ Identical patterns detected:</p>
                        {duplicates.map(([cipher, indices], i) => (
                          <div key={i} className="font-mono text-xs">
                            Blocks {indices.join(', ')}: {cipher.substring(0, 20)}...
                          </div>
                        ))}
                      </div>
                    );
                  } else {
                    return <p>No identical patterns in this example.</p>;
                  }
                })()}
              </div>
            </div>
          )}

          {/* Security Analysis */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg bg-red-50 p-3 dark:bg-red-900/20">
              <h4 className="mb-2 font-medium text-red-800 dark:text-red-200">Vulnerabilities:</h4>
              <ul className="space-y-1 text-sm text-red-700 dark:text-red-300">
                {viz.vulnerabilities.map((vuln, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-1 text-red-500">•</span>
                    <span>{vuln}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg bg-green-50 p-3 dark:bg-green-900/20">
              <h4 className="mb-2 font-medium text-green-800 dark:text-green-200">Advantages:</h4>
              <ul className="space-y-1 text-sm text-green-700 dark:text-green-300">
                {viz.advantages.map((adv, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <span className="mt-1 text-green-500">•</span>
                    <span>{adv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  useEffect(() => {
    if (plaintext && key) {
      performEncryption();
    }
  }, [plaintext, key, selectedModes]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAnimating && visualizations.length > 0) {
      interval = setInterval(() => {
        setCurrentStep((prev) => {
          const maxSteps = Math.max(...visualizations.map((v) => v.blocks.length));
          return prev >= maxSteps - 1 ? 0 : prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isAnimating, visualizations]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">Block Cipher Modes Comparison</CardTitle>
        <CardDescription>
          Compare different block cipher modes of operation side by side
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">Plaintext:</label>
              <Textarea
                value={plaintext}
                onChange={(e) => setPlaintext(e.target.value)}
                className="min-h-[100px]"
                placeholder="Enter text to encrypt..."
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium">Key:</label>
              <Input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Enter encryption key..."
              />
              <div className="mt-2">
                <label className="mb-2 block text-sm font-medium">Modes to Compare:</label>
                <div className="flex flex-wrap gap-2">
                  {modes.map((mode) => (
                    <Button
                      key={mode.id}
                      onClick={() => {
                        setSelectedModes((prev) =>
                          prev.includes(mode.id)
                            ? prev.filter((m) => m !== mode.id)
                            : [...prev, mode.id]
                        );
                      }}
                      variant={selectedModes.includes(mode.id) ? 'default' : 'outline'}
                      size="sm"
                    >
                      {mode.id}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button onClick={performEncryption} variant="outline" size="sm">
              Encrypt
            </Button>
            <Button onClick={reset} variant="outline" size="sm">
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              onClick={() => setIsAnimating(!isAnimating)}
              variant={isAnimating ? 'default' : 'outline'}
              size="sm"
            >
              {isAnimating ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isAnimating ? 'Stop' : 'Animate'}
            </Button>
            <Button onClick={() => setShowHex(!showHex)} variant="outline" size="sm">
              {showHex ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showHex ? 'Show Text' : 'Show Hex'}
            </Button>
          </div>
        </div>

        {/* Visualizations */}
        <div className="space-y-6">{visualizations.map((viz) => renderModeVisualization(viz))}</div>

        {/* Educational Notes */}
        <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">About Block Cipher Modes:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• Block ciphers encrypt fixed-size blocks of data (typically 128 bits)</li>
            <li>• Different modes determine how multiple blocks are processed</li>
            <li>• ECB is insecure for most applications due to pattern preservation</li>
            <li>• CBC, CTR, and GCM provide better security through chaining or streaming</li>
            <li>• Modern applications should use authenticated encryption modes like GCM</li>
            <li>• This demo uses simplified 8-character blocks and XOR for visualization</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
