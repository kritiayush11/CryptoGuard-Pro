#!/usr/bin/env node

/**
 * Accessibility Test Runner
 *
 * This script runs comprehensive accessibility tests across the application
 * and generates a detailed report of WCAG 2.1 AA compliance.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ACCESSIBILITY_TEST_PATTERN = '**/*.accessibility.test.{ts,tsx}';
const REPORT_DIR = 'accessibility-reports';
const REPORT_FILE = path.join(REPORT_DIR, `accessibility-report-${Date.now()}.json`);

console.log('🔍 Running Accessibility Tests...\n');

// Ensure report directory exists
if (!fs.existsSync(REPORT_DIR)) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
}

try {
  // Run accessibility tests with Jest
  const testCommand = `npx jest --testPathPattern="${ACCESSIBILITY_TEST_PATTERN}" --verbose --json --outputFile="${REPORT_FILE}"`;

  console.log('Running command:', testCommand);
  console.log('─'.repeat(50));

  const result = execSync(testCommand, {
    stdio: 'inherit',
    encoding: 'utf8',
  });

  console.log('\n✅ Accessibility tests completed successfully!');

  // Generate summary report
  generateSummaryReport();
} catch (error) {
  console.error('\n❌ Accessibility tests failed!');
  console.error('Error:', error.message);

  // Still generate report for failed tests
  if (fs.existsSync(REPORT_FILE)) {
    generateSummaryReport();
  }

  process.exit(1);
}

function generateSummaryReport() {
  try {
    if (!fs.existsSync(REPORT_FILE)) {
      console.log('⚠️  No test report file found');
      return;
    }

    const reportData = JSON.parse(fs.readFileSync(REPORT_FILE, 'utf8'));

    console.log('\n📊 Accessibility Test Summary');
    console.log('═'.repeat(50));
    console.log(`Total Tests: ${reportData.numTotalTests}`);
    console.log(`Passed: ${reportData.numPassedTests}`);
    console.log(`Failed: ${reportData.numFailedTests}`);
    console.log(`Skipped: ${reportData.numPendingTests}`);
    console.log(
      `Success Rate: ${((reportData.numPassedTests / reportData.numTotalTests) * 100).toFixed(1)}%`
    );

    if (reportData.testResults) {
      console.log('\n📋 Test Results by File:');
      console.log('─'.repeat(50));

      reportData.testResults.forEach((fileResult) => {
        const fileName = path.basename(fileResult.name);
        const status = fileResult.status === 'passed' ? '✅' : '❌';
        const duration = `${fileResult.endTime - fileResult.startTime}ms`;

        console.log(`${status} ${fileName} (${duration})`);

        if (fileResult.assertionResults) {
          fileResult.assertionResults.forEach((test) => {
            const testStatus = test.status === 'passed' ? '  ✓' : '  ✗';
            console.log(`${testStatus} ${test.title}`);

            if (test.failureMessages && test.failureMessages.length > 0) {
              test.failureMessages.forEach((message) => {
                console.log(`    ⚠️  ${message.split('\n')[0]}`);
              });
            }
          });
        }
      });
    }

    // Generate HTML report
    generateHTMLReport(reportData);

    console.log(`\n📄 Detailed report saved to: ${REPORT_FILE}`);
    console.log(`📄 HTML report saved to: ${REPORT_DIR}/accessibility-report.html`);
  } catch (error) {
    console.error('Error generating summary report:', error.message);
  }
}

function generateHTMLReport(reportData) {
  const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Accessibility Test Report</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            margin: 0;
            padding: 20px;
            background-color: #f5f5f5;
        }
        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        }
        .header {
            text-align: center;
            margin-bottom: 30px;
            padding-bottom: 20px;
            border-bottom: 2px solid #e0e0e0;
        }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 20px;
            margin-bottom: 30px;
        }
        .stat-card {
            background: #f8f9fa;
            padding: 20px;
            border-radius: 6px;
            text-align: center;
            border-left: 4px solid #007bff;
        }
        .stat-card.passed { border-left-color: #28a745; }
        .stat-card.failed { border-left-color: #dc3545; }
        .stat-card.skipped { border-left-color: #ffc107; }
        .stat-number {
            font-size: 2em;
            font-weight: bold;
            margin-bottom: 5px;
        }
        .test-file {
            margin-bottom: 20px;
            border: 1px solid #e0e0e0;
            border-radius: 6px;
            overflow: hidden;
        }
        .test-file-header {
            background: #f8f9fa;
            padding: 15px;
            font-weight: bold;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .test-file-header.passed { background: #d4edda; }
        .test-file-header.failed { background: #f8d7da; }
        .test-list {
            padding: 0;
            margin: 0;
            list-style: none;
        }
        .test-item {
            padding: 10px 15px;
            border-bottom: 1px solid #e0e0e0;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .test-item:last-child { border-bottom: none; }
        .test-item.passed { background: #f8fff9; }
        .test-item.failed { background: #fff8f8; }
        .status-icon {
            font-size: 1.2em;
            margin-right: 10px;
        }
        .error-message {
            background: #f8d7da;
            color: #721c24;
            padding: 10px;
            margin: 5px 0;
            border-radius: 4px;
            font-size: 0.9em;
        }
        .timestamp {
            color: #666;
            font-size: 0.9em;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🔍 Accessibility Test Report</h1>
            <p class="timestamp">Generated on ${new Date().toLocaleString()}</p>
        </div>
        
        <div class="stats">
            <div class="stat-card">
                <div class="stat-number">${reportData.numTotalTests}</div>
                <div>Total Tests</div>
            </div>
            <div class="stat-card passed">
                <div class="stat-number">${reportData.numPassedTests}</div>
                <div>Passed</div>
            </div>
            <div class="stat-card failed">
                <div class="stat-number">${reportData.numFailedTests}</div>
                <div>Failed</div>
            </div>
            <div class="stat-card skipped">
                <div class="stat-number">${reportData.numPendingTests}</div>
                <div>Skipped</div>
            </div>
        </div>
        
        <div class="test-results">
            <h2>Test Results by File</h2>
            ${generateFileResults(reportData.testResults || [])}
        </div>
    </div>
</body>
</html>
  `;

  const htmlReportPath = path.join(REPORT_DIR, 'accessibility-report.html');
  fs.writeFileSync(htmlReportPath, htmlContent);
}

function generateFileResults(testResults) {
  return testResults
    .map((fileResult) => {
      const fileName = path.basename(fileResult.name);
      const status = fileResult.status === 'passed' ? 'passed' : 'failed';
      const duration = fileResult.endTime - fileResult.startTime;

      const testItems = (fileResult.assertionResults || [])
        .map((test) => {
          const testStatus = test.status === 'passed' ? 'passed' : 'failed';
          const icon = test.status === 'passed' ? '✅' : '❌';

          const errorMessages = (test.failureMessages || [])
            .map((message) => `<div class="error-message">${message.split('\n')[0]}</div>`)
            .join('');

          return `
        <li class="test-item ${testStatus}">
          <div>
            <span class="status-icon">${icon}</span>
            ${test.title}
          </div>
          <div>${test.duration || 0}ms</div>
          ${errorMessages}
        </li>
      `;
        })
        .join('');

      return `
      <div class="test-file">
        <div class="test-file-header ${status}">
          <span>${fileName}</span>
          <span>${duration}ms</span>
        </div>
        <ul class="test-list">
          ${testItems}
        </ul>
      </div>
    `;
    })
    .join('');
}

console.log('\n🎉 Accessibility testing complete!');
console.log('\nNext steps:');
console.log('1. Review the generated reports');
console.log('2. Fix any accessibility violations');
console.log('3. Re-run tests to verify fixes');
console.log('4. Consider adding more accessibility tests for new components');
