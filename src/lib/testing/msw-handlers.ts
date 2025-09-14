/**
 * MSW (Mock Service Worker) handlers for API testing
 */

import { http, HttpResponse } from 'msw';
import { Algorithm, AlgorithmType, SecurityLevel, EncryptionResult, KeyPair } from '../types/api';

// Mock data
const mockAlgorithms: Algorithm[] = [
  {
    id: 'AES-GCM',
    name: 'AES-GCM',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [128, 192, 256],
    description: 'Advanced Encryption Standard with Galois/Counter Mode',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'AES-EAX',
    name: 'AES-EAX',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [128, 256],
    description: 'Advanced Encryption Standard with EAX mode',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'ChaCha20-Poly1305',
    name: 'ChaCha20-Poly1305',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [256],
    description: 'ChaCha20 stream cipher with Poly1305 authenticator',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'RSA',
    name: 'RSA',
    type: AlgorithmType.ASYMMETRIC,
    key_sizes: [1024, 2048, 4096],
    description: 'RSA public-key cryptosystem',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'ECC',
    name: 'ECC',
    type: AlgorithmType.ASYMMETRIC,
    key_sizes: [256, 384, 521],
    description: 'Elliptic Curve Cryptography',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'SHA-256',
    name: 'SHA-256',
    type: AlgorithmType.HASH,
    key_sizes: [],
    description: 'SHA-256 cryptographic hash function',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'MD5',
    name: 'MD5',
    type: AlgorithmType.HASH,
    key_sizes: [],
    description: 'MD5 hash function (deprecated)',
    security_level: SecurityLevel.LOW,
    deprecated: true,
  },
];

export const handlers = [
  // Get algorithms
  http.get('http://localhost:8000/api/algorithms', () => {
    return HttpResponse.json(mockAlgorithms);
  }),

  // Encrypt data
  http.post('http://localhost:8000/api/crypto/encrypt', async ({ request }) => {
    const body = (await request.json()) as any;

    // Simulate encryption processing time
    await new Promise((resolve) => setTimeout(resolve, 100));

    const mockResult: EncryptionResult = {
      encrypted_data: btoa(`encrypted_${body.data}_${Date.now()}`),
      nonce: btoa(`nonce_${Date.now()}`),
      tag: btoa(`tag_${Date.now()}`),
      algorithm: body.algorithm,
      key_id: `key_${Date.now()}`,
      timestamp: new Date().toISOString(),
    };

    return HttpResponse.json(mockResult);
  }),

  // Decrypt data
  http.post('http://localhost:8000/api/crypto/decrypt', async ({ request }) => {
    const body = (await request.json()) as any;

    // Simulate decryption processing time
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Extract original data from mock encrypted data
    const encryptedData = atob(body.encrypted_data);
    const originalData = encryptedData.replace(/^encrypted_/, '').replace(/_\d+$/, '');

    return HttpResponse.json({
      decrypted_data: originalData,
    });
  }),

  // Generate key
  http.post('http://localhost:8000/api/crypto/keygen', async ({ request }) => {
    const body = (await request.json()) as any;

    // Simulate key generation processing time
    await new Promise((resolve) => setTimeout(resolve, 150));

    const keyId = `key_${Date.now()}`;
    const mockKeyPair: KeyPair = {
      public_key: btoa(`public_key_${body.algorithm}_${body.key_size}_${keyId}`),
      private_key: btoa(`private_key_${body.algorithm}_${body.key_size}_${keyId}`),
      algorithm: body.algorithm,
      key_size: body.key_size,
      key_id: keyId,
      created_at: new Date().toISOString(),
    };

    return HttpResponse.json(mockKeyPair);
  }),

  // Hash data
  http.post('http://localhost:8000/api/hash/hash', async ({ request }) => {
    const body = (await request.json()) as any;

    // Simulate hashing processing time
    await new Promise((resolve) => setTimeout(resolve, 50));

    return HttpResponse.json({
      hash: btoa(`hash_${body.algorithm}_${body.data}_${Date.now()}`),
      algorithm: body.algorithm,
      timestamp: new Date().toISOString(),
    });
  }),

  // File upload
  http.post('http://localhost:8000/api/files/upload', async ({ request }) => {
    // Simulate file processing time
    await new Promise((resolve) => setTimeout(resolve, 200));

    return HttpResponse.json({
      job_id: `job_${Date.now()}`,
      status: 'processing',
      message: 'File uploaded successfully',
    });
  }),

  // File download
  http.get('http://localhost:8000/api/files/download/:jobId', ({ params }) => {
    const mockFileContent = new Blob(['mock file content'], { type: 'application/octet-stream' });
    return HttpResponse.arrayBuffer(mockFileContent.arrayBuffer());
  }),

  // Network stats
  http.get('http://localhost:8000/api/network/stats', () => {
    return HttpResponse.json({
      bytes_received: Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 1000000),
      bytes_sent: Math.floor(Math.random() * 1000000),
      packets_received: Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 10000),
      packets_sent: Math.floor(Math.random() * 10000),
      active_connections: Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 100),
      timestamp: new Date().toISOString(),
    });
  }),

  // Performance metrics
  http.get('http://localhost:8000/api/performance', () => {
    return HttpResponse.json({
      cpu_usage: Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 100,
      memory_usage: Math.random() * 100,
      disk_usage: Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 100,
      network_latency: Math.random() * 100,
      timestamp: new Date().toISOString(),
    });
  }),

  // Error simulation for testing error handling
  http.post('http://localhost:8000/api/test/error', () => {
    return HttpResponse.json(
      {
        error: {
          code: 'TEST_ERROR',
          message: 'This is a test error',
          status_code: 400,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 400 }
    );
  }),

  // Rate limit simulation
  http.post('http://localhost:8000/api/test/rate-limit', () => {
    return HttpResponse.json(
      {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests',
          status_code: 429,
          timestamp: new Date().toISOString(),
        },
      },
      { status: 429 }
    );
  }),
];
