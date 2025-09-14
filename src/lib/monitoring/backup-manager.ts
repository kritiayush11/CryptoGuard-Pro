/**
 * Backup Manager for User Data and Configurations
 * Handles backup, restore, and synchronization of user data
 */

export interface BackupData {
  id: string;
  timestamp: number;
  version: string;
  type: 'manual' | 'automatic' | 'scheduled';
  size: number;
  checksum: string;
  data: {
    userPreferences: Record<string, any>;
    keyStore: Record<string, any>;
    configurations: Record<string, any>;
    sessionData: Record<string, any>;
    customSettings: Record<string, any>;
  };
  metadata: {
    userAgent: string;
    url: string;
    userId?: string;
    deviceId: string;
  };
}

export interface BackupConfig {
  enabled: boolean;
  autoBackup: boolean;
  backupInterval: number; // in milliseconds
  maxBackups: number;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  remoteSync: boolean;
  syncEndpoint?: string;
}

export interface RestoreOptions {
  includePreferences: boolean;
  includeKeys: boolean;
  includeConfigurations: boolean;
  includeSessionData: boolean;
  overwriteExisting: boolean;
}

class BackupManager {
  private config: BackupConfig;
  private backups: BackupData[] = [];
  private backupTimer: NodeJS.Timeout | null = null;
  private deviceId: string;
  private encryptionKey: CryptoKey | null = null;

  constructor() {
    this.config = this.getDefaultConfig();
    this.deviceId = this.generateDeviceId();
    this.loadBackups();
    this.initializeEncryption();
    this.startAutoBackup();
  }

  /**
   * Get default backup configuration
   */
  private getDefaultConfig(): BackupConfig {
    return {
      enabled: true,
      autoBackup: true,
      backupInterval: 30 * 60 * 1000, // 30 minutes
      maxBackups: 10,
      compressionEnabled: true,
      encryptionEnabled: true,
      remoteSync: false,
      syncEndpoint: '/api/backup/sync',
    };
  }

  /**
   * Generate unique device ID
   */
  private generateDeviceId(): string {
    let deviceId = localStorage.getItem('cryptoguard_device_id');
    if (!deviceId) {
      // Use cryptographically secure random number generation
      const randomArray = new Uint32Array(1);
      crypto.getRandomValues(randomArray);
      const secureRandom = randomArray[0] / (0xffffffff + 1);
      deviceId = `device_${Date.now()}_${secureRandom.toString(36).substr(2, 9)}`;
      localStorage.setItem('cryptoguard_device_id', deviceId);
    }
    return deviceId;
  }

  /**
   * Initialize encryption for backups
   */
  private async initializeEncryption(): Promise<void> {
    if (!this.config.encryptionEnabled || typeof window === 'undefined' || !window.crypto?.subtle) {
      return;
    }

    try {
      // Try to load existing key
      const storedKey = localStorage.getItem('cryptoguard_backup_key');
      if (storedKey) {
        const keyData = JSON.parse(storedKey);
        this.encryptionKey = await window.crypto.subtle.importKey(
          'jwk',
          keyData,
          { name: 'AES-GCM' },
          false,
          ['encrypt', 'decrypt']
        );
      } else {
        // Generate new key
        this.encryptionKey = await window.crypto.subtle.generateKey(
          { name: 'AES-GCM', length: 256 },
          true,
          ['encrypt', 'decrypt']
        );

        // Store key
        const exportedKey = await window.crypto.subtle.exportKey('jwk', this.encryptionKey);
        localStorage.setItem('cryptoguard_backup_key', JSON.stringify(exportedKey));
      }
    } catch (error) {
      console.error('Failed to initialize backup encryption:', error);
      this.config.encryptionEnabled = false;
    }
  }

  /**
   * Load existing backups from storage
   */
  private loadBackups(): void {
    try {
      const storedBackups = localStorage.getItem('cryptoguard_backups');
      if (storedBackups) {
        this.backups = JSON.parse(storedBackups);
      }
    } catch (error) {
      console.error('Failed to load backups:', error);
      this.backups = [];
    }
  }

  /**
   * Save backups to storage
   */
  private saveBackups(): void {
    try {
      localStorage.setItem('cryptoguard_backups', JSON.stringify(this.backups));
    } catch (error) {
      console.error('Failed to save backups:', error);
    }
  }

  /**
   * Start automatic backup
   */
  private startAutoBackup(): void {
    if (!this.config.enabled || !this.config.autoBackup) return;

    this.backupTimer = setInterval(() => {
      this.createBackup('automatic');
    }, this.config.backupInterval);

    // Backup on page unload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.createBackup('automatic');
      });
    }
  }

  /**
   * Collect data for backup
   */
  private async collectBackupData(): Promise<BackupData['data']> {
    const data: BackupData['data'] = {
      userPreferences: {},
      keyStore: {},
      configurations: {},
      sessionData: {},
      customSettings: {},
    };

    try {
      // Collect user preferences
      const preferences = localStorage.getItem('cryptoguard_preferences');
      if (preferences) {
        data.userPreferences = JSON.parse(preferences);
      }

      // Collect key store (encrypted keys only, not raw keys)
      const keyStore = localStorage.getItem('cryptoguard_keystore');
      if (keyStore) {
        data.keyStore = JSON.parse(keyStore);
      }

      // Collect configurations
      const configs = localStorage.getItem('cryptoguard_config');
      if (configs) {
        data.configurations = JSON.parse(configs);
      }

      // Collect session data (non-sensitive only)
      const sessionData = sessionStorage.getItem('cryptoguard_session');
      if (sessionData) {
        const parsed = JSON.parse(sessionData);
        // Filter out sensitive session data
        data.sessionData = {
          theme: parsed.theme,
          language: parsed.language,
          lastActivity: parsed.lastActivity,
          preferences: parsed.preferences,
        };
      }

      // Collect custom settings
      const customSettings = localStorage.getItem('cryptoguard_custom');
      if (customSettings) {
        data.customSettings = JSON.parse(customSettings);
      }
    } catch (error) {
      console.error('Failed to collect backup data:', error);
    }

    return data;
  }

  /**
   * Calculate data checksum
   */
  private async calculateChecksum(data: string): Promise<string> {
    if (typeof window === 'undefined' || !window.crypto?.subtle) {
      // Fallback simple hash
      let hash = 0;
      for (let i = 0; i < data.length; i++) {
        const char = data.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash = hash & hash; // Convert to 32-bit integer
      }
      return hash.toString(16);
    }

    try {
      const encoder = new TextEncoder();
      const dataBuffer = encoder.encode(data);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', dataBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
      console.error('Failed to calculate checksum:', error);
      return 'unknown';
    }
  }

  /**
   * Compress data
   */
  private async compressData(data: string): Promise<string> {
    if (!this.config.compressionEnabled) return data;

    try {
      // Simple compression using built-in compression
      if ('CompressionStream' in window) {
        const stream = new CompressionStream('gzip');
        const writer = stream.writable.getWriter();
        const reader = stream.readable.getReader();

        writer.write(new TextEncoder().encode(data));
        writer.close();

        const chunks: Uint8Array[] = [];
        let done = false;

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) chunks.push(value);
        }

        const compressed = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
        let offset = 0;
        for (const chunk of chunks) {
          compressed.set(chunk, offset);
          offset += chunk.length;
        }

        return btoa(String.fromCharCode(...compressed));
      }
    } catch (error) {
      console.error('Compression failed, using uncompressed data:', error);
    }

    return data;
  }

  /**
   * Decompress data
   */
  private async decompressData(compressedData: string): Promise<string> {
    if (!this.config.compressionEnabled) return compressedData;

    try {
      if ('DecompressionStream' in window) {
        const compressed = Uint8Array.from(atob(compressedData), (c) => c.charCodeAt(0));
        const stream = new DecompressionStream('gzip');
        const writer = stream.writable.getWriter();
        const reader = stream.readable.getReader();

        writer.write(compressed);
        writer.close();

        const chunks: Uint8Array[] = [];
        let done = false;

        while (!done) {
          const { value, done: readerDone } = await reader.read();
          done = readerDone;
          if (value) chunks.push(value);
        }

        const decompressed = new Uint8Array(chunks.reduce((acc, chunk) => acc + chunk.length, 0));
        let offset = 0;
        for (const chunk of chunks) {
          decompressed.set(chunk, offset);
          offset += chunk.length;
        }

        return new TextDecoder().decode(decompressed);
      }
    } catch (error) {
      console.error('Decompression failed:', error);
    }

    return compressedData;
  }

  /**
   * Encrypt backup data
   */
  private async encryptData(data: string): Promise<string> {
    if (!this.config.encryptionEnabled || !this.encryptionKey) return data;

    try {
      const encoder = new TextEncoder();
      const dataBuffer = encoder.encode(data);
      const iv = window.crypto.getRandomValues(new Uint8Array(12));

      const encrypted = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        this.encryptionKey,
        dataBuffer
      );

      const encryptedArray = new Uint8Array(encrypted);
      const combined = new Uint8Array(iv.length + encryptedArray.length);
      combined.set(iv);
      combined.set(encryptedArray, iv.length);

      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      console.error('Encryption failed:', error);
      return data;
    }
  }

  /**
   * Decrypt backup data
   */
  private async decryptData(encryptedData: string): Promise<string> {
    if (!this.config.encryptionEnabled || !this.encryptionKey) return encryptedData;

    try {
      const combined = Uint8Array.from(atob(encryptedData), (c) => c.charCodeAt(0));
      const iv = combined.slice(0, 12);
      const encrypted = combined.slice(12);

      const decrypted = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        this.encryptionKey,
        encrypted
      );

      return new TextDecoder().decode(decrypted);
    } catch (error) {
      console.error('Decryption failed:', error);
      return encryptedData;
    }
  }

  /**
   * Create a backup
   */
  public async createBackup(type: BackupData['type'] = 'manual'): Promise<string> {
    if (!this.config.enabled) {
      throw new Error('Backup is disabled');
    }

    try {
      const data = await this.collectBackupData();
      let dataString = JSON.stringify(data);

      // Compress data
      dataString = await this.compressData(dataString);

      // Encrypt data
      dataString = await this.encryptData(dataString);

      const checksum = await this.calculateChecksum(dataString);

      const backup: BackupData = {
        id: this.generateBackupId(),
        timestamp: Date.now(),
        version: '1.0.0',
        type,
        size: dataString.length,
        checksum,
        data: JSON.parse(await this.decryptData(await this.decompressData(dataString))),
        metadata: {
          userAgent: navigator.userAgent,
          url: window.location.href,
          deviceId: this.deviceId,
        },
      };

      this.backups.unshift(backup);

      // Limit number of backups
      if (this.backups.length > this.config.maxBackups) {
        this.backups = this.backups.slice(0, this.config.maxBackups);
      }

      this.saveBackups();

      // Sync to remote if enabled
      if (this.config.remoteSync) {
        await this.syncToRemote(backup);
      }

      return backup.id;
    } catch (error) {
      console.error('Failed to create backup:', error);
      throw error;
    }
  }

  /**
   * Restore from backup
   */
  public async restoreBackup(backupId: string, options: RestoreOptions): Promise<void> {
    const backup = this.backups.find((b) => b.id === backupId);
    if (!backup) {
      throw new Error('Backup not found');
    }

    try {
      const data = backup.data;

      if (options.includePreferences && data.userPreferences) {
        if (options.overwriteExisting) {
          localStorage.setItem('cryptoguard_preferences', JSON.stringify(data.userPreferences));
        } else {
          const existing = localStorage.getItem('cryptoguard_preferences');
          const merged = existing
            ? { ...JSON.parse(existing), ...data.userPreferences }
            : data.userPreferences;
          localStorage.setItem('cryptoguard_preferences', JSON.stringify(merged));
        }
      }

      if (options.includeKeys && data.keyStore) {
        if (options.overwriteExisting) {
          localStorage.setItem('cryptoguard_keystore', JSON.stringify(data.keyStore));
        } else {
          const existing = localStorage.getItem('cryptoguard_keystore');
          const merged = existing ? { ...JSON.parse(existing), ...data.keyStore } : data.keyStore;
          localStorage.setItem('cryptoguard_keystore', JSON.stringify(merged));
        }
      }

      if (options.includeConfigurations && data.configurations) {
        if (options.overwriteExisting) {
          localStorage.setItem('cryptoguard_config', JSON.stringify(data.configurations));
        } else {
          const existing = localStorage.getItem('cryptoguard_config');
          const merged = existing
            ? { ...JSON.parse(existing), ...data.configurations }
            : data.configurations;
          localStorage.setItem('cryptoguard_config', JSON.stringify(merged));
        }
      }

      if (options.includeSessionData && data.sessionData) {
        if (options.overwriteExisting) {
          sessionStorage.setItem('cryptoguard_session', JSON.stringify(data.sessionData));
        } else {
          const existing = sessionStorage.getItem('cryptoguard_session');
          const merged = existing
            ? { ...JSON.parse(existing), ...data.sessionData }
            : data.sessionData;
          sessionStorage.setItem('cryptoguard_session', JSON.stringify(merged));
        }
      }

      // Trigger page reload to apply restored settings
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    } catch (error) {
      console.error('Failed to restore backup:', error);
      throw error;
    }
  }

  /**
   * Delete a backup
   */
  public deleteBackup(backupId: string): void {
    this.backups = this.backups.filter((b) => b.id !== backupId);
    this.saveBackups();
  }

  /**
   * Get all backups
   */
  public getBackups(): BackupData[] {
    return [...this.backups];
  }

  /**
   * Export backup
   */
  public async exportBackup(backupId: string): Promise<string> {
    const backup = this.backups.find((b) => b.id === backupId);
    if (!backup) {
      throw new Error('Backup not found');
    }

    return JSON.stringify(backup, null, 2);
  }

  /**
   * Import backup
   */
  public async importBackup(backupData: string): Promise<string> {
    try {
      const backup: BackupData = JSON.parse(backupData);

      // Validate backup structure
      if (!backup.id || !backup.timestamp || !backup.data) {
        throw new Error('Invalid backup format');
      }

      // Generate new ID to avoid conflicts
      backup.id = this.generateBackupId();
      backup.timestamp = Date.now();

      this.backups.unshift(backup);
      this.saveBackups();

      return backup.id;
    } catch (error) {
      console.error('Failed to import backup:', error);
      throw error;
    }
  }

  /**
   * Sync backup to remote server
   */
  private async syncToRemote(backup: BackupData): Promise<void> {
    if (!this.config.syncEndpoint) return;

    try {
      await fetch(this.config.syncEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(backup),
      });
    } catch (error) {
      console.error('Failed to sync backup to remote:', error);
    }
  }

  /**
   * Generate unique backup ID
   */
  private generateBackupId(): string {
    const randomBytes = new Uint8Array(6);
    crypto.getRandomValues(randomBytes);
    const randomString = Array.from(randomBytes, (byte) => byte.toString(36)).join('');
    return `backup_${Date.now()}_${randomString}`;
  }

  /**
   * Update backup configuration
   */
  public updateConfig(newConfig: Partial<BackupConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Restart auto backup if interval changed
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
    }

    if (this.config.enabled && this.config.autoBackup) {
      this.startAutoBackup();
    }
  }

  /**
   * Get backup statistics
   */
  public getStats(): Record<string, any> {
    const totalSize = this.backups.reduce((sum, backup) => sum + backup.size, 0);
    const backupsByType = this.backups.reduce(
      (acc, backup) => {
        acc[backup.type] = (acc[backup.type] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    return {
      totalBackups: this.backups.length,
      totalSize,
      averageSize: this.backups.length > 0 ? totalSize / this.backups.length : 0,
      backupsByType,
      oldestBackup:
        this.backups.length > 0 ? Math.min(...this.backups.map((b) => b.timestamp)) : null,
      newestBackup:
        this.backups.length > 0 ? Math.max(...this.backups.map((b) => b.timestamp)) : null,
      config: this.config,
    };
  }

  /**
   * Clean up and destroy
   */
  public destroy(): void {
    if (this.backupTimer) {
      clearInterval(this.backupTimer);
    }
  }
}

// Singleton instance
export const backupManager = new BackupManager();

// React hook for using backup manager
export function useBackupManager() {
  const [backups, setBackups] = React.useState<BackupData[]>([]);
  const [stats, setStats] = React.useState<Record<string, any>>({});

  React.useEffect(() => {
    const updateData = () => {
      setBackups(backupManager.getBackups());
      setStats(backupManager.getStats());
    };

    updateData();

    // Update every minute
    const interval = setInterval(updateData, 60000);

    return () => clearInterval(interval);
  }, []);

  return {
    backups,
    stats,
    createBackup: backupManager.createBackup.bind(backupManager),
    restoreBackup: backupManager.restoreBackup.bind(backupManager),
    deleteBackup: backupManager.deleteBackup.bind(backupManager),
    exportBackup: backupManager.exportBackup.bind(backupManager),
    importBackup: backupManager.importBackup.bind(backupManager),
    updateConfig: backupManager.updateConfig.bind(backupManager),
  };
}
