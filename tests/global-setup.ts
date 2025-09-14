import { chromium, FullConfig } from '@playwright/test';

async function globalSetup(config: FullConfig) {
  console.log('🚀 Starting global test setup...');

  // Create a browser instance for setup
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Wait for the application to be ready
    console.log('⏳ Waiting for application to be ready...');
    await page.goto(config.projects[0].use.baseURL || 'http://localhost:3000');

    // Wait for the main page to load
    await page.waitForSelector('[data-testid="main-layout"]', { timeout: 30000 });

    // Perform any global setup tasks
    console.log('✅ Application is ready for testing');

    // Store authentication state if needed
    await context.storageState({ path: 'tests/auth.json' });
  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }

  console.log('✅ Global setup completed');
}

export default globalSetup;
