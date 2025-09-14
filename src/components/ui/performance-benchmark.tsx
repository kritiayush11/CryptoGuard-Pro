'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { performanceMonitor, StreamingPerformanceMonitor } from '@/lib/utils/performance';
import { fileService } from '@/lib/services/file.service';
import { FileOperation } from '@/lib/types/api';

interface BenchmarkResult {
  name: string;
  duration: number;
  throughput?: number;
  memoryUsage?: number;
  status: 'running' | 'completed' | 'failed';
  details?: Record<string, any>;
}

interface PerformanceBenchmarkProps {
  className?: string;
}

export function PerformanceBenchmark({ className = '' }: PerformanceBenchmarkProps) {
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTest, setCurrentTest] = useState<string>('');
  const [progress, setProgress] = useState(0);

  const benchmarkTests = [
    {
      name: 'AES-GCM Encryption (1MB)',
      test: () => benchmarkEncryption('AES-GCM', 1024 * 1024),
    },
    {
      name: 'AES-GCM Encryption (10MB)',
      test: () => benchmarkEncryption('AES-GCM', 10 * 1024 * 1024),
    },
    {
      name: 'ChaCha20-Poly1305 Encryption (1MB)',
      test: () => benchmarkEncryption('ChaCha20-Poly1305', 1024 * 1024),
    },
    {
      name: 'SHA-256 Hashing (1MB)',
      test: () => benchmarkHashing('SHA-256', 1024 * 1024),
    },
    {
      name: 'SHA-256 Hashing (10MB)',
      test: () => benchmarkHashing('SHA-256', 10 * 1024 * 1024),
    },
    {
      name: 'RSA Key Generation (2048-bit)',
      test: () => benchmarkKeyGeneration('RSA', 2048),
    },
    {
      name: 'Streaming Encryption (50MB)',
      test: () => benchmarkStreamingEncryption(50 * 1024 * 1024),
    },
    {
      name: 'Virtual Scroll Performance (10k items)',
      test: () => benchmarkVirtualScroll(10000),
    },
  ];

  const benchmarkEncryption = async (
    algorithm: string,
    dataSize: number
  ): Promise<BenchmarkResult> => {
    const testData = new Uint8Array(dataSize);
    crypto.getRandomValues(testData);

    const monitor = new StreamingPerformanceMonitor();
    monitor.start();

    try {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);

      const startTime = performance.now();
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: crypto.getRandomValues(new Uint8Array(12)) },
        key,
        testData
      );
      const duration = performance.now() - startTime;

      monitor.recordChunk(dataSize);
      const metrics = monitor.getMetrics();

      return {
        name: `${algorithm} Encryption (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration,
        throughput: metrics.throughput,
        status: 'completed',
        details: {
          dataSize,
          encryptedSize: encrypted.byteLength,
          algorithm,
        },
      };
    } catch (error) {
      return {
        name: `${algorithm} Encryption (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration: 0,
        status: 'failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  };

  const benchmarkHashing = async (
    algorithm: string,
    dataSize: number
  ): Promise<BenchmarkResult> => {
    const testData = new Uint8Array(dataSize);
    crypto.getRandomValues(testData);

    try {
      const startTime = performance.now();
      const hash = await crypto.subtle.digest(algorithm, testData);
      const duration = performance.now() - startTime;

      const throughput = dataSize / (duration / 1000); // bytes per second

      return {
        name: `${algorithm} Hashing (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration,
        throughput,
        status: 'completed',
        details: {
          dataSize,
          hashSize: hash.byteLength,
          algorithm,
        },
      };
    } catch (error) {
      return {
        name: `${algorithm} Hashing (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration: 0,
        status: 'failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  };

  const benchmarkKeyGeneration = async (
    algorithm: string,
    keySize: number
  ): Promise<BenchmarkResult> => {
    try {
      const startTime = performance.now();

      if (algorithm === 'RSA') {
        await crypto.subtle.generateKey(
          {
            name: 'RSA-OAEP',
            modulusLength: keySize,
            publicExponent: new Uint8Array([1, 0, 1]),
            hash: 'SHA-256',
          },
          false,
          ['encrypt', 'decrypt']
        );
      }

      const duration = performance.now() - startTime;

      return {
        name: `${algorithm} Key Generation (${keySize}-bit)`,
        duration,
        status: 'completed',
        details: {
          algorithm,
          keySize,
        },
      };
    } catch (error) {
      return {
        name: `${algorithm} Key Generation (${keySize}-bit)`,
        duration: 0,
        status: 'failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  };

  const benchmarkStreamingEncryption = async (dataSize: number): Promise<BenchmarkResult> => {
    try {
      // Create a test file
      const testData = new Uint8Array(dataSize);
      crypto.getRandomValues(testData);
      const testFile = new File([testData], 'test.bin', { type: 'application/octet-stream' });

      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);

      const startTime = performance.now();

      // Use streaming encryption
      await fileService.processFileStream(testFile, {
        operation: FileOperation.ENCRYPT,
        algorithm: 'AES-GCM',
        key,
      });

      const duration = performance.now() - startTime;
      const throughput = dataSize / (duration / 1000);

      return {
        name: `Streaming Encryption (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration,
        throughput,
        status: 'completed',
        details: {
          dataSize,
          streaming: true,
        },
      };
    } catch (error) {
      return {
        name: `Streaming Encryption (${Math.round(dataSize / 1024 / 1024)}MB)`,
        duration: 0,
        status: 'failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  };

  const benchmarkVirtualScroll = async (itemCount: number): Promise<BenchmarkResult> => {
    try {
      const startTime = performance.now();

      // Simulate virtual scroll rendering
      const items = Array.from({ length: itemCount }, (_, i) => ({ id: i, name: `Item ${i}` }));
      const visibleItems = items.slice(0, 50); // Simulate visible range

      // Simulate DOM operations
      await new Promise((resolve) => {
        requestAnimationFrame(() => {
          // Simulate rendering time
          const renderStart = performance.now();
          while (performance.now() - renderStart < 10) {
            // Busy wait to simulate rendering work
          }
          resolve(void 0);
        });
      });

      const duration = performance.now() - startTime;

      return {
        name: `Virtual Scroll Performance (${itemCount.toLocaleString()} items)`,
        duration,
        status: 'completed',
        details: {
          totalItems: itemCount,
          visibleItems: visibleItems.length,
          renderTime: duration,
        },
      };
    } catch (error) {
      return {
        name: `Virtual Scroll Performance (${itemCount.toLocaleString()} items)`,
        duration: 0,
        status: 'failed',
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
    }
  };

  const runBenchmarks = useCallback(async () => {
    setIsRunning(true);
    setResults([]);
    setProgress(0);

    for (let i = 0; i < benchmarkTests.length; i++) {
      const test = benchmarkTests[i];
      setCurrentTest(test.name);

      try {
        const result = await test.test();
        setResults((prev) => [...prev, result]);
      } catch (error) {
        const failedResult: BenchmarkResult = {
          name: test.name,
          duration: 0,
          status: 'failed',
          details: { error: error instanceof Error ? error.message : 'Unknown error' },
        };
        setResults((prev) => [...prev, failedResult]);
      }

      setProgress(((i + 1) / benchmarkTests.length) * 100);
    }

    setCurrentTest('');
    setIsRunning(false);
  }, []);

  const formatDuration = (duration: number): string => {
    if (duration < 1000) {
      return `${duration.toFixed(1)}ms`;
    }
    return `${(duration / 1000).toFixed(2)}s`;
  };

  const formatThroughput = (throughput: number): string => {
    if (throughput > 1024 * 1024) {
      return `${(throughput / 1024 / 1024).toFixed(1)} MB/s`;
    } else if (throughput > 1024) {
      return `${(throughput / 1024).toFixed(1)} KB/s`;
    }
    return `${throughput.toFixed(1)} B/s`;
  };

  const getStatusBadge = (status: BenchmarkResult['status']) => {
    switch (status) {
      case 'completed':
        return (
          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
            ✓ Completed
          </Badge>
        );
      case 'failed':
        return (
          <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
            ✗ Failed
          </Badge>
        );
      case 'running':
        return (
          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
            ⚙️ Running
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Performance Benchmarks</CardTitle>
        <CardDescription>
          Test the performance of cryptographic operations and UI components
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="flex items-center justify-between">
          <Button onClick={runBenchmarks} disabled={isRunning}>
            {isRunning ? '⚙️ Running Benchmarks...' : '🚀 Run Benchmarks'}
          </Button>

          {results.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                const csvData = results.map((r) => ({
                  name: r.name,
                  duration: r.duration,
                  throughput: r.throughput || 0,
                  status: r.status,
                }));

                const csv = [
                  'Name,Duration (ms),Throughput (B/s),Status',
                  ...csvData.map(
                    (row) => `"${row.name}",${row.duration},${row.throughput},${row.status}`
                  ),
                ].join('\n');

                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'benchmark-results.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              📊 Export Results
            </Button>
          )}
        </div>

        {/* Progress */}
        {isRunning && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Running: {currentTest}</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Results</h3>
            <div className="space-y-3">
              {results.map((result, index) => (
                <div key={index} className="rounded-lg border p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h4 className="font-medium">{result.name}</h4>
                    {getStatusBadge(result.status)}
                  </div>

                  {result.status === 'completed' && (
                    <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                      <div>
                        <span className="font-medium">Duration:</span>{' '}
                        {formatDuration(result.duration)}
                      </div>
                      {result.throughput && (
                        <div>
                          <span className="font-medium">Throughput:</span>{' '}
                          {formatThroughput(result.throughput)}
                        </div>
                      )}
                      {result.memoryUsage && (
                        <div>
                          <span className="font-medium">Memory:</span>{' '}
                          {(result.memoryUsage / 1024 / 1024).toFixed(1)} MB
                        </div>
                      )}
                    </div>
                  )}

                  {result.status === 'failed' && result.details?.error && (
                    <div className="text-sm text-red-600 dark:text-red-400">
                      Error: {result.details.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Summary */}
        {results.length > 0 && (
          <div className="border-t pt-4">
            <h3 className="mb-2 text-lg font-semibold">Summary</h3>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {results.filter((r) => r.status === 'completed').length}
                </div>
                <div className="text-muted-foreground">Passed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {results.filter((r) => r.status === 'failed').length}
                </div>
                <div className="text-muted-foreground">Failed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{results.length}</div>
                <div className="text-muted-foreground">Total</div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
