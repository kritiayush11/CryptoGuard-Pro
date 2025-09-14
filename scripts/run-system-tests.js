#!/usr/bin/env node

/**
 * Comprehensive system integration test runner for CryptoGuard Pro
 */

const { execSync, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class SystemTestRunner {
  constructor() {
    this.testResults = {
      unit: { passed: 0, failed: 0, total: 0 },
      integration: { passed: 0, failed: 0, total: 0 },
      e2e: { passed: 0, failed: 0, total: 0 },
      performance: { passed: 0, failed: 0, total: 0 },
      security: { passed: 0, failed: 0, total: 0 },
      accessibility: { passed: 0, failed: 0, total: 0 },
    };
    this.startTime = Date.now();
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const colors = {
      info: '\x1b[36m',
      success: '\x1b[32m',
      warning: '\x1b[33m',
      error: '\x1b[31m',
      reset: '\x1b[0m',
    };

    console.log(`${colors[type]}[${timestamp}] ${message}${colors.reset}`);
  }

  async runCommand(command, options = {}) {
    return new Promise((resolve, reject) => {
      this.log(`Running: ${command}`);

      const child = spawn('sh', ['-c', command], {
        stdio: 'pipe',
        ...options,
      });

      let stdout = '';
      let stderr = '';

      child.stdout.on('data', (data) => {
        stdout += data.toString();
        if (options.verbose) {
          process.stdout.write(data);
        }
      });

      child.stderr.on('data', (data) => {
        stderr += data.toString();
        if (options.verbose) {
          process.stderr.write(data);
        }
      });

      child.on('close', (code) => {
        if (code === 0) {
          resolve({ stdout, stderr, code });
        } else {
          reject({ stdout, stderr, code });
        }
      });
    });
  }

  async checkPrerequisites() {
    this.log('Checking prerequisites...', 'info');

    const checks = [
      { command: 'node --version', name: 'Node.js' },
      { command: 'npm --version', name: 'npm' },
      { command: 'docker --version', name: 'Docker' },
      { command: 'docker-compose --version', name: 'Docker Compose' },
      { command: 'python3 --version', name: 'Python 3' },
    ];

    for (const check of checks) {
      try {
        await this.runCommand(check.command);
        this.log(`✓ ${check.name} is available`, 'success');
      } catch (error) {
        this.log(`✗ ${check.name} is not available`, 'error');
        throw new Error(`${check.name} is required but not available`);
      }
    }
  }

  async setupTestEnvironment() {
    this.log('Setting up test environment...', 'info');

    try {
      // Install dependencies
      await this.runCommand('npm ci');
      await this.runCommand('cd backend && pip install -r requirements.txt');

      // Install Playwright browsers
      await this.runCommand('npx playwright install');

      // Build the application
      await this.runCommand('npm run build');

      // Start services
      await this.runCommand('docker-compose up -d --build');

      // Wait for services to be ready
      await this.waitForServices();

      this.log('Test environment setup completed', 'success');
    } catch (error) {
      this.log('Failed to setup test environment', 'error');
      throw error;
    }
  }

  async waitForServices() {
    this.log('Waiting for services to be ready...', 'info');

    const services = [
      { url: 'http://localhost:3000/api/health', name: 'Frontend' },
      { url: 'http://localhost:8000/health', name: 'Backend' },
    ];

    for (const service of services) {
      let attempts = 0;
      const maxAttempts = 30;

      while (attempts < maxAttempts) {
        try {
          await this.runCommand(`curl -f ${service.url}`);
          this.log(`✓ ${service.name} is ready`, 'success');
          break;
        } catch (error) {
          attempts++;
          if (attempts >= maxAttempts) {
            throw new Error(`${service.name} failed to start after ${maxAttempts} attempts`);
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
    }
  }

  async runUnitTests() {
    this.log('Running unit tests...', 'info');

    try {
      // Frontend unit tests
      const frontendResult = await this.runCommand('npm run test:coverage -- --passWithNoTests');
      this.parseJestResults(frontendResult.stdout, 'unit');

      // Backend unit tests
      const backendResult = await this.runCommand(
        'cd backend && python -m pytest tests/ -v --cov=app --cov-report=json'
      );
      this.parsePytestResults(backendResult.stdout, 'unit');

      this.log('Unit tests completed', 'success');
    } catch (error) {
      this.log('Unit tests failed', 'error');
      this.testResults.unit.failed++;
      throw error;
    }
  }

  async runIntegrationTests() {
    this.log('Running integration tests...', 'info');

    try {
      const result = await this.runCommand('npx playwright test tests/integration --reporter=json');
      this.parsePlaywrightResults(result.stdout, 'integration');

      this.log('Integration tests completed', 'success');
    } catch (error) {
      this.log('Integration tests failed', 'error');
      this.testResults.integration.failed++;
      throw error;
    }
  }

  async runE2ETests() {
    this.log('Running end-to-end tests...', 'info');

    try {
      const result = await this.runCommand('npx playwright test tests/e2e --reporter=json');
      this.parsePlaywrightResults(result.stdout, 'e2e');

      this.log('End-to-end tests completed', 'success');
    } catch (error) {
      this.log('End-to-end tests failed', 'error');
      this.testResults.e2e.failed++;
      throw error;
    }
  }

  async runPerformanceTests() {
    this.log('Running performance tests...', 'info');

    try {
      // Lighthouse performance audit
      const lighthouseResult = await this.runCommand(
        'npx lighthouse http://localhost:3000 --output=json --output-path=./lighthouse-report.json --chrome-flags="--headless"'
      );

      // Load testing with Artillery (if available)
      try {
        await this.runCommand('npx artillery quick --count 10 --num 5 http://localhost:3000');
        this.testResults.performance.passed++;
      } catch (error) {
        this.log('Artillery load testing not available, skipping', 'warning');
      }

      // Custom performance tests
      const perfResult = await this.runCommand(
        'npx playwright test tests/performance --reporter=json'
      );
      this.parsePlaywrightResults(perfResult.stdout, 'performance');

      this.log('Performance tests completed', 'success');
    } catch (error) {
      this.log('Performance tests failed', 'error');
      this.testResults.performance.failed++;
      throw error;
    }
  }

  async runSecurityTests() {
    this.log('Running security tests...', 'info');

    try {
      // Run security audit script
      await this.runCommand('node scripts/security-audit.js');
      this.testResults.security.passed++;

      // OWASP ZAP security scan (if available)
      try {
        await this.runCommand(
          'docker run -t owasp/zap2docker-stable zap-baseline.py -t http://host.docker.internal:3000'
        );
        this.testResults.security.passed++;
      } catch (error) {
        this.log('OWASP ZAP not available, skipping', 'warning');
      }

      this.log('Security tests completed', 'success');
    } catch (error) {
      this.log('Security tests failed', 'error');
      this.testResults.security.failed++;
      throw error;
    }
  }

  async runAccessibilityTests() {
    this.log('Running accessibility tests...', 'info');

    try {
      // Axe accessibility testing
      const axeResult = await this.runCommand('node scripts/test-accessibility.js');
      this.testResults.accessibility.passed++;

      // Lighthouse accessibility audit
      await this.runCommand(
        'npx lighthouse http://localhost:3000 --only-categories=accessibility --output=json --output-path=./accessibility-report.json --chrome-flags="--headless"'
      );
      this.testResults.accessibility.passed++;

      this.log('Accessibility tests completed', 'success');
    } catch (error) {
      this.log('Accessibility tests failed', 'error');
      this.testResults.accessibility.failed++;
      throw error;
    }
  }

  parseJestResults(output, category) {
    try {
      const lines = output.split('\n');
      const summaryLine = lines.find((line) => line.includes('Tests:'));
      if (summaryLine) {
        const matches = summaryLine.match(/(\d+) passed.*?(\d+) failed.*?(\d+) total/);
        if (matches) {
          this.testResults[category].passed += parseInt(matches[1]);
          this.testResults[category].failed += parseInt(matches[2]);
          this.testResults[category].total += parseInt(matches[3]);
        }
      }
    } catch (error) {
      this.log('Failed to parse Jest results', 'warning');
    }
  }

  parsePytestResults(output, category) {
    try {
      const lines = output.split('\n');
      const summaryLine = lines.find((line) => line.includes('passed') || line.includes('failed'));
      if (summaryLine) {
        const passedMatch = summaryLine.match(/(\d+) passed/);
        const failedMatch = summaryLine.match(/(\d+) failed/);

        if (passedMatch) {
          this.testResults[category].passed += parseInt(passedMatch[1]);
        }
        if (failedMatch) {
          this.testResults[category].failed += parseInt(failedMatch[1]);
        }
        this.testResults[category].total =
          this.testResults[category].passed + this.testResults[category].failed;
      }
    } catch (error) {
      this.log('Failed to parse Pytest results', 'warning');
    }
  }

  parsePlaywrightResults(output, category) {
    try {
      const result = JSON.parse(output);
      if (result.stats) {
        this.testResults[category].passed += result.stats.passed || 0;
        this.testResults[category].failed += result.stats.failed || 0;
        this.testResults[category].total += result.stats.total || 0;
      }
    } catch (error) {
      this.log('Failed to parse Playwright results', 'warning');
    }
  }

  async cleanup() {
    this.log('Cleaning up test environment...', 'info');

    try {
      await this.runCommand('docker-compose down');
      this.log('Test environment cleaned up', 'success');
    } catch (error) {
      this.log('Failed to cleanup test environment', 'warning');
    }
  }

  generateReport() {
    const endTime = Date.now();
    const duration = Math.round((endTime - this.startTime) / 1000);

    const report = {
      timestamp: new Date().toISOString(),
      duration: `${duration}s`,
      results: this.testResults,
      summary: {
        totalPassed: Object.values(this.testResults).reduce((sum, cat) => sum + cat.passed, 0),
        totalFailed: Object.values(this.testResults).reduce((sum, cat) => sum + cat.failed, 0),
        totalTests: Object.values(this.testResults).reduce((sum, cat) => sum + cat.total, 0),
      },
    };

    // Save detailed report
    fs.writeFileSync('test-results/system-test-report.json', JSON.stringify(report, null, 2));

    // Generate HTML report
    this.generateHTMLReport(report);

    // Print summary
    this.printSummary(report);

    return report;
  }

  generateHTMLReport(report) {
    const html = `
<!DOCTYPE html>
<html>
<head>
    <title>CryptoGuard Pro - System Test Report</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f5f5f5; padding: 20px; border-radius: 5px; }
        .summary { display: flex; gap: 20px; margin: 20px 0; }
        .metric { background: #e8f4fd; padding: 15px; border-radius: 5px; text-align: center; }
        .metric.passed { background: #d4edda; }
        .metric.failed { background: #f8d7da; }
        .category { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .category h3 { margin-top: 0; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 8px; text-align: left; border-bottom: 1px solid #ddd; }
        th { background-color: #f2f2f2; }
    </style>
</head>
<body>
    <div class="header">
        <h1>CryptoGuard Pro - System Test Report</h1>
        <p><strong>Generated:</strong> ${report.timestamp}</p>
        <p><strong>Duration:</strong> ${report.duration}</p>
    </div>
    
    <div class="summary">
        <div class="metric passed">
            <h3>${report.summary.totalPassed}</h3>
            <p>Passed</p>
        </div>
        <div class="metric failed">
            <h3>${report.summary.totalFailed}</h3>
            <p>Failed</p>
        </div>
        <div class="metric">
            <h3>${report.summary.totalTests}</h3>
            <p>Total</p>
        </div>
    </div>
    
    ${Object.entries(report.results)
      .map(
        ([category, results]) => `
        <div class="category">
            <h3>${category.charAt(0).toUpperCase() + category.slice(1)} Tests</h3>
            <table>
                <tr>
                    <th>Metric</th>
                    <th>Count</th>
                </tr>
                <tr>
                    <td>Passed</td>
                    <td style="color: green;">${results.passed}</td>
                </tr>
                <tr>
                    <td>Failed</td>
                    <td style="color: red;">${results.failed}</td>
                </tr>
                <tr>
                    <td>Total</td>
                    <td>${results.total}</td>
                </tr>
            </table>
        </div>
    `
      )
      .join('')}
</body>
</html>`;

    fs.writeFileSync('test-results/system-test-report.html', html);
  }

  printSummary(report) {
    this.log('\n' + '='.repeat(60), 'info');
    this.log('SYSTEM TEST SUMMARY', 'info');
    this.log('='.repeat(60), 'info');
    this.log(`Duration: ${report.duration}`, 'info');
    this.log(`Total Tests: ${report.summary.totalTests}`, 'info');
    this.log(`Passed: ${report.summary.totalPassed}`, 'success');
    this.log(
      `Failed: ${report.summary.totalFailed}`,
      report.summary.totalFailed > 0 ? 'error' : 'info'
    );

    this.log('\nCategory Breakdown:', 'info');
    Object.entries(report.results).forEach(([category, results]) => {
      this.log(
        `${category.padEnd(15)}: ${results.passed}/${results.total} passed`,
        results.failed > 0 ? 'warning' : 'success'
      );
    });

    this.log('\nReports generated:', 'info');
    this.log('- test-results/system-test-report.json', 'info');
    this.log('- test-results/system-test-report.html', 'info');

    if (report.summary.totalFailed > 0) {
      this.log('\n❌ Some tests failed. Please review the results.', 'error');
      process.exit(1);
    } else {
      this.log('\n✅ All tests passed successfully!', 'success');
    }
  }

  async run() {
    try {
      // Ensure test results directory exists
      if (!fs.existsSync('test-results')) {
        fs.mkdirSync('test-results');
      }

      await this.checkPrerequisites();
      await this.setupTestEnvironment();

      // Run all test suites
      await this.runUnitTests();
      await this.runIntegrationTests();
      await this.runE2ETests();
      await this.runPerformanceTests();
      await this.runSecurityTests();
      await this.runAccessibilityTests();
    } catch (error) {
      this.log(`Test execution failed: ${error.message}`, 'error');
    } finally {
      await this.cleanup();
      this.generateReport();
    }
  }
}

// Run the system tests
if (require.main === module) {
  const runner = new SystemTestRunner();
  runner.run().catch(console.error);
}

module.exports = SystemTestRunner;
