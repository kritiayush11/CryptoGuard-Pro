/**
 * Streaming utilities for large file processing and progressive loading
 */

export interface StreamingOptions {
  chunkSize?: number;
  onProgress?: (progress: number) => void;
  onChunk?: (chunk: Uint8Array, index: number) => void;
}

export interface EncryptionStreamOptions extends StreamingOptions {
  algorithm: string;
  key: CryptoKey;
  iv?: Uint8Array;
}

/**
 * Create a readable stream for file encryption with progress tracking
 */
export function createEncryptionStream(
  file: File,
  options: EncryptionStreamOptions
): ReadableStream<Uint8Array> {
  const { chunkSize = 64 * 1024, onProgress, onChunk, algorithm, key, iv } = options;
  let bytesProcessed = 0;
  let chunkIndex = 0;

  return new ReadableStream({
    async start(controller) {
      try {
        const reader = file.stream().getReader();
        const encoder = new TextEncoder();

        // Initialize encryption context based on algorithm
        const cipher = crypto.subtle;
        let encryptionParams: AesGcmParams | AesCbcParams;

        if (algorithm === 'AES-GCM') {
          encryptionParams = {
            name: 'AES-GCM',
            iv: iv || crypto.getRandomValues(new Uint8Array(12)),
          } as AesGcmParams;
        } else if (algorithm === 'AES-CBC') {
          encryptionParams = {
            name: 'AES-CBC',
            iv: iv || crypto.getRandomValues(new Uint8Array(16)),
          } as AesCbcParams;
        } else {
          throw new Error(`Unsupported algorithm: ${algorithm}`);
        }

        // Send IV as first chunk
        controller.enqueue(encryptionParams.iv);

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            controller.close();
            break;
          }

          // Encrypt chunk
          const encryptedChunk = await cipher.encrypt(encryptionParams, key, value);

          const encryptedArray = new Uint8Array(encryptedChunk);

          // Update progress
          bytesProcessed += value.byteLength;
          const progress = (bytesProcessed / file.size) * 100;

          onProgress?.(progress);
          onChunk?.(encryptedArray, chunkIndex++);

          controller.enqueue(encryptedArray);
        }
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

/**
 * Create a readable stream for file decryption with progress tracking
 */
export function createDecryptionStream(
  encryptedStream: ReadableStream<Uint8Array>,
  options: EncryptionStreamOptions
): ReadableStream<Uint8Array> {
  const { onProgress, onChunk, algorithm, key } = options;
  let bytesProcessed = 0;
  let chunkIndex = 0;
  let iv: Uint8Array | null = null;
  const totalSize = 0;

  return new ReadableStream({
    async start(controller) {
      try {
        const reader = encryptedStream.getReader();

        // Initialize decryption context
        const cipher = crypto.subtle;
        let decryptionParams: AesGcmParams | AesCbcParams;

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            controller.close();
            break;
          }

          // First chunk contains IV
          if (iv === null) {
            if (algorithm === 'AES-GCM') {
              iv = value.slice(0, 12);
              decryptionParams = { name: 'AES-GCM', iv } as AesGcmParams;
            } else if (algorithm === 'AES-CBC') {
              iv = value.slice(0, 16);
              decryptionParams = { name: 'AES-CBC', iv } as AesCbcParams;
            }

            // Process remaining data if any
            if (value.length > iv.length) {
              const remainingData = value.slice(iv.length);
              const decryptedChunk = await cipher.decrypt(decryptionParams, key, remainingData);

              const decryptedArray = new Uint8Array(decryptedChunk);
              bytesProcessed += decryptedArray.byteLength;

              onChunk?.(decryptedArray, chunkIndex++);
              controller.enqueue(decryptedArray);
            }
            continue;
          }

          // Decrypt chunk
          const decryptedChunk = await cipher.decrypt(decryptionParams!, key, value);

          const decryptedArray = new Uint8Array(decryptedChunk);

          // Update progress
          bytesProcessed += decryptedArray.byteLength;
          const progress = totalSize > 0 ? (bytesProcessed / totalSize) * 100 : 0;

          onProgress?.(progress);
          onChunk?.(decryptedArray, chunkIndex++);

          controller.enqueue(decryptedArray);
        }
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

/**
 * Stream file to blob with progress tracking
 */
export async function streamToBlob(
  stream: ReadableStream<Uint8Array>,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  let totalSize = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      chunks.push(value);
      totalSize += value.byteLength;

      // Progress is approximate since we don't know total size upfront
      onProgress?.(chunks.length * 10); // Rough progress indicator
    }

    return new Blob(chunks);
  } finally {
    reader.releaseLock();
  }
}

/**
 * Create a transform stream for processing data chunks
 */
export function createTransformStream<T, U>(
  transformer: (chunk: T) => Promise<U> | U,
  options: StreamingOptions = {}
): TransformStream<T, U> {
  const { onProgress, onChunk } = options;
  let chunkIndex = 0;

  return new TransformStream({
    async transform(chunk, controller) {
      try {
        const transformed = await transformer(chunk);

        if (onChunk && chunk instanceof Uint8Array) {
          onChunk(chunk, chunkIndex++);
        }

        onProgress?.(chunkIndex * 10); // Approximate progress
        controller.enqueue(transformed);
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

/**
 * Utility to measure stream processing performance
 */
export class StreamPerformanceMonitor {
  private startTime: number = 0;
  private bytesProcessed: number = 0;
  private chunkCount: number = 0;

  start(): void {
    this.startTime = performance.now();
    this.bytesProcessed = 0;
    this.chunkCount = 0;
  }

  recordChunk(size: number): void {
    this.bytesProcessed += size;
    this.chunkCount++;
  }

  getMetrics(): {
    duration: number;
    bytesProcessed: number;
    chunkCount: number;
    throughput: number; // bytes per second
    avgChunkSize: number;
  } {
    const duration = performance.now() - this.startTime;
    const throughput = this.bytesProcessed / (duration / 1000);
    const avgChunkSize = this.chunkCount > 0 ? this.bytesProcessed / this.chunkCount : 0;

    return {
      duration,
      bytesProcessed: this.bytesProcessed,
      chunkCount: this.chunkCount,
      throughput,
      avgChunkSize,
    };
  }
}

/**
 * Create a readable stream from a file with chunked reading
 */
export function createFileStream(
  file: File,
  options: StreamingOptions = {}
): ReadableStream<Uint8Array> {
  const { chunkSize = 64 * 1024, onProgress, onChunk } = options;
  let bytesRead = 0;
  let chunkIndex = 0;

  return new ReadableStream({
    async start(controller) {
      try {
        const reader = file.stream().getReader();

        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            controller.close();
            break;
          }

          bytesRead += value.byteLength;
          const progress = (bytesRead / file.size) * 100;

          onProgress?.(progress);
          onChunk?.(value, chunkIndex++);

          controller.enqueue(value);
        }
      } catch (error) {
        controller.error(error);
      }
    },
  });
}
