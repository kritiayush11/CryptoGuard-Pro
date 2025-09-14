'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Copy,
  Upload,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  FileText,
  Trash2,
  Download,
} from 'lucide-react';
import { hashService } from '@/lib/services/hash.service';
import { hashWorkerService } from '@/lib/services/hash-worker.service';
import { wsClient } from '@/lib/api/websocket';
import { Algorithm, HashResult, WebSocketMessage, ProgressUpdate } from '@/lib/types/api';

interface FileHashResult {
  file: File;
  hash: string;
  algorithm: string;
  timestamp: string;
  processing: boolean;
  progress?: number;
  error?: string;
}

interface HashComparison {
  hash1: string;
  hash2: string;
  algorithm: string;
  match: boolean | null;
}

interface PerformanceMetric {
  algorithm: string;
  dataSize: number;
  duration: number;
  throughput: number;
}

export default function HashPage() {
  // Text hashing state
  const [inputText, setInputText] = useState('');
  const [selectedAlgorithm, setSelectedAlgorithm] = useState('sha256');
  const [hashResult, setHashResult] = useState<HashResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [securityWarning, setSecurityWarning] = useState<string | null>(null);

  // File hashing state
  const [fileResults, setFileResults] = useState<FileHashResult[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hash verification state
  const [comparison, setComparison] = useState<HashComparison>({
    hash1: '',
    hash2: '',
    algorithm: 'sha256',
    match: null,
  });

  // Performance comparison state
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetric[]>([]);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState(false);

  // Web Worker state
  const [useWebWorkers, setUseWebWorkers] = useState(true);
  const [workerStats, setWorkerStats] = useState<{
    totalWorkers: number;
    busyWorkers: number;
    availableWorkers: number;
    queuedTasks: number;
  } | null>(null);

  // Load algorithms on component mount
  useEffect(() => {
    const loadAlgorithms = async () => {
      try {
        const algos = await hashService.getHashAlgorithms();
        setAlgorithms(algos);

        // Set default algorithm to recommended one
        const recommended = await hashService.getRecommendedAlgorithm();
        setSelectedAlgorithm(recommended);
      } catch (error) {
        console.error('Failed to load algorithms:', error);
      }
    };

    loadAlgorithms();
  }, []);

  // Update security warning when algorithm changes
  useEffect(() => {
    const updateWarning = async () => {
      try {
        const warning = await hashService.getSecurityWarning(selectedAlgorithm);
        setSecurityWarning(warning);
      } catch (error) {
        console.error('Failed to get security warning:', error);
      }
    };

    if (selectedAlgorithm) {
      updateWarning();
    }
  }, [selectedAlgorithm]);

  // WebSocket connection for file processing updates
  useEffect(() => {
    const handleMessage = (message: WebSocketMessage) => {
      if (message.type === 'progress_update') {
        const update = message.data as ProgressUpdate;
        setFileResults((prev) =>
          prev.map((result) => {
            if (result.file.name === update.job_id) {
              return {
                ...result,
                progress: update.progress.percentage,
                processing: update.status === 'processing',
              };
            }
            return result;
          })
        );
      }
    };

    const unsubscribe = wsClient.onMessage(handleMessage);
    return unsubscribe;
  }, []);

  const handleTextHashing = async () => {
    if (!inputText.trim()) return;

    setIsProcessing(true);

    // Update worker stats if using workers
    if (useWebWorkers && hashWorkerService.isWorkerSupported()) {
      setWorkerStats(hashWorkerService.getWorkerStats());
    }

    try {
      let result;
      if (useWebWorkers && hashWorkerService.isWorkerSupported()) {
        result = await hashWorkerService.hashText(inputText, selectedAlgorithm, undefined, {
          useWorker: true,
          priority: 1,
          onProgress: (progress, status) => {
            if (process.env.NODE_ENV === 'development') {
              console.log(`Hashing progress: ${progress}% - ${status}`);
            }
          },
        });
      } else {
        result = await hashService.hashText(inputText, selectedAlgorithm);
      }
      setHashResult(result);
    } catch (error) {
      console.error('Hash generation failed:', error);
    } finally {
      setIsProcessing(false);

      // Update worker stats after completion
      if (useWebWorkers && hashWorkerService.isWorkerSupported()) {
        setTimeout(() => setWorkerStats(hashWorkerService.getWorkerStats()), 100);
      }
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);

      const files = Array.from(e.dataTransfer.files);
      processFiles(files);
    },
    [selectedAlgorithm]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      processFiles(files);
    },
    [selectedAlgorithm]
  );

  const processFiles = async (files: File[]) => {
    const newResults: FileHashResult[] = files.map((file) => ({
      file,
      hash: '',
      algorithm: selectedAlgorithm,
      timestamp: '',
      processing: true,
      progress: 0,
    }));

    setFileResults((prev) => [...prev, ...newResults]);

    // Process files with streaming for large files
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const resultIndex = fileResults.length + i;

      try {
        // For large files (>10MB), use streaming with WebSocket updates
        if (file.size > 10 * 1024 * 1024) {
          wsClient.subscribeToJob(file.name);
        }

        const startTime = performance.now();
        let result;
        if (useWebWorkers && hashWorkerService.isWorkerSupported()) {
          result = await hashWorkerService.hashFile(file, selectedAlgorithm, {
            useWorker: true,
            priority: 1,
            onProgress: (progress, status) => {
              setFileResults((prev) =>
                prev.map((item, index) => {
                  if (index === resultIndex) {
                    return { ...item, progress };
                  }
                  return item;
                })
              );
            },
          });
        } else {
          result = await hashService.hashFile(file, selectedAlgorithm);
        }
        const endTime = performance.now();

        setFileResults((prev) =>
          prev.map((item, index) => {
            if (index === resultIndex) {
              return {
                ...item,
                hash: result.hash,
                timestamp: result.timestamp,
                processing: false,
                progress: 100,
              };
            }
            return item;
          })
        );

        // Add performance metric
        const metric: PerformanceMetric = {
          algorithm: selectedAlgorithm,
          dataSize: file.size,
          duration: endTime - startTime,
          throughput: file.size / ((endTime - startTime) / 1000), // bytes per second
        };

        setPerformanceMetrics((prev) => [...prev, metric]);
      } catch (error) {
        setFileResults((prev) =>
          prev.map((item, index) => {
            if (index === resultIndex) {
              return {
                ...item,
                processing: false,
                error: error instanceof Error ? error.message : 'Unknown error',
              };
            }
            return item;
          })
        );
      }
    }
  };

  const removeFileResult = (index: number) => {
    setFileResults((prev) => prev.filter((_, i) => i !== index));
  };

  const downloadResults = () => {
    const results = fileResults.map((result) => ({
      filename: result.file.name,
      size: result.file.size,
      algorithm: result.algorithm,
      hash: result.hash,
      timestamp: result.timestamp,
    }));

    const blob = new Blob([JSON.stringify(results, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hash-results.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const compareHashes = () => {
    if (!comparison.hash1 || !comparison.hash2) {
      setComparison((prev) => ({ ...prev, match: null }));
      return;
    }

    const match = hashService.compareHashes(comparison.hash1, comparison.hash2);
    setComparison((prev) => ({ ...prev, match }));
  };

  const runPerformanceBenchmark = async () => {
    setIsRunningBenchmark(true);
    setPerformanceMetrics([]);

    const testData = 'A'.repeat(1024 * 1024); // 1MB of test data
    const testAlgorithms = algorithms.filter((alg) => !alg.deprecated).slice(0, 4);

    if (useWebWorkers && hashWorkerService.isWorkerSupported()) {
      try {
        const results = await hashWorkerService.compareAlgorithmPerformance(
          testAlgorithms.map((alg) => alg.id),
          testData.length,
          { useWorker: true, priority: 1 }
        );

        setPerformanceMetrics(
          results.map((result) => ({
            algorithm: result.algorithm,
            dataSize: result.dataSize,
            duration: result.duration,
            throughput: result.throughput,
          }))
        );
      } catch (error) {
        console.error('Worker benchmark failed:', error);
        // Fallback to regular benchmark
        await runRegularBenchmark(testData, testAlgorithms);
      }
    } else {
      await runRegularBenchmark(testData, testAlgorithms);
    }

    setIsRunningBenchmark(false);
  };

  const runRegularBenchmark = async (testData: string, testAlgorithms: Algorithm[]) => {
    for (const algorithm of testAlgorithms) {
      try {
        const startTime = performance.now();
        await hashService.hashText(testData, algorithm.id);
        const endTime = performance.now();

        const metric: PerformanceMetric = {
          algorithm: algorithm.id,
          dataSize: testData.length,
          duration: endTime - startTime,
          throughput: testData.length / ((endTime - startTime) / 1000),
        };

        setPerformanceMetrics((prev) => [...prev, metric]);
      } catch (error) {
        console.error(`Benchmark failed for ${algorithm.id}:`, error);
      }
    }
  };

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

  return (
    <div className="space-y-6">
      {/* Web Worker Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Settings</CardTitle>
          <CardDescription>
            Configure Web Workers for better performance on large operations
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Button
                  variant={useWebWorkers ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setUseWebWorkers(!useWebWorkers)}
                  disabled={!hashWorkerService.isWorkerSupported()}
                >
                  ⚡ Web Workers {useWebWorkers ? 'ON' : 'OFF'}
                </Button>
                {!hashWorkerService.isWorkerSupported() && (
                  <Badge variant="destructive">Not Supported</Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {hashWorkerService.isWorkerSupported()
                  ? 'Web Workers provide better performance for large files and operations'
                  : 'Web Workers are not supported in this browser'}
              </p>
            </div>

            {useWebWorkers && workerStats && (
              <div className="text-right text-sm">
                <div className="text-muted-foreground">Workers: {workerStats.totalWorkers}</div>
                <div className="text-muted-foreground">Busy: {workerStats.busyWorkers}</div>
                <div className="text-muted-foreground">Queue: {workerStats.queuedTasks}</div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Text Hashing Section */}
      <Card>
        <CardHeader>
          <CardTitle>Text Hashing</CardTitle>
          <CardDescription>Generate cryptographic hashes from text input</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Algorithm</label>
            <Select value={selectedAlgorithm} onValueChange={setSelectedAlgorithm}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {algorithms.map((algorithm) => (
                  <SelectItem key={algorithm.id} value={algorithm.id}>
                    <div className="flex items-center gap-2">
                      {algorithm.name}
                      {algorithm.deprecated && <AlertTriangle className="h-4 w-4 text-amber-500" />}
                      <Badge
                        variant={
                          algorithm.security_level === 'high'
                            ? 'default'
                            : algorithm.security_level === 'medium'
                              ? 'secondary'
                              : 'destructive'
                        }
                      >
                        {algorithm.security_level}
                      </Badge>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {securityWarning && (
              <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 dark:text-amber-200">
                  {securityWarning}
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Input Text</label>
            <Textarea
              placeholder="Enter text to hash..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              rows={4}
            />
          </div>

          <Button
            onClick={handleTextHashing}
            disabled={!inputText.trim() || isProcessing}
            className="w-full"
          >
            {isProcessing ? 'Generating Hash...' : 'Generate Hash'}
          </Button>

          {hashResult && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Hash Result</label>
              <div className="flex gap-2">
                <Textarea value={hashResult.hash} readOnly rows={2} className="font-mono text-sm" />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => copyToClipboard(hashResult.hash)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="text-xs text-gray-500">
                Algorithm: {hashResult.algorithm} | Generated:{' '}
                {new Date(hashResult.timestamp).toLocaleString()}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* File Hashing Section */}
      <Card>
        <CardHeader>
          <CardTitle>File Hashing</CardTitle>
          <CardDescription>
            Generate hashes from uploaded files with drag-and-drop support
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className={`rounded-lg border-2 border-dashed p-8 text-center transition-colors ${
              isDragOver
                ? 'border-blue-400 bg-blue-50 dark:bg-blue-950'
                : 'border-gray-300 dark:border-gray-600'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mx-auto mb-4 h-12 w-12 text-gray-400" />
            <p className="mb-2 text-gray-600 dark:text-gray-300">
              Drag and drop files here, or click to select
            </p>
            <p className="text-sm text-gray-500">
              Supports streaming hash calculation for large files
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
          </div>

          {fileResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">File Hash Results</h4>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={downloadResults}>
                    <Download className="mr-2 h-4 w-4" />
                    Export Results
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setFileResults([])}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Clear All
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                {fileResults.map((result, index) => (
                  <div key={index} className="rounded-lg border p-4">
                    <div className="mb-2 flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4" />
                        <span className="font-medium">{result.file.name}</span>
                        <span className="text-sm text-gray-500">
                          ({formatBytes(result.file.size)})
                        </span>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => removeFileResult(index)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    {result.processing && (
                      <div className="mb-2">
                        <Progress value={result.progress || 0} className="h-2" />
                        <div className="mt-1 text-xs text-gray-500">
                          Processing... {Math.round(result.progress || 0)}%
                        </div>
                      </div>
                    )}

                    {result.error && (
                      <Alert className="mb-2">
                        <XCircle className="h-4 w-4" />
                        <AlertDescription>{result.error}</AlertDescription>
                      </Alert>
                    )}

                    {result.hash && (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <Input value={result.hash} readOnly className="font-mono text-sm" />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyToClipboard(result.hash)}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                        </div>
                        <div className="text-xs text-gray-500">
                          {result.algorithm} | {new Date(result.timestamp).toLocaleString()}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hash Verification Section */}
      <Card>
        <CardHeader>
          <CardTitle>Hash Verification</CardTitle>
          <CardDescription>Compare hashes to verify data integrity</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">First Hash</label>
              <Textarea
                placeholder="Enter first hash..."
                value={comparison.hash1}
                onChange={(e) => setComparison((prev) => ({ ...prev, hash1: e.target.value }))}
                rows={3}
                className="font-mono text-sm"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Second Hash</label>
              <Textarea
                placeholder="Enter second hash..."
                value={comparison.hash2}
                onChange={(e) => setComparison((prev) => ({ ...prev, hash2: e.target.value }))}
                rows={3}
                className="font-mono text-sm"
              />
            </div>
          </div>

          <Button onClick={compareHashes} className="w-full">
            Compare Hashes
          </Button>

          {comparison.match !== null && (
            <Alert
              className={
                comparison.match
                  ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950'
                  : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950'
              }
            >
              {comparison.match ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <AlertDescription
                className={
                  comparison.match
                    ? 'text-green-800 dark:text-green-200'
                    : 'text-red-800 dark:text-red-200'
                }
              >
                {comparison.match
                  ? 'Hashes match! Data integrity verified.'
                  : 'Hashes do not match. Data may have been modified.'}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Performance Comparison Section */}
      <Card>
        <CardHeader>
          <CardTitle>Algorithm Performance Comparison</CardTitle>
          <CardDescription>Compare hash algorithm performance with benchmark data</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={runPerformanceBenchmark}
            disabled={isRunningBenchmark}
            className="w-full"
          >
            {isRunningBenchmark ? (
              <>
                <Clock className="mr-2 h-4 w-4 animate-spin" />
                Running Benchmark...
              </>
            ) : (
              'Run Performance Benchmark'
            )}
          </Button>

          {performanceMetrics.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-medium">Benchmark Results (1MB test data)</h4>
              <div className="space-y-2">
                {performanceMetrics
                  .sort((a, b) => b.throughput - a.throughput)
                  .map((metric, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between rounded border p-3"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant={index === 0 ? 'default' : 'secondary'}>#{index + 1}</Badge>
                        <span className="font-medium">{metric.algorithm.toUpperCase()}</span>
                      </div>
                      <div className="text-right text-sm">
                        <div>{metric.duration.toFixed(2)}ms</div>
                        <div className="text-gray-500">{formatThroughput(metric.throughput)}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
