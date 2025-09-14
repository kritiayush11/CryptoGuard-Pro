import { test, expect } from '../fixtures/test-fixtures';

test.describe('Network Security Workflow Integration', () => {
  test('network monitoring complete workflow', async ({ networkHelper, page }) => {
    // Navigate to network monitoring
    await networkHelper.navigateToNetworkMonitoring();

    // Start monitoring
    await networkHelper.startMonitoring();

    // Wait for initial data collection
    await page.waitForTimeout(3000);

    // Verify monitoring is active
    await expect(page.locator('[data-testid="monitoring-status"]')).toContainText('Active');

    // Check network statistics are being collected
    const stats = await networkHelper.getNetworkStats();
    expect(stats).toHaveProperty('bytesReceived');
    expect(stats).toHaveProperty('bytesSent');
    expect(stats).toHaveProperty('activeConnections');

    // Verify real-time updates
    const initialBytes = stats.bytesReceived;
    await page.waitForTimeout(5000);
    const updatedStats = await networkHelper.getNetworkStats();
    expect(updatedStats.bytesReceived).toBeGreaterThanOrEqual(initialBytes);

    // Test port scan detection
    await page.click('[data-testid="simulate-port-scan"]');
    await page.waitForSelector('[data-testid="port-scan-detected"]');

    // Verify alert is generated
    await expect(page.locator('[data-testid="security-alert"]')).toBeVisible();

    // Stop monitoring
    await networkHelper.stopMonitoring();

    // Verify monitoring stopped
    await expect(page.locator('[data-testid="monitoring-status"]')).toContainText('Stopped');
  });

  test('SSL certificate validation workflow', async ({ networkHelper, page }) => {
    // Navigate to SSL validation
    await networkHelper.navigateToSSLValidation();

    // Test valid certificate
    await networkHelper.validateCertificate('google.com');

    // Wait for validation to complete
    await page.waitForSelector('[data-testid="cert-validation-complete"]');

    // Verify certificate information is displayed
    const certInfo = await networkHelper.getCertificateInfo();
    expect(certInfo).toHaveProperty('subject');
    expect(certInfo).toHaveProperty('issuer');
    expect(certInfo).toHaveProperty('validFrom');
    expect(certInfo).toHaveProperty('validTo');
    expect(certInfo.isValid).toBe(true);

    // Test certificate chain display
    await expect(page.locator('[data-testid="cert-chain"]')).toBeVisible();

    // Test certificate expiration check
    const expirationDate = new Date(certInfo.validTo);
    const now = new Date();
    const daysUntilExpiration = Math.ceil(
      (expirationDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );

    await expect(page.locator('[data-testid="cert-expiration"]')).toContainText(
      `${daysUntilExpiration} days`
    );

    // Test invalid hostname
    await page.fill('[data-testid="hostname-input"]', 'invalid-hostname-test.invalid');
    await page.click('[data-testid="validate-cert-btn"]');

    // Wait for validation to complete
    await page.waitForSelector('[data-testid="cert-validation-complete"]');

    // Verify error is displayed
    await expect(page.locator('[data-testid="cert-validation-error"]')).toBeVisible();
  });

  test('encrypted communication demo workflow', async ({ networkHelper, page }) => {
    // Navigate to communication demo
    await networkHelper.navigateToCommunication();

    // Start encrypted chat session
    await networkHelper.startEncryptedChat();

    // Verify key exchange is displayed
    await expect(page.locator('[data-testid="key-exchange-display"]')).toBeVisible();

    // Verify encryption status
    await expect(page.locator('[data-testid="encryption-status"]')).toContainText('Encrypted');

    // Send a test message
    const testMessage = 'This is a test encrypted message';
    await networkHelper.sendMessage(testMessage);

    // Verify message appears in chat
    await expect(page.locator('[data-testid="chat-messages"]')).toContainText(testMessage);

    // Verify message encryption indicator
    await expect(page.locator('[data-testid="message-encrypted-indicator"]')).toBeVisible();

    // Test VPN tunnel simulation
    await page.click('[data-testid="vpn-simulation-tab"]');
    await page.click('[data-testid="start-vpn-simulation"]');

    // Wait for tunnel establishment
    await page.waitForSelector('[data-testid="vpn-tunnel-active"]');

    // Verify tunnel encryption details
    await expect(page.locator('[data-testid="tunnel-encryption"]')).toBeVisible();
    await expect(page.locator('[data-testid="tunnel-protocol"]')).toContainText('OpenVPN');

    // Test protocol comparison
    await page.click('[data-testid="protocol-comparison-tab"]');

    // Verify different protocols are displayed
    const protocols = ['TLS 1.3', 'IPSec', 'WireGuard'];
    for (const protocol of protocols) {
      await expect(page.locator(`[data-testid="protocol-${protocol}"]`)).toBeVisible();
    }

    // Test protocol performance comparison
    await page.click('[data-testid="run-performance-test"]');
    await page.waitForSelector('[data-testid="performance-results"]');

    // Verify performance metrics are displayed
    await expect(page.locator('[data-testid="throughput-results"]')).toBeVisible();
    await expect(page.locator('[data-testid="latency-results"]')).toBeVisible();
  });
});
