import { test, expect } from '../fixtures/test-fixtures';

test.describe('Visual Regression Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Set consistent viewport
    await page.setViewportSize({ width: 1280, height: 720 });
  });

  test('dashboard visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/dashboard');
    await page.waitForSelector('[data-testid="dashboard"]');

    // Wait for all data to load
    await page.waitForSelector('[data-testid="security-metrics"]');
    await page.waitForSelector('[data-testid="activity-feed"]');

    // Hide dynamic elements (timestamps, real-time data)
    await visualHelper.hideElements([
      '[data-testid="current-time"]',
      '[data-testid="live-metrics"]',
      '[data-testid="activity-timestamp"]',
    ]);

    await visualHelper.waitForAnimation();

    // Take screenshot and compare
    const comparison = await visualHelper.compareScreenshot('dashboard-main');
    expect(comparison.match).toBe(true);
  });

  test('encryption playground visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/encryption/playground');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    // Set consistent state
    await page.selectOption('[data-testid="algorithm-select"]', 'AES-GCM');
    await page.fill('[data-testid="plaintext-input"]', 'Visual test content');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('encryption-playground');
    expect(comparison.match).toBe(true);
  });

  test('key management interface visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/keys');
    await page.waitForSelector('[data-testid="key-dashboard"]');

    // Hide dynamic elements
    await visualHelper.hideElements([
      '[data-testid="key-creation-date"]',
      '[data-testid="key-last-used"]',
    ]);

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('key-management');
    expect(comparison.match).toBe(true);
  });

  test('network monitoring visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/network/monitoring');
    await page.waitForSelector('[data-testid="network-monitor"]');

    // Hide real-time data
    await visualHelper.hideElements([
      '[data-testid="live-stats"]',
      '[data-testid="connection-timestamps"]',
      '[data-testid="real-time-chart"]',
    ]);

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('network-monitoring');
    expect(comparison.match).toBe(true);
  });

  test('education hub visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/education');
    await page.waitForSelector('[data-testid="education-hub"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('education-hub');
    expect(comparison.match).toBe(true);
  });

  test('responsive design consistency - mobile', async ({ page, visualHelper }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    await page.goto('/');
    await page.waitForSelector('[data-testid="main-layout"]');

    // Test mobile navigation
    await page.click('[data-testid="mobile-menu-toggle"]');
    await page.waitForSelector('[data-testid="mobile-nav"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('mobile-navigation');
    expect(comparison.match).toBe(true);
  });

  test('responsive design consistency - tablet', async ({ page, visualHelper }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });

    await page.goto('/encryption/playground');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('tablet-encryption');
    expect(comparison.match).toBe(true);
  });

  test('dark theme visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="main-layout"]');

    // Switch to dark theme
    await page.click('[data-testid="theme-toggle"]');
    await page.waitForSelector('[data-theme="dark"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('dark-theme-dashboard');
    expect(comparison.match).toBe(true);
  });

  test('high contrast mode visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="main-layout"]');

    // Enable high contrast mode
    await page.click('[data-testid="accessibility-menu"]');
    await page.click('[data-testid="high-contrast-toggle"]');
    await page.waitForSelector('[data-contrast="high"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('high-contrast-mode');
    expect(comparison.match).toBe(true);
  });

  test('error states visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/encryption/playground');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    // Trigger error state
    await page.fill('[data-testid="plaintext-input"]', '');
    await page.click('[data-testid="encrypt-btn"]');
    await page.waitForSelector('[data-testid="error-message"]');

    await visualHelper.waitForAnimation();

    const comparison = await visualHelper.compareScreenshot('error-state');
    expect(comparison.match).toBe(true);
  });

  test('loading states visual consistency', async ({ page, visualHelper }) => {
    await page.goto('/encryption/playground');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    // Set up for loading state
    await page.selectOption('[data-testid="algorithm-select"]', 'RSA');
    await page.fill('[data-testid="plaintext-input"]', 'Loading test content');

    // Trigger loading state and capture quickly
    await page.click('[data-testid="generate-key-btn"]');
    await page.waitForSelector('[data-testid="key-generating"]');

    const comparison = await visualHelper.compareScreenshot('loading-state');
    expect(comparison.match).toBe(true);
  });
});
