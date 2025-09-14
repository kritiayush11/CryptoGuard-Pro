/**
 * Unit tests for API client
 */

import { ApiClient } from '../client';
import { ApiError, NetworkError, TimeoutError } from '../errors';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

// Mock AbortController
const mockAbort = jest.fn();
global.AbortController = jest.fn().mockImplementation(() => ({
  abort: mockAbort,
  signal: { aborted: false },
}));

describe('ApiClient', () => {
  let client: ApiClient;

  beforeEach(() => {
    client = new ApiClient({
      baseUrl: 'http://localhost:8000/api',
      timeout: 5000,
      retryAttempts: 2,
      retryDelay: 100,
    });
    mockFetch.mockClear();
    mockAbort.mockClear();
  });

  describe('constructor', () => {
    it('should use default configuration', () => {
      const defaultClient = new ApiClient();
      const config = defaultClient.getConfig();

      expect(config.baseUrl).toBe('http://localhost:8000/api');
      expect(config.timeout).toBe(30000);
      expect(config.retryAttempts).toBe(3);
      expect(config.retryDelay).toBe(1000);
    });

    it('should merge custom configuration', () => {
      const customClient = new ApiClient({
        baseUrl: 'https://api.example.com',
        timeout: 10000,
      });
      const config = customClient.getConfig();

      expect(config.baseUrl).toBe('https://api.example.com');
      expect(config.timeout).toBe(10000);
      expect(config.retryAttempts).toBe(3); // Default value
    });
  });

  describe('request', () => {
    it('should make successful request', async () => {
      const mockResponse = { success: true, data: 'test' };
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockResponse),
      });

      const result = await client.request('/test');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test',
        expect.objectContaining({
          headers: { 'Content-Type': 'application/json' },
        })
      );
    });

    it('should handle API errors', async () => {
      const errorResponse = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          status_code: 400,
          timestamp: '2024-01-01T00:00:00Z',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: () => Promise.resolve(errorResponse),
      });

      await expect(client.request('/test')).rejects.toThrow(ApiError);

      try {
        await client.request('/test');
      } catch (error) {
        expect(error).toBeInstanceOf(ApiError);
        expect((error as ApiError).status).toBe(400);
        expect((error as ApiError).code).toBe('VALIDATION_ERROR');
        expect((error as ApiError).message).toBe('Invalid input');
      }
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new TypeError('Network error'));

      await expect(client.request('/test')).rejects.toThrow(NetworkError);
    });

    it('should handle timeout', async () => {
      mockFetch.mockImplementationOnce(() => new Promise((resolve) => setTimeout(resolve, 10000)));

      // Mock setTimeout to immediately call the callback
      jest.spyOn(global, 'setTimeout').mockImplementationOnce((callback: any) => {
        callback();
        return 1 as any;
      });

      await expect(client.request('/test')).rejects.toThrow(TimeoutError);
    });

    it('should retry on failure', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const result = await client.request('/test');

      expect(result).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should not retry on 4xx errors (except 429)', async () => {
      const errorResponse = {
        error: {
          code: 'NOT_FOUND',
          message: 'Resource not found',
          status_code: 404,
          timestamp: '2024-01-01T00:00:00Z',
        },
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: () => Promise.resolve(errorResponse),
      });

      await expect(client.request('/test')).rejects.toThrow(ApiError);
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('HTTP methods', () => {
    beforeEach(() => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });
    });

    it('should make GET request', async () => {
      await client.get('/test');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test',
        expect.objectContaining({
          method: undefined, // GET is default
        })
      );
    });

    it('should make GET request with params', async () => {
      await client.get('/test', { param1: 'value1', param2: 'value2' });

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test?param1=value1&param2=value2',
        expect.any(Object)
      );
    });

    it('should make POST request', async () => {
      const data = { test: 'data' };
      await client.post('/test', data);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(data),
        })
      );
    });

    it('should make PUT request', async () => {
      const data = { test: 'data' };
      await client.put('/test', data);

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test',
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(data),
        })
      );
    });

    it('should make DELETE request', async () => {
      await client.delete('/test');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/test',
        expect.objectContaining({
          method: 'DELETE',
        })
      );
    });
  });

  describe('uploadFile', () => {
    it('should upload file with form data', async () => {
      const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
      const additionalData = { operation: 'encrypt', algorithm: 'aes-gcm' };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ job_id: '123' }),
      });

      const result = await client.uploadFile('/files/upload', file, additionalData);

      expect(result).toEqual({ job_id: '123' });
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8000/api/files/upload',
        expect.objectContaining({
          method: 'POST',
          body: expect.any(FormData),
        })
      );
    });
  });

  describe('downloadFile', () => {
    it('should download file as blob', async () => {
      const mockBlob = new Blob(['file content'], { type: 'application/octet-stream' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        blob: () => Promise.resolve(mockBlob),
      });

      const result = await client.downloadFile('/files/download/123');

      expect(result).toBe(mockBlob);
    });
  });

  describe('cancel', () => {
    it('should cancel ongoing request', () => {
      client.cancel();
      expect(mockAbort).toHaveBeenCalled();
    });
  });

  describe('updateConfig', () => {
    it('should update configuration', () => {
      client.updateConfig({ timeout: 15000 });
      const config = client.getConfig();

      expect(config.timeout).toBe(15000);
      expect(config.baseUrl).toBe('http://localhost:8000/api'); // Unchanged
    });
  });
});
