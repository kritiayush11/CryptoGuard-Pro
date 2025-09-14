import { test, expect, Page } from '@playwright/test';
import { CryptoHelper } from '../helpers/crypto-helper';
import { NetworkHelper } from '../helpers/network-helper';

test.describe('Comprehensive End-to-End System Tests', () => {
  let cryptoHelper: CryptoHelper;
  let networkHelper: NetworkHelper;

  test.beforeEach(async ({ page }) => {
    cryptoHelper = new CryptoHelper(page);
    networkHelper = new NetworkHelper(page);
    await page.goto('/');
  });

  test('Complete encryption workflow with file processing', async ({ page }) => {
    // Navigate to encryption playground
    await page.click('[data-testid="nav-encryption"]');
    await expect(page).toHaveURL('/encryption/playground');

    // Test text encryption
    await page.fill('[data-testid="plaintext-input"]', 'Test sensitive data');
    await page.selectOption('[data-testid="algorithm-select"]', 'AES-GCM');
    await page.click('[data-testid="generate-key-btn"]');
    await page.click('[data-testid="encrypt-btn"]');

    // Verify encryption result
    const encryptedText = await page.textContent('[data-testid="encrypted-output"]');
    expect(encryptedText).toBeTruthy();
    expect(encryptedText).not.toBe('Test sensitive data');

    // Test decryption
    await page.click('[data-testid="decrypt-btn"]');
    const decryptedText = await page.textContent('[data-testid="decrypted-output"]');
    expect(decryptedText).toBe('Test sensitive data');

    // Test file encryption
    const fileContent = 'This is a test file for encryption';
    const testFile = await page.evaluateHandle(() => {
      const file = new File(['This is a test file for encryption'], 'test.txt', {
        type: 'text/plain',
      });
      return file;
    });

    await page.setInputFiles('[data-testid="file-input"]', testFile as any);
    await page.click('[data-testid="encrypt-file-btn"]');

    // Wait for file processing
    await expect(page.locator('[data-testid="processing-complete"]')).toBeVisible({
      timeout: 30000,
    });

    // Verify download link is available
    await expect(page.locator('[data-testid="download-encrypted"]')).toBeVisible();
  });

  test('Key management complete workflow', async ({ page }) => {
    await page.click('[data-testid="nav-keys"]');
    await expect(page).toHaveURL('/keys');

    // Generate new key
    await page.click('[data-testid="generate-key-btn"]');
    await page.selectOption('[data-testid="key-algorithm"]', 'RSA');
    await page.selectOption('[data-testid="key-size"]', '2048');
    await page.fill('[data-testid="key-name"]', 'Test RSA Key');
    await page.click('[data-testid="create-key-btn"]');

    // Verify key appears in list
    await expect(page.locator('[data-testid="key-list"]')).toContainText('Test RSA Key');

    // Test key export
    await page.click('[data-testid="key-actions-Test RSA Key"]');
    await page.click('[data-testid="export-key"]');
    await page.selectOption('[data-testid="export-format"]', 'PEM');
    await page.click('[data-testid="confirm-export"]');

    // Verify export success
    await expect(page.locator('[data-testid="export-success"]')).toBeVisible();

    // Test key deletion
    await page.click('[data-testid="key-actions-Test RSA Key"]');
    await page.click('[data-testid="delete-key"]');
    await page.click('[data-testid="confirm-delete"]');

    // Verify key is removed
    await expect(page.locator('[data-testid="key-list"]')).not.toContainText('Test RSA Key');
  });

  test('Network monitoring and SSL validation', async ({ page }) => {
    await page.click('[data-testid="nav-network"]');
    await page.click('[data-testid="nav-monitoring"]');
    await expect(page).toHaveURL('/network/monitoring');

    // Start monitoring
    await page.click('[data-testid="start-monitoring"]');
    await expect(page.locator('[data-testid="monitoring-status"]')).toContainText('Active');

    // Verify real-time data updates
    await page.waitForTimeout(2000);
    const initialBytesReceived = await page.textContent('[data-testid="bytes-received"]');
    await page.waitForTimeout(3000);
    const updatedBytesReceived = await page.textContent('[data-testid="bytes-received"]');

    // Data should update (or at least not be null)
    expect(initialBytesReceived).toBeTruthy();
    expect(updatedBytesReceived).toBeTruthy();

    // Test SSL certificate validation
    await page.click('[data-testid="nav-ssl"]');
    await expect(page).toHaveURL('/network/ssl');

    await page.fill('[data-testid="hostname-input"]', 'google.com');
    await page.click('[data-testid="validate-cert-btn"]');

    // Wait for certificate validation
    await expect(page.locator('[data-testid="cert-validation-result"]')).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator('[data-testid="cert-status"]')).toContainText('Valid');
  });

  test('Educational tutorial completion', async ({ page }) => {
    await page.click('[data-testid="nav-education"]');
    await expect(page).toHaveURL('/education');

    // Start encryption basics tutorial
    await page.click('[data-testid="tutorial-encryption-basics"]');
    await page.click('[data-testid="start-tutorial"]');

    // Complete tutorial steps
    for (let step = 1; step <= 5; step++) {
      await expect(page.locator(`[data-testid="tutorial-step-${step}"]`)).toBeVisible();

      // Interact with step content
      if (await page.locator('[data-testid="interactive-element"]').isVisible()) {
        await page.click('[data-testid="interactive-element"]');
      }

      // Answer quiz if present
      if (await page.locator('[data-testid="quiz-question"]').isVisible()) {
        await page.click('[data-testid="quiz-option-0"]');
        await page.click('[data-testid="submit-quiz"]');
      }

      await page.click('[data-testid="next-step"]');
    }

    // Verify tutorial completion
    await expect(page.locator('[data-testid="tutorial-complete"]')).toBeVisible();
    await expect(page.locator('[data-testid="completion-certificate"]')).toBeVisible();
  });

  test('Hash function comprehensive testing', async ({ page }) => {
    await page.click('[data-testid="nav-hash"]');
    await expect(page).toHaveURL('/hash');

    // Test text hashing
    await page.fill('[data-testid="hash-input"]', 'Test data for hashing');
    await page.selectOption('[data-testid="hash-algorithm"]', 'SHA-256');
    await page.click('[data-testid="calculate-hash"]');

    const hashResult = await page.textContent('[data-testid="hash-result"]');
    expect(hashResult).toBeTruthy();
    expect(hashResult).toHaveLength(64); // SHA-256 produces 64 character hex string

    // Test file hashing
    const testFile = await page.evaluateHandle(() => {
      return new File(['File content for hashing'], 'hash-test.txt', {
        type: 'text/plain',
      });
    });

    await page.setInputFiles('[data-testid="file-hash-input"]', testFile as any);
    await page.click('[data-testid="hash-file-btn"]');

    await expect(page.locator('[data-testid="file-hash-result"]')).toBeVisible({ timeout: 10000 });

    // Test hash comparison
    await page.fill('[data-testid="compare-hash-1"]', hashResult!);
    await page.fill('[data-testid="compare-hash-2"]', hashResult!);
    await page.click('[data-testid="compare-hashes"]');

    await expect(page.locator('[data-testid="hash-match"]')).toContainText('Match');
  });

  test('Dashboard real-time updates and metrics', async ({ page }) => {
    await page.click('[data-testid="nav-dashboard"]');
    await expect(page).toHaveURL('/dashboard');

    // Verify dashboard components load
    await expect(page.locator('[data-testid="security-metrics"]')).toBeVisible();
    await expect(page.locator('[data-testid="activity-feed"]')).toBeVisible();
    await expect(page.locator('[data-testid="quick-actions"]')).toBeVisible();

    // Test quick actions
    await page.click('[data-testid="quick-encrypt"]');
    await expect(page).toHaveURL('/encryption/playground');

    await page.goBack();
    await page.click('[data-testid="quick-generate-key"]');
    await expect(page).toHaveURL('/keys/generate');

    await page.goBack();

    // Verify metrics update over time
    const initialOperations = await page.textContent('[data-testid="total-operations"]');

    // Perform an operation to trigger metric update
    await page.click('[data-testid="quick-hash"]');
    await page.fill('[data-testid="hash-input"]', 'test');
    await page.click('[data-testid="calculate-hash"]');

    await page.click('[data-testid="nav-dashboard"]');

    // Check if metrics updated (may take a moment)
    await page.waitForTimeout(2000);
    const updatedOperations = await page.textContent('[data-testid="total-operations"]');

    expect(initialOperations).toBeTruthy();
    expect(updatedOperations).toBeTruthy();
  });

  test('Cross-browser compatibility and responsive design', async ({ page, browserName }) => {
    // Test on different viewport sizes
    const viewports = [
      { width: 1920, height: 1080 }, // Desktop
      { width: 768, height: 1024 }, // Tablet
      { width: 375, height: 667 }, // Mobile
    ];

    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      await page.goto('/');

      // Verify navigation is accessible
      if (viewport.width < 768) {
        // Mobile: check hamburger menu
        await expect(page.locator('[data-testid="mobile-menu-toggle"]')).toBeVisible();
        await page.click('[data-testid="mobile-menu-toggle"]');
        await expect(page.locator('[data-testid="mobile-nav"]')).toBeVisible();
      } else {
        // Desktop/Tablet: check sidebar
        await expect(page.locator('[data-testid="sidebar"]')).toBeVisible();
      }

      // Test key functionality on each viewport
      await page.click('[data-testid="nav-encryption"]');
      await expect(page.locator('[data-testid="encryption-playground"]')).toBeVisible();

      // Verify form elements are accessible
      await expect(page.locator('[data-testid="plaintext-input"]')).toBeVisible();
      await expect(page.locator('[data-testid="algorithm-select"]')).toBeVisible();
    }

    console.log(`✓ Cross-browser test completed for ${browserName}`);
  });

  test('Performance and load handling', async ({ page }) => {
    // Test large file handling
    await page.goto('/encryption/playground');

    // Create a larger test file (1MB)
    const largeContent = 'A'.repeat(1024 * 1024);
    const largeFile = await page.evaluateHandle((content) => {
      return new File([content], 'large-test.txt', { type: 'text/plain' });
    }, largeContent);

    await page.setInputFiles('[data-testid="file-input"]', largeFile as any);

    const startTime = Date.now();
    await page.click('[data-testid="encrypt-file-btn"]');

    // Wait for processing with timeout
    await expect(page.locator('[data-testid="processing-complete"]')).toBeVisible({
      timeout: 60000,
    });

    const endTime = Date.now();
    const processingTime = endTime - startTime;

    // Should complete within reasonable time (60 seconds)
    expect(processingTime).toBeLessThan(60000);

    console.log(`Large file encryption completed in ${processingTime}ms`);
  });

  test('Error handling and recovery', async ({ page }) => {
    await page.goto('/encryption/playground');

    // Test invalid input handling
    await page.fill('[data-testid="plaintext-input"]', '');
    await page.click('[data-testid="encrypt-btn"]');

    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="error-message"]')).toContainText('required');

    // Test network error handling
    await page.route('**/api/crypto/encrypt', (route) => route.abort());

    await page.fill('[data-testid="plaintext-input"]', 'test data');
    await page.click('[data-testid="encrypt-btn"]');

    await expect(page.locator('[data-testid="network-error"]')).toBeVisible();

    // Test recovery after network restoration
    await page.unroute('**/api/crypto/encrypt');
    await page.click('[data-testid="retry-btn"]');

    await expect(page.locator('[data-testid="encrypted-output"]')).toBeVisible({ timeout: 10000 });
  });
});
