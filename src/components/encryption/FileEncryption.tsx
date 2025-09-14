'use client';

import React, { useState, useCallback, useRef } from 'react';
import { FileOperation, ProcessingStatus, Algorithm } from '@/lib/types/api';
import { fileService } from '@/lib/services/file.service';
import { cryptoService } from '@/lib/services/crypto.service';
import { FileDropZone } from './FileDropZone';
import { FileList } from './FileList';
import { ProcessingQueue } from './ProcessingQueue';
import { BatchControls } from './BatchControls';

export interface FileEncryptionState {
  selectedFiles: File[];
  processingJobs: Map<string, any>;
  selectedAlgorithm: Algorithm | null;
  keySize: number;
  password: string;
  usePassword: boolean;
  operation: FileOperation;
  isProcessing: boolean;
  error: string | null;
  completedJobs: string[];
}

export interface FileEncryptionProps {
  className?: string;
}

export const FileEncryption: React.FC<FileEncryptionProps> = ({ className = '' }) => {
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [state, setState] = useState<FileEncryptionState>({
    selectedFiles: [],
    processingJobs: new Map(),
    selectedAlgorithm: null,
    keySize: 256,
    password: '',
    usePassword: false,
    operation: FileOperation.ENCRYPT,
    isProcessing: false,
    error: null,
    completedJobs: [],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load algorithms on mount
  React.useEffect(() => {
    const loadAlgorithms = async () => {
      try {
        const availableAlgorithms = await cryptoService.getAlgorithms();
        const encryptionAlgorithms = availableAlgorithms.filter(
          (alg) => alg.type === 'symmetric' || alg.type === 'asymmetric'
        );
        setAlgorithms(encryptionAlgorithms);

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

    loadAlgorithms();
  }, []);

  const updateState = useCallback((updates: Partial<FileEncryptionState>) => {
    setState((prev) => ({ ...prev, ...updates }));
  }, []);

  const handleFilesSelected = useCallback(
    (files: File[]) => {
      // Validate files
      const validFiles: File[] = [];
      const errors: string[] = [];

      files.forEach((file) => {
        const validation = fileService.validateFile(file, state.operation);
        if (validation.valid) {
          validFiles.push(file);
        } else {
          errors.push(`${file.name}: ${validation.error}`);
        }
      });

      if (errors.length > 0) {
        updateState({ error: `File validation errors:\n${errors.join('\n')}` });
      }

      if (validFiles.length > 0) {
        updateState({
          selectedFiles: [...state.selectedFiles, ...validFiles],
          error: errors.length > 0 ? state.error : null,
        });
      }
    },
    [state.operation, state.selectedFiles, state.error, updateState]
  );

  const handleFileRemove = useCallback(
    (index: number) => {
      const newFiles = [...state.selectedFiles];
      newFiles.splice(index, 1);
      updateState({ selectedFiles: newFiles });
    },
    [state.selectedFiles, updateState]
  );

  const handleClearAll = useCallback(() => {
    updateState({
      selectedFiles: [],
      processingJobs: new Map(),
      completedJobs: [],
      error: null,
    });
  }, [updateState]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">File Encryption</h2>
          <p className="text-muted-foreground">
            Encrypt and decrypt files with drag-and-drop support and batch processing
          </p>
        </div>
      </div>

      {/* Error Display */}
      {state.error && (
        <div className="crypto-card border-destructive bg-destructive/10">
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 flex-shrink-0 rounded-full bg-destructive" />
            <p className="whitespace-pre-line text-sm text-destructive">{state.error}</p>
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
        {/* Left Column - File Selection and Configuration */}
        <div className="space-y-6">
          {/* Batch Controls */}
          <BatchControls
            algorithms={algorithms}
            selectedAlgorithm={state.selectedAlgorithm}
            onAlgorithmChange={(algorithm) => updateState({ selectedAlgorithm: algorithm })}
            keySize={state.keySize}
            onKeySizeChange={(size) => updateState({ keySize: size })}
            password={state.password}
            onPasswordChange={(password) => updateState({ password })}
            usePassword={state.usePassword}
            onUsePasswordChange={(use) => updateState({ usePassword: use })}
            operation={state.operation}
            onOperationChange={(operation) => updateState({ operation })}
            disabled={state.isProcessing}
          />

          {/* File Drop Zone */}
          <FileDropZone
            onFilesSelected={handleFilesSelected}
            disabled={state.isProcessing}
            operation={state.operation}
            fileInputRef={fileInputRef}
          />

          {/* Selected Files List */}
          {state.selectedFiles.length > 0 && (
            <FileList
              files={state.selectedFiles}
              onFileRemove={handleFileRemove}
              onClearAll={handleClearAll}
              disabled={state.isProcessing}
              operation={state.operation}
              algorithm={state.selectedAlgorithm}
            />
          )}
        </div>

        {/* Right Column - Processing Queue and Results */}
        <div className="space-y-6">
          <ProcessingQueue
            files={state.selectedFiles}
            processingJobs={state.processingJobs}
            completedJobs={state.completedJobs}
            selectedAlgorithm={state.selectedAlgorithm}
            keySize={state.keySize}
            password={state.password}
            usePassword={state.usePassword}
            operation={state.operation}
            isProcessing={state.isProcessing}
            onProcessingStateChange={(isProcessing) => updateState({ isProcessing })}
            onJobUpdate={(jobId, job) => {
              const newJobs = new Map(state.processingJobs);
              newJobs.set(jobId, job);
              updateState({ processingJobs: newJobs });
            }}
            onJobComplete={(jobId) => {
              updateState({ completedJobs: [...state.completedJobs, jobId] });
            }}
            onError={(error) => updateState({ error })}
          />
        </div>
      </div>

      {/* Hidden file input for fallback */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            handleFilesSelected(Array.from(e.target.files));
          }
        }}
      />
    </div>
  );
};
