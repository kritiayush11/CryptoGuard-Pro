import { test, expect } from '@playwright/test';
import { playAudit } from 'playwright-lighthouse';

test.describe('Performance Load Testing', () => {
  test('page load performance audit', async ({ page, browserName }) => {
    // Skip lighthouse on webkit as it's not supported
    test.skip(browserName === 'webkit', 'Lighthouse not supported on WebKit');

    await page.goto('/');

    // Run Lighthouse audit
    const audit = await playAudit({
      page,
      thresholds: {
        performance: 80,
        accessibility: 90,
        'best-practices': 80,
        seo: 80,
      },
      reports: {
        formats: {
          html: true,
          json: true,
        },
        directory: 'test-results/lighthouse',
      },
    });

    expect(audit.lhr.categories.performance.score! * 100).toBeGreaterThanOrEqual(80);
    expect(audit.lhr.categories.accessibility.score! * 100).toBeGreaterThanOrEqual(90);
  });

  test('encryption performance under load', async ({ page }) => {
    await page.goto('/encryption/playground');

    const iterations = 10;
    const results = [];

    for (let i = 0; i < iterations; i++) {
      // Measure encryption time
      const startTime = Date.now();

      await page.selectOption('[data-testid="algorithm-select"]', 'AES-GCM');
      await page.fill('[data-testid="plaintext-input"]', 'Performance test data '.repeat(100));
      await page.click('[data-testid="generate-key-btn"]');
      await page.waitForSelector('[data-testid="key-generated"]');
      await page.click('[data-testid="encrypt-btn"]');
      await page.waitForSelector('[data-testid="encryption-result"]');

      const endTime = Date.now();
      const duration = endTime - startTime;
      results.push(duration);

      // Clear for next iteration
      await page.click('[data-testid="clear-btn"]');
    }

    // Calculate performance metrics
    const avgTime = results.reduce((a, b) => a + b, 0) / results.length;
    const maxTime = Math.max(...results);
    const minTime = Math.min(...results);

    console.log(`Encryption Performance:
      Average: ${avgTime}ms
      Max: ${maxTime}ms
      Min: ${minTime}ms`);

    // Performance assertions
    expect(avgTime).toBeLessThan(5000); // Average should be under 5 seconds
    expect(maxTime).toBeLessThan(10000); // Max should be under 10 seconds
  });

  test('file upload performance', async ({ page }) => {
    await page.goto('/encryption/playground');
    await page.click('[data-testid="file-tab"]');

    // Create test file content (1MB)
    const testContent = 'x'.repeat(1024 * 1024);
    const testFile = new File([testContent], 'performance-test.txt', { type: 'text/plain' });

    // Measure file upload and processing time
    const startTime = Date.now();

    // Upload file
    const fileInput = page.locator('[data-testid="file-input"]');
    await fileInput.setInputFiles([
      {
        name: 'performance-test.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(testContent),
      },
    ]);

    await page.waitForSelector('[data-testid="file-uploaded"]');

    // Process file
    await page.selectOption('[data-testid="algorithm-select"]', 'AES-256-GCM');
    await page.click('[data-testid="generate-key-btn"]');
    await page.waitForSelector('[data-testid="key-generated"]');
    await page.click('[data-testid="encrypt-file-btn"]');
    await page.waitForSelector('[data-testid="file-processing-complete"]', { timeout: 30000 });

    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log(`File Processing Performance: ${duration}ms for 1MB file`);

    // Performance assertion - 1MB file should process within 15 seconds
    expect(duration).toBeLessThan(15000);
  });

  test('memory usage during intensive operations', async ({ page }) => {
    await page.goto('/encryption/playground');

    // Get initial memory usage
    const initialMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });

    // Perform intensive operations
    for (let i = 0; i < 20; i++) {
      await page.selectOption('[data-testid="algorithm-select"]', 'RSA');
      await page.fill('[data-testid="plaintext-input"]', 'Memory test data '.repeat(50));
      await page.click('[data-testid="generate-key-btn"]');
      await page.waitForSelector('[data-testid="key-generated"]');
      await page.click('[data-testid="encrypt-btn"]');
      await page.waitForSelector('[data-testid="encryption-result"]');
      await page.click('[data-testid="clear-btn"]');
    }

    // Get final memory usage
    const finalMemory = await page.evaluate(() => {
      return (performance as any).memory?.usedJSHeapSize || 0;
    });

    const memoryIncrease = finalMemory - initialMemory;
    const memoryIncreaseMB = memoryIncrease / (1024 * 1024);

    console.log(`Memory increase: ${memoryIncreaseMB.toFixed(2)}MB`);

    // Memory increase should be reasonable (less than 50MB)
    expect(memoryIncreaseMB).toBeLessThan(50);
  });

  test('concurrent user simulation', async ({ browser }) => {
    const contexts = [];
    const pages = [];

    // Create multiple browser contexts to simulate concurrent users
    for (let i = 0; i < 5; i++) {
      const context = await browser.newContext();
      const page = await context.newPage();
      contexts.push(context);
      pages.push(page);
    }

    try {
      // Simulate concurrent user actions
      const userActions = pages.map(async (page, index) => {
        await page.goto('/');
        await page.waitForSelector('[data-testid="main-layout"]');

        // Navigate to different sections
        const sections = ['/encryption/playground', '/keys', '/network/monitoring', '/education'];
        const section = sections[index % sections.length];

        await page.goto(section);
        await page.waitForLoadState('networkidle');

        // Perform section-specific actions
        if (section.includes('encryption')) {
          await page.selectOption('[data-testid="algorithm-select"]', 'AES-GCM');
          await page.fill('[data-testid="plaintext-input"]', `User ${index} test`);
          await page.click('[data-testid="generate-key-btn"]');
          await page.waitForSelector('[data-testid="key-generated"]');
        }

        return { userId: index, section, success: true };
      });

      // Execute all user actions concurrently
      const startTime = Date.now();
      const results = await Promise.all(userActions);
      const endTime = Date.now();

      const duration = endTime - startTime;
      console.log(`Concurrent users test completed in ${duration}ms`);

      // Verify all users completed successfully
      expect(results.every((r) => r.success)).toBe(true);

      // Performance should be reasonable even with concurrent users
      expect(duration).toBeLessThan(20000);
    } finally {
      // Clean up contexts
      for (const context of contexts) {
        await context.close();
      }
    }
  });
});
