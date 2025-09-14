/**
 * Service layer exports for CryptoGuard Pro
 */

export { CryptoService, cryptoService } from './crypto.service';
export { HashService, hashService } from './hash.service';
export { FileService, fileService } from './file.service';
export { NetworkService, networkService } from './network.service';
export { DashboardService, dashboardService } from './dashboard.service';
export { KeyService, keyService } from './key.service';
export { TutorialService, tutorialService } from './tutorial.service';
export { AuditService, auditService } from './audit.service';
export { SessionService, sessionService } from './session.service';
export { SecurityMonitorService, securityMonitorService } from './security-monitor.service';

// Re-export types for convenience
export type { FileProcessingOptions } from './file.service';
export type { NetworkMonitoringOptions } from './network.service';
export type {
  DashboardMetrics,
  QuickAction,
  Activity,
  ChartData,
  DashboardData,
} from './dashboard.service';
export type { StoredKey, KeyFilter, KeyExportOptions, KeyImportOptions } from './key.service';
export type {
  TutorialModule,
  TutorialStep,
  InteractiveElement,
  QuizQuestion,
  QuizOption,
  UserProgress,
  TutorialProgressResponse,
  QuizSubmission,
  QuizResult,
  InteractiveElementCompletion,
  TutorialStepResponse,
} from './tutorial.service';
export type { AuditEvent, AuditEventType, AuditLogOptions, SecurityAlert } from './audit.service';
export type { SessionConfig, SessionData, SessionEvent } from './session.service';
export type {
  SecurityMetrics,
  ThreatIndicator,
  SecurityRule,
  SecurityCondition,
  SecurityAction,
  MonitoringConfig,
} from './security-monitor.service';
