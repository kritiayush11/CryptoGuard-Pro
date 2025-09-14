#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Test configuration
const testSuites = {
  unit: {
    command: 'npm',
    args: ['run', 'test'],
    description: 'Unit tests with Jest',
  },
  integration: {
    command: 'npx',
    args: ['playwright', 'test', 'tests/integration'],
    description: 'Integration tests with Playwright',
  },
  e2e: {
    command: 'npx',
    args: ['playwright', 'test', 'tests/e2e'],
    description: 'End-to-end tests',
  },
  performance: {
    command: 'npx',
    args: ['playwright', 'test', 'tests/performance'],
    description: 'Performance tests',
  },
  visual: {
    command: 'npx',
    args: ['playwright', 'test', 'tests/visual'],
    description: 'Visual regression tests',
  },
  crossBrowser: {
    command: 'npx',
    args: [
      'playwright',
      'test',
      '--project=chromium',
      '--project=firefox',
      '--project=webkit',
      '--project=edge',
    ],
    description: 'Cross-browser compatibility tests',
  },
};

// Parse command line arguments
const args = process.argv.slice(2);
const suiteToRun = args[0];
const options = args.slice(1);

// Helper functions
function runCommand(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    console.log(`\n🚀 Running: ${command} ${args.join(' ')}`);

    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      ...options,
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve(code);
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

function createTestReport(results) {
  const reportDir = 'test-results/reports';
  if (!fs.existsSync(reportDir)) {
    fs.mkdirSync(reportDir, { recursive: true });
  }

  const report = {
    timestamp: new Date().toISOString(),
    results: results,
    summary: {
      total: results.length,
      passed: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    },
  };

  fs.writeFileSync(path.join(reportDir, 'test-summary.json'), JSON.stringify(report, null, 2));

  console.log('\n📊 Test Summary:');
  console.log(`Total: ${report.summary.total}`);
  console.log(`✅ Passed: ${report.summary.passed}`);
  console.log(`❌ Failed: ${report.summary.failed}`);

  return report;
}

async function runTestSuite(suiteName) {
  const suite = testSuites[suiteName];
  if (!suite) {
    throw new Error(`Unknown test suite: ${suiteName}`);
  }

  console.log(`\n🧪 ${suite.description}`);

  try {
    await runCommand(suite.command, suite.args);
    return { suite: suiteName, success: true };
  } catch (error) {
    console.error(`❌ ${suiteName} tests failed:`, error.message);
    return { suite: suiteName, success: false, error: error.message };
  }
}

async function runAllTests() {
  console.log('🎯 Running all test suites...\n');

  const results = [];

  for (const [suiteName, suite] of Object.entries(testSuites)) {
    try {
      const result = await runTestSuite(suiteName);
      results.push(result);
    } catch (error) {
      results.push({ suite: suiteName, success: false, error: error.message });
    }
  }

  return results;
}

async function setupTestEnvironment() {
  console.log('🔧 Setting up test environment...');

  // Ensure test directories exist
  const dirs = ['test-results', 'test-results/screenshots', 'test-results/reports'];
  dirs.forEach((dir) => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });

  // Install Playwright browsers if needed
  try {
    await runCommand('npx', ['playwright', 'install']);
    console.log('✅ Playwright browsers installed');
  } catch (error) {
    console.warn('⚠️ Failed to install Playwright browsers:', error.message);
  }
}

async function main() {
  try {
    await setupTestEnvironment();

    let results;

    if (!suiteToRun || suiteToRun === 'all') {
      results = await runAllTests();
    } else {
      const result = await runTestSuite(suiteToRun);
      results = [result];
    }

    const report = createTestReport(results);

    // Exit with error code if any tests failed
    const hasFailures = results.some((r) => !r.success);
    process.exit(hasFailures ? 1 : 0);
  } catch (error) {
    console.error('💥 Test runner failed:', error.message);
    process.exit(1);
  }
}

// Show usage if no arguments provided
if (args.length === 0) {
  console.log('🧪 CryptoGuard Pro Test Runner\n');
  console.log('Usage: node scripts/run-tests.js [suite] [options]\n');
  console.log('Available test suites:');
  Object.entries(testSuites).forEach(([name, suite]) => {
    console.log(`  ${name.padEnd(12)} - ${suite.description}`);
  });
  console.log('  all          - Run all test suites\n');
  console.log('Examples:');
  console.log('  node scripts/run-tests.js unit');
  console.log('  node scripts/run-tests.js e2e');
  console.log('  node scripts/run-tests.js all');
  process.exit(0);
}

// Run the main function
main();
