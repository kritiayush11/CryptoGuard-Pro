'use client';

import { useState, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Lock, Play, Square, RotateCcw, AlertTriangle, CheckCircle, Hash } from 'lucide-react';

interface HashFunction {
  name: string;
  description: string;
  outputBits: number;
  status: 'secure' | 'deprecated' | 'broken';
  hashFunction: (input: string) => string | Promise<string>;
  expectedCollisionComplexity: string;
}

interface CollisionResult {
  found: boolean;
  input1: string;
  input2: string;
  hash: string;
  attempts: number;
  timeElapsed: number;
  method: string;
}

interface SearchProgress {
  attempts: number;
  hashesPerSecond: number;
  timeElapsed: number;
  estimatedTimeRemaining: string;
  currentInput: string;
}

export default function HashCollisionFinder() {
  const [selectedHash, setSelectedHash] = useState<string>('simple_hash');
  const [targetBits, setTargetBits] = useState<number>(16);
  const [searchMethod, setSearchMethod] = useState<'birthday' | 'brute_force'>('birthday');
  const [isSearching, setIsSearching] = useState(false);
  const [progress, setProgress] = useState<SearchProgress | null>(null);
  const [result, setResult] = useState<CollisionResult | null>(null);
  const [customInput, setCustomInput] = useState('');

  const abortControllerRef = useRef<AbortController | null>(null);

  // Simple hash functions for educational purposes
  const hashFunctions: Record<string, HashFunction> = {
    simple_hash: {
      name: 'Simple Hash (Educational)',
      description: 'Weak hash function for demonstration purposes',
      outputBits: 32,
      status: 'broken',
      hashFunction: (input: string) => {
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
          const char = input.charCodeAt(i);
          hash = (hash << 5) - hash + char;
          hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(16).padStart(8, '0');
      },
      expectedCollisionComplexity: '2^16 operations (65,536)',
    },
    djb2: {
      name: 'DJB2 Hash',
      description: 'Classic non-cryptographic hash function',
      outputBits: 32,
      status: 'broken',
      hashFunction: (input: string) => {
        let hash = 5381;
        for (let i = 0; i < input.length; i++) {
          hash = (hash << 5) + hash + input.charCodeAt(i);
        }
        return Math.abs(hash).toString(16).padStart(8, '0');
      },
      expectedCollisionComplexity: '2^16 operations (65,536)',
    },
    fnv1a: {
      name: 'FNV-1a Hash',
      description: 'Fast non-cryptographic hash',
      outputBits: 32,
      status: 'broken',
      hashFunction: (input: string) => {
        let hash = 2166136261;
        for (let i = 0; i < input.length; i++) {
          hash ^= input.charCodeAt(i);
          hash *= 16777619;
        }
        return Math.abs(hash).toString(16).padStart(8, '0');
      },
      expectedCollisionComplexity: '2^16 operations (65,536)',
    },
    truncated_sha256: {
      name: 'Truncated SHA-256',
      description: 'SHA-256 truncated to specified bits',
      outputBits: 256,
      status: 'secure',
      hashFunction: async (input: string) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(input);
        const hashBuffer = await crypto.subtle.digest('SHA-256', data);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
      },
      expectedCollisionComplexity: '2^128 operations (for 256-bit output)',
    },
  };

  const generateRandomString = (length: number): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length)); // OK for educational/demo purposes
    }
    return result;
  };

  const truncateHash = (hash: string, bits: number): string => {
    const hexChars = Math.ceil(bits / 4);
    return hash.substring(0, hexChars);
  };

  const birthdayAttack = useCallback(
    async (
      hashFunc: HashFunction,
      targetBits: number,
      signal: AbortSignal
    ): Promise<CollisionResult | null> => {
      const hashTable = new Map<string, string>();
      let attempts = 0;
      const startTime = Date.now();
      let lastUpdateTime = startTime;

      while (!signal.aborted) {
        const input = generateRandomString(8 + Math.floor(Math.random() * 8)); // OK for educational/demo purposes
        let hash: string;

        const result = hashFunc.hashFunction(input);
        if (result instanceof Promise) {
          hash = await result;
        } else {
          hash = result;
        }

        const truncatedHash = truncateHash(hash, targetBits);
        attempts++;

        if (hashTable.has(truncatedHash)) {
          const originalInput = hashTable.get(truncatedHash)!;
          if (originalInput !== input) {
            return {
              found: true,
              input1: originalInput,
              input2: input,
              hash: truncatedHash,
              attempts,
              timeElapsed: Date.now() - startTime,
              method: 'Birthday Attack',
            };
          }
        } else {
          hashTable.set(truncatedHash, input);
        }

        // Update progress every 1000 attempts or every second
        const currentTime = Date.now();
        if (attempts % 1000 === 0 || currentTime - lastUpdateTime > 1000) {
          const timeElapsed = currentTime - startTime;
          const hashesPerSecond = attempts / (timeElapsed / 1000);
          const expectedAttempts = Math.sqrt(Math.PI / 2) * Math.pow(2, targetBits / 2);
          const estimatedTimeRemaining =
            attempts < expectedAttempts
              ? `${Math.round((expectedAttempts - attempts) / hashesPerSecond)} seconds`
              : 'Unknown';

          setProgress({
            attempts,
            hashesPerSecond: Math.round(hashesPerSecond),
            timeElapsed,
            estimatedTimeRemaining,
            currentInput: input,
          });

          lastUpdateTime = currentTime;

          // Allow UI to update
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
      }

      return null;
    },
    []
  );

  const bruteForceAttack = useCallback(
    async (
      hashFunc: HashFunction,
      targetHash: string,
      signal: AbortSignal
    ): Promise<CollisionResult | null> => {
      let attempts = 0;
      const startTime = Date.now();
      let lastUpdateTime = startTime;

      while (!signal.aborted) {
        const input = generateRandomString(8 + Math.floor(Math.random() * 8)); // OK for educational/demo purposes
        let hash: string;

        const result = hashFunc.hashFunction(input);
        if (result instanceof Promise) {
          hash = await result;
        } else {
          hash = result;
        }

        const truncatedHash = truncateHash(hash, targetBits);
        attempts++;

        if (truncatedHash === targetHash) {
          return {
            found: true,
            input1: customInput,
            input2: input,
            hash: truncatedHash,
            attempts,
            timeElapsed: Date.now() - startTime,
            method: 'Brute Force',
          };
        }

        // Update progress
        const currentTime = Date.now();
        if (attempts % 1000 === 0 || currentTime - lastUpdateTime > 1000) {
          const timeElapsed = currentTime - startTime;
          const hashesPerSecond = attempts / (timeElapsed / 1000);
          const expectedAttempts = Math.pow(2, targetBits);
          const estimatedTimeRemaining = `${Math.round((expectedAttempts - attempts) / hashesPerSecond)} seconds`;

          setProgress({
            attempts,
            hashesPerSecond: Math.round(hashesPerSecond),
            timeElapsed,
            estimatedTimeRemaining,
            currentInput: input,
          });

          lastUpdateTime = currentTime;
          await new Promise((resolve) => setTimeout(resolve, 1));
        }
      }

      return null;
    },
    [targetBits, customInput]
  );

  const startCollisionSearch = useCallback(async () => {
    if (isSearching) return;

    setIsSearching(true);
    setResult(null);
    setProgress(null);

    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    try {
      const hashFunc = hashFunctions[selectedHash];
      let searchResult: CollisionResult | null = null;

      if (searchMethod === 'birthday') {
        searchResult = await birthdayAttack(hashFunc, targetBits, signal);
      } else {
        if (!customInput.trim()) {
          alert('Please enter a custom input for brute force attack');
          setIsSearching(false);
          return;
        }

        let targetHash: string;
        const result = hashFunc.hashFunction(customInput);
        if (result instanceof Promise) {
          targetHash = await result;
        } else {
          targetHash = result;
        }
        targetHash = truncateHash(targetHash, targetBits);

        searchResult = await bruteForceAttack(hashFunc, targetHash, signal);
      }

      if (searchResult && !signal.aborted) {
        setResult(searchResult);
      }
    } catch (error) {
      console.error('Collision search error:', error);
    } finally {
      setIsSearching(false);
    }
  }, [
    isSearching,
    selectedHash,
    searchMethod,
    targetBits,
    customInput,
    birthdayAttack,
    bruteForceAttack,
  ]);

  const stopSearch = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsSearching(false);
  };

  const reset = () => {
    stopSearch();
    setResult(null);
    setProgress(null);
    setCustomInput('');
  };

  const hashFunc = hashFunctions[selectedHash];
  const maxTargetBits = Math.min(32, hashFunc.outputBits); // Limit for practical demonstration

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Hash className="h-5 w-5" />
            Hash Collision Finder
          </CardTitle>
          <CardDescription>
            Demonstrate hash collision attacks using birthday paradox and brute force methods
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Educational Purpose:</strong> This tool demonstrates collision attacks on weak
              hash functions. Modern cryptographic hashes like SHA-256 are designed to resist these
              attacks.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Hash Function</label>
              <Select value={selectedHash} onValueChange={setSelectedHash}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(hashFunctions).map(([key, func]) => (
                    <SelectItem key={key} value={key}>
                      <div className="flex items-center gap-2">
                        {func.name}
                        <Badge
                          variant="secondary"
                          className={
                            func.status === 'secure'
                              ? 'bg-green-100 text-green-800'
                              : func.status === 'deprecated'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                          }
                        >
                          {func.status}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Attack Method</label>
              <Select
                value={searchMethod}
                onValueChange={(value) => setSearchMethod(value as 'birthday' | 'brute_force')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="birthday">Birthday Attack</SelectItem>
                  <SelectItem value="brute_force">Brute Force</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Target Hash Length (bits)</label>
            <div className="flex items-center gap-4">
              <Input
                type="number"
                min="8"
                max={maxTargetBits}
                step="4"
                value={targetBits}
                onChange={(e) =>
                  setTargetBits(Math.min(maxTargetBits, Math.max(8, parseInt(e.target.value) || 8)))
                }
                className="w-24"
              />
              <span className="text-sm text-gray-600">
                (Max {maxTargetBits} bits for practical demonstration)
              </span>
            </div>
          </div>

          {searchMethod === 'brute_force' && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Custom Input (to find collision for)</label>
              <Input
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="Enter text to find collision for..."
              />
            </div>
          )}

          <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
            <h4 className="mb-2 font-medium">{hashFunc.name}</h4>
            <p className="mb-2 text-sm text-gray-600">{hashFunc.description}</p>
            <div className="text-xs text-gray-500">
              <div>Output: {hashFunc.outputBits} bits</div>
              <div>Expected collision complexity: {hashFunc.expectedCollisionComplexity}</div>
              <div>
                {searchMethod === 'birthday'
                  ? `Birthday attack complexity: ~2^${targetBits / 2} operations`
                  : `Brute force complexity: 2^${targetBits} operations`}
              </div>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={startCollisionSearch}
              disabled={isSearching || (searchMethod === 'brute_force' && !customInput.trim())}
            >
              <Play className="mr-2 h-4 w-4" />
              {isSearching ? 'Searching...' : 'Start Collision Search'}
            </Button>
            {isSearching && (
              <Button onClick={stopSearch} variant="destructive">
                <Square className="mr-2 h-4 w-4" />
                Stop Search
              </Button>
            )}
            <Button onClick={reset} variant="outline">
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {progress && isSearching && (
        <Card>
          <CardHeader>
            <CardTitle>Search Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
                <div>
                  <div className="text-2xl font-bold text-blue-600">
                    {progress.attempts.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600">Attempts</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600">
                    {progress.hashesPerSecond.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600">Hashes/sec</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">
                    {Math.round(progress.timeElapsed / 1000)}s
                  </div>
                  <div className="text-sm text-gray-600">Time Elapsed</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-600">
                    {progress.estimatedTimeRemaining}
                  </div>
                  <div className="text-sm text-gray-600">Est. Remaining</div>
                </div>
              </div>

              <div>
                <div className="mb-2 text-sm font-medium">Current Input:</div>
                <div className="rounded bg-gray-100 p-2 font-mono text-sm dark:bg-gray-800">
                  {progress.currentInput}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Collision Found!
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
                <div>
                  <div className="text-2xl font-bold text-blue-600">
                    {result.attempts.toLocaleString()}
                  </div>
                  <div className="text-sm text-gray-600">Total Attempts</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round(result.timeElapsed / 1000)}s
                  </div>
                  <div className="text-sm text-gray-600">Time Taken</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">{result.method}</div>
                  <div className="text-sm text-gray-600">Attack Method</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-orange-600">{targetBits} bits</div>
                  <div className="text-sm text-gray-600">Hash Length</div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-sm font-medium">Input 1:</div>
                  <div className="rounded border border-blue-200 bg-blue-50 p-2 font-mono text-sm dark:border-blue-800 dark:bg-blue-900/20">
                    {result.input1}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-medium">Input 2:</div>
                  <div className="rounded border border-blue-200 bg-blue-50 p-2 font-mono text-sm dark:border-blue-800 dark:bg-blue-900/20">
                    {result.input2}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-medium">
                    Collision Hash ({targetBits} bits):
                  </div>
                  <div className="rounded border border-green-200 bg-green-50 p-2 font-mono text-sm dark:border-green-800 dark:bg-green-900/20">
                    {result.hash}
                  </div>
                </div>
              </div>

              <div className="text-sm text-gray-600">
                <strong>Success!</strong> Found two different inputs that produce the same{' '}
                {targetBits}-bit hash using {result.method.toLowerCase()} in{' '}
                {result.attempts.toLocaleString()} attempts ({Math.round(result.timeElapsed / 1000)}{' '}
                seconds).
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Understanding Hash Collisions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="mb-2 font-medium">Birthday Paradox Attack</h4>
            <p className="text-gray-600">
              Based on the birthday paradox, you only need to try approximately √(2^n) inputs to
              find a collision in an n-bit hash. This is much faster than the 2^n attempts needed
              for brute force.
            </p>
          </div>
          <div>
            <h4 className="mb-2 font-medium">Why This Matters</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Hash collisions can break digital signatures</li>
              <li>• They can be used to create malicious files with the same hash</li>
              <li>• Weak hash functions are vulnerable to practical attacks</li>
              <li>• This is why MD5 and SHA-1 are deprecated</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 font-medium">Modern Hash Security</h4>
            <p className="text-gray-600">
              Cryptographic hash functions like SHA-256 are designed to make finding collisions
              computationally infeasible. Even with the birthday attack, finding a SHA-256 collision
              would require approximately 2^128 operations.
            </p>
          </div>
          <Alert>
            <Lock className="h-4 w-4" />
            <AlertDescription>
              <strong>Security Lesson:</strong> Always use modern, cryptographically secure hash
              functions for security-critical applications. Avoid deprecated functions like MD5 and
              SHA-1.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
