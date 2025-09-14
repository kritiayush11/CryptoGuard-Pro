/**
 * WebSocket client for real-time updates in CryptoGuard Pro
 * Handles connection management, reconnection, and message handling
 */

import { WebSocketMessage, ProgressUpdate } from '../types/api';

export enum WebSocketState {
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  ERROR = 'error',
}

export interface WebSocketConfig {
  url: string;
  reconnectAttempts: number;
  reconnectDelay: number;
  heartbeatInterval: number;
}

export type MessageHandler = (message: WebSocketMessage) => void;
export type StateChangeHandler = (state: WebSocketState) => void;
export type ErrorHandler = (error: Event) => void;

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private config: WebSocketConfig;
  private state: WebSocketState = WebSocketState.DISCONNECTED;
  private reconnectAttempts = 0;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;

  // Event handlers
  private messageHandlers: Set<MessageHandler> = new Set();
  private stateChangeHandlers: Set<StateChangeHandler> = new Set();
  private errorHandlers: Set<ErrorHandler> = new Set();

  constructor(config: Partial<WebSocketConfig> = {}) {
    this.config = {
      url: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws',
      reconnectAttempts: 5,
      reconnectDelay: 1000,
      heartbeatInterval: 30000, // 30 seconds
      ...config,
    };
  }

  /**
   * Connect to WebSocket server
   */
  connect(endpoint: string = '/general'): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }

    this.setState(WebSocketState.CONNECTING);

    try {
      const baseUrl = this.config.url.replace('/ws', '');
      const wsUrl = `${baseUrl}/ws${endpoint}`;
      this.ws = new WebSocket(wsUrl);
      this.setupEventListeners();
    } catch (error) {
      this.handleError(error as Event);
    }
  }

  /**
   * Connect to network monitoring WebSocket
   */
  connectToNetworkMonitoring(): void {
    this.connect('/network');
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.clearTimers();

    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }

    this.setState(WebSocketState.DISCONNECTED);
  }

  /**
   * Send message to server
   */
  send(message: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (typeof message === 'string') {
        this.ws.send(message);
      } else {
        this.ws.send(JSON.stringify(message));
      }
    } else {
      console.warn('WebSocket is not connected, cannot send message:', message);
    }
  }

  /**
   * Subscribe to file processing updates
   */
  subscribeToJob(jobId: string): void {
    this.send({
      type: 'subscribe',
      data: { job_id: jobId },
    });
  }

  /**
   * Unsubscribe from file processing updates
   */
  unsubscribeFromJob(jobId: string): void {
    this.send({
      type: 'unsubscribe',
      data: { job_id: jobId },
    });
  }

  /**
   * Subscribe to network monitoring updates
   */
  subscribeToNetworkMonitoring(): void {
    this.send('get_stats');
    this.send('get_connections');
  }

  /**
   * Unsubscribe from network monitoring updates
   */
  unsubscribeFromNetworkMonitoring(): void {
    // Network monitoring WebSocket doesn't require explicit unsubscribe
    // Just disconnect the WebSocket
  }

  /**
   * Remove message handler
   */
  offMessage(handler: MessageHandler): void {
    this.messageHandlers.delete(handler);
  }

  /**
   * Remove state change handler
   */
  offStateChange(handler: StateChangeHandler): void {
    this.stateChangeHandlers.delete(handler);
  }

  /**
   * Remove error handler
   */
  offError(handler: ErrorHandler): void {
    this.errorHandlers.delete(handler);
  }

  /**
   * Add message handler
   */
  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  /**
   * Add state change handler
   */
  onStateChange(handler: StateChangeHandler): () => void {
    this.stateChangeHandlers.add(handler);
    return () => this.stateChangeHandlers.delete(handler);
  }

  /**
   * Add error handler
   */
  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  /**
   * Get current connection state
   */
  getState(): WebSocketState {
    return this.state;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.state === WebSocketState.CONNECTED;
  }

  /**
   * Setup WebSocket event listeners
   */
  private setupEventListeners(): void {
    if (!this.ws) return;

    this.ws.onopen = () => {
      this.setState(WebSocketState.CONNECTED);
      this.reconnectAttempts = 0;
      this.startHeartbeat();
    };

    this.ws.onmessage = (event) => {
      try {
        // Handle both JSON and plain text messages
        let message: WebSocketMessage;

        if (event.data === 'pong') {
          // Handle pong response
          return;
        }

        try {
          const parsed = JSON.parse(event.data);
          message = {
            type: parsed.type || 'message',
            data: parsed.data || parsed,
            timestamp: parsed.timestamp || new Date().toISOString(),
          };
        } catch {
          // Handle plain text messages
          message = {
            type: 'text',
            data: event.data,
            timestamp: new Date().toISOString(),
          };
        }

        this.handleMessage(message);
      } catch (error) {
        console.error('Failed to handle WebSocket message:', error);
      }
    };

    this.ws.onclose = (event) => {
      this.clearTimers();

      if (event.code !== 1000) {
        // Not a normal closure
        this.setState(WebSocketState.ERROR);
        this.attemptReconnect();
      } else {
        this.setState(WebSocketState.DISCONNECTED);
      }
    };

    this.ws.onerror = (error) => {
      this.handleError(error);
    };
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(message: WebSocketMessage): void {
    this.messageHandlers.forEach((handler) => {
      try {
        handler(message);
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    });
  }

  /**
   * Handle WebSocket errors
   */
  private handleError(error: Event): void {
    this.setState(WebSocketState.ERROR);
    this.errorHandlers.forEach((handler) => {
      try {
        handler(error);
      } catch (err) {
        console.error('Error in error handler:', err);
      }
    });
  }

  /**
   * Set connection state and notify handlers
   */
  private setState(newState: WebSocketState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.stateChangeHandlers.forEach((handler) => {
        try {
          handler(newState);
        } catch (error) {
          console.error('Error in state change handler:', error);
        }
      });
    }
  }

  /**
   * Start heartbeat to keep connection alive
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: 'ping' });
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.config.reconnectAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    const delay = this.config.reconnectDelay * Math.pow(2, this.reconnectAttempts);
    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      if (process.env.NODE_ENV === 'development') {
        console.log(
          `Attempting to reconnect (${this.reconnectAttempts}/${this.config.reconnectAttempts})`
        );
      }
      this.connect();
    }, delay);
  }

  /**
   * Clear all timers
   */
  private clearTimers(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

// Default WebSocket client instance
export const wsClient = new WebSocketClient();
