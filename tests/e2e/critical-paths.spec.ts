import { test, expect } from '../fixtures/test-fixtures';

test.describe('Critical Path End-to-End Tests', () => {
  test('complete user journey: dashboard to encryption to key management', async ({
    page,
    cryptoHelper,
  }) => {
    // Start from dashboard
    await page.goto('/dashboard');
    await page.waitForSelector('[data-testid="dashboard"]');

    // Verify dashboard loads with metrics
    await expect(page.locator('[data-testid="security-metrics"]')).toBeVisible();
    await expect(page.locator('[data-testid="quick-actions"]')).toBeVisible();

    // Navigate to encryption via quick action
    await page.click('[data-testid="quick-action-encrypt"]');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    // Perform encryption workflow
    await cryptoHelper.selectAlgorithm('AES-GCM');
    await cryptoHelper.enterPlaintext('Critical path test message');
    await cryptoHelper.generateKey();
    await cryptoHelper.encrypt();

    // Verify encryption success
    const encryptedText = await cryptoHelper.getEncryptedText();
    expect(encryptedText).toBeTruthy();

    // Navigate to key management
    await page.click('[data-testid="nav-keys"]');
    await page.waitForSelector('[data-testid="key-dashboard"]');

    // Verify the generated key appears in key list
    await expect(page.locator('[data-testid="recent-keys"]')).toBeVisible();

    // Return to dashboard
    await page.click('[data-testid="nav-dashboard"]');

    // Verify recent activity shows encryption operation
    await expect(page.locator('[data-testid="recent-activities"]')).toContainText('Encryption');
  });

  test('educational workflow: tutorial completion to practical application', async ({ page }) => {
    // Start from education section
    await page.goto('/education');
    await page.waitForSelector('[data-testid="education-hub"]');

    // Select encryption basics tutorial
    await page.click('[data-testid="tutorial-encryption-basics"]');
    await page.waitForSelector('[data-testid="tutorial-viewer"]');

    // Complete tutorial steps
    const totalSteps = await page.locator('[data-testid="tutorial-step"]').count();

    for (let i = 0; i < totalSteps; i++) {
      // Read current step
      await expect(page.locator('[data-testid="step-content"]')).toBeVisible();

      // Complete interactive element if present
      const interactiveElement = page.locator('[data-testid="interactive-element"]');
      if (await interactiveElement.isVisible()) {
        await interactiveElement.click();
        await page.waitForSelector('[data-testid="interaction-complete"]');
      }

      // Answer quiz if present
      const quizQuestion = page.locator('[data-testid="quiz-question"]');
      if (await quizQuestion.isVisible()) {
        await page.click('[data-testid="quiz-option-correct"]');
        await page.waitForSelector('[data-testid="quiz-correct"]');
      }

      // Move to next step
      if (i < totalSteps - 1) {
        await page.click('[data-testid="next-step"]');
      }
    }

    // Complete tutorial
    await page.click('[data-testid="complete-tutorial"]');
    await page.waitForSelector('[data-testid="tutorial-completed"]');

    // Navigate to practical application
    await page.click('[data-testid="try-it-now"]');
    await page.waitForSelector('[data-testid="encryption-playground"]');

    // Apply learned concepts
    await page.selectOption('[data-testid="algorithm-select"]', 'AES-GCM');
    await page.fill('[data-testid="plaintext-input"]', 'Tutorial knowledge applied!');
    await page.click('[data-testid="generate-key-btn"]');
    await page.click('[data-testid="encrypt-btn"]');

    // Verify successful application
    await expect(page.locator('[data-testid="encryption-result"]')).toBeVisible();

    // Check tutorial progress is saved
    await page.goto('/education');
    await expect(
      page.locator('[data-testid="tutorial-encryption-basics-completed"]')
    ).toBeVisible();
  });

  test('security monitoring and incident response workflow', async ({ networkHelper, page }) => {
    // Start monitoring
    await networkHelper.navigateToNetworkMonitoring();
    await networkHelper.startMonitoring();

    // Simulate security incident
    await page.click('[data-testid="simulate-security-incident"]');

    // Verify alert is triggered
    await page.waitForSelector('[data-testid="security-alert-high"]');

    // Navigate to incident details
    await page.click('[data-testid="view-incident-details"]');
    await page.waitForSelector('[data-testid="incident-analysis"]');

    // Verify incident information
    await expect(page.locator('[data-testid="incident-type"]')).toBeVisible();
    await expect(page.locator('[data-testid="incident-severity"]')).toBeVisible();
    await expect(page.locator('[data-testid="incident-timestamp"]')).toBeVisible();

    // Take response action
    await page.click('[data-testid="block-source-ip"]');
    await page.waitForSelector('[data-testid="action-confirmed"]');

    // Verify response is logged
    await expect(page.locator('[data-testid="response-log"]')).toContainText('IP blocked');

    // Generate incident report
    await page.click('[data-testid="generate-report"]');
    await page.waitForSelector('[data-testid="report-generated"]');

    // Verify report contains key information
    const reportContent = await page.textContent('[data-testid="incident-report"]');
    expect(reportContent).toContain('Security Incident Report');
    expect(reportContent).toContain('Response Actions');
  });

  test('performance under load: concurrent operations', async ({ page, cryptoHelper }) => {
    // Navigate to encryption playground
    await cryptoHelper.navigateToEncryption();

    // Start multiple concurrent operations
    const operations = [];

    for (let i = 0; i < 5; i++) {
      operations.push(async () => {
        // Create new page context for concurrent operation
        const context = await page.context().newPage();
        await context.goto('/encryption/playground');

        // Perform encryption operation
        await context.selectOption('[data-testid="algorithm-select"]', 'ChaCha20-Poly1305');
        await context.fill('[data-testid="plaintext-input"]', `Concurrent test ${i}`);
        await context.click('[data-testid="generate-key-btn"]');
        await context.waitForSelector('[data-testid="key-generated"]');
        await context.click('[data-testid="encrypt-btn"]');
        await context.waitForSelector('[data-testid="encryption-result"]');

        // Verify operation completed
        const result = await context.textContent('[data-testid="encrypted-output"]');
        expect(result).toBeTruthy();

        await context.close();
      });
    }

    // Execute all operations concurrently
    const startTime = Date.now();
    await Promise.all(operations.map((op) => op()));
    const endTime = Date.now();

    // Verify reasonable performance (should complete within 30 seconds)
    const duration = endTime - startTime;
    expect(duration).toBeLessThan(30000);

    // Verify main page is still responsive
    await page.click('[data-testid="algorithm-select"]');
    await expect(page.locator('[data-testid="algorithm-options"]')).toBeVisible();
  });
});
