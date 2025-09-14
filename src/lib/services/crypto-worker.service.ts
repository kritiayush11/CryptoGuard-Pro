/**
 * Web Worker-enabled Crypto Service for CryptoGuard Pro
 * Provides cryptographic operations using Web Workers for better performance
 */

import { getWorkerPool } from '../workers/worker-pool';
import { cryptoService } from './crypto.service';
import {
  Algorithm,
  EncryptionRequest,
  EncryptionResult,
  DecryptionRequest,
  KeyGenerationRequest,
  KeyPair,
} from '../types/api';

export interface WorkerEncryptionOptions {
  useWorker?: boolean;
  priority?: number;
  onProgress?: (progress: number, status?: string) => void;
}

export interface FileProcessingOptions extends WorkerEncryptionOptions {
  chunkSize?: number;
  maxConcurrentChunks?: number;
}

export class CryptoWorkerService {
  private workerPool = getWorkerPool();
  private fallbackToAPI = true;

  /**
   * Encrypt text using Web Workers or fallback to API
   */
  async encryptText(
    text: string,
    algorithm: string,
    keySize: number = 256,
    options: WorkerEncryptionOptions = {}
  ): Promise<{ result: EncryptionResult; key: string }> {
    const { useWorker = this.shouldUseWorker(text.length), priority = 0, onProgress } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        // Generate key first
        const keyResult = await this.workerPool.execute<{
          key: string;
          algorithm: string;
          keySize: number;
        }>(
          'generateKey',
          { algorithm, keySize },
          priority + 1 // Higher priority for key generation
        );

        // Encrypt with generated key
        const encryptionResult = await this.workerPool.execute<EncryptionResult>(
          'encrypt',
          {
            text,
            algorithm,
            key: keyResult.key,
            keySize,
          },
          priority,
          onProgress
        );

        return {
          result: encryptionResult,
          key: keyResult.key,
        };
      } catch (error) {
        console.warn('Worker encryption failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return cryptoService.encryptText(text, algorithm, keySize);
        }
        throw error;
      }
    }

    // Use API service
    return cryptoService.encryptText(text, algorithm, keySize);
  }

  /**
   * Decrypt text using Web Workers or fallback to API
   */
  async decryptText(
    encryptedData: string,
    algorithm: string,
    key: string,
    nonce: string,
    tag?: string,
    options: WorkerEncryptionOptions = {}
  ): Promise<string> {
    const {
      useWorker = this.shouldUseWorker(encryptedData.length),
      priority = 0,
      onProgress,
    } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        return await this.workerPool.execute<string>(
          'decrypt',
          {
            encryptedData,
            algorithm,
            key,
            nonce,
            tag,
          },
          priority,
          onProgress
        );
      } catch (error) {
        console.warn('Worker decryption failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return cryptoService.decryptText(encryptedData, algorithm, key, nonce, tag);
        }
        throw error;
      }
    }

    // Use API service
    return cryptoService.decryptText(encryptedData, algorithm, key, nonce, tag);
  }

  /**
   * Generate cryptographic key using Web Workers or fallback to API
   */
  async generateKey(
    algorithm: string,
    keySize: number,
    options: WorkerEncryptionOptions = {}
  ): Promise<KeyPair> {
    const { useWorker = true, priority = 0, onProgress } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        const result = await this.workerPool.execute<{
          key: string;
          algorithm: string;
          keySize: number;
        }>('generateKey', { algorithm, keySize }, priority, onProgress);

        return {
          public_key: result.key,
          private_key: result.key,
          algorithm: result.algorithm,
          key_size: result.keySize,
        };
      } catch (error) {
        console.warn('Worker key generation failed, falling back to API:', error);
        if (this.fallbackToAPI) {
          return cryptoService.generateKey({ algorithm, key_size: keySize });
        }
        throw error;
      }
    }

    // Use API service
    return cryptoService.generateKey({ algorithm, key_size: keySize });
  }

  /**
   * Encrypt file using Web Workers with progress tracking
   */
  async encryptFile(
    file: File,
    algorithm: string,
    key: string,
    options: FileProcessingOptions = {}
  ): Promise<{
    encryptedData: string;
    algorithm: string;
    metadata: any;
  }> {
    const {
      useWorker = this.shouldUseWorkerForFile(file.size),
      priority = 0,
      onProgress,
      chunkSize = 64 * 1024,
    } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        // Read file as array buffer
        const fileData = await this.readFileAsArrayBuffer(file);

        return await this.workerPool.execute(
          'encryptFile',
          {
            fileData: new Uint8Array(fileData),
            algorithm,
            key,
            fileName: file.name,
            fileSize: file.size,
            chunkSize,
          },
          priority,
          onProgress
        );
      } catch (error) {
        console.warn('Worker file encryption failed:', error);
        throw error;
      }
    }

    throw new Error('File encryption requires Web Worker support');
  }

  /**
   * Decrypt file using Web Workers with progress tracking
   */
  async decryptFile(
    encryptedData: string,
    algorithm: string,
    key: string,
    metadata: any,
    fileName: string,
    options: FileProcessingOptions = {}
  ): Promise<{
    decryptedData: string;
    algorithm: string;
  }> {
    const { useWorker = true, priority = 0, onProgress } = options;

    if (useWorker && this.isWorkerSupported()) {
      try {
        return await this.workerPool.execute(
          'decryptFile',
          {
            encryptedData,
            algorithm,
            key,
            fileName,
            metadata,
          },
          priority,
          onProgress
        );
      } catch (error) {
        console.warn('Worker file decryption failed:', error);
        throw error;
      }
    }

    throw new Error('File decryption requires Web Worker support');
  }

  /**
   * Process multiple files for decryption with metadata
   */
  async processFilesBatchDecrypt(
    encryptedFiles: Array<{
      file: File;
      encryptedData: string;
      metadata: any;
    }>,
    algorithm: string,
    key: string,
    options: FileProcessingOptions = {}
  ): Promise<
    Array<{
      file: File;
      result?: any;
      error?: Error;
    }>
  > {
    const { maxConcurrentChunks = 3, priority = 0 } = options;

    const results: Array<{
      file: File;
      result?: any;
      error?: Error;
    }> = [];

    for (let i = 0; i < encryptedFiles.length; i += maxConcurrentChunks) {
      const batch = encryptedFiles.slice(i, i + maxConcurrentChunks);

      const batchPromises = batch.map(async (encryptedFile, index) => {
        try {
          const result = await this.decryptFile(
            encryptedFile.encryptedData,
            algorithm,
            key,
            encryptedFile.metadata,
            encryptedFile.file.name,
            {
              ...options,
              priority: priority - index,
              onProgress: (progress, status) => {
                if (options.onProgress) {
                  // Calculate overall progress across all files
                  const fileProgress = ((i + index) / encryptedFiles.length) * 100;
                  const currentFileProgress = progress / encryptedFiles.length;
                  const totalProgress = Math.min(100, fileProgress + currentFileProgress);
                  options.onProgress(
                    totalProgress,
                    `${encryptedFile.file.name}: ${status || 'decrypting'}`
                  );
                }
              },
            }
          );

          return { file: encryptedFile.file, result };
        } catch (error) {
          return { file: encryptedFile.file, error: error as Error };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Process multiple files concurrently
   */
  async processFilesBatch(
    files: File[],
    operation: 'encrypt' | 'decrypt',
    algorithm: string,
    key: string,
    options: FileProcessingOptions = {}
  ): Promise<
    Array<{
      file: File;
      result?: any;
      error?: Error;
    }>
  > {
    const { maxConcurrentChunks = 3, priority = 0 } = options;

    // Process files in batches to avoid overwhelming the worker pool
    const results: Array<{
      file: File;
      result?: any;
      error?: Error;
    }> = [];

    for (let i = 0; i < files.length; i += maxConcurrentChunks) {
      const batch = files.slice(i, i + maxConcurrentChunks);

      const batchPromises = batch.map(async (file, index) => {
        try {
          let result;
          if (operation === 'encrypt') {
            result = await this.encryptFile(file, algorithm, key, {
              ...options,
              priority: priority - index, // Slightly different priorities
              onProgress: (progress, status) => {
                if (options.onProgress) {
                  options.onProgress(progress, `${file.name}: ${status}`);
                }
              },
            });
          } else if (operation === 'decrypt') {
            // For decryption, we need to extract metadata from the file
            // Assuming encrypted files contain metadata in a specific format
            try {
              const fileContent = await this.readFileAsText(file);
              const metadata = this.extractMetadataFromEncryptedFile(fileContent);

              if (!metadata.encryptedData) {
                throw new Error('Invalid encrypted file format: missing encrypted data');
              }

              result = await this.decryptFile(
                metadata.encryptedData,
                algorithm,
                key,
                metadata.metadata,
                file.name,
                {
                  ...options,
                  priority: priority - index,
                  onProgress: (progress, status) => {
                    if (options.onProgress) {
                      // Calculate overall progress across all files
                      const fileProgress = ((i + index) / files.length) * 100;
                      const currentFileProgress = progress / files.length;
                      const totalProgress = Math.min(100, fileProgress + currentFileProgress);
                      options.onProgress(totalProgress, `${file.name}: ${status || 'decrypting'}`);
                    }
                  },
                }
              );
            } catch (fileError) {
              throw new Error(
                `Failed to process encrypted file ${file.name}: ${fileError.message}`
              );
            }
          } else {
            throw new Error(`Unsupported operation: ${operation}`);
          }

          return { file, result };
        } catch (error) {
          return { file, error: error as Error };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
    }

    return results;
  }

  /**
   * Get worker pool statistics
   */
  getWorkerStats() {
    return this.workerPool.getStats();
  }

  /**
   * Check if Web Workers are supported
   */
  isWorkerSupported(): boolean {
    return typeof Worker !== 'undefined';
  }

  /**
   * Determine if worker should be used based on data size
   */
  private shouldUseWorker(dataSize: number): boolean {
    // Use workers for data larger than 1KB to avoid overhead for small operations
    return dataSize > 1024;
  }

  /**
   * Determine if worker should be used for file operations
   */
  private shouldUseWorkerForFile(fileSize: number): boolean {
    // Use workers for files larger than 10KB
    return fileSize > 10 * 1024;
  }

  /**
   * Read file as ArrayBuffer
   */
  private readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Read file as text
   */
  private readFileAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read file as text'));
      reader.readAsText(file);
    });
  }

  /**
   * Extract metadata from encrypted file content
   * Assumes encrypted files are stored in a JSON format with metadata
   */
  private extractMetadataFromEncryptedFile(fileContent: string): {
    encryptedData: string;
    metadata: any;
  } {
    try {
      // Try to parse as JSON first (structured format)
      const parsed = JSON.parse(fileContent);

      // Check for different possible structures
      if (parsed.encryptedData) {
        // Standard format with separate encrypted data and metadata
        return {
          encryptedData: parsed.encryptedData,
          metadata: parsed.metadata || {},
        };
      } else if (parsed.data && parsed.nonce) {
        // Alternative format with data and nonce fields
        return {
          encryptedData: parsed.data,
          metadata: {
            nonce: parsed.nonce,
            tag: parsed.tag,
            algorithm: parsed.algorithm,
            ...parsed.metadata,
          },
        };
      } else if (typeof parsed === 'string') {
        // JSON contains just a string (the encrypted data)
        return {
          encryptedData: parsed,
          metadata: {},
        };
      } else {
        throw new Error('Unrecognized encrypted file format');
      }
    } catch (jsonError) {
      // If JSON parsing fails, check if it's a valid base64 encoded string
      try {
        // Validate if it's a valid base64 string
        atob(fileContent.trim());
        return {
          encryptedData: fileContent.trim(),
          metadata: {},
        };
      } catch (base64Error) {
        // If not base64, assume it's raw encrypted data
        return {
          encryptedData: fileContent,
          metadata: {},
        };
      }
    }
  }

  /**
   * Configure fallback behavior
   */
  setFallbackToAPI(enabled: boolean): void {
    this.fallbackToAPI = enabled;
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.workerPool.terminate();
  }

  /**
   * Wait for all operations to complete
   */
  async waitForIdle(): Promise<void> {
    return this.workerPool.waitForIdle();
  }

  /**
   * Clear all queued operations
   */
  clearQueue(): void {
    this.workerPool.clearQueue();
  }

  /**
   * Resize worker pool
   */
  resizeWorkerPool(size: number): void {
    this.workerPool.resize(size);
  }
}

// Export singleton instance
export const cryptoWorkerService = new CryptoWorkerService();
