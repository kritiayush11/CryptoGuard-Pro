import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

// Mock API responses for testing
export const handlers = [
  // Crypto API endpoints
  http.post('/api/crypto/encrypt', async ({ request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      encryptedData: 'mock-encrypted-' + btoa(body.data),
      nonce: 'mock-nonce-123',
      algorithm: body.algorithm,
      keyId: 'mock-key-id',
    });
  }),

  http.post('/api/crypto/decrypt', async ({ request }) => {
    const body = (await request.json()) as any;
    const originalData = atob(body.encryptedData.replace('mock-encrypted-', ''));
    return HttpResponse.json({
      decryptedData: originalData,
      algorithm: body.algorithm,
    });
  }),

  http.post('/api/crypto/keygen', async ({ request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      keyId: 'mock-key-' + Date.now(),
      algorithm: body.algorithm,
      keySize: body.keySize,
      publicKey: 'mock-public-key-data',
      privateKey: 'mock-private-key-data',
    });
  }),

  // Hash API endpoints
  http.post('/api/hash/hash', async ({ request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      hash: 'mock-hash-' + btoa(body.data + body.algorithm),
      algorithm: body.algorithm,
    });
  }),

  // Network API endpoints
  http.get('/api/network/stats', () => {
    return HttpResponse.json({
      bytesReceived: Math.floor(Math.random() * 1000000),
      bytesSent: Math.floor(Math.random() * 1000000),
      packetsReceived: Math.floor(Math.random() * 10000),
      packetsSent: Math.floor(Math.random() * 10000),
      activeConnections: Math.floor(Math.random() * 100),
      timestamp: new Date().toISOString(),
    });
  }),

  http.post('/api/network/validate-cert', async ({ request }) => {
    const body = (await request.json()) as any;
    const isValid = !body.hostname.includes('invalid');

    return HttpResponse.json({
      isValid,
      subject: isValid ? `CN=${body.hostname}` : null,
      issuer: isValid ? 'CN=Test CA' : null,
      validFrom: isValid ? new Date().toISOString() : null,
      validTo: isValid ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() : null,
      fingerprint: isValid ? 'mock-fingerprint-123' : null,
    });
  }),

  // File processing endpoints
  http.post('/api/files/upload', async ({ request }) => {
    return HttpResponse.json({
      fileId: 'mock-file-' + Date.now(),
      filename: 'uploaded-file.txt',
      size: 1024,
      status: 'uploaded',
    });
  }),

  http.post('/api/files/process', async ({ request }) => {
    const body = (await request.json()) as any;
    return HttpResponse.json({
      processId: 'mock-process-' + Date.now(),
      status: 'processing',
      progress: 0,
    });
  }),

  // Tutorial API endpoints
  http.get('/api/tutorials/:moduleId', ({ params }) => {
    return HttpResponse.json({
      id: params.moduleId,
      title: 'Mock Tutorial Module',
      description: 'Mock tutorial description',
      steps: [
        {
          id: 'step-1',
          title: 'Step 1',
          content: 'Mock step content',
          type: 'text',
        },
        {
          id: 'step-2',
          title: 'Step 2',
          content: 'Mock interactive step',
          type: 'interactive',
        },
      ],
    });
  }),

  // Error simulation endpoints
  http.post('/api/test/error', () => {
    return HttpResponse.json({ error: 'Mock error for testing' }, { status: 500 });
  }),

  // Slow response simulation
  http.get('/api/test/slow', async () => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return HttpResponse.json({ message: 'Slow response' });
  }),
];

export const server = setupServer(...handlers);

// Helper functions for test setup
export const startMockServer = () => {
  server.listen({ onUnhandledRequest: 'warn' });
};

export const stopMockServer = () => {
  server.close();
};

export const resetMockServer = () => {
  server.resetHandlers();
};
