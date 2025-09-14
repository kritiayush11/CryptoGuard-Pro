'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Hash, Zap, RotateCcw, Eye } from 'lucide-react';

interface HashResult {
  algorithm: string;
  hash: string;
  binaryHash: string;
}

interface AvalancheData {
  original: HashResult[];
  modified: HashResult[];
  differences: number[];
  changePercentages: number[];
}

// Simple hash functions for demonstration (not cryptographically secure)
const simpleHash = {
  sha256: (input: string): string => {
    // Simplified SHA-256 simulation for demo purposes
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0').repeat(8).substring(0, 64);
  },

  md5: (input: string): string => {
    // Simplified MD5 simulation for demo purposes
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = (hash << 3) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0').repeat(4).substring(0, 32);
  },

  blake2b: (input: string): string => {
    // Simplified BLAKE2b simulation for demo purposes
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      const char = input.charCodeAt(i);
      hash = (hash << 7) - hash + char * 31;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).padStart(8, '0').repeat(8).substring(0, 64);
  },
};

const hexToBinary = (hex: string): string => {
  return hex
    .split('')
    .map((h) => parseInt(h, 16).toString(2).padStart(4, '0'))
    .join('');
};

const countBitDifferences = (binary1: string, binary2: string): number => {
  let differences = 0;
  const minLength = Math.min(binary1.length, binary2.length);
  for (let i = 0; i < minLength; i++) {
    if (binary1[i] !== binary2[i]) differences++;
  }
  return differences;
};

export function HashAvalancheVisualization() {
  const [originalInput, setOriginalInput] = useState('The quick brown fox jumps over the lazy dog');
  const [modifiedInput, setModifiedInput] = useState(
    'The quick brown fox jumps over the lazy dog.'
  );
  const [avalancheData, setAvalancheData] = useState<AvalancheData | null>(null);
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<string>('all');
  const [showBinary, setShowBinary] = useState(false);
  const [autoModify, setAutoModify] = useState(false);

  const algorithms = [
    { id: 'sha256', name: 'SHA-256', bits: 256 },
    { id: 'md5', name: 'MD5', bits: 128 },
    { id: 'blake2b', name: 'BLAKE2b', bits: 512 },
  ];

  const calculateHashes = (input: string): HashResult[] => {
    return algorithms.map((alg) => {
      const hash = simpleHash[alg.id as keyof typeof simpleHash](input);
      return {
        algorithm: alg.name,
        hash,
        binaryHash: hexToBinary(hash),
      };
    });
  };

  const calculateAvalanche = () => {
    const original = calculateHashes(originalInput);
    const modified = calculateHashes(modifiedInput);

    const differences = original.map((orig, index) =>
      countBitDifferences(orig.binaryHash, modified[index].binaryHash)
    );

    const changePercentages = differences.map(
      (diff, index) => (diff / original[index].binaryHash.length) * 100
    );

    setAvalancheData({
      original,
      modified,
      differences,
      changePercentages,
    });
  };

  const generateRandomModification = () => {
    const modifications = [
      () => originalInput + '.',
      () => originalInput.replace('quick', 'slow'),
      () => originalInput.replace('brown', 'black'),
      () => originalInput.replace('fox', 'cat'),
      () => originalInput.replace('lazy', 'active'),
      () => originalInput.toUpperCase(),
      () => originalInput.replace(' ', ''),
      () => originalInput + ' ',
      () => originalInput.slice(0, -1),
      () => originalInput.replace('The', 'A'),
    ];

    const randomMod = modifications[Math.floor(Math.random() * modifications.length)]; // OK for educational/demo purposes
    setModifiedInput(randomMod());
  };

  const reset = () => {
    setOriginalInput('The quick brown fox jumps over the lazy dog');
    setModifiedInput('The quick brown fox jumps over the lazy dog.');
    setAvalancheData(null);
    setAutoModify(false);
  };

  const renderHashComparison = (
    original: HashResult,
    modified: HashResult,
    differences: number,
    changePercentage: number
  ) => {
    const renderHash = (hash: string, otherHash: string, isBinary = false) => {
      if (!isBinary) {
        return (
          <div className="break-all font-mono text-xs">
            {hash.split('').map((char, index) => (
              <span
                key={index}
                className={
                  char !== otherHash[index]
                    ? 'bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200'
                    : ''
                }
              >
                {char}
              </span>
            ))}
          </div>
        );
      } else {
        return (
          <div className="break-all font-mono text-xs">
            {hash.split('').map((bit, index) => (
              <span
                key={index}
                className={
                  bit !== otherHash[index]
                    ? 'bg-red-200 text-red-800 dark:bg-red-800 dark:text-red-200'
                    : index % 8 === 0
                      ? 'border-l border-gray-300'
                      : ''
                }
              >
                {bit}
              </span>
            ))}
          </div>
        );
      }
    };

    return (
      <div key={original.algorithm} className="space-y-4 rounded-lg border p-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">{original.algorithm}</h4>
          <div className="flex items-center gap-2">
            <Badge variant="outline">{differences} bits changed</Badge>
            <Badge
              variant={changePercentage > 40 ? 'default' : 'destructive'}
              className={changePercentage > 40 ? 'bg-green-600' : ''}
            >
              {changePercentage.toFixed(1)}%
            </Badge>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Original:
            </label>
            {renderHash(
              showBinary ? original.binaryHash : original.hash,
              showBinary ? modified.binaryHash : modified.hash,
              showBinary
            )}
          </div>
          <div>
            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">
              Modified:
            </label>
            {renderHash(
              showBinary ? modified.binaryHash : modified.hash,
              showBinary ? original.binaryHash : original.hash,
              showBinary
            )}
          </div>
        </div>

        {/* Avalanche Effect Indicator */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Avalanche Effect:</span>
            <span className={changePercentage > 40 ? 'text-green-600' : 'text-red-600'}>
              {changePercentage > 40 ? 'Good' : 'Poor'}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-gray-200">
            <div
              className={`h-2 rounded-full transition-all duration-500 ${
                changePercentage > 40 ? 'bg-green-500' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min(changePercentage, 100)}%` }}
            />
          </div>
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (originalInput && modifiedInput && originalInput !== modifiedInput) {
      calculateAvalanche();
    }
  }, [originalInput, modifiedInput]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (autoModify) {
      interval = setInterval(() => {
        generateRandomModification();
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [autoModify, originalInput]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="h-5 w-5" />
          Hash Function Avalanche Effect
        </CardTitle>
        <CardDescription>
          Demonstrate how small input changes create dramatic hash changes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={calculateAvalanche} variant="outline" size="sm">
            <Hash className="mr-2 h-4 w-4" />
            Calculate Hashes
          </Button>
          <Button onClick={generateRandomModification} variant="outline" size="sm">
            Random Change
          </Button>
          <Button onClick={reset} variant="outline" size="sm">
            <RotateCcw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setShowBinary(!showBinary)} variant="outline" size="sm">
            <Eye className="mr-2 h-4 w-4" />
            {showBinary ? 'Show Hex' : 'Show Binary'}
          </Button>
          <Button
            onClick={() => setAutoModify(!autoModify)}
            variant={autoModify ? 'default' : 'outline'}
            size="sm"
          >
            {autoModify ? 'Stop Auto' : 'Auto Demo'}
          </Button>
        </div>

        {/* Input Fields */}
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium">Original Input:</label>
            <Textarea
              value={originalInput}
              onChange={(e) => setOriginalInput(e.target.value)}
              className="min-h-[100px]"
              placeholder="Enter original text..."
            />
            <div className="mt-1 text-xs text-gray-500">
              Length: {originalInput.length} characters
            </div>
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium">Modified Input:</label>
            <Textarea
              value={modifiedInput}
              onChange={(e) => setModifiedInput(e.target.value)}
              className="min-h-[100px]"
              placeholder="Enter modified text..."
            />
            <div className="mt-1 text-xs text-gray-500">
              Length: {modifiedInput.length} characters
            </div>
          </div>
        </div>

        {/* Input Difference Highlight */}
        {originalInput && modifiedInput && originalInput !== modifiedInput && (
          <div className="rounded-lg bg-yellow-50 p-3 dark:bg-yellow-900/20">
            <h4 className="mb-2 text-sm font-medium">Input Difference:</h4>
            <div className="font-mono text-sm">
              {originalInput.split('').map((char, index) => (
                <span
                  key={index}
                  className={
                    char !== (modifiedInput[index] || '')
                      ? 'bg-yellow-200 text-yellow-800 dark:bg-yellow-800 dark:text-yellow-200'
                      : ''
                  }
                >
                  {char}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Hash Results */}
        {avalancheData && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium">Hash Comparison Results</h3>
            {avalancheData.original.map((original, index) =>
              renderHashComparison(
                original,
                avalancheData.modified[index],
                avalancheData.differences[index],
                avalancheData.changePercentages[index]
              )
            )}
          </div>
        )}

        {/* Summary Statistics */}
        {avalancheData && (
          <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
            <h4 className="mb-3 font-medium">Avalanche Effect Summary</h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {avalancheData.original.map((_, index) => (
                <div key={index} className="text-center">
                  <div className="text-2xl font-bold">
                    {avalancheData.changePercentages[index].toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    {avalancheData.original[index].algorithm}
                  </div>
                  <div className="text-xs text-gray-500">
                    {avalancheData.differences[index]} /{' '}
                    {avalancheData.original[index].binaryHash.length} bits
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Educational Notes */}
        <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">About the Avalanche Effect:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• A good hash function should change ~50% of output bits for any input change</li>
            <li>• This property makes hash functions useful for detecting data corruption</li>
            <li>• Even a single bit change in input should drastically change the output</li>
            <li>• Red highlighting shows which bits/characters changed between hashes</li>
            <li>• The avalanche effect is crucial for cryptographic security</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
