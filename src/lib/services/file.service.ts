/**
 * File service for CryptoGuard Pro
 * Handles file upload, processing, and download operations with streaming support
 */

import { apiClient } from '../api/client';
import { wsClient } from '../api/websocket';
import {
  FileOperation,
  FileUploadRequest,
  FileUploadResponse,
  FileProcessingJob,
  ProcessingStatus,
  ProgressUpdate,
  WebSocketMessage,
} from '../types/api';
import {
  createEncryptionStream,
  createDecryptionStream,
  createFileStream,
  streamToBlob,
  StreamPerformanceMonitor,
  StreamingOptions,
  EncryptionStreamOptions,
} from '../utils/streaming';

export interface FileProcessingOptions {
  operation: FileOperation;
  algorithm: string;
  keySize?: number;
  password?: string;
  outputFormat?: string;
}

export class FileService {
  private activeJobs: Map<string, FileProcessingJob> = new Map();
  private progressCallbacks: Map<string, (progress: ProgressUpdate) => void> = new Map();
  private performanceMonitors: Map<string, StreamPerformanceMonitor> = new Map();

  constructor() {
    // Listen for WebSocket messages
    wsClient.onMessage(this.handleWebSocketMessage.bind(this));
  }

  /**
   * Upload and process a file
   */
  async uploadFile(
    file: File,
    options: FileProcessingOptions,
    onProgress?: (progress: ProgressUpdate) => void
  ): Promise<FileUploadResponse> {
    const formData: Record<string, string> = {
      operation: options.operation,
      algorithm: options.algorithm,
      output_format: options.outputFormat || 'binary',
    };

    if (options.keySize) {
      formData.key_size = options.keySize.toString();
    }

    if (options.password) {
      formData.password = options.password;
    }

    const response = await apiClient.uploadFile<FileUploadResponse>(
      '/files/upload',
      file,
      formData
    );

    // Store progress callback if provided
    if (onProgress) {
      this.progressCallbacks.set(response.job_id, onProgress);
    }

    // Subscribe to job updates via WebSocket
    if (wsClient.isConnected()) {
      wsClient.subscribeToJob(response.job_id);
    } else {
      // Connect to WebSocket if not already connected
      wsClient.connect();
      wsClient.onStateChange((state) => {
        if (state === 'connected') {
          wsClient.subscribeToJob(response.job_id);
        }
      });
    }

    return response;
  }

  /**
   * Process multiple files in batch
   */
  async uploadBatchFiles(
    files: File[],
    options: FileProcessingOptions,
    onProgress?: (jobId: string, progress: ProgressUpdate) => void
  ): Promise<FileUploadResponse[]> {
    const uploadPromises = files.map((file) =>
      this.uploadFile(
        file,
        options,
        onProgress ? (progress) => onProgress(progress.job_id, progress) : undefined
      )
    );

    return Promise.all(uploadPromises);
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<FileProcessingJob> {
    return apiClient.get<FileProcessingJob>(`/files/job/${jobId}`);
  }

  /**
   * Cancel a processing job
   */
  async cancelJob(jobId: string): Promise<void> {
    await apiClient.delete(`/files/job/${jobId}`);

    // Clean up local state
    this.activeJobs.delete(jobId);
    this.progressCallbacks.delete(jobId);

    // Unsubscribe from WebSocket updates
    if (wsClient.isConnected()) {
      wsClient.unsubscribeFromJob(jobId);
    }
  }

  /**
   * Download processed file
   */
  async downloadFile(jobId: string, filename?: string): Promise<Blob> {
    const blob = await apiClient.downloadFile(`/files/download/${jobId}`);

    // If filename is provided, create a download link
    if (filename) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    return blob;
  }

  /**
   * Get all active jobs
   */
  getActiveJobs(): FileProcessingJob[] {
    return Array.from(this.activeJobs.values());
  }

  /**
   * Get job by ID
   */
  getJob(jobId: string): FileProcessingJob | undefined {
    return this.activeJobs.get(jobId);
  }

  /**
   * Clear completed jobs
   */
  clearCompletedJobs(): void {
    for (const [jobId, job] of this.activeJobs.entries()) {
      if (job.status === ProcessingStatus.COMPLETED || job.status === ProcessingStatus.FAILED) {
        this.activeJobs.delete(jobId);
        this.progressCallbacks.delete(jobId);

        if (wsClient.isConnected()) {
          wsClient.unsubscribeFromJob(jobId);
        }
      }
    }
  }

  /**
   * Validate file for processing
   */
  validateFile(file: File, operation: FileOperation): { valid: boolean; error?: string } {
    // Check file size (max 100MB)
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      return { valid: false, error: 'File size exceeds 100MB limit' };
    }

    // Check if file is empty
    if (file.size === 0) {
      return { valid: false, error: 'File is empty' };
    }

    // Additional validation based on operation
    if (operation === FileOperation.HASH) {
      // Hash operation can handle any file type
      return { valid: true };
    }

    // For encryption/decryption, check for potentially problematic file types
    const dangerousExtensions = ['.exe', '.bat', '.cmd', '.scr', '.com'];
    const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));

    if (dangerousExtensions.includes(extension)) {
      return {
        valid: false,
        error: 'Executable files are not allowed for security reasons',
      };
    }

    return { valid: true };
  }

  /**
   * Get supported algorithms for operation
   */
  getSupportedAlgorithms(operation: FileOperation): string[] {
    switch (operation) {
      case FileOperation.ENCRYPT:
      case FileOperation.DECRYPT:
        return ['aes-gcm', 'aes-eax', 'chacha20-poly1305', 'rsa', 'ecc'];
      case FileOperation.HASH:
        return ['sha256', 'sha512', 'blake2b', 'md5'];
      default:
        return [];
    }
  }

  /**
   * Estimate processing time
   */
  estimateProcessingTime(file: File, operation: FileOperation, algorithm: string): number {
    // Base time per MB in seconds
    const baseTimePerMB: Record<string, number> = {
      'aes-gcm': 0.1,
      'aes-eax': 0.12,
      'chacha20-poly1305': 0.08,
      rsa: 2.0, // Much slower for large files
      ecc: 1.5,
      sha256: 0.05,
      sha512: 0.06,
      blake2b: 0.04,
      md5: 0.03,
    };

    const fileSizeMB = file.size / (1024 * 1024);
    const timePerMB = baseTimePerMB[algorithm] || 0.1;

    // Add base overhead
    const baseOverhead = 2; // seconds

    return Math.ceil(fileSizeMB * timePerMB + baseOverhead);
  }

  /**
   * Handle WebSocket messages for file processing updates
   */
  private handleWebSocketMessage(message: WebSocketMessage): void {
    if (message.type === 'progress_update') {
      const progressUpdate = message.data as ProgressUpdate;
      const callback = this.progressCallbacks.get(progressUpdate.job_id);

      if (callback) {
        callback(progressUpdate);
      }

      // Update local job state
      const job = this.activeJobs.get(progressUpdate.job_id);
      if (job) {
        job.status = progressUpdate.status;
        job.progress = progressUpdate.progress;
        this.activeJobs.set(progressUpdate.job_id, job);
      }
    } else if (message.type === 'job_completed') {
      const jobData = message.data as FileProcessingJob;
      this.activeJobs.set(jobData.job_id, jobData);

      // Notify progress callback of completion
      const callback = this.progressCallbacks.get(jobData.job_id);
      if (callback) {
        callback({
          job_id: jobData.job_id,
          status: jobData.status,
          progress: jobData.progress,
        });
      }
    } else if (message.type === 'job_failed') {
      const jobData = message.data as FileProcessingJob;
      this.activeJobs.set(jobData.job_id, jobData);

      // Notify progress callback of failure
      const callback = this.progressCallbacks.get(jobData.job_id);
      if (callback) {
        callback({
          job_id: jobData.job_id,
          status: ProcessingStatus.FAILED,
          progress: jobData.progress,
        });
      }
    }
  }

  /**
   * Process file using streaming encryption
   */
  async processFileStream(
    file: File,
    options: FileProcessingOptions & { key?: CryptoKey },
    onProgress?: (progress: number) => void
  ): Promise<Blob> {
    const monitor = new StreamPerformanceMonitor();
    monitor.start();

    try {
      let resultStream: ReadableStream<Uint8Array>;

      if (options.operation === FileOperation.ENCRYPT && options.key) {
        const encryptionOptions: EncryptionStreamOptions = {
          algorithm: options.algorithm,
          key: options.key,
          onProgress,
          onChunk: (chunk) => monitor.recordChunk(chunk.byteLength),
        };

        resultStream = createEncryptionStream(file, encryptionOptions);
      } else if (options.operation === FileOperation.DECRYPT && options.key) {
        const fileStream = createFileStream(file, { onProgress });
        const decryptionOptions: EncryptionStreamOptions = {
          algorithm: options.algorithm,
          key: options.key,
          onProgress,
          onChunk: (chunk) => monitor.recordChunk(chunk.byteLength),
        };

        resultStream = createDecryptionStream(fileStream, decryptionOptions);
      } else {
        // For hash operations or when no key is provided, use regular file stream
        resultStream = createFileStream(file, {
          onProgress,
          onChunk: (chunk) => monitor.recordChunk(chunk.byteLength),
        });
      }

      const result = await streamToBlob(resultStream, onProgress);

      // Log performance metrics
      const metrics = monitor.getMetrics();
      process.env.NODE_ENV === "development" && console.log('Stream processing metrics:', metrics);

      return result;
    } catch (error) {
      console.error('Stream processing failed:', error);
      throw error;
    }
  }

  /**
   * Process multiple files using streaming with concurrent processing
   */
  async processFilesStreamBatch(
    files: File[],
    options: FileProcessingOptions & { key?: CryptoKey },
    onProgress?: (fileIndex: number, progress: number) => void,
    maxConcurrency: number = 3
  ): Promise<Blob[]> {
    const results: Blob[] = [];
    const processing: Promise<void>[] = [];

    for (let i = 0; i < files.length; i += maxConcurrency) {
      const batch = files.slice(i, i + maxConcurrency);

      const batchPromises = batch.map(async (file, batchIndex) => {
        const fileIndex = i + batchIndex;
        const result = await this.processFileStream(file, options, (progress) =>
          onProgress?.(fileIndex, progress)
        );
        results[fileIndex] = result;
      });

      await Promise.all(batchPromises);
    }

    return results;
  }

  /**
   * Get streaming performance metrics for a job
   */
  getPerformanceMetrics(jobId: string) {
    const monitor = this.performanceMonitors.get(jobId);
    return monitor?.getMetrics();
  }

  /**
   * Create a download stream for large files
   */
  async createDownloadStream(
    jobId: string,
    onProgress?: (progress: number) => void
  ): Promise<ReadableStream<Uint8Array>> {
    const response = await fetch(`/api/files/stream/${jobId}`);

    if (!response.ok) {
      throw new Error(`Download failed: ${response.statusText}`);
    }

    const contentLength = response.headers.get('content-length');
    const totalSize = contentLength ? parseInt(contentLength, 10) : 0;
    let downloadedSize = 0;

    return new ReadableStream({
      start(controller) {
        const reader = response.body?.getReader();

        if (!reader) {
          controller.error(new Error('No response body'));
          return;
        }

        function pump(): Promise<void> {
          return reader.read().then(({ done, value }) => {
            if (done) {
              controller.close();
              return;
            }

            downloadedSize += value.byteLength;
            if (totalSize > 0) {
              const progress = (downloadedSize / totalSize) * 100;
              onProgress?.(progress);
            }

            controller.enqueue(value);
            return pump();
          });
        }

        return pump();
      },
    });
  }

  /**
   * Estimate processing time with streaming considerations
   */
  estimateStreamingTime(
    file: File,
    operation: FileOperation,
    algorithm: string
  ): {
    estimatedTime: number;
    memoryUsage: number;
    recommendedChunkSize: number;
  } {
    const fileSizeMB = file.size / (1024 * 1024);

    // Streaming processing times (generally faster due to parallelization)
    const streamingTimePerMB: Record<string, number> = {
      'aes-gcm': 0.08,
      'aes-eax': 0.1,
      'chacha20-poly1305': 0.06,
      rsa: 1.8,
      ecc: 1.3,
      sha256: 0.04,
      sha512: 0.05,
      blake2b: 0.03,
      md5: 0.025,
    };

    const timePerMB = streamingTimePerMB[algorithm] || 0.08;
    const estimatedTime = Math.ceil(fileSizeMB * timePerMB + 1); // 1 second overhead

    // Memory usage is much lower with streaming (only chunk size + overhead)
    const recommendedChunkSize = Math.min(64 * 1024, Math.max(8 * 1024, file.size / 100));
    const memoryUsage = recommendedChunkSize * 3; // 3x chunk size for buffers

    return {
      estimatedTime,
      memoryUsage,
      recommendedChunkSize,
    };
  }

  /**
   * Check if streaming is recommended for a file
   */
  shouldUseStreaming(file: File): boolean {
    const STREAMING_THRESHOLD = 10 * 1024 * 1024; // 10MB
    return file.size > STREAMING_THRESHOLD;
  }

  /**
   * Clean up resources
   */
  cleanup(): void {
    this.activeJobs.clear();
    this.progressCallbacks.clear();
    this.performanceMonitors.clear();
  }
}

export const fileService = new FileService();
