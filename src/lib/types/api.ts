/**
 * TypeScript interfaces for CryptoGuard Pro API
 * These interfaces match the backend Pydantic models
 */

// Base types
export interface BaseResponse {
  success: boolean;
  message: string;
  timestamp: string;
  request_id?: string;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    status_code: number;
    timestamp: string;
    request_id?: string;
  };
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

// Algorithm types
export enum AlgorithmType {
  SYMMETRIC = 'symmetric',
  ASYMMETRIC = 'asymmetric',
  HASH = 'hash',
}

export enum SecurityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export interface Algorithm {
  id: string;
  name: string;
  type: AlgorithmType;
  key_sizes: number[];
  description: string;
  security_level: SecurityLevel;
  deprecated?: boolean;
}

// Crypto types
export interface EncryptionRequest {
  data: string;
  algorithm: string;
  key_size?: number;
  key?: string;
  mode?: string;
}

export interface EncryptionResult {
  encrypted_data: string;
  nonce: string;
  tag?: string;
  algorithm: string;
  key_id?: string;
  timestamp: string;
}

export interface DecryptionRequest {
  encrypted_data: string;
  algorithm: string;
  key: string;
  nonce: string;
  tag?: string;
  mode?: string;
}

export interface KeyGenerationRequest {
  algorithm: string;
  key_size: number;
  password?: string;
}

export interface KeyPair {
  public_key: string;
  private_key?: string;
  algorithm: string;
  key_size: number;
  key_id: string;
  created_at: string;
}

// Hash types
export interface HashRequest {
  data: string;
  algorithm: string;
  salt?: string;
}

export interface HashResult {
  hash: string;
  algorithm: string;
  salt?: string;
  timestamp: string;
}

// File processing types
export enum FileOperation {
  ENCRYPT = 'encrypt',
  DECRYPT = 'decrypt',
  HASH = 'hash',
}

export enum ProcessingStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export interface FileInfo {
  filename: string;
  size: number;
  mime_type?: string;
  checksum?: string;
}

export interface ProcessingProgress {
  processed_bytes: number;
  total_bytes: number;
  percentage: number;
  estimated_time_remaining?: number;
}

export interface FileProcessingJob {
  job_id: string;
  operation: FileOperation;
  algorithm: string;
  status: ProcessingStatus;
  progress: ProcessingProgress;
  file_info: FileInfo;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
  result_url?: string;
  metadata: Record<string, any>;
}

export interface FileUploadRequest {
  operation: FileOperation;
  algorithm: string;
  key_size?: number;
  password?: string;
  output_format?: string;
}

export interface FileUploadResponse {
  job_id: string;
  status: ProcessingStatus;
  message: string;
  websocket_url: string;
  estimated_processing_time?: number;
}

// Network types
export enum SeverityLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export enum ConnectionState {
  ESTABLISHED = 'established',
  LISTEN = 'listen',
  TIME_WAIT = 'time_wait',
  CLOSE_WAIT = 'close_wait',
  SYN_SENT = 'syn_sent',
  SYN_RECV = 'syn_recv',
  CLOSED = 'closed',
}

export interface NetworkStats {
  bytes_sent: number;
  bytes_recv: number;
  packets_sent: number;
  packets_recv: number;
  errin: number;
  errout: number;
  dropin: number;
  dropout: number;
  active_connections: number;
  timestamp: string;
}

export interface NetworkConnection {
  local_address: string;
  local_port: number;
  remote_address?: string;
  remote_port?: number;
  status: ConnectionState;
  pid?: number;
  process_name?: string;
  timestamp: string;
}

export interface PortScanEvent {
  source_ip: string;
  target_ports: number[];
  scan_type: string;
  duration: number;
  packets_count: number;
  severity: SeverityLevel;
  timestamp: string;
}

export interface CertificateInfo {
  subject: string;
  issuer: string;
  serial_number: string;
  version: number;
  not_before: string;
  not_after: string;
  signature_algorithm: string;
  public_key_algorithm: string;
  public_key_size: number;
  fingerprint_sha1: string;
  fingerprint_sha256: string;
  is_valid: boolean;
  is_expired: boolean;
  days_until_expiry?: number;
  extensions: Record<string, any>;
}

// WebSocket message types
export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: string;
}

export interface ProgressUpdate {
  job_id: string;
  progress: ProcessingProgress;
  status: ProcessingStatus;
}

// API client configuration
export interface ApiClientConfig {
  baseUrl: string;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
}
