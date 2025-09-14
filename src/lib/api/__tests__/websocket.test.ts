/**
 * Unit tests for WebSocket client
 */

import { WebSocketClient, WebSocketState } from '../websocket';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  send = jest.fn();
  close = jest.fn();

  constructor(public url: string) {}

  // Helper methods for testing
  simulateOpen() {
    this.readyState = MockWebSocket.OPEN;
    if (this.onopen) {
      this.onopen(new Event('open'));
    }
  }

  simulateMessage(data: any) {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data: JSON.stringify(data) }));
    }
  }

  simulateClose(code = 1000, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new CloseEvent('close', { code, reason }));
    }
  }

  simulateError() {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
  }
}

// Create a spy on the MockWebSocket constructor
const WebSocketSpy = jest.fn().mockImplementation((url: string) => new MockWebSocket(url));
global.WebSocket = WebSocketSpy as any;

describe('WebSocketClient', () => {
  let client: WebSocketClient;

  beforeEach(() => {
    client = new WebSocketClient({
      url: 'ws://localhost:8000/ws',
      reconnectAttempts: 2,
      reconnectDelay: 100,
      heartbeatInterval: 1000,
    });

    // Mock setTimeout and clearTimeout
    jest.useFakeTimers();
    WebSocketSpy.mockClear();
  });

  afterEach(() => {
    client.disconnect();
    jest.useRealTimers();
  });

  describe('connect', () => {
    it('should connect to WebSocket server', () => {
      client.connect();

      expect(client.getState()).toBe(WebSocketState.CONNECTING);
      expect(WebSocketSpy).toHaveBeenCalledWith('ws://localhost:8000/ws');
    });

    it('should not create new connection if already connected', () => {
      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.readyState = MockWebSocket.OPEN;

      client.connect();

      expect(WebSocketSpy).toHaveBeenCalledTimes(1); // Only the first call
    });

    it('should transition to connected state on open', () => {
      const stateHandler = jest.fn();
      client.onStateChange(stateHandler);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      expect(client.getState()).toBe(WebSocketState.CONNECTED);
      expect(stateHandler).toHaveBeenCalledWith(WebSocketState.CONNECTED);
    });
  });

  describe('disconnect', () => {
    it('should disconnect from WebSocket server', () => {
      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;

      client.disconnect();

      expect(mockWs.close).toHaveBeenCalledWith(1000, 'Client disconnect');
      expect(client.getState()).toBe(WebSocketState.DISCONNECTED);
    });
  });

  describe('send', () => {
    it('should send message when connected', () => {
      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      const message = { type: 'test', data: 'hello' };
      client.send(message);

      expect(mockWs.send).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should throw error when not connected', () => {
      expect(() => client.send({ type: 'test' })).toThrow('WebSocket is not connected');
    });
  });

  describe('message handling', () => {
    it('should handle incoming messages', () => {
      const messageHandler = jest.fn();
      client.onMessage(messageHandler);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      const message = { type: 'progress_update', data: { job_id: '123' } };
      mockWs.simulateMessage(message);

      expect(messageHandler).toHaveBeenCalledWith(message);
    });

    it('should handle malformed messages gracefully', () => {
      const messageHandler = jest.fn();
      client.onMessage(messageHandler);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      // Simulate malformed JSON
      if (mockWs.onmessage) {
        mockWs.onmessage(new MessageEvent('message', { data: 'invalid json' }));
      }

      expect(messageHandler).not.toHaveBeenCalled();
    });
  });

  describe('subscription methods', () => {
    let mockWs: MockWebSocket;

    beforeEach(() => {
      client.connect();
      mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();
    });

    it('should subscribe to job updates', () => {
      client.subscribeToJob('job123');

      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'subscribe',
          data: { job_id: 'job123' },
        })
      );
    });

    it('should unsubscribe from job updates', () => {
      client.unsubscribeFromJob('job123');

      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'unsubscribe',
          data: { job_id: 'job123' },
        })
      );
    });

    it('should subscribe to network monitoring', () => {
      client.subscribeToNetworkMonitoring();

      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'subscribe_network',
          data: {},
        })
      );
    });

    it('should unsubscribe from network monitoring', () => {
      client.unsubscribeFromNetworkMonitoring();

      expect(mockWs.send).toHaveBeenCalledWith(
        JSON.stringify({
          type: 'unsubscribe_network',
          data: {},
        })
      );
    });
  });

  describe('event handlers', () => {
    it('should add and remove message handlers', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      const unsubscribe1 = client.onMessage(handler1);
      const unsubscribe2 = client.onMessage(handler2);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();
      mockWs.simulateMessage({ type: 'test' });

      expect(handler1).toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();

      // Unsubscribe first handler
      unsubscribe1();
      handler1.mockClear();
      handler2.mockClear();

      mockWs.simulateMessage({ type: 'test2' });

      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).toHaveBeenCalled();
    });

    it('should handle state change events', () => {
      const stateHandler = jest.fn();
      client.onStateChange(stateHandler);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;

      mockWs.simulateOpen();
      expect(stateHandler).toHaveBeenCalledWith(WebSocketState.CONNECTED);

      mockWs.simulateClose();
      expect(stateHandler).toHaveBeenCalledWith(WebSocketState.ERROR);
    });

    it('should handle error events', () => {
      const errorHandler = jest.fn();
      client.onError(errorHandler);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateError();

      expect(errorHandler).toHaveBeenCalled();
      expect(client.getState()).toBe(WebSocketState.ERROR);
    });
  });

  describe('reconnection', () => {
    it('should attempt to reconnect on unexpected close', () => {
      const connectSpy = jest.spyOn(client, 'connect');

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      // Simulate unexpected close (not code 1000)
      mockWs.simulateClose(1006, 'Connection lost');

      expect(client.getState()).toBe(WebSocketState.ERROR);

      // Fast-forward timers to trigger reconnection
      jest.advanceTimersByTime(100);

      expect(connectSpy).toHaveBeenCalledTimes(2); // Initial + reconnect
    });

    it('should not reconnect on normal close', () => {
      const connectSpy = jest.spyOn(client, 'connect');

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      // Simulate normal close (code 1000)
      mockWs.simulateClose(1000, 'Normal closure');

      expect(client.getState()).toBe(WebSocketState.DISCONNECTED);

      // Fast-forward timers
      jest.advanceTimersByTime(1000);

      expect(connectSpy).toHaveBeenCalledTimes(1); // Only initial
    });

    it('should stop reconnecting after max attempts', () => {
      const connectSpy = jest.spyOn(client, 'connect');

      client.connect();

      // Simulate multiple failed connections
      for (let i = 0; i < 3; i++) {
        const mockWs = WebSocketSpy.mock.instances[i] as MockWebSocket;
        mockWs.simulateClose(1006, 'Connection lost');
        jest.advanceTimersByTime(1000);
      }

      // Should have stopped trying after 2 attempts (plus initial)
      expect(connectSpy).toHaveBeenCalledTimes(3);
    });
  });

  describe('heartbeat', () => {
    it('should send ping messages when connected', () => {
      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      // Fast-forward to trigger heartbeat
      jest.advanceTimersByTime(1000);

      expect(mockWs.send).toHaveBeenCalledWith(JSON.stringify({ type: 'ping' }));
    });

    it('should stop heartbeat when disconnected', () => {
      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      client.disconnect();
      mockWs.send.mockClear();

      // Fast-forward timers
      jest.advanceTimersByTime(1000);

      expect(mockWs.send).not.toHaveBeenCalled();
    });
  });

  describe('utility methods', () => {
    it('should report connection state correctly', () => {
      expect(client.isConnected()).toBe(false);

      client.connect();
      const mockWs = WebSocketSpy.mock.instances[0] as MockWebSocket;
      mockWs.simulateOpen();

      expect(client.isConnected()).toBe(true);
    });
  });
});
