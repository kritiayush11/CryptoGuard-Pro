import { Page, expect } from '@playwright/test';

export class CryptoTestHelper {
  constructor(private page: Page) {}

  async navigateToEncryption() {
    await this.page.goto('/encryption/playground');
    await this.page.waitForSelector('[data-testid="encryption-playground"]');
  }

  async selectAlgorithm(algorithm: string) {
    await this.page.selectOption('[data-testid="algorithm-select"]', algorithm);
    await this.page.waitForTimeout(500); // Wait for UI update
  }

  async enterPlaintext(text: string) {
    await this.page.fill('[data-testid="plaintext-input"]', text);
  }

  async generateKey() {
    await this.page.click('[data-testid="generate-key-btn"]');
    await this.page.waitForSelector('[data-testid="key-generated"]');
  }

  async encrypt() {
    await this.page.click('[data-testid="encrypt-btn"]');
    await this.page.waitForSelector('[data-testid="encryption-result"]');
  }

  async getEncryptedText(): Promise<string> {
    return (await this.page.textContent('[data-testid="encrypted-output"]')) || '';
  }

  async decrypt() {
    await this.page.click('[data-testid="decrypt-btn"]');
    await this.page.waitForSelector('[data-testid="decryption-result"]');
  }

  async getDecryptedText(): Promise<string> {
    return (await this.page.textContent('[data-testid="decrypted-output"]')) || '';
  }

  async uploadFile(filePath: string) {
    const fileInput = this.page.locator('[data-testid="file-input"]');
    await fileInput.setInputFiles(filePath);
    await this.page.waitForSelector('[data-testid="file-uploaded"]');
  }

  async waitForFileProcessing() {
    await this.page.waitForSelector('[data-testid="processing-complete"]', {
      timeout: 30000,
    });
  }
}
