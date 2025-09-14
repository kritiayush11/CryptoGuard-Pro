/**
 * Crypto Web Worker for CPU-intensive cryptographic operations
 * Handles encryption, decryption, and hashing operations in a separate thread
 */

// Import crypto libraries for client-side operations
// Note: In a real implementation, you might want to use a crypto library like crypto-js
// For now, we'll use the Web Crypto API where possible

class CryptoWorker {
  constructor() {
    this.operations = new Map();
    this.setupMessageHandler();
  }

  setupMessageHandler() {
    self.onmessage = async (event) => {
      const { id, type, data } = event.data;

      try {
        let result;
        switch (type) {
          case 'encrypt':
            result = await this.encrypt(data);
            break;
          case 'decrypt':
            result = await this.decrypt(data);
            break;
          case 'hash':
            result = await this.hash(data);
            break;
          case 'generateKey':
            result = await this.generateKey(data);
            break;
          case 'hashFile':
            result = await this.hashFile(data);
            break;
          case 'encryptFile':
            result = await this.encryptFile(data);
            break;
          case 'decryptFile':
            result = await this.decryptFile(data);
            break;
          default:
            throw new Error(`Unknown operation type: ${type}`);
        }

        this.postMessage({
          id,
          type: 'success',
          result,
        });
      } catch (error) {
        this.postMessage({
          id,
          type: 'error',
          error: {
            message: error.message,
            stack: error.stack,
          },
        });
      }
    };
  }

  postMessage(message) {
    self.postMessage(message);
  }

  postProgress(id, progress, status) {
    this.postMessage({
      id,
      type: 'progress',
      progress,
      status,
    });
  }

  async encrypt(data) {
    const { text, algorithm, key, keySize } = data;

    // For demonstration, we'll use Web Crypto API for AES-GCM
    if (algorithm === 'AES-GCM') {
      return await this.encryptAESGCM(text, key, keySize);
    }

    // For other algorithms, we'll simulate the operation
    // In a real implementation, you would use appropriate crypto libraries
    return this.simulateEncryption(text, algorithm, key);
  }

  async decrypt(data) {
    const { encryptedData, algorithm, key, nonce, tag } = data;

    if (algorithm === 'AES-GCM') {
      return await this.decryptAESGCM(encryptedData, key, nonce, tag);
    }

    return this.simulateDecryption(encryptedData, algorithm, key);
  }

  async hash(data) {
    const { text, algorithm, salt } = data;

    // Use Web Crypto API for supported algorithms
    if (['SHA-256', 'SHA-512', 'SHA-1'].includes(algorithm)) {
      return await this.hashWithWebCrypto(text, algorithm, salt);
    }

    // Simulate other algorithms
    return this.simulateHash(text, algorithm, salt);
  }

  async generateKey(data) {
    const { algorithm, keySize } = data;

    if (algorithm === 'AES-GCM') {
      return await this.generateAESKey(keySize);
    }

    return this.simulateKeyGeneration(algorithm, keySize);
  }

  async hashFile(data) {
    const { fileData, algorithm, fileName, fileSize } = data;
    const chunkSize = 64 * 1024; // 64KB chunks
    const chunks = Math.ceil(fileData.length / chunkSize);

    let hasher;
    if (['SHA-256', 'SHA-512', 'SHA-1'].includes(algorithm)) {
      hasher = await this.createWebCryptoHasher(algorithm);
    } else {
      hasher = this.createSimulatedHasher(algorithm);
    }

    for (let i = 0; i < chunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, fileData.length);
      const chunk = fileData.slice(start, end);

      await hasher.update(chunk);

      // Report progress
      const progress = ((i + 1) / chunks) * 100;
      this.postProgress(data.id, progress, `Hashing ${fileName} (${Math.round(progress)}%)`);
    }

    return await hasher.finalize();
  }

  async encryptFile(data) {
    const { fileData, algorithm, key, fileName, fileSize } = data;
    const chunkSize = 64 * 1024; // 64KB chunks
    const chunks = Math.ceil(fileData.length / chunkSize);
    const encryptedChunks = [];

    for (let i = 0; i < chunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, fileData.length);
      const chunk = fileData.slice(start, end);

      const encryptedChunk = await this.encryptChunk(chunk, algorithm, key, i);
      encryptedChunks.push(encryptedChunk);

      // Report progress
      const progress = ((i + 1) / chunks) * 100;
      this.postProgress(data.id, progress, `Encrypting ${fileName} (${Math.round(progress)}%)`);
    }

    return {
      encryptedData: this.combineChunks(encryptedChunks),
      algorithm,
      metadata: {
        originalSize: fileSize,
        chunks: chunks,
        chunkSize: chunkSize,
      },
    };
  }

  async decryptFile(data) {
    const { encryptedData, algorithm, key, fileName, metadata } = data;
    const { chunks, chunkSize } = metadata;
    const decryptedChunks = [];

    for (let i = 0; i < chunks; i++) {
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, encryptedData.length);
      const chunk = encryptedData.slice(start, end);

      const decryptedChunk = await this.decryptChunk(chunk, algorithm, key, i);
      decryptedChunks.push(decryptedChunk);

      // Report progress
      const progress = ((i + 1) / chunks) * 100;
      this.postProgress(data.id, progress, `Decrypting ${fileName} (${Math.round(progress)}%)`);
    }

    return {
      decryptedData: this.combineChunks(decryptedChunks),
      algorithm,
    };
  }

  // Web Crypto API implementations
  async encryptAESGCM(text, key, keySize) {
    const encoder = new TextEncoder();
    const data = encoder.encode(text);

    // Generate or import key
    let cryptoKey;
    if (typeof key === 'string') {
      const keyData = this.base64ToArrayBuffer(key);
      cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'AES-GCM' }, false, [
        'encrypt',
      ]);
    } else {
      cryptoKey = key;
    }

    // Generate IV
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: iv,
      },
      cryptoKey,
      data
    );

    return {
      encryptedData: this.arrayBufferToBase64(encrypted),
      nonce: this.arrayBufferToBase64(iv),
      algorithm: 'AES-GCM',
      keySize,
    };
  }

  async decryptAESGCM(encryptedData, key, nonce, tag) {
    const encrypted = this.base64ToArrayBuffer(encryptedData);
    const iv = this.base64ToArrayBuffer(nonce);

    // Import key
    const keyData = this.base64ToArrayBuffer(key);
    const cryptoKey = await crypto.subtle.importKey('raw', keyData, { name: 'AES-GCM' }, false, [
      'decrypt',
    ]);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv,
      },
      cryptoKey,
      encrypted
    );

    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  }

  async generateAESKey(keySize) {
    const key = await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: keySize,
      },
      true,
      ['encrypt', 'decrypt']
    );

    const exported = await crypto.subtle.exportKey('raw', key);
    return {
      key: this.arrayBufferToBase64(exported),
      algorithm: 'AES-GCM',
      keySize,
    };
  }

  async hashWithWebCrypto(text, algorithm, salt) {
    const encoder = new TextEncoder();
    let data = encoder.encode(text);

    if (salt) {
      const saltData = encoder.encode(salt);
      const combined = new Uint8Array(data.length + saltData.length);
      combined.set(data);
      combined.set(saltData, data.length);
      data = combined;
    }

    const hashBuffer = await crypto.subtle.digest(algorithm, data);
    return {
      hash: this.arrayBufferToHex(hashBuffer),
      algorithm,
      timestamp: new Date().toISOString(),
    };
  }

  async createWebCryptoHasher(algorithm) {
    let buffer = new ArrayBuffer(0);

    return {
      async update(chunk) {
        const newBuffer = new ArrayBuffer(buffer.byteLength + chunk.length);
        const newView = new Uint8Array(newBuffer);
        newView.set(new Uint8Array(buffer));
        newView.set(new Uint8Array(chunk), buffer.byteLength);
        buffer = newBuffer;
      },
      async finalize() {
        const hashBuffer = await crypto.subtle.digest(algorithm, buffer);
        return {
          hash: this.arrayBufferToHex(hashBuffer),
          algorithm,
          timestamp: new Date().toISOString(),
        };
      },
    };
  }

  // Simulation methods for unsupported algorithms
  simulateEncryption(text, algorithm, key) {
    // Simulate processing time based on text length
    const processingTime = Math.max(100, text.length * 0.1);
    return new Promise((resolve) => {
      setTimeout(() => {
        // Simple XOR-like simulation (NOT SECURE - for demo only)
        const encoded = btoa(text);
        const simulated = encoded
          .split('')
          .map((char, i) =>
            String.fromCharCode(char.charCodeAt(0) ^ (key.charCodeAt(i % key.length) || 1))
          )
          .join('');

        resolve({
          encryptedData: btoa(simulated),
          nonce: btoa(Math.random().toString()),
          algorithm,
          timestamp: new Date().toISOString(),
        });
      }, processingTime);
    });
  }

  simulateDecryption(encryptedData, algorithm, key) {
    const processingTime = Math.max(100, encryptedData.length * 0.1);
    return new Promise((resolve) => {
      setTimeout(() => {
        try {
          const decoded = atob(encryptedData);
          const simulated = decoded
            .split('')
            .map((char, i) =>
              String.fromCharCode(char.charCodeAt(0) ^ (key.charCodeAt(i % key.length) || 1))
            )
            .join('');
          resolve(atob(simulated));
        } catch (error) {
          resolve('Decryption simulation failed');
        }
      }, processingTime);
    });
  }

  simulateHash(text, algorithm, salt) {
    const processingTime = Math.max(50, text.length * 0.05);
    return new Promise((resolve) => {
      setTimeout(() => {
        // Simple hash simulation (NOT SECURE - for demo only)
        const data = salt ? text + salt : text;
        let hash = 0;
        for (let i = 0; i < data.length; i++) {
          const char = data.charCodeAt(i);
          hash = (hash << 5) - hash + char;
          hash = hash & hash; // Convert to 32-bit integer
        }

        // Convert to hex and pad
        const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
        const simulatedHash = (hexHash + hexHash + hexHash + hexHash).substring(0, 64);

        resolve({
          hash: simulatedHash,
          algorithm,
          timestamp: new Date().toISOString(),
        });
      }, processingTime);
    });
  }

  simulateKeyGeneration(algorithm, keySize) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const keyBytes = keySize / 8;
        const key = Array.from({ length: keyBytes }, () => Math.floor(Math.random() * 256));
        const keyString = btoa(String.fromCharCode(...key));

        resolve({
          key: keyString,
          algorithm,
          keySize,
        });
      }, 100);
    });
  }

  createSimulatedHasher(algorithm) {
    let data = '';

    return {
      async update(chunk) {
        data += String.fromCharCode(...new Uint8Array(chunk));
      },
      async finalize() {
        return this.simulateHash(data, algorithm);
      },
    };
  }

  async encryptChunk(chunk, algorithm, key, chunkIndex) {
    // Add chunk index to ensure different encryption for each chunk
    const chunkKey = key + chunkIndex.toString();
    const chunkData = String.fromCharCode(...new Uint8Array(chunk));
    return await this.simulateEncryption(chunkData, algorithm, chunkKey);
  }

  async decryptChunk(chunk, algorithm, key, chunkIndex) {
    const chunkKey = key + chunkIndex.toString();
    return await this.simulateDecryption(chunk.encryptedData, algorithm, chunkKey);
  }

  combineChunks(chunks) {
    return chunks.map((chunk) => chunk.encryptedData || chunk).join('|');
  }

  // Utility methods
  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  arrayBufferToHex(buffer) {
    const bytes = new Uint8Array(buffer);
    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
}

// Initialize the worker
new CryptoWorker();
