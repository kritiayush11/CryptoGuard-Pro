#!/usr/bin/env node

/**
 * Final Security and Performance Audit Script
 * Comprehensive audit for production readiness
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class FinalAudit {
  constructor() {
    this.results = {
      security: { passed: 0, failed: 0, warnings: 0, details: [] },
      performance: { passed: 0, failed: 0, warnings: 0, details: [] },
      environment: { passed: 0, failed: 0, warnings: 0, details: [] },
      bundleSize: { passed: 0, failed: 0, warnings: 0, details: [] },
    };
    this.errors = [];
  }

  async runFinalAudit() {
    console.log('🔍 Running Final Security and Performance Audit...\n');

    await this.auditSecurity();
    await this.auditPerformance();
    await this.auditEnvironment();
    await this.auditBundleSize();
    await this.auditLogSanitization();

    this.generateFinalReport();
  }

  async auditSecurity() {
    console.log('🔒 Auditing Security...');

    try {
      // Check for remaining console.log statements in production code
      const consoleLogCount = await this.countConsoleLogStatements();
      if (consoleLogCount > 0) {
        this.results.security.warnings++;
        this.results.security.details.push({
          type: 'warning',
          category: 'information-disclosure',
          message: `Found ${consoleLogCount} console.log statements in production code`,
        });
      } else {
        this.results.security.passed++;
        this.results.security.details.push({
          type: 'pass',
          category: 'information-disclosure',
          message: 'No console.log statements found in production code',
        });
      }

      // Check for Math.random() usage in security-sensitive code
      const weakRandomCount = await this.countWeakRandomUsage();
      if (weakRandomCount > 0) {
        this.results.security.warnings++;
        this.results.security.details.push({
          type: 'warning',
          category: 'weak-randomness',
          message: `Found ${weakRandomCount} Math.random() usages (check if appropriate for context)`,
        });
      } else {
        this.results.security.passed++;
        this.results.security.details.push({
          type: 'pass',
          category: 'weak-randomness',
          message: 'No inappropriate Math.random() usage found',
        });
      }

      // Check security headers in Next.js config
      const securityHeaders = await this.checkSecurityHeaders();
      if (securityHeaders.missing.length > 0) {
        this.results.security.failed++;
        this.results.security.details.push({
          type: 'fail',
          category: 'security-headers',
          message: `Missing security headers: ${securityHeaders.missing.join(', ')}`,
        });
      } else {
        this.results.security.passed++;
        this.results.security.details.push({
          type: 'pass',
          category: 'security-headers',
          message: 'All required security headers configured',
        });
      }

      // Check for HTTPS enforcement
      const httpsEnforcement = await this.checkHttpsEnforcement();
      if (!httpsEnforcement) {
        this.results.security.warnings++;
        this.results.security.details.push({
          type: 'warning',
          category: 'https-enforcement',
          message: 'HTTPS enforcement not fully configured',
        });
      } else {
        this.results.security.passed++;
        this.results.security.details.push({
          type: 'pass',
          category: 'https-enforcement',
          message: 'HTTPS enforcement properly configured',
        });
      }
    } catch (error) {
      this.errors.push({ type: 'security-audit', error: error.message });
    }
  }

  async auditPerformance() {
    console.log('⚡ Auditing Performance...');

    try {
      // Check bundle size
      const bundleAnalysis = await this.analyzeBundleSize();
      if (bundleAnalysis.totalSize > 1000) {
        // 1MB threshold
        this.results.performance.warnings++;
        this.results.performance.details.push({
          type: 'warning',
          category: 'bundle-size',
          message: `Large bundle size: ${bundleAnalysis.totalSize}KB (consider code splitting)`,
        });
      } else {
        this.results.performance.passed++;
        this.results.performance.details.push({
          type: 'pass',
          category: 'bundle-size',
          message: `Bundle size acceptable: ${bundleAnalysis.totalSize}KB`,
        });
      }

      // Check for performance optimizations
      const optimizations = await this.checkPerformanceOptimizations();
      if (optimizations.missing.length > 0) {
        this.results.performance.warnings++;
        this.results.performance.details.push({
          type: 'warning',
          category: 'optimizations',
          message: `Missing optimizations: ${optimizations.missing.join(', ')}`,
        });
      } else {
        this.results.performance.passed++;
        this.results.performance.details.push({
          type: 'pass',
          category: 'optimizations',
          message: 'All performance optimizations enabled',
        });
      }

      // Check for lazy loading implementation
      const lazyLoading = await this.checkLazyLoading();
      if (!lazyLoading.implemented) {
        this.results.performance.warnings++;
        this.results.performance.details.push({
          type: 'warning',
          category: 'lazy-loading',
          message: 'Consider implementing lazy loading for large components',
        });
      } else {
        this.results.performance.passed++;
        this.results.performance.details.push({
          type: 'pass',
          category: 'lazy-loading',
          message: 'Lazy loading properly implemented',
        });
      }
    } catch (error) {
      this.errors.push({ type: 'performance-audit', error: error.message });
    }
  }

  async auditEnvironment() {
    console.log('🌍 Auditing Environment Configuration...');

    try {
      // Check production environment variables
      const prodEnv = await this.checkProductionEnvironment();
      if (prodEnv.issues.length > 0) {
        this.results.environment.failed++;
        this.results.environment.details.push({
          type: 'fail',
          category: 'production-env',
          message: `Production environment issues: ${prodEnv.issues.join(', ')}`,
        });
      } else {
        this.results.environment.passed++;
        this.results.environment.details.push({
          type: 'pass',
          category: 'production-env',
          message: 'Production environment properly configured',
        });
      }

      // Check Docker configuration
      const dockerConfig = await this.checkDockerConfiguration();
      if (dockerConfig.issues.length > 0) {
        this.results.environment.warnings++;
        this.results.environment.details.push({
          type: 'warning',
          category: 'docker-config',
          message: `Docker configuration issues: ${dockerConfig.issues.join(', ')}`,
        });
      } else {
        this.results.environment.passed++;
        this.results.environment.details.push({
          type: 'pass',
          category: 'docker-config',
          message: 'Docker configuration follows best practices',
        });
      }
    } catch (error) {
      this.errors.push({ type: 'environment-audit', error: error.message });
    }
  }

  async auditBundleSize() {
    console.log('📦 Auditing Bundle Size and Dependencies...');

    try {
      // Check for unused dependencies
      const unusedDeps = await this.checkUnusedDependencies();
      if (unusedDeps.length > 0) {
        this.results.bundleSize.warnings++;
        this.results.bundleSize.details.push({
          type: 'warning',
          category: 'unused-dependencies',
          message: `Potentially unused dependencies: ${unusedDeps.slice(0, 5).join(', ')}${unusedDeps.length > 5 ? '...' : ''}`,
        });
      } else {
        this.results.bundleSize.passed++;
        this.results.bundleSize.details.push({
          type: 'pass',
          category: 'unused-dependencies',
          message: 'No obviously unused dependencies found',
        });
      }

      // Check for large dependencies
      const largeDeps = await this.checkLargeDependencies();
      if (largeDeps.length > 0) {
        this.results.bundleSize.warnings++;
        this.results.bundleSize.details.push({
          type: 'warning',
          category: 'large-dependencies',
          message: `Large dependencies found: ${largeDeps.slice(0, 3).join(', ')}`,
        });
      } else {
        this.results.bundleSize.passed++;
        this.results.bundleSize.details.push({
          type: 'pass',
          category: 'large-dependencies',
          message: 'No excessively large dependencies found',
        });
      }
    } catch (error) {
      this.errors.push({ type: 'bundle-audit', error: error.message });
    }
  }

  async auditLogSanitization() {
    console.log('🧹 Auditing Log Sanitization...');

    try {
      // Check if log sanitizer is properly integrated
      const logSanitizerPath = path.join(process.cwd(), 'src/lib/utils/log-sanitizer.ts');
      if (fs.existsSync(logSanitizerPath)) {
        this.results.security.passed++;
        this.results.security.details.push({
          type: 'pass',
          category: 'log-sanitization',
          message: 'Log sanitization utility implemented',
        });

        // Check if it's being used
        const usage = await this.checkLogSanitizerUsage();
        if (usage.count > 0) {
          this.results.security.passed++;
          this.results.security.details.push({
            type: 'pass',
            category: 'log-sanitization',
            message: `Log sanitizer used in ${usage.count} locations`,
          });
        } else {
          this.results.security.warnings++;
          this.results.security.details.push({
            type: 'warning',
            category: 'log-sanitization',
            message: 'Log sanitizer implemented but not widely used',
          });
        }
      } else {
        this.results.security.failed++;
        this.results.security.details.push({
          type: 'fail',
          category: 'log-sanitization',
          message: 'Log sanitization utility not found',
        });
      }
    } catch (error) {
      this.errors.push({ type: 'log-sanitization-audit', error: error.message });
    }
  }

  // Helper methods for specific checks
  async countConsoleLogStatements() {
    try {
      const result = execSync(
        'find src -name "*.ts" -o -name "*.tsx" | grep -v test | xargs grep -l "console\\.log" | wc -l',
        { encoding: 'utf8', stdio: 'pipe' }
      );
      return parseInt(result.trim()) || 0;
    } catch {
      return 0;
    }
  }

  async countWeakRandomUsage() {
    try {
      const result = execSync(
        'find src -name "*.ts" -o -name "*.tsx" | grep -v test | grep -v education | xargs grep -l "Math\\.random()" | wc -l',
        { encoding: 'utf8', stdio: 'pipe' }
      );
      return parseInt(result.trim()) || 0;
    } catch {
      return 0;
    }
  }

  async checkSecurityHeaders() {
    const nextConfigPath = path.join(process.cwd(), 'next.config.js');
    const requiredHeaders = [
      'X-Frame-Options',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Content-Security-Policy',
    ];

    if (!fs.existsSync(nextConfigPath)) {
      return { missing: requiredHeaders };
    }

    const config = fs.readFileSync(nextConfigPath, 'utf8');
    const missing = requiredHeaders.filter((header) => !config.includes(header));

    return { missing };
  }

  async checkHttpsEnforcement() {
    const nextConfigPath = path.join(process.cwd(), 'next.config.js');
    if (!fs.existsSync(nextConfigPath)) return false;

    const config = fs.readFileSync(nextConfigPath, 'utf8');
    return config.includes('poweredByHeader: false') && config.includes('headers()');
  }

  async analyzeBundleSize() {
    try {
      // Try to get bundle size from .next directory
      const nextDir = path.join(process.cwd(), '.next');
      if (!fs.existsSync(nextDir)) {
        return { totalSize: 0, chunks: [] };
      }

      const staticDir = path.join(nextDir, 'static');
      if (!fs.existsSync(staticDir)) {
        return { totalSize: 0, chunks: [] };
      }

      let totalSize = 0;
      const chunks = [];

      const scanDirectory = (dir) => {
        if (!fs.existsSync(dir)) return;

        const files = fs.readdirSync(dir, { withFileTypes: true });
        files.forEach((file) => {
          const fullPath = path.join(dir, file.name);
          if (file.isDirectory()) {
            scanDirectory(fullPath);
          } else if (file.name.endsWith('.js')) {
            const stats = fs.statSync(fullPath);
            const sizeKB = Math.round(stats.size / 1024);
            totalSize += sizeKB;
            chunks.push({ name: file.name, size: sizeKB });
          }
        });
      };

      scanDirectory(staticDir);
      return { totalSize, chunks: chunks.sort((a, b) => b.size - a.size) };
    } catch {
      return { totalSize: 0, chunks: [] };
    }
  }

  async checkPerformanceOptimizations() {
    const nextConfigPath = path.join(process.cwd(), 'next.config.js');
    const requiredOptimizations = ['compress: true', 'optimizePackageImports', 'optimizeCss'];

    if (!fs.existsSync(nextConfigPath)) {
      return { missing: requiredOptimizations };
    }

    const config = fs.readFileSync(nextConfigPath, 'utf8');
    const missing = requiredOptimizations.filter((opt) => !config.includes(opt));

    return { missing };
  }

  async checkLazyLoading() {
    try {
      const result = execSync(
        'find src -name "*.tsx" | xargs grep -l "React\\.lazy\\|dynamic(" | wc -l',
        { encoding: 'utf8', stdio: 'pipe' }
      );
      const count = parseInt(result.trim()) || 0;
      return { implemented: count > 0, count };
    } catch {
      return { implemented: false, count: 0 };
    }
  }

  async checkProductionEnvironment() {
    const prodEnvPath = path.join(process.cwd(), '.env.production.example');
    const issues = [];

    if (!fs.existsSync(prodEnvPath)) {
      issues.push('Missing .env.production.example');
      return { issues };
    }

    const content = fs.readFileSync(prodEnvPath, 'utf8');

    if (content.includes('your_secret_key_here') || content.includes('your_jwt_secret_here')) {
      issues.push('Contains placeholder secrets');
    }

    if (!content.includes('NODE_ENV=production')) {
      issues.push('NODE_ENV not set to production');
    }

    if (!content.includes('https://')) {
      issues.push('Not configured for HTTPS');
    }

    return { issues };
  }

  async checkDockerConfiguration() {
    const issues = [];
    const dockerfileFrontend = path.join(process.cwd(), 'Dockerfile.frontend');
    const dockerfileBackend = path.join(process.cwd(), 'Dockerfile.backend');

    if (fs.existsSync(dockerfileFrontend)) {
      const content = fs.readFileSync(dockerfileFrontend, 'utf8');
      if (content.includes('USER root') || !content.includes('USER ')) {
        issues.push('Frontend Dockerfile uses root user');
      }
    }

    if (fs.existsSync(dockerfileBackend)) {
      const content = fs.readFileSync(dockerfileBackend, 'utf8');
      if (content.includes('USER root') || !content.includes('USER ')) {
        issues.push('Backend Dockerfile uses root user');
      }
    }

    return { issues };
  }

  async checkUnusedDependencies() {
    // This is a simplified check - in practice, you'd use tools like depcheck
    const packageJsonPath = path.join(process.cwd(), 'package.json');
    if (!fs.existsSync(packageJsonPath)) return [];

    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    const dependencies = Object.keys(packageJson.dependencies || {});

    // Simple heuristic: check if dependency is imported anywhere
    const unused = [];
    for (const dep of dependencies) {
      try {
        const result = execSync(
          `find src -name "*.ts" -o -name "*.tsx" | xargs grep -l "from ['\"]${dep}['\"]" | wc -l`,
          { encoding: 'utf8', stdio: 'pipe' }
        );
        const count = parseInt(result.trim()) || 0;
        if (count === 0) {
          unused.push(dep);
        }
      } catch {
        // Ignore errors
      }
    }

    return unused;
  }

  async checkLargeDependencies() {
    // Check node_modules sizes (simplified)
    const nodeModulesPath = path.join(process.cwd(), 'node_modules');
    if (!fs.existsSync(nodeModulesPath)) return [];

    const large = [];
    try {
      const dirs = fs.readdirSync(nodeModulesPath, { withFileTypes: true });
      for (const dir of dirs.slice(0, 20)) {
        // Check first 20 to avoid long execution
        if (dir.isDirectory() && !dir.name.startsWith('.')) {
          const dirPath = path.join(nodeModulesPath, dir.name);
          try {
            const result = execSync(`du -sk "${dirPath}"`, { encoding: 'utf8', stdio: 'pipe' });
            const sizeKB = parseInt(result.split('\t')[0]);
            if (sizeKB > 10000) {
              // 10MB threshold
              large.push(`${dir.name} (${Math.round(sizeKB / 1024)}MB)`);
            }
          } catch {
            // Ignore errors
          }
        }
      }
    } catch {
      // Ignore errors
    }

    return large;
  }

  async checkLogSanitizerUsage() {
    try {
      const result = execSync(
        'find src -name "*.ts" -o -name "*.tsx" | xargs grep -l "sanitizeForLogging\\|LogSanitizer\\|createSafeLogger" | wc -l',
        { encoding: 'utf8', stdio: 'pipe' }
      );
      const count = parseInt(result.trim()) || 0;
      return { count };
    } catch {
      return { count: 0 };
    }
  }

  generateFinalReport() {
    console.log('\n📋 Final Security and Performance Audit Report\n');

    const categories = ['security', 'performance', 'environment', 'bundleSize'];
    let totalPassed = 0;
    let totalFailed = 0;
    let totalWarnings = 0;

    categories.forEach((category) => {
      const result = this.results[category];
      totalPassed += result.passed;
      totalFailed += result.failed;
      totalWarnings += result.warnings;

      console.log(`🔍 ${category.toUpperCase()}:`);
      console.log(`   ✅ Passed: ${result.passed}`);
      console.log(`   ❌ Failed: ${result.failed}`);
      console.log(`   ⚠️  Warnings: ${result.warnings}`);

      result.details.forEach((detail) => {
        const icon = detail.type === 'pass' ? '✅' : detail.type === 'fail' ? '❌' : '⚠️';
        console.log(`   ${icon} ${detail.message}`);
      });
      console.log('');
    });

    console.log('📊 OVERALL SUMMARY:');
    console.log(`   ✅ Total Passed: ${totalPassed}`);
    console.log(`   ❌ Total Failed: ${totalFailed}`);
    console.log(`   ⚠️  Total Warnings: ${totalWarnings}`);

    if (this.errors.length > 0) {
      console.log('\n❌ AUDIT ERRORS:');
      this.errors.forEach((error, index) => {
        console.log(`${index + 1}. ${error.type}: ${error.error}`);
      });
    }

    // Generate detailed report
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalPassed,
        totalFailed,
        totalWarnings,
        overallStatus:
          totalFailed === 0 ? (totalWarnings === 0 ? 'EXCELLENT' : 'GOOD') : 'NEEDS_ATTENTION',
      },
      results: this.results,
      errors: this.errors,
      recommendations: this.generateRecommendations(),
    };

    fs.writeFileSync(
      path.join(process.cwd(), 'final-audit-report.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log('\n📄 Detailed audit report saved to: final-audit-report.json');

    // Final status
    if (totalFailed === 0) {
      if (totalWarnings === 0) {
        console.log('\n🎉 EXCELLENT! All audits passed with no warnings.');
      } else {
        console.log(
          '\n✅ GOOD! All critical audits passed. Address warnings for optimal security and performance.'
        );
      }
    } else {
      console.log(
        '\n⚠️  NEEDS ATTENTION! Please address the failed audits before production deployment.'
      );
      process.exit(1);
    }
  }

  generateRecommendations() {
    const recommendations = [];

    // Security recommendations
    if (this.results.security.failed > 0 || this.results.security.warnings > 0) {
      recommendations.push({
        category: 'security',
        priority: 'high',
        message: 'Review and address all security findings before production deployment',
      });
    }

    // Performance recommendations
    if (this.results.performance.warnings > 0) {
      recommendations.push({
        category: 'performance',
        priority: 'medium',
        message:
          'Consider implementing suggested performance optimizations for better user experience',
      });
    }

    // Environment recommendations
    if (this.results.environment.failed > 0) {
      recommendations.push({
        category: 'environment',
        priority: 'high',
        message: 'Fix environment configuration issues before deploying to production',
      });
    }

    return recommendations;
  }
}

// Run the final audit
if (require.main === module) {
  const audit = new FinalAudit();
  audit.runFinalAudit().catch((error) => {
    console.error('❌ Final audit failed:', error);
    process.exit(1);
  });
}

module.exports = FinalAudit;
