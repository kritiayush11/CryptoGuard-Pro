'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Algorithm, EncryptionResult, SecurityLevel } from '@/lib/types/api';
import { cryptoService } from '@/lib/services/crypto.service';
import { cryptoWorkerService } from '@/lib/services/crypto-worker.service';
import { AlgorithmSelector } from './AlgorithmSelector';
import { KeyManager } from './KeyManager';
import { TextProcessor } from './TextProcessor';
import { ResultDisplay } from './ResultDisplay';

interface EncryptionPlaygroundProps {
  className?: string;
}

export interface PlaygroundState {
  inputText: string;
  outputText: string;
  selectedAlgorithm: Algorithm | null;
  keySize: number;
  customKey: string;
  useCustomKey: boolean;
  generatedKey: string;
  encryptionResult: EncryptionResult | null;
  isProcessing: boolean;
  error: string | null;
  mode: 'encrypt' | 'decrypt';
  operationCount: number;
  lastOperationTime: number | null;
  performanceMetrics: {
    averageProcessingTime: number;
    totalOperations: number;
    successfulOperations: number;
    failedOperations: number;
  };
  useWebWorkers: boolean;
  workerStats: {
    totalWorkers: number;
    busyWorkers: number;
    availableWorkers: number;
    queuedTasks: number;
  } | null;
}

export const EncryptionPlayground: React.FC<EncryptionPlaygroundProps> = ({ className = '' }) => {
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [state, setState] = useState<PlaygroundState>({
    inputText: '',
    outputText: '',
    selectedAlgorithm: null,
    keySize: 256,
    customKey: '',
    useCustomKey: false,
    generatedKey: '',
    encryptionResult: null,
    isProcessing: false,
    error: null,
    mode: 'encrypt',
    operationCount: 0,
    lastOperationTime: null,
    performanceMetrics: {
      averageProcessingTime: 0,
      totalOperations: 0,
      successfulOperations: 0,
      failedOperations: 0,
    },
    useWebWorkers: true,
    workerStats: null,
  });

  // Load available algorithms on component mount
  useEffect(() => {
    const loadAlgorithms = async () => {
      try {
        const availableAlgorithms = await cryptoService.getAlgorithms();
        // Filter to only symmetric and asymmetric algorithms for encryption
        const encryptionAlgorithms = availableAlgorithms.filter(
          (alg) => alg.type === 'symmetric' || alg.type === 'asymmetric'
        );
        setAlgorithms(encryptionAlgorithms);

        // Set default algorithm if available
        if (encryptionAlgorithms.length > 0) {
          const defaultAlg =
            encryptionAlgorithms.find((alg) => alg.id === 'AES-GCM') || encryptionAlgorithms[0];
          setState((prev) => ({
            ...prev,
            selectedAlgorithm: defaultAlg,
            keySize: defaultAlg.key_sizes[defaultAlg.key_sizes.length - 1] || 256,
          }));
        }
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: 'Failed to load algorithms. Please check your connection.',
        }));
      }
    };

    // Request notification permission
    const requestNotificationPermission = async () => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
      }
    };

    loadAlgorithms();
    requestNotificationPermission();
  }, []);

  // Update key size when algorithm changes
  useEffect(() => {
    if (state.selectedAlgorithm) {
      const recommendedKeySize =
        state.selectedAlgorithm.key_sizes[state.selectedAlgorithm.key_sizes.length - 1];
      setState((prev) => ({
        ...prev,
        keySize: recommendedKeySize || 256,
        customKey: '',
        generatedKey: '',
        encryptionResult: null,
        error: null,
      }));
    }
  }, [state.selectedAlgorithm]);

  const updateState = useCallback((updates: Partial<PlaygroundState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleAlgorithmChange = useCallback(
    (algorithm: Algorithm) => {
      updateState({ selectedAlgorithm: algorithm });
    },
    [updateState]
  );

  const handleKeyGeneration = useCallback(async () => {
    if (!state.selectedAlgorithm) return;

    updateState({ isProcessing: true, error: null });

    try {
      const keyPair = await cryptoService.generateKey({
        algorithm: state.selectedAlgorithm.id,
        key_size: state.keySize,
      });

      const key = keyPair.private_key || keyPair.public_key;
      updateState({
        generatedKey: key,
        useCustomKey: false,
        isProcessing: false,
      });
    } catch (error) {
      updateState({
        error: error instanceof Error ? error.message : 'Failed to generate key',
        isProcessing: false,
      });
    }
  }, [state.selectedAlgorithm, state.keySize, updateState]);

  const handleEncryption = useCallback(async () => {
    if (!state.selectedAlgorithm || !state.inputText.trim()) return;

    const key = state.useCustomKey ? state.customKey : state.generatedKey;
    if (!key) {
      updateState({ error: 'Please provide or generate a key' });
      return;
    }

    const startTime = performance.now();
    updateState({ isProcessing: true, error: null });

    // Update worker stats
    if (state.useWebWorkers && cryptoWorkerService.isWorkerSupported()) {
      updateState({ workerStats: cryptoWorkerService.getWorkerStats() });
    }

    try {
      if (state.mode === 'encrypt') {
        let result;
        if (state.useWebWorkers && cryptoWorkerService.isWorkerSupported()) {
          result = await cryptoWorkerService.encryptText(
            state.inputText,
            state.selectedAlgorithm.id,
            state.keySize,
            {
              useWorker: true,
              priority: 1,
              onProgress: (progress, status) => {
                // Could show progress for very large texts
                process.env.NODE_ENV === "development" && console.log(`Encryption progress: ${progress}% - ${status}`);
              },
            }
          );
        } else {
          result = await cryptoService.encryptText(
            state.inputText,
            state.selectedAlgorithm.id,
            state.keySize
          );
        }

        const endTime = performance.now();
        const processingTime = endTime - startTime;

        // Update performance metrics
        const newMetrics = {
          ...state.performanceMetrics,
          totalOperations: state.performanceMetrics.totalOperations + 1,
          successfulOperations: state.performanceMetrics.successfulOperations + 1,
          averageProcessingTime:
            (state.performanceMetrics.averageProcessingTime *
              state.performanceMetrics.totalOperations +
              processingTime) /
            (state.performanceMetrics.totalOperations + 1),
        };

        updateState({
          outputText: result.result.encrypted_data,
          encryptionResult: result.result,
          generatedKey: result.key,
          isProcessing: false,
          operationCount: state.operationCount + 1,
          lastOperationTime: processingTime,
          performanceMetrics: newMetrics,
        });

        // Show success notification
        if (typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'granted') {
            new Notification('Encryption Complete', {
              body: `Successfully encrypted ${state.inputText.length} characters using ${state.selectedAlgorithm.name} in ${processingTime.toFixed(2)}ms`,
              icon: '/favicon.ico',
            });
          }
        }
      } else {
        // Decrypt mode
        if (!state.encryptionResult) {
          updateState({ error: 'No encryption result available for decryption' });
          return;
        }

        let decryptedText;
        if (state.useWebWorkers && cryptoWorkerService.isWorkerSupported()) {
          decryptedText = await cryptoWorkerService.decryptText(
            state.encryptionResult.encrypted_data,
            state.selectedAlgorithm.id,
            key,
            state.encryptionResult.nonce,
            state.encryptionResult.tag,
            {
              useWorker: true,
              priority: 1,
              onProgress: (progress, status) => {
                process.env.NODE_ENV === "development" && console.log(`Decryption progress: ${progress}% - ${status}`);
              },
            }
          );
        } else {
          decryptedText = await cryptoService.decryptText(
            state.encryptionResult.encrypted_data,
            state.selectedAlgorithm.id,
            key,
            state.encryptionResult.nonce,
            state.encryptionResult.tag
          );
        }

        const endTime = performance.now();
        const processingTime = endTime - startTime;

        // Update performance metrics
        const newMetrics = {
          ...state.performanceMetrics,
          totalOperations: state.performanceMetrics.totalOperations + 1,
          successfulOperations: state.performanceMetrics.successfulOperations + 1,
          averageProcessingTime:
            (state.performanceMetrics.averageProcessingTime *
              state.performanceMetrics.totalOperations +
              processingTime) /
            (state.performanceMetrics.totalOperations + 1),
        };

        updateState({
          outputText: decryptedText,
          isProcessing: false,
          operationCount: state.operationCount + 1,
          lastOperationTime: processingTime,
          performanceMetrics: newMetrics,
        });

        // Show success notification
        if (typeof window !== 'undefined' && 'Notification' in window) {
          if (Notification.permission === 'granted') {
            new Notification('Decryption Complete', {
              body: `Successfully decrypted text using ${state.selectedAlgorithm.name} in ${processingTime.toFixed(2)}ms`,
              icon: '/favicon.ico',
            });
          }
        }
      }
    } catch (error) {
      const endTime = performance.now();
      const processingTime = endTime - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Operation failed';

      // Update performance metrics for failed operation
      const newMetrics = {
        ...state.performanceMetrics,
        totalOperations: state.performanceMetrics.totalOperations + 1,
        failedOperations: state.performanceMetrics.failedOperations + 1,
      };

      updateState({
        error: errorMessage,
        isProcessing: false,
        lastOperationTime: processingTime,
        performanceMetrics: newMetrics,
      });

      // Log error for debugging (in development)
      if (process.env.NODE_ENV === 'development') {
        console.error('Encryption/Decryption error:', error);
      }
    }
  }, [
    state.selectedAlgorithm,
    state.inputText,
    state.useCustomKey,
    state.customKey,
    state.generatedKey,
    state.mode,
    state.encryptionResult,
    state.keySize,
    state.operationCount,
    state.performanceMetrics,
    updateState,
  ]);

  const handleModeSwitch = useCallback(() => {
    updateState({
      mode: state.mode === 'encrypt' ? 'decrypt' : 'encrypt',
      inputText: state.mode === 'encrypt' ? state.outputText : '',
      outputText: '',
      error: null,
    });
  }, [state.mode, state.outputText, updateState]);

  const clearAll = useCallback(() => {
    updateState({
      inputText: '',
      outputText: '',
      customKey: '',
      generatedKey: '',
      encryptionResult: null,
      error: null,
      useCustomKey: false,
    });
  }, [updateState]);

  const saveSession = useCallback(() => {
    const sessionData = {
      inputText: state.inputText,
      outputText: state.outputText,
      selectedAlgorithm: state.selectedAlgorithm,
      keySize: state.keySize,
      mode: state.mode,
      encryptionResult: state.encryptionResult,
      timestamp: new Date().toISOString(),
    };

    try {
      localStorage.setItem('cryptoguard-session', JSON.stringify(sessionData));
      // Show success feedback
      updateState({ error: 'Session saved successfully!' });
      setTimeout(() => updateState({ error: null }), 2000);
    } catch (error) {
      updateState({ error: 'Failed to save session' });
    }
  }, [state, updateState]);

  const loadSession = useCallback(() => {
    try {
      const savedSession = localStorage.getItem('cryptoguard-session');
      if (savedSession) {
        const sessionData = JSON.parse(savedSession);

        updateState({
          inputText: sessionData.inputText || '',
          outputText: sessionData.outputText || '',
          selectedAlgorithm: sessionData.selectedAlgorithm,
          keySize: sessionData.keySize || 256,
          mode: sessionData.mode || 'encrypt',
          encryptionResult: sessionData.encryptionResult,
          error: null,
        });

        // Show success feedback
        updateState({ error: 'Session loaded successfully!' });
        setTimeout(() => updateState({ error: null }), 2000);
      } else {
        updateState({ error: 'No saved session found' });
      }
    } catch (error) {
      updateState({ error: 'Failed to load session' });
    }
  }, [updateState]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ctrl/Cmd + Enter: Process encryption/decryption
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        if (!state.isProcessing && state.selectedAlgorithm && state.inputText.trim()) {
          const key = state.useCustomKey ? state.customKey : state.generatedKey;
          if (key) {
            handleEncryption();
          }
        }
      }

      // Ctrl/Cmd + Shift + C: Clear all
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'C') {
        event.preventDefault();
        clearAll();
      }

      // Ctrl/Cmd + Shift + S: Switch mode
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'S') {
        event.preventDefault();
        if (!state.isProcessing) {
          handleModeSwitch();
        }
      }

      // Ctrl/Cmd + Shift + G: Generate key
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'G') {
        event.preventDefault();
        if (!state.isProcessing && state.selectedAlgorithm && !state.useCustomKey) {
          handleKeyGeneration();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [state, handleEncryption, clearAll, handleModeSwitch, handleKeyGeneration]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Encryption Playground</h2>
          <p className="text-muted-foreground">
            Interactive environment for testing encryption algorithms in real-time
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => updateState({ useWebWorkers: !state.useWebWorkers })}
            className={`crypto-button-secondary ${
              state.useWebWorkers
                ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                : ''
            }`}
            disabled={state.isProcessing || !cryptoWorkerService.isWorkerSupported()}
            title={
              cryptoWorkerService.isWorkerSupported()
                ? `${state.useWebWorkers ? 'Disable' : 'Enable'} Web Workers for better performance`
                : 'Web Workers not supported in this browser'
            }
          >
            ⚡ Workers {state.useWebWorkers ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={saveSession}
            className="crypto-button-secondary"
            disabled={state.isProcessing}
            title="Save current session"
          >
            💾 Save
          </button>
          <button
            onClick={loadSession}
            className="crypto-button-secondary"
            disabled={state.isProcessing}
            title="Load saved session"
          >
            📁 Load
          </button>
          <button
            onClick={handleModeSwitch}
            className="crypto-button-secondary"
            disabled={state.isProcessing}
            title="Switch mode (Ctrl+Shift+S)"
          >
            Switch to {state.mode === 'encrypt' ? 'Decrypt' : 'Encrypt'}
          </button>
          <button
            onClick={clearAll}
            className="crypto-button-secondary"
            disabled={state.isProcessing}
            title="Clear all fields (Ctrl+Shift+C)"
          >
            Clear All
          </button>
        </div>
      </div>

      {/* Keyboard Shortcuts Help */}
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-800 dark:bg-blue-900/20">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-blue-800 dark:text-blue-200">⌨️</span>
          <h3 className="font-medium text-blue-800 dark:text-blue-200">Keyboard Shortcuts</h3>
        </div>
        <div className="grid grid-cols-2 gap-2 text-blue-700 dark:text-blue-300 md:grid-cols-4">
          <div>
            <kbd className="rounded bg-blue-100 px-1 py-0.5 text-xs dark:bg-blue-800">
              Ctrl+Enter
            </kbd>{' '}
            Process
          </div>
          <div>
            <kbd className="rounded bg-blue-100 px-1 py-0.5 text-xs dark:bg-blue-800">
              Ctrl+Shift+S
            </kbd>{' '}
            Switch Mode
          </div>
          <div>
            <kbd className="rounded bg-blue-100 px-1 py-0.5 text-xs dark:bg-blue-800">
              Ctrl+Shift+C
            </kbd>{' '}
            Clear All
          </div>
          <div>
            <kbd className="rounded bg-blue-100 px-1 py-0.5 text-xs dark:bg-blue-800">
              Ctrl+Shift+G
            </kbd>{' '}
            Generate Key
          </div>
        </div>
      </div>

      {/* Error Display */}
      {state.error && (
        <div className="crypto-card border-destructive bg-destructive/10">
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 flex-shrink-0 rounded-full bg-destructive" />
            <p className="text-sm text-destructive">{state.error}</p>
            <button
              onClick={() => updateState({ error: null })}
              className="ml-auto text-destructive hover:text-destructive/80"
            >
              ×
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left Column - Configuration */}
        <div className="space-y-6">
          {/* Algorithm Selection */}
          <AlgorithmSelector
            algorithms={algorithms}
            selectedAlgorithm={state.selectedAlgorithm}
            onAlgorithmChange={handleAlgorithmChange}
            disabled={state.isProcessing}
          />

          {/* Key Management */}
          <KeyManager
            selectedAlgorithm={state.selectedAlgorithm}
            keySize={state.keySize}
            onKeySizeChange={(size) => updateState({ keySize: size })}
            customKey={state.customKey}
            onCustomKeyChange={(key) => updateState({ customKey: key })}
            useCustomKey={state.useCustomKey}
            onUseCustomKeyChange={(use) => updateState({ useCustomKey: use })}
            generatedKey={state.generatedKey}
            onGenerateKey={handleKeyGeneration}
            isProcessing={state.isProcessing}
          />

          {/* Text Input/Output */}
          <TextProcessor
            mode={state.mode}
            inputText={state.inputText}
            onInputChange={(text) => updateState({ inputText: text })}
            outputText={state.outputText}
            onProcess={handleEncryption}
            isProcessing={state.isProcessing}
            disabled={!state.selectedAlgorithm || (!state.useCustomKey && !state.generatedKey)}
          />
        </div>

        {/* Right Column - Results */}
        <div className="space-y-6">
          <ResultDisplay
            mode={state.mode}
            result={state.encryptionResult}
            outputText={state.outputText}
            algorithm={state.selectedAlgorithm}
            isProcessing={state.isProcessing}
          />

          {/* Performance Metrics */}
          {state.performanceMetrics.totalOperations > 0 && (
            <div className="crypto-card">
              <h3 className="mb-4 text-lg font-semibold text-foreground">Performance Metrics</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Operations:</span>
                    <span className="font-medium text-foreground">
                      {state.performanceMetrics.totalOperations}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Successful:</span>
                    <span className="font-medium text-green-600">
                      {state.performanceMetrics.successfulOperations}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Failed:</span>
                    <span className="font-medium text-red-600">
                      {state.performanceMetrics.failedOperations}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg. Time:</span>
                    <span className="font-medium text-foreground">
                      {state.performanceMetrics.averageProcessingTime.toFixed(2)}ms
                    </span>
                  </div>
                  {state.lastOperationTime && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Last Operation:</span>
                      <span className="font-medium text-foreground">
                        {state.lastOperationTime.toFixed(2)}ms
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Success Rate:</span>
                    <span className="font-medium text-foreground">
                      {(
                        (state.performanceMetrics.successfulOperations /
                          state.performanceMetrics.totalOperations) *
                        100
                      ).toFixed(1)}
                      %
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Worker Statistics */}
          {state.useWebWorkers && state.workerStats && cryptoWorkerService.isWorkerSupported() && (
            <div className="crypto-card">
              <h3 className="mb-4 text-lg font-semibold text-foreground">Web Worker Statistics</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Workers:</span>
                    <span className="font-medium text-foreground">
                      {state.workerStats.totalWorkers}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Busy Workers:</span>
                    <span className="font-medium text-orange-600">
                      {state.workerStats.busyWorkers}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Available:</span>
                    <span className="font-medium text-green-600">
                      {state.workerStats.availableWorkers}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Queued Tasks:</span>
                    <span className="font-medium text-blue-600">
                      {state.workerStats.queuedTasks}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-3 text-xs text-muted-foreground">
                Workers provide better performance for large operations by running in separate
                threads
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
