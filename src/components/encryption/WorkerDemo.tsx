/**
 * Web Worker Demo Component
 * Demonstrates the performance benefits of using Web Workers for cryptographic operations
 */

'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cryptoWorkerService } from '@/lib/services/crypto-worker.service';
import { hashWorkerService } from '@/lib/services/hash-worker.service';
import { cryptoService } from '@/lib/services/crypto.service';
import { hashService } from '@/lib/services/hash.service';

interface BenchmarkResult {
  operation: string;
  method: 'worker' | 'api';
  dataSize: number;
  duration: number;
  throughput: number;
  success: boolean;
  error?: string;
}

export const WorkerDemo: React.FC = () => {
  const [testData, setTestData] = useState('A'.repeat(1024 * 100)); // 100KB default
  const [isRunning, setBenchmarkRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<BenchmarkResult[]>([]);
  const [workerStats, setWorkerStats] = useState<any>(null);

  const updateWorkerStats = useCallback(() => {
    if (cryptoWorkerService.isWorkerSupported()) {
      setWorkerStats(cryptoWorkerService.getWorkerStats());
    }
  }, []);

  const runBenchmark = useCallback(async () => {
    setBenchmarkRunning(true);
    setProgress(0);
    setResults([]);

    const benchmarkResults: BenchmarkResult[] = [];
    const operations = [
      { name: 'Text Encryption', type: 'encrypt' },
      { name: 'Text Hashing (SHA-256)', type: 'hash' },
      { name: 'Text Hashing (SHA-512)', type: 'hash-512' },
    ];

    const totalOperations = operations.length * 2; // Worker + API for each
    let completedOperations = 0;

    for (const operation of operations) {
      // Test with Web Workers
      try {
        updateWorkerStats();
        const startTime = performance.now();

        if (operation.type === 'encrypt') {
          await cryptoWorkerService.encryptText(testData, 'AES-GCM', 256, {
            useWorker: true,
            priority: 1,
            onProgress: (prog, status) => {
              process.env.NODE_ENV === "development" && console.log(`Worker ${operation.name}: ${prog}% - ${status}`);
            },
          });
        } else if (operation.type === 'hash') {
          await hashWorkerService.hashText(testData, 'sha256', undefined, {
            useWorker: true,
            priority: 1,
          });
        } else if (operation.type === 'hash-512') {
          await hashWorkerService.hashText(testData, 'sha512', undefined, {
            useWorker: true,
            priority: 1,
          });
        }

        const endTime = performance.now();
        const duration = endTime - startTime;

        benchmarkResults.push({
          operation: operation.name,
          method: 'worker',
          dataSize: testData.length,
          duration,
          throughput: testData.length / (duration / 1000),
          success: true,
        });
      } catch (error) {
        benchmarkResults.push({
          operation: operation.name,
          method: 'worker',
          dataSize: testData.length,
          duration: 0,
          throughput: 0,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }

      completedOperations++;
      setProgress((completedOperations / totalOperations) * 100);
      setResults([...benchmarkResults]);

      // Test with API
      try {
        const startTime = performance.now();

        if (operation.type === 'encrypt') {
          await cryptoService.encryptText(testData, 'AES-GCM', 256);
        } else if (operation.type === 'hash') {
          await hashService.hashText(testData, 'sha256');
        } else if (operation.type === 'hash-512') {
          await hashService.hashText(testData, 'sha512');
        }

        const endTime = performance.now();
        const duration = endTime - startTime;

        benchmarkResults.push({
          operation: operation.name,
          method: 'api',
          dataSize: testData.length,
          duration,
          throughput: testData.length / (duration / 1000),
          success: true,
        });
      } catch (error) {
        benchmarkResults.push({
          operation: operation.name,
          method: 'api',
          dataSize: testData.length,
          duration: 0,
          throughput: 0,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }

      completedOperations++;
      setProgress((completedOperations / totalOperations) * 100);
      setResults([...benchmarkResults]);

      // Small delay between operations
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    updateWorkerStats();
    setBenchmarkRunning(false);
  }, [testData, updateWorkerStats]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatThroughput = (bytesPerSecond: number) => {
    return formatBytes(bytesPerSecond) + '/s';
  };

  const getPerformanceImprovement = (operation: string) => {
    const workerResult = results.find(
      (r) => r.operation === operation && r.method === 'worker' && r.success
    );
    const apiResult = results.find(
      (r) => r.operation === operation && r.method === 'api' && r.success
    );

    if (!workerResult || !apiResult) return null;

    const improvement = ((apiResult.duration - workerResult.duration) / apiResult.duration) * 100;
    return improvement;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Web Worker Performance Demo</CardTitle>
          <CardDescription>
            Compare the performance of cryptographic operations using Web Workers vs API calls
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!cryptoWorkerService.isWorkerSupported() && (
            <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
              <AlertDescription className="text-amber-800 dark:text-amber-200">
                Web Workers are not supported in this browser. The demo will only show API
                performance.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Test Data Size</label>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestData('A'.repeat(1024 * 10))}
                disabled={isRunning}
              >
                10KB
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestData('A'.repeat(1024 * 100))}
                disabled={isRunning}
              >
                100KB
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestData('A'.repeat(1024 * 1024))}
                disabled={isRunning}
              >
                1MB
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTestData('A'.repeat(1024 * 1024 * 5))}
                disabled={isRunning}
              >
                5MB
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Current size: {formatBytes(testData.length)}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Custom Test Data</label>
            <Textarea
              value={testData.substring(0, 100) + (testData.length > 100 ? '...' : '')}
              onChange={(e) => setTestData(e.target.value)}
              placeholder="Enter custom test data..."
              rows={3}
              disabled={isRunning}
            />
          </div>

          <Button onClick={runBenchmark} disabled={isRunning || !testData} className="w-full">
            {isRunning ? 'Running Benchmark...' : 'Run Performance Benchmark'}
          </Button>

          {isRunning && (
            <div className="space-y-2">
              <Progress value={progress} className="h-2" />
              <p className="text-center text-sm text-muted-foreground">
                Progress: {Math.round(progress)}%
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Worker Statistics */}
      {workerStats && cryptoWorkerService.isWorkerSupported() && (
        <Card>
          <CardHeader>
            <CardTitle>Worker Pool Statistics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{workerStats.totalWorkers}</div>
                <div className="text-muted-foreground">Total Workers</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">{workerStats.busyWorkers}</div>
                <div className="text-muted-foreground">Busy Workers</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {workerStats.availableWorkers}
                </div>
                <div className="text-muted-foreground">Available</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{workerStats.queuedTasks}</div>
                <div className="text-muted-foreground">Queued Tasks</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Benchmark Results</CardTitle>
            <CardDescription>
              Performance comparison between Web Workers and API calls
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Array.from(new Set(results.map((r) => r.operation))).map((operation) => {
                const workerResult = results.find(
                  (r) => r.operation === operation && r.method === 'worker'
                );
                const apiResult = results.find(
                  (r) => r.operation === operation && r.method === 'api'
                );
                const improvement = getPerformanceImprovement(operation);

                return (
                  <div key={operation} className="rounded-lg border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="font-medium">{operation}</h4>
                      {improvement !== null && (
                        <Badge variant={improvement > 0 ? 'default' : 'secondary'}>
                          {improvement > 0 ? '+' : ''}
                          {improvement.toFixed(1)}%{improvement > 0 ? ' faster' : ' slower'}
                        </Badge>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {/* Worker Result */}
                      <div className="rounded border p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-sm font-medium">Web Worker</span>
                          {workerResult?.success ? (
                            <Badge variant="default">Success</Badge>
                          ) : (
                            <Badge variant="destructive">Failed</Badge>
                          )}
                        </div>
                        {workerResult?.success ? (
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Duration:</span>
                              <span>{workerResult.duration.toFixed(2)}ms</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Throughput:</span>
                              <span>{formatThroughput(workerResult.throughput)}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-destructive">{workerResult?.error}</p>
                        )}
                      </div>

                      {/* API Result */}
                      <div className="rounded border p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-sm font-medium">API Call</span>
                          {apiResult?.success ? (
                            <Badge variant="default">Success</Badge>
                          ) : (
                            <Badge variant="destructive">Failed</Badge>
                          )}
                        </div>
                        {apiResult?.success ? (
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Duration:</span>
                              <span>{apiResult.duration.toFixed(2)}ms</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Throughput:</span>
                              <span>{formatThroughput(apiResult.throughput)}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-destructive">{apiResult?.error}</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
