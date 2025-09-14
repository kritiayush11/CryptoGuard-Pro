/**
 * Crypto service for CryptoGuard Pro
 * Handles encryption, decryption, and key generation operations
 */

import { apiClient } from '../api/client';
import {
  Algorithm,
  EncryptionRequest,
  EncryptionResult,
  DecryptionRequest,
  KeyGenerationRequest,
  KeyPair,
} from '../types/api';

export class CryptoService {
  /**
   * Get available cryptographic algorithms
   */
  async getAlgorithms(): Promise<Algorithm[]> {
    return apiClient.get<Algorithm[]>('/algorithms');
  }

  /**
   * Encrypt data using symmetric or asymmetric encryption
   */
  async encrypt(request: EncryptionRequest): Promise<EncryptionResult> {
    return apiClient.post<EncryptionResult>('/crypto/encrypt', request);
  }

  /**
   * Decrypt data using symmetric or asymmetric decryption
   */
  async decrypt(request: DecryptionRequest): Promise<{ decrypted_data: string }> {
    return apiClient.post<{ decrypted_data: string }>('/crypto/decrypt', request);
  }

  /**
   * Generate cryptographic key pair
   */
  async generateKey(request: KeyGenerationRequest): Promise<KeyPair> {
    return apiClient.post<KeyPair>('/crypto/keygen', request);
  }

  /**
   * Encrypt text with automatic key generation
   */
  async encryptText(
    text: string,
    algorithm: string,
    keySize: number = 256
  ): Promise<{ result: EncryptionResult; key: string }> {
    // First generate a key
    const keyPair = await this.generateKey({
      algorithm,
      key_size: keySize,
    });

    // Use the generated key for encryption
    const key = keyPair.private_key || keyPair.public_key;
    const encryptionRequest: EncryptionRequest = {
      data: btoa(text), // Base64 encode the text
      algorithm,
      key,
    };

    const result = await this.encrypt(encryptionRequest);

    return { result, key };
  }

  /**
   * Decrypt text with provided key
   */
  async decryptText(
    encryptedData: string,
    algorithm: string,
    key: string,
    nonce: string,
    tag?: string
  ): Promise<string> {
    const decryptionRequest: DecryptionRequest = {
      encrypted_data: encryptedData,
      algorithm,
      key,
      nonce,
      tag,
    };

    const result = await this.decrypt(decryptionRequest);

    // Base64 decode the result
    return atob(result.decrypted_data);
  }

  /**
   * Get algorithm by ID
   */
  async getAlgorithm(algorithmId: string): Promise<Algorithm | null> {
    const algorithms = await this.getAlgorithms();
    return algorithms.find((alg) => alg.id === algorithmId) || null;
  }

  /**
   * Get algorithms by type
   */
  async getAlgorithmsByType(type: string): Promise<Algorithm[]> {
    const algorithms = await this.getAlgorithms();
    return algorithms.filter((alg) => alg.type === type);
  }

  /**
   * Validate algorithm and key size combination
   */
  async validateAlgorithmKeySize(algorithm: string, keySize: number): Promise<boolean> {
    const alg = await this.getAlgorithm(algorithm);
    return alg ? alg.key_sizes.includes(keySize) : false;
  }

  /**
   * Get recommended key size for algorithm
   */
  async getRecommendedKeySize(algorithm: string): Promise<number | null> {
    const alg = await this.getAlgorithm(algorithm);
    if (!alg || alg.key_sizes.length === 0) return null;

    // Return the largest key size as recommended
    return Math.max(...alg.key_sizes);
  }

  /**
   * Check if algorithm is deprecated
   */
  async isAlgorithmDeprecated(algorithm: string): Promise<boolean> {
    const alg = await this.getAlgorithm(algorithm);
    return alg?.deprecated || false;
  }
}

export const cryptoService = new CryptoService();
