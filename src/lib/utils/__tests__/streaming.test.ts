/**
 * Tests for streaming utilities
 */

import { createFileStream, streamToBlob, StreamPerformanceMonitor } from '../streaming';

// Mock crypto API for testing
const mockCrypto = {
  getRandomValues: (arr: Uint8Array) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 256);
    }
    return arr;
  },
  subtle: {
    generateKey: jest.fn(),
    encrypt: jest.fn(),
    decrypt: jest.fn(),
  },
};

// Mock global crypto
Object.defineProperty(global, 'crypto', {
  value: mockCrypto,
  writable: true,
});

// Mock performance API
Object.defineProperty(global, 'performance', {
  value: {
    now: jest.fn(() => Date.now()),
    mark: jest.fn(),
    measure: jest.fn(),
    clearMarks: jest.fn(),
    clearMeasures: jest.fn(),
  },
  writable: true,
});

// Mock File API
class MockFile {
  constructor(
    public data: Uint8Array,
    public name: string,
    public options: any
  ) {}

  get size() {
    return this.data.length;
  }

  get type() {
    return this.options.type || '';
  }

  stream() {
    return new ReadableStream({
      start(controller) {
        controller.enqueue(this.data);
        controller.close();
      },
    });
  }
}

// @ts-ignore
global.File = MockFile;

describe('Streaming Utilities', () => {
  describe('createFileStream', () => {
    it('should create a readable stream from a file', async () => {
      const testData = new Uint8Array([1, 2, 3, 4, 5]);
      // @ts-ignore
      const file = new File(testData, 'test.bin', { type: 'application/octet-stream' });

      const stream = createFileStream(file);
      const result = await streamToBlob(stream);
      const resultArray = new Uint8Array(await result.arrayBuffer());

      expect(resultArray).toEqual(testData);
    });

    it('should track progress during streaming', async () => {
      const testData = new Uint8Array(1000);
      // @ts-ignore
      const file = new File(testData, 'test.bin', { type: 'application/octet-stream' });

      let progressCalled = false;
      const stream = createFileStream(file, {
        onProgress: (progress) => {
          progressCalled = true;
          expect(progress).toBeGreaterThan(0);
          expect(progress).toBeLessThanOrEqual(100);
        },
      });

      await streamToBlob(stream);
      expect(progressCalled).toBe(true);
    });
  });

  describe('StreamPerformanceMonitor', () => {
    it('should track performance metrics', () => {
      const monitor = new StreamPerformanceMonitor();
      monitor.start();

      // Simulate processing chunks
      monitor.recordChunk(1024);
      monitor.recordChunk(2048);
      monitor.recordChunk(512);

      const metrics = monitor.getMetrics();

      expect(metrics.bytesProcessed).toBe(3584);
      expect(metrics.chunkCount).toBe(3);
      expect(metrics.avgChunkSize).toBe(3584 / 3);
      expect(metrics.throughput).toBeGreaterThan(0);
      expect(metrics.duration).toBeGreaterThan(0);
    });
  });

  describe('streamToBlob', () => {
    it('should convert a stream to a blob', async () => {
      const testData = new Uint8Array([10, 20, 30, 40, 50]);
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(testData);
          controller.close();
        },
      });

      const blob = await streamToBlob(stream);
      const resultArray = new Uint8Array(await blob.arrayBuffer());

      expect(resultArray).toEqual(testData);
    });

    it('should track progress during blob conversion', async () => {
      const testData = new Uint8Array([1, 2, 3, 4, 5]);
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(testData);
          controller.close();
        },
      });

      let progressCalled = false;
      await streamToBlob(stream, (progress) => {
        progressCalled = true;
        expect(progress).toBeGreaterThan(0);
      });

      expect(progressCalled).toBe(true);
    });
  });
});
