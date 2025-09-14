/**
 * Key notification service for lifecycle management
 * Handles notifications for key expiration, rotation, and other lifecycle events
 */

import { StoredKey, keyService } from './key.service';

export interface NotificationSettings {
  expirationWarningDays: number;
  rotationReminderDays: number;
  enableEmailNotifications: boolean;
  enableBrowserNotifications: boolean;
  enableInAppNotifications: boolean;
}

export interface KeyNotification {
  id: string;
  keyId: string;
  keyName: string;
  type: 'expiration' | 'rotation' | 'backup' | 'sharing' | 'security';
  severity: 'info' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionRequired: boolean;
  actions?: NotificationAction[];
}

export interface NotificationAction {
  id: string;
  label: string;
  action: 'rotate' | 'renew' | 'backup' | 'dismiss';
  primary?: boolean;
}

class KeyNotificationService {
  private readonly STORAGE_KEY = 'cryptoguard_notifications';
  private readonly SETTINGS_KEY = 'cryptoguard_notification_settings';
  private notifications: KeyNotification[] = [];
  private settings: NotificationSettings;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.settings = this.loadSettings();
    this.loadNotifications();
    this.startPeriodicCheck();
  }

  /**
   * Load notification settings from storage
   */
  private loadSettings(): NotificationSettings {
    try {
      const stored = localStorage.getItem(this.SETTINGS_KEY);
      if (stored) {
        return { ...this.getDefaultSettings(), ...JSON.parse(stored) };
      }
    } catch (error) {
      console.error('Failed to load notification settings:', error);
    }
    return this.getDefaultSettings();
  }

  /**
   * Get default notification settings
   */
  private getDefaultSettings(): NotificationSettings {
    return {
      expirationWarningDays: 30,
      rotationReminderDays: 7,
      enableEmailNotifications: false,
      enableBrowserNotifications: true,
      enableInAppNotifications: true,
    };
  }

  /**
   * Save notification settings
   */
  async updateSettings(settings: Partial<NotificationSettings>): Promise<void> {
    try {
      this.settings = { ...this.settings, ...settings };
      localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(this.settings));

      // Request browser notification permission if enabled
      if (this.settings.enableBrowserNotifications && 'Notification' in window) {
        if (Notification.permission === 'default') {
          await Notification.requestPermission();
        }
      }
    } catch (error) {
      console.error('Failed to save notification settings:', error);
    }
  }

  /**
   * Get current notification settings
   */
  getSettings(): NotificationSettings {
    return { ...this.settings };
  }

  /**
   * Load notifications from storage
   */
  private loadNotifications(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this.notifications = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
      this.notifications = [];
    }
  }

  /**
   * Save notifications to storage
   */
  private saveNotifications(): void {
    try {
      // Keep only last 100 notifications
      const notificationsToSave = this.notifications.slice(-100);
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(notificationsToSave));
      this.notifications = notificationsToSave;
    } catch (error) {
      console.error('Failed to save notifications:', error);
    }
  }

  /**
   * Start periodic check for key lifecycle events
   */
  private startPeriodicCheck(): void {
    // Check every hour
    this.checkInterval = setInterval(
      () => {
        this.checkKeyLifecycleEvents();
      },
      60 * 60 * 1000
    );

    // Initial check
    this.checkKeyLifecycleEvents();
  }

  /**
   * Stop periodic check
   */
  stopPeriodicCheck(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  /**
   * Check for key lifecycle events and create notifications
   */
  async checkKeyLifecycleEvents(): Promise<void> {
    try {
      const keysNeedingAttention = await keyService.getKeysNeedingAttention();

      // Check for expiring keys
      for (const key of keysNeedingAttention.expiring) {
        await this.createExpirationNotification(key);
      }

      // Check for expired keys
      for (const key of keysNeedingAttention.expired) {
        await this.createExpiredNotification(key);
      }

      // Check for keys needing rotation
      for (const key of keysNeedingAttention.needingRotation) {
        await this.createRotationNotification(key);
      }

      // Check for keys needing backup
      for (const key of keysNeedingAttention.needingBackup) {
        await this.createBackupNotification(key);
      }

      this.saveNotifications();
    } catch (error) {
      console.error('Failed to check key lifecycle events:', error);
    }
  }

  /**
   * Create expiration warning notification
   */
  private async createExpirationNotification(key: StoredKey): Promise<void> {
    if (!key.expiresAt) return;

    const expiryDate = new Date(key.expiresAt);
    const daysUntilExpiry = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    // Don't create duplicate notifications
    const existingNotification = this.notifications.find(
      (n) => n.keyId === key.id && n.type === 'expiration' && !n.read
    );

    if (existingNotification) return;

    const notification: KeyNotification = {
      id: `exp_${key.id}_${Date.now()}`,
      keyId: key.id,
      keyName: key.name,
      type: 'expiration',
      severity: daysUntilExpiry <= 7 ? 'error' : 'warning',
      title: 'Key Expiring Soon',
      message: `Key "${key.name}" will expire in ${daysUntilExpiry} day${daysUntilExpiry !== 1 ? 's' : ''}`,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired: true,
      actions: [
        {
          id: 'renew',
          label: 'Renew Key',
          action: 'renew',
          primary: true,
        },
        {
          id: 'rotate',
          label: 'Rotate Key',
          action: 'rotate',
        },
        {
          id: 'dismiss',
          label: 'Dismiss',
          action: 'dismiss',
        },
      ],
    };

    this.notifications.push(notification);
    await this.sendNotification(notification);
  }

  /**
   * Create expired key notification
   */
  private async createExpiredNotification(key: StoredKey): Promise<void> {
    // Don't create duplicate notifications
    const existingNotification = this.notifications.find(
      (n) => n.keyId === key.id && n.type === 'expiration' && n.severity === 'error' && !n.read
    );

    if (existingNotification) return;

    const notification: KeyNotification = {
      id: `expired_${key.id}_${Date.now()}`,
      keyId: key.id,
      keyName: key.name,
      type: 'expiration',
      severity: 'error',
      title: 'Key Expired',
      message: `Key "${key.name}" has expired and should not be used`,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired: true,
      actions: [
        {
          id: 'rotate',
          label: 'Rotate Key',
          action: 'rotate',
          primary: true,
        },
        {
          id: 'dismiss',
          label: 'Dismiss',
          action: 'dismiss',
        },
      ],
    };

    this.notifications.push(notification);
    await this.sendNotification(notification);
  }

  /**
   * Create rotation reminder notification
   */
  private async createRotationNotification(key: StoredKey): Promise<void> {
    // Don't create duplicate notifications
    const existingNotification = this.notifications.find(
      (n) => n.keyId === key.id && n.type === 'rotation' && !n.read
    );

    if (existingNotification) return;

    const notification: KeyNotification = {
      id: `rot_${key.id}_${Date.now()}`,
      keyId: key.id,
      keyName: key.name,
      type: 'rotation',
      severity: 'warning',
      title: 'Key Rotation Due',
      message: `Key "${key.name}" is scheduled for rotation`,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired: true,
      actions: [
        {
          id: 'rotate',
          label: 'Rotate Now',
          action: 'rotate',
          primary: true,
        },
        {
          id: 'dismiss',
          label: 'Dismiss',
          action: 'dismiss',
        },
      ],
    };

    this.notifications.push(notification);
    await this.sendNotification(notification);
  }

  /**
   * Create backup reminder notification
   */
  private async createBackupNotification(key: StoredKey): Promise<void> {
    // Don't create duplicate notifications
    const existingNotification = this.notifications.find(
      (n) => n.keyId === key.id && n.type === 'backup' && !n.read
    );

    if (existingNotification) return;

    const notification: KeyNotification = {
      id: `backup_${key.id}_${Date.now()}`,
      keyId: key.id,
      keyName: key.name,
      type: 'backup',
      severity: 'info',
      title: 'Key Backup Recommended',
      message: `Key "${key.name}" should be backed up`,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired: false,
      actions: [
        {
          id: 'backup',
          label: 'Create Backup',
          action: 'backup',
          primary: true,
        },
        {
          id: 'dismiss',
          label: 'Dismiss',
          action: 'dismiss',
        },
      ],
    };

    this.notifications.push(notification);
    await this.sendNotification(notification);
  }

  /**
   * Send notification via enabled channels
   */
  private async sendNotification(notification: KeyNotification): Promise<void> {
    // Browser notification
    if (this.settings.enableBrowserNotifications && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(notification.title, {
          body: notification.message,
          icon: '/favicon.ico',
          tag: notification.id,
        });
      }
    }

    // In-app notification is handled by the UI components
    // Email notifications would be handled by a backend service
  }

  /**
   * Get all notifications
   */
  getNotifications(): KeyNotification[] {
    return [...this.notifications].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  /**
   * Get unread notifications
   */
  getUnreadNotifications(): KeyNotification[] {
    return this.notifications.filter((n) => !n.read);
  }

  /**
   * Get notifications for a specific key
   */
  getKeyNotifications(keyId: string): KeyNotification[] {
    return this.notifications
      .filter((n) => n.keyId === keyId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  /**
   * Mark notification as read
   */
  markAsRead(notificationId: string): void {
    const notification = this.notifications.find((n) => n.id === notificationId);
    if (notification) {
      notification.read = true;
      this.saveNotifications();
    }
  }

  /**
   * Mark all notifications as read
   */
  markAllAsRead(): void {
    this.notifications.forEach((n) => (n.read = true));
    this.saveNotifications();
  }

  /**
   * Dismiss notification
   */
  dismissNotification(notificationId: string): void {
    this.notifications = this.notifications.filter((n) => n.id !== notificationId);
    this.saveNotifications();
  }

  /**
   * Clear all notifications
   */
  clearAllNotifications(): void {
    this.notifications = [];
    this.saveNotifications();
  }

  /**
   * Handle notification action
   */
  async handleNotificationAction(notificationId: string, actionId: string): Promise<void> {
    const notification = this.notifications.find((n) => n.id === notificationId);
    if (!notification) return;

    const action = notification.actions?.find((a) => a.id === actionId);
    if (!action) return;

    switch (action.action) {
      case 'rotate':
        // This would trigger key rotation
        process.env.NODE_ENV === "development" && console.log(`Rotating key ${notification.keyId}`);
        break;
      case 'renew':
        // This would trigger key renewal
        process.env.NODE_ENV === "development" && console.log(`Renewing key ${notification.keyId}`);
        break;
      case 'backup':
        // This would trigger key backup
        process.env.NODE_ENV === "development" && console.log(`Backing up key ${notification.keyId}`);
        break;
      case 'dismiss':
        this.dismissNotification(notificationId);
        break;
    }

    // Mark as read after action
    this.markAsRead(notificationId);
  }

  /**
   * Create custom notification
   */
  createNotification(
    keyId: string,
    keyName: string,
    type: KeyNotification['type'],
    severity: KeyNotification['severity'],
    title: string,
    message: string,
    actionRequired: boolean = false,
    actions?: NotificationAction[]
  ): void {
    const notification: KeyNotification = {
      id: `custom_${keyId}_${Date.now()}`,
      keyId,
      keyName,
      type,
      severity,
      title,
      message,
      timestamp: new Date().toISOString(),
      read: false,
      actionRequired,
      actions,
    };

    this.notifications.push(notification);
    this.saveNotifications();
    this.sendNotification(notification);
  }
}

export const keyNotificationService = new KeyNotificationService();
