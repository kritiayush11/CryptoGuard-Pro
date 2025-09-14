#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('🔍 Validating CryptoGuard Pro Test Setup...\n');

// Check required files
const requiredFiles = [
  'playwright.config.ts',
  'tests/fixtures/test-fixtures.ts',
  'tests/helpers/crypto-helper.ts',
  'tests/helpers/network-helper.ts',
  'tests/helpers/visual-helper.ts',
  'tests/integration/encryption-workflow.spec.ts',
  'tests/integration/key-management-workflow.spec.ts',
  'tests/integration/network-security-workflow.spec.ts',
  'tests/e2e/critical-paths.spec.ts',
  'tests/performance/load-testing.spec.ts',
  'tests/visual/ui-consistency.spec.ts',
  '.github/workflows/e2e-testing.yml',
];

let allFilesExist = true;

console.log('📁 Checking required files:');
requiredFiles.forEach((file) => {
  const exists = fs.existsSync(file);
  console.log(`  ${exists ? '✅' : '❌'} ${file}`);
  if (!exists) allFilesExist = false;
});

// Check package.json scripts
console.log('\n📦 Checking package.json scripts:');
const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const requiredScripts = [
  'test:e2e',
  'test:integration',
  'test:performance',
  'test:visual',
  'test:cross-browser',
];

requiredScripts.forEach((script) => {
  const exists = packageJson.scripts && packageJson.scripts[script];
  console.log(`  ${exists ? '✅' : '❌'} ${script}`);
  if (!exists) allFilesExist = false;
});

// Check dependencies
console.log('\n📚 Checking test dependencies:');
const requiredDeps = [
  '@playwright/test',
  'pixelmatch',
  'pngjs',
  'lighthouse',
  'playwright-lighthouse',
];

requiredDeps.forEach((dep) => {
  const exists = packageJson.devDependencies && packageJson.devDependencies[dep];
  console.log(`  ${exists ? '✅' : '❌'} ${dep}`);
  if (!exists) allFilesExist = false;
});

// Check directory structure
console.log('\n📂 Checking directory structure:');
const requiredDirs = [
  'tests',
  'tests/config',
  'tests/e2e',
  'tests/fixtures',
  'tests/helpers',
  'tests/integration',
  'tests/performance',
  'tests/setup',
  'tests/utils',
  'tests/visual',
  '.github/workflows',
];

requiredDirs.forEach((dir) => {
  const exists = fs.existsSync(dir) && fs.statSync(dir).isDirectory();
  console.log(`  ${exists ? '✅' : '❌'} ${dir}/`);
  if (!exists) allFilesExist = false;
});

// Summary
console.log('\n📊 Validation Summary:');
if (allFilesExist) {
  console.log('✅ All required files and configurations are present!');
  console.log('\n🚀 Next steps:');
  console.log('1. Run: npm install');
  console.log('2. Run: npm run playwright:install');
  console.log('3. Start backend: cd backend && python -m uvicorn main:app --port 8000');
  console.log('4. Start frontend: npm run dev');
  console.log('5. Run tests: npm run test:e2e');
} else {
  console.log('❌ Some required files or configurations are missing.');
  console.log('Please ensure all files are created correctly.');
}

console.log('\n📖 For detailed information, see: tests/README.md');

process.exit(allFilesExist ? 0 : 1);
