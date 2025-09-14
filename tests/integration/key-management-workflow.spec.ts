import { test, expect } from '../fixtures/test-fixtures';

test.describe('Key Management Workflow Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/keys');
    await page.waitForSelector('[data-testid="key-dashboard"]');
  });

  test('complete key generation workflow', async ({ page }) => {
    // Navigate to key generation
    await page.click('[data-testid="generate-key-btn"]');
    await page.waitForSelector('[data-testid="key-generation-form"]');

    // Select RSA algorithm
    await page.selectOption('[data-testid="key-algorithm-select"]', 'RSA');

    // Select key size
    await page.selectOption('[data-testid="key-size-select"]', '2048');

    // Set key name
    await page.fill('[data-testid="key-name-input"]', 'Test RSA Key');

    // Generate key
    await page.click('[data-testid="generate-key-submit"]');

    // Wait for key generation to complete
    await page.waitForSelector('[data-testid="key-generated-success"]');

    // Verify key appears in key list
    await page.goto('/keys');
    await expect(page.locator('[data-testid="key-Test RSA Key"]')).toBeVisible();

    // Verify key details
    await page.click('[data-testid="key-Test RSA Key"]');
    await expect(page.locator('[data-testid="key-algorithm"]')).toContainText('RSA');
    await expect(page.locator('[data-testid="key-size"]')).toContainText('2048');
  });

  test('key export and import workflow', async ({ page }) => {
    // First generate a key to export
    await page.click('[data-testid="generate-key-btn"]');
    await page.selectOption('[data-testid="key-algorithm-select"]', 'ECC');
    await page.selectOption('[data-testid="key-size-select"]', '256');
    await page.fill('[data-testid="key-name-input"]', 'Export Test Key');
    await page.click('[data-testid="generate-key-submit"]');
    await page.waitForSelector('[data-testid="key-generated-success"]');

    // Navigate back to key list
    await page.goto('/keys');

    // Export the key
    await page.click('[data-testid="key-Export Test Key"]');
    await page.click('[data-testid="export-key-btn"]');

    // Select export format
    await page.selectOption('[data-testid="export-format-select"]', 'PEM');

    // Set password for export
    await page.fill('[data-testid="export-password-input"]', 'testpassword123');

    // Export key
    await page.click('[data-testid="confirm-export-btn"]');

    // Wait for export to complete and get exported data
    await page.waitForSelector('[data-testid="export-complete"]');
    const exportedKey = await page.textContent('[data-testid="exported-key-data"]');
    expect(exportedKey).toBeTruthy();

    // Now test import
    await page.click('[data-testid="import-key-btn"]');
    await page.waitForSelector('[data-testid="key-import-form"]');

    // Paste exported key
    await page.fill('[data-testid="import-key-data"]', exportedKey!);

    // Enter password
    await page.fill('[data-testid="import-password-input"]', 'testpassword123');

    // Set imported key name
    await page.fill('[data-testid="import-key-name"]', 'Imported Test Key');

    // Import key
    await page.click('[data-testid="import-key-submit"]');

    // Verify import success
    await page.waitForSelector('[data-testid="import-success"]');

    // Verify imported key appears in list
    await expect(page.locator('[data-testid="key-Imported Test Key"]')).toBeVisible();
  });

  test('key lifecycle management workflow', async ({ page }) => {
    // Generate a key with expiration
    await page.click('[data-testid="generate-key-btn"]');
    await page.selectOption('[data-testid="key-algorithm-select"]', 'AES');
    await page.selectOption('[data-testid="key-size-select"]', '256');
    await page.fill('[data-testid="key-name-input"]', 'Lifecycle Test Key');

    // Set expiration date (30 days from now)
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);
    await page.fill('[data-testid="key-expiration-input"]', futureDate.toISOString().split('T')[0]);

    await page.click('[data-testid="generate-key-submit"]');
    await page.waitForSelector('[data-testid="key-generated-success"]');

    // Navigate to key list
    await page.goto('/keys');

    // Verify key shows expiration info
    await page.click('[data-testid="key-Lifecycle Test Key"]');
    await expect(page.locator('[data-testid="key-expiration"]')).toBeVisible();

    // Test key rotation
    await page.click('[data-testid="rotate-key-btn"]');
    await page.waitForSelector('[data-testid="rotation-confirm-dialog"]');
    await page.click('[data-testid="confirm-rotation-btn"]');

    // Wait for rotation to complete
    await page.waitForSelector('[data-testid="rotation-complete"]');

    // Verify new key version exists
    await expect(page.locator('[data-testid="key-version"]')).toContainText('2');

    // Test key deactivation
    await page.click('[data-testid="deactivate-key-btn"]');
    await page.waitForSelector('[data-testid="deactivation-confirm-dialog"]');
    await page.click('[data-testid="confirm-deactivation-btn"]');

    // Verify key is marked as inactive
    await page.waitForSelector('[data-testid="key-status-inactive"]');

    // Test key deletion
    await page.click('[data-testid="delete-key-btn"]');
    await page.waitForSelector('[data-testid="deletion-confirm-dialog"]');
    await page.fill('[data-testid="deletion-confirm-input"]', 'DELETE');
    await page.click('[data-testid="confirm-deletion-btn"]');

    // Verify key is removed from list
    await page.waitForSelector('[data-testid="deletion-complete"]');
    await expect(page.locator('[data-testid="key-Lifecycle Test Key"]')).not.toBeVisible();
  });
});
