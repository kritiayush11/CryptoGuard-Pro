import { FullConfig } from '@playwright/test';
import fs from 'fs';
import path from 'path';

async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting global test teardown...');

  try {
    // Clean up authentication state
    const authFile = path.join(__dirname, 'auth.json');
    if (fs.existsSync(authFile)) {
      fs.unlinkSync(authFile);
      console.log('🗑️ Cleaned up authentication state');
    }

    // Clean up any temporary test files
    const tempDir = path.join(__dirname, 'temp');
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      console.log('🗑️ Cleaned up temporary files');
    }

    // Generate test summary
    console.log('📊 Generating test summary...');
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
  }

  console.log('✅ Global teardown completed');
}

export default globalTeardown;
