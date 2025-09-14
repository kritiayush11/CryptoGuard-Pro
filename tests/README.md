# CryptoGuard Pro Testing Suite

This directory contains comprehensive integration and end-to-end tests for CryptoGuard Pro, implementing automated testing across multiple browsers and platforms.

## Test Structure

```
tests/
├── config/           # Test configuration files
├── e2e/             # End-to-end tests for critical user paths
├── fixtures/        # Custom Playwright fixtures and test utilities
├── helpers/         # Test helper classes for different components
├── integration/     # Integration tests for complete workflows
├── performance/     # Performance and load testing
├── setup/           # Test data setup and teardown scripts
├── utils/           # Utility functions and mock servers
└── visual/          # Visual regression tests
```

## Test Types

### Integration Tests

- **Encryption Workflow**: Complete text and file encryption/decryption workflows
- **Key Management**: Key generation, import/export, and lifecycle management
- **Network Security**: Network monitoring, SSL validation, and encrypted communication

### End-to-End Tests

- **Critical Paths**: Complete user journeys from dashboard to encryption to key management
- **Educational Workflow**: Tutorial completion and practical application
- **Security Monitoring**: Incident detection and response workflows
- **Performance Under Load**: Concurrent operations and system responsiveness

### Performance Tests

- **Page Load Performance**: Lighthouse audits for performance metrics
- **Encryption Performance**: Timing tests for cryptographic operations
- **File Processing**: Large file upload and processing performance
- **Memory Usage**: Memory leak detection during intensive operations
- **Concurrent Users**: Multi-user simulation and system load testing

### Visual Regression Tests

- **UI Consistency**: Screenshot comparison across different states
- **Responsive Design**: Mobile and tablet layout verification
- **Theme Consistency**: Dark/light theme visual validation
- **Accessibility**: High contrast mode and accessibility features

## Running Tests

### Prerequisites

```bash
# Install dependencies
npm install

# Install Playwright browsers
npm run playwright:install
```

### Individual Test Suites

```bash
# Unit tests
npm run test

# Integration tests
npm run test:integration

# End-to-end tests
npm run test:e2e

# Performance tests
npm run test:performance

# Visual regression tests
npm run test:visual

# Cross-browser tests
npm run test:cross-browser
```

### Using the Test Runner

```bash
# Run specific test suite
node scripts/run-tests.js integration

# Run all tests
node scripts/run-tests.js all

# Show available options
node scripts/run-tests.js
```

### Playwright UI Mode

```bash
# Interactive test runner
npm run test:e2e:ui

# Run tests in headed mode
npm run test:e2e:headed
```

## Browser Support

Tests run across multiple browsers:

- **Chromium** (Chrome/Edge)
- **Firefox**
- **WebKit** (Safari)
- **Microsoft Edge**

Mobile browsers:

- **Mobile Chrome** (Pixel 5)
- **Mobile Safari** (iPhone 12)

## Configuration

### Environment Variables

- `BASE_URL`: Application base URL (default: http://localhost:3000)
- `API_BASE_URL`: Backend API URL (default: http://localhost:8000)
- `CI`: Set to 'true' for CI environment optimizations
- `UPDATE_SNAPSHOTS`: Set to 'true' to update visual regression baselines
- `USE_MOCK_SERVER`: Set to 'true' to use mock API responses

### Test Configuration

Edit `tests/config/test-config.ts` to modify:

- Timeout values
- Performance thresholds
- Visual regression settings
- Feature flags

## Test Data

### Setup Test Data

```bash
# Create test files and certificates
npx ts-node tests/setup/test-data-setup.ts

# Clean up test data
npx ts-node tests/setup/test-data-setup.ts cleanup
```

### Mock Server

The test suite includes a comprehensive mock server for API testing:

- Crypto operations (encrypt/decrypt/keygen)
- Hash functions
- Network monitoring
- File processing
- Tutorial content

## CI/CD Integration

### GitHub Actions

The `.github/workflows/e2e-testing.yml` workflow runs:

- Unit tests with coverage reporting
- Integration tests across browsers
- End-to-end critical path tests
- Performance benchmarking
- Visual regression testing
- Cross-platform compatibility tests

### Test Reports

Test results are automatically generated in multiple formats:

- HTML reports with screenshots and videos
- JSON results for programmatic analysis
- JUnit XML for CI integration
- Coverage reports with codecov integration

## Writing New Tests

### Test Helpers

Use the provided helper classes for consistent testing:

```typescript
import { test, expect } from '../fixtures/test-fixtures';

test('my test', async ({ cryptoHelper, networkHelper, visualHelper }) => {
  // Use helpers for common operations
  await cryptoHelper.navigateToEncryption();
  await cryptoHelper.selectAlgorithm('AES-GCM');
  // ... test logic
});
```

### Visual Tests

```typescript
test('visual consistency', async ({ page, visualHelper }) => {
  await page.goto('/my-page');

  // Hide dynamic elements
  await visualHelper.hideElements(['[data-testid="timestamp"]']);

  // Compare screenshot
  const comparison = await visualHelper.compareScreenshot('my-page');
  expect(comparison.match).toBe(true);
});
```

### Performance Tests

```typescript
test('performance test', async ({ page }) => {
  const startTime = Date.now();

  // Perform operations
  await page.goto('/encryption');
  await page.click('[data-testid="encrypt-btn"]');

  const duration = Date.now() - startTime;
  expect(duration).toBeLessThan(5000); // 5 second threshold
});
```

## Debugging Tests

### Debug Mode

```bash
# Run with debug output
DEBUG=pw:api npm run test:e2e

# Run specific test file
npx playwright test tests/integration/encryption-workflow.spec.ts --debug
```

### Screenshots and Videos

Failed tests automatically capture:

- Screenshots on failure
- Video recordings
- Network logs
- Console output

### Trace Viewer

```bash
# Generate trace on failure
npx playwright test --trace on

# View trace
npx playwright show-trace trace.zip
```

## Best Practices

1. **Test Isolation**: Each test should be independent and not rely on other tests
2. **Data-testid**: Use `data-testid` attributes for reliable element selection
3. **Wait Strategies**: Use appropriate wait strategies for dynamic content
4. **Error Handling**: Include proper error handling and cleanup
5. **Performance**: Set reasonable timeouts and performance thresholds
6. **Accessibility**: Include accessibility testing in visual regression tests

## Troubleshooting

### Common Issues

- **Timeout Errors**: Increase timeout values in test configuration
- **Flaky Tests**: Add proper wait conditions and stabilize dynamic content
- **Visual Differences**: Update snapshots when UI changes are intentional
- **Browser Installation**: Run `npm run playwright:install` if browsers are missing

### Getting Help

- Check Playwright documentation: https://playwright.dev/
- Review test logs in `test-results/` directory
- Use `--debug` flag for step-by-step debugging
- Enable trace viewer for detailed execution analysis
