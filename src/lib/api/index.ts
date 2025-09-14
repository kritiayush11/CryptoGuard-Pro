/**
 * API layer exports for CryptoGuard Pro
 */

export { ApiClient, apiClient } from './client';
export { ApiError, NetworkError, TimeoutError, ValidationError } from './errors';
export { WebSocketClient, WebSocketState, wsClient } from './websocket';

// Re-export types for convenience
export type { ApiClientConfig } from '../types/api';
export type {
  WebSocketConfig,
  MessageHandler,
  StateChangeHandler,
  ErrorHandler,
} from './websocket';
