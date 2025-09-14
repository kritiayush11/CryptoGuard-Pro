import { Page, expect } from '@playwright/test';

export class NetworkTestHelper {
  constructor(private page: Page) {}

  async navigateToNetworkMonitoring() {
    await this.page.goto('/network/monitoring');
    await this.page.waitForSelector('[data-testid="network-monitor"]');
  }

  async startMonitoring() {
    await this.page.click('[data-testid="start-monitoring-btn"]');
    await this.page.waitForSelector('[data-testid="monitoring-active"]');
  }

  async stopMonitoring() {
    await this.page.click('[data-testid="stop-monitoring-btn"]');
    await this.page.waitForSelector('[data-testid="monitoring-stopped"]');
  }

  async getNetworkStats() {
    await this.page.waitForSelector('[data-testid="network-stats"]');
    const stats = await this.page.textContent('[data-testid="network-stats"]');
    return JSON.parse(stats || '{}');
  }

  async navigateToSSLValidation() {
    await this.page.goto('/network/ssl');
    await this.page.waitForSelector('[data-testid="ssl-validator"]');
  }

  async validateCertificate(hostname: string) {
    await this.page.fill('[data-testid="hostname-input"]', hostname);
    await this.page.click('[data-testid="validate-cert-btn"]');
    await this.page.waitForSelector('[data-testid="cert-validation-result"]');
  }

  async getCertificateInfo() {
    const certInfo = await this.page.textContent('[data-testid="cert-info"]');
    return JSON.parse(certInfo || '{}');
  }

  async navigateToCommunication() {
    await this.page.goto('/network/communication');
    await this.page.waitForSelector('[data-testid="communication-demo"]');
  }

  async startEncryptedChat() {
    await this.page.click('[data-testid="start-chat-btn"]');
    await this.page.waitForSelector('[data-testid="chat-active"]');
  }

  async sendMessage(message: string) {
    await this.page.fill('[data-testid="message-input"]', message);
    await this.page.click('[data-testid="send-message-btn"]');
    await this.page.waitForSelector('[data-testid="message-sent"]');
  }
}
