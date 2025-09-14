/**
 * Hash service for CryptoGuard Pro
 * Handles cryptographic hashing operations
 */

import { apiClient } from '../api/client';
import { HashRequest, HashResult, Algorithm } from '../types/api';

export class HashService {
  /**
   * Generate hash of data
   */
  async hash(request: HashRequest): Promise<HashResult> {
    return apiClient.post<HashResult>('/hash/hash', request);
  }

  /**
   * Hash text data
   */
  async hashText(text: string, algorithm: string, salt?: string): Promise<HashResult> {
    const request: HashRequest = {
      data: btoa(text), // Base64 encode the text
      algorithm,
      salt,
    };

    return this.hash(request);
  }

  /**
   * Hash file data
   */
  async hashFile(file: File, algorithm: string): Promise<HashResult> {
    // For large files (>10MB), use streaming hash
    if (file.size > 10 * 1024 * 1024) {
      return this.hashFileStreaming(file, algorithm);
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async () => {
        try {
          const arrayBuffer = reader.result as ArrayBuffer;
          const uint8Array = new Uint8Array(arrayBuffer);
          const base64Data = btoa(String.fromCharCode(...uint8Array));

          const request: HashRequest = {
            data: base64Data,
            algorithm,
          };

          const result = await this.hash(request);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Hash large files using streaming with progress updates
   */
  async hashFileStreaming(
    file: File,
    algorithm: string,
    onProgress?: (progress: number) => void
  ): Promise<HashResult> {
    const chunkSize = 1024 * 1024; // 1MB chunks
    const totalChunks = Math.ceil(file.size / chunkSize);
    let processedChunks = 0;

    // For now, we'll simulate streaming by reading in chunks
    // In a real implementation, this would use the backend streaming API
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      let offset = 0;
      const chunks: Uint8Array[] = [];

      const readNextChunk = () => {
        if (offset >= file.size) {
          // All chunks read, now hash the complete data
          const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
          const combined = new Uint8Array(totalLength);
          let position = 0;

          for (const chunk of chunks) {
            combined.set(chunk, position);
            position += chunk.length;
          }

          const base64Data = btoa(String.fromCharCode(...combined));

          this.hash({
            data: base64Data,
            algorithm,
          })
            .then(resolve)
            .catch(reject);

          return;
        }

        const slice = file.slice(offset, offset + chunkSize);
        reader.readAsArrayBuffer(slice);
      };

      reader.onload = () => {
        const arrayBuffer = reader.result as ArrayBuffer;
        const uint8Array = new Uint8Array(arrayBuffer);
        chunks.push(uint8Array);

        processedChunks++;
        const progress = (processedChunks / totalChunks) * 100;

        if (onProgress) {
          onProgress(progress);
        }

        offset += chunkSize;
        readNextChunk();
      };

      reader.onerror = () => reject(new Error('Failed to read file chunk'));

      readNextChunk();
    });
  }

  /**
   * Compare two hashes
   */
  compareHashes(hash1: string, hash2: string): boolean {
    return hash1.toLowerCase() === hash2.toLowerCase();
  }

  /**
   * Verify data against hash
   */
  async verifyHash(
    data: string,
    expectedHash: string,
    algorithm: string,
    salt?: string
  ): Promise<boolean> {
    const result = await this.hashText(data, algorithm, salt);
    return this.compareHashes(result.hash, expectedHash);
  }

  /**
   * Generate salt for hashing
   */
  generateSalt(length: number = 16): string {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array));
  }

  /**
   * Get available hash algorithms
   */
  async getHashAlgorithms(): Promise<Algorithm[]> {
    const algorithms = await apiClient.get<Algorithm[]>('/algorithms');
    return algorithms.filter((alg) => alg.type === 'hash');
  }

  /**
   * Check if algorithm is secure for current use
   */
  async isAlgorithmSecure(algorithm: string): Promise<boolean> {
    const algorithms = await this.getHashAlgorithms();
    const alg = algorithms.find((a) => a.id === algorithm);

    if (!alg) return false;

    // Consider deprecated algorithms as insecure
    if (alg.deprecated) return false;

    // Consider low security level algorithms as insecure
    return alg.security_level !== 'low';
  }

  /**
   * Get security warning for algorithm
   */
  async getSecurityWarning(algorithm: string): Promise<string | null> {
    const algorithms = await this.getHashAlgorithms();
    const alg = algorithms.find((a) => a.id === algorithm);

    if (!alg) return 'Unknown algorithm';

    if (alg.deprecated) {
      return `${alg.name} is deprecated and should not be used for security-critical applications.`;
    }

    if (alg.security_level === 'low') {
      return `${alg.name} has known security vulnerabilities and should only be used for non-security purposes.`;
    }

    if (alg.security_level === 'medium') {
      return `${alg.name} has moderate security and may not be suitable for high-security applications.`;
    }

    return null;
  }

  /**
   * Get recommended hash algorithm
   */
  async getRecommendedAlgorithm(): Promise<string> {
    const algorithms = await this.getHashAlgorithms();

    // Prefer SHA-256 as it's widely supported and secure
    const sha256 = algorithms.find((alg) => alg.id === 'sha256');
    if (sha256 && !sha256.deprecated) return 'sha256';

    // Fall back to any high-security, non-deprecated algorithm
    const secure = algorithms.find((alg) => alg.security_level === 'high' && !alg.deprecated);

    return secure?.id || 'sha256';
  }

  /**
   * Calculate file checksum
   */
  async calculateChecksum(file: File): Promise<string> {
    const algorithm = await this.getRecommendedAlgorithm();
    const result = await this.hashFile(file, algorithm);
    return result.hash;
  }

  /**
   * Verify file integrity
   */
  async verifyFileIntegrity(
    file: File,
    expectedChecksum: string,
    algorithm?: string
  ): Promise<boolean> {
    const hashAlgorithm = algorithm || (await this.getRecommendedAlgorithm());
    const result = await this.hashFile(file, hashAlgorithm);
    return this.compareHashes(result.hash, expectedChecksum);
  }

  /**
   * Hash multiple files in batch
   */
  async hashFilesBatch(
    files: File[],
    algorithm: string,
    onProgress?: (fileIndex: number, progress: number) => void
  ): Promise<HashResult[]> {
    const results: HashResult[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      try {
        const result = await this.hashFile(file, algorithm);
        results.push(result);

        if (onProgress) {
          onProgress(i, 100);
        }
      } catch (error) {
        // Create error result
        const errorResult: HashResult = {
          hash: '',
          algorithm,
          timestamp: new Date().toISOString(),
        };
        results.push(errorResult);

        if (onProgress) {
          onProgress(i, 0);
        }
      }
    }

    return results;
  }

  /**
   * Get hash algorithm performance metrics
   */
  async getAlgorithmPerformance(
    algorithm: string,
    dataSize: number = 1024 * 1024
  ): Promise<{
    algorithm: string;
    dataSize: number;
    duration: number;
    throughput: number;
  }> {
    const testData = 'A'.repeat(dataSize);

    const startTime = performance.now();
    await this.hashText(testData, algorithm);
    const endTime = performance.now();

    const duration = endTime - startTime;
    const throughput = dataSize / (duration / 1000); // bytes per second

    return {
      algorithm,
      dataSize,
      duration,
      throughput,
    };
  }

  /**
   * Compare performance of multiple algorithms
   */
  async compareAlgorithmPerformance(
    algorithms: string[],
    dataSize: number = 1024 * 1024
  ): Promise<
    Array<{
      algorithm: string;
      dataSize: number;
      duration: number;
      throughput: number;
    }>
  > {
    const results = [];

    for (const algorithm of algorithms) {
      try {
        const performance = await this.getAlgorithmPerformance(algorithm, dataSize);
        results.push(performance);
      } catch (error) {
        console.error(`Performance test failed for ${algorithm}:`, error);
      }
    }

    return results.sort((a, b) => b.throughput - a.throughput);
  }

  /**
   * Validate hash format for given algorithm
   */
  validateHashFormat(hash: string, algorithm: string): boolean {
    const hashLengths: Record<string, number> = {
      md5: 32,
      sha1: 40,
      sha256: 64,
      sha512: 128,
      blake2b: 128,
      blake2s: 64,
    };

    const expectedLength = hashLengths[algorithm.toLowerCase()];
    if (!expectedLength) {
      return false; // Unknown algorithm
    }

    // Check if hash is hexadecimal and has correct length
    const hexRegex = /^[a-fA-F0-9]+$/;
    return hexRegex.test(hash) && hash.length === expectedLength;
  }

  /**
   * Generate multiple hashes for the same data (useful for verification)
   */
  async generateMultipleHashes(
    data: string,
    algorithms: string[]
  ): Promise<Record<string, HashResult>> {
    const results: Record<string, HashResult> = {};

    for (const algorithm of algorithms) {
      try {
        const result = await this.hashText(data, algorithm);
        results[algorithm] = result;
      } catch (error) {
        console.error(`Failed to hash with ${algorithm}:`, error);
      }
    }

    return results;
  }
}

export const hashService = new HashService();
