import { test, expect } from '../fixtures/test-fixtures';
import fs from 'fs';
import path from 'path';

test.describe('Encryption Workflow Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('[data-testid="main-layout"]');
  });

  test('complete text encryption workflow', async ({ cryptoHelper }) => {
    const testText = 'This is a secret message for testing encryption';

    // Navigate to encryption playground
    await cryptoHelper.navigateToEncryption();

    // Select AES-GCM algorithm
    await cryptoHelper.selectAlgorithm('AES-GCM');

    // Enter plaintext
    await cryptoHelper.enterPlaintext(testText);

    // Generate key
    await cryptoHelper.generateKey();

    // Encrypt the text
    await cryptoHelper.encrypt();

    // Verify encryption result exists and is different from plaintext
    const encryptedText = await cryptoHelper.getEncryptedText();
    expect(encryptedText).toBeTruthy();
    expect(encryptedText).not.toBe(testText);

    // Decrypt the text
    await cryptoHelper.decrypt();

    // Verify decryption matches original
    const decryptedText = await cryptoHelper.getDecryptedText();
    expect(decryptedText).toBe(testText);
  });

  test('file encryption end-to-end workflow', async ({ page, cryptoHelper }) => {
    // Create a test file
    const testFilePath = path.join(__dirname, '../temp/test-file.txt');
    const testContent = 'This is test file content for encryption testing';

    // Ensure temp directory exists
    fs.mkdirSync(path.dirname(testFilePath), { recursive: true });
    fs.writeFileSync(testFilePath, testContent);

    try {
      // Navigate to file encryption
      await page.goto('/encryption/playground');
      await page.click('[data-testid="file-tab"]');

      // Upload file
      await cryptoHelper.uploadFile(testFilePath);

      // Select algorithm
      await cryptoHelper.selectAlgorithm('AES-256-GCM');

      // Generate key
      await cryptoHelper.generateKey();

      // Encrypt file
      await page.click('[data-testid="encrypt-file-btn"]');
      await cryptoHelper.waitForFileProcessing();

      // Verify encrypted file is available for download
      const downloadLink = page.locator('[data-testid="download-encrypted"]');
      await expect(downloadLink).toBeVisible();

      // Test decryption
      await page.click('[data-testid="decrypt-file-btn"]');
      await cryptoHelper.waitForFileProcessing();

      // Verify decrypted file is available
      const decryptedLink = page.locator('[data-testid="download-decrypted"]');
      await expect(decryptedLink).toBeVisible();
    } finally {
      // Clean up test file
      if (fs.existsSync(testFilePath)) {
        fs.unlinkSync(testFilePath);
      }
    }
  });

  test('batch file processing workflow', async ({ page, cryptoHelper }) => {
    const testFiles = [
      { name: 'file1.txt', content: 'Content of file 1' },
      { name: 'file2.txt', content: 'Content of file 2' },
      { name: 'file3.txt', content: 'Content of file 3' },
    ];

    const tempDir = path.join(__dirname, '../temp');
    fs.mkdirSync(tempDir, { recursive: true });

    try {
      // Create test files
      const filePaths = testFiles.map((file) => {
        const filePath = path.join(tempDir, file.name);
        fs.writeFileSync(filePath, file.content);
        return filePath;
      });

      // Navigate to batch processing
      await page.goto('/encryption/playground');
      await page.click('[data-testid="batch-tab"]');

      // Upload multiple files
      const fileInput = page.locator('[data-testid="batch-file-input"]');
      await fileInput.setInputFiles(filePaths);

      // Wait for files to be listed
      await page.waitForSelector('[data-testid="batch-file-list"]');

      // Verify all files are listed
      for (const file of testFiles) {
        await expect(page.locator(`[data-testid="file-${file.name}"]`)).toBeVisible();
      }

      // Select algorithm and generate key
      await cryptoHelper.selectAlgorithm('ChaCha20-Poly1305');
      await cryptoHelper.generateKey();

      // Start batch encryption
      await page.click('[data-testid="start-batch-encryption"]');

      // Wait for batch processing to complete
      await page.waitForSelector('[data-testid="batch-complete"]', { timeout: 30000 });

      // Verify all files are processed
      for (const file of testFiles) {
        await expect(page.locator(`[data-testid="processed-${file.name}"]`)).toBeVisible();
      }
    } finally {
      // Clean up test files
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
