#!/usr/bin/env node

/**
 * Comprehensive security audit script for CryptoGuard Pro
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class SecurityAuditor {
  constructor() {
    this.findings = [];
    this.criticalIssues = 0;
    this.highIssues = 0;
    this.mediumIssues = 0;
    this.lowIssues = 0;
  }

  addFinding(severity, category, description, file = null, line = null) {
    const finding = {
      severity,
      category,
      description,
      file,
      line,
      timestamp: new Date().toISOString(),
    };

    this.findings.push(finding);

    switch (severity) {
      case 'CRITICAL':
        this.criticalIssues++;
        break;
      case 'HIGH':
        this.highIssues++;
        break;
      case 'MEDIUM':
        this.mediumIssues++;
        break;
      case 'LOW':
        this.lowIssues++;
        break;
    }

    console.log(`[${severity}] ${category}: ${description}`);
    if (file) console.log(`  File: ${file}${line ? `:${line}` : ''}`);
  }

  async auditDependencies() {
    console.log('\n🔍 Auditing Dependencies...');

    try {
      // Frontend dependencies
      const frontendAudit = execSync('npm audit --json', { encoding: 'utf8' });
      const frontendResults = JSON.parse(frontendAudit);

      if (frontendResults.vulnerabilities) {
        Object.entries(frontendResults.vulnerabilities).forEach(([pkg, vuln]) => {
          const severity = vuln.severity.toUpperCase();
          this.addFinding(
            severity,
            'DEPENDENCY_VULNERABILITY',
            `${pkg}: ${vuln.title}`,
            'package.json'
          );
        });
      }

      // Backend dependencies
      try {
        const backendAudit = execSync('cd backend && pip-audit --format=json', {
          encoding: 'utf8',
        });
        const backendResults = JSON.parse(backendAudit);

        backendResults.forEach((vuln) => {
          this.addFinding(
            'HIGH',
            'PYTHON_VULNERABILITY',
            `${vuln.package}: ${vuln.vulnerability_description}`,
            'backend/requirements.txt'
          );
        });
      } catch (error) {
        console.log('pip-audit not available, skipping Python dependency audit');
      }
    } catch (error) {
      console.error('Dependency audit failed:', error.message);
    }
  }

  auditSourceCode() {
    console.log('\n🔍 Auditing Source Code...');

    const patterns = [
      {
        pattern: /console\.log\(/g,
        severity: 'LOW',
        category: 'INFORMATION_DISCLOSURE',
        description: 'Console.log statement found - may leak sensitive information',
      },
      {
        pattern: /eval\(/g,
        severity: 'CRITICAL',
        category: 'CODE_INJECTION',
        description: 'eval() usage detected - potential code injection vulnerability',
      },
      {
        pattern: /innerHTML\s*=/g,
        severity: 'HIGH',
        category: 'XSS_VULNERABILITY',
        description: 'innerHTML assignment - potential XSS vulnerability',
      },
      {
        pattern: /document\.write\(/g,
        severity: 'HIGH',
        category: 'XSS_VULNERABILITY',
        description: 'document.write() usage - potential XSS vulnerability',
      },
      {
        pattern: /localStorage\.setItem\([^,]*password/gi,
        severity: 'CRITICAL',
        category: 'CREDENTIAL_STORAGE',
        description: 'Password stored in localStorage - use secure storage instead',
      },
      {
        pattern: /sessionStorage\.setItem\([^,]*password/gi,
        severity: 'HIGH',
        category: 'CREDENTIAL_STORAGE',
        description: 'Password stored in sessionStorage - use secure storage instead',
      },
      {
        pattern: /Math\.random\(\)/g,
        severity: 'MEDIUM',
        category: 'WEAK_RANDOMNESS',
        description:
          'Math.random() used - use crypto.getRandomValues() for security-sensitive operations',
      },
      {
        pattern: /http:\/\//g,
        severity: 'MEDIUM',
        category: 'INSECURE_PROTOCOL',
        description: 'HTTP URL found - should use HTTPS',
      },
      {
        pattern: /TODO.*security/gi,
        severity: 'MEDIUM',
        category: 'INCOMPLETE_SECURITY',
        description: 'Security-related TODO found',
      },
      {
        pattern: /FIXME.*security/gi,
        severity: 'HIGH',
        category: 'INCOMPLETE_SECURITY',
        description: 'Security-related FIXME found',
      },
    ];

    this.scanDirectory('src', patterns);
    this.scanDirectory('backend', patterns);
  }

  scanDirectory(dir, patterns) {
    if (!fs.existsSync(dir)) return;

    const files = this.getAllFiles(dir);

    files.forEach((file) => {
      if (this.shouldScanFile(file)) {
        const content = fs.readFileSync(file, 'utf8');
        const lines = content.split('\n');

        patterns.forEach(({ pattern, severity, category, description }) => {
          lines.forEach((line, index) => {
            if (pattern.test(line)) {
              this.addFinding(severity, category, description, file, index + 1);
            }
          });
        });
      }
    });
  }

  getAllFiles(dir) {
    let files = [];
    const items = fs.readdirSync(dir);

    items.forEach((item) => {
      const fullPath = path.join(dir, item);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory() && !this.shouldSkipDirectory(item)) {
        files = files.concat(this.getAllFiles(fullPath));
      } else if (stat.isFile()) {
        files.push(fullPath);
      }
    });

    return files;
  }

  shouldSkipDirectory(dir) {
    const skipDirs = ['node_modules', '.git', '.next', 'coverage', 'dist', 'build', '__pycache__'];
    return skipDirs.includes(dir);
  }

  shouldScanFile(file) {
    const extensions = ['.js', '.jsx', '.ts', '.tsx', '.py', '.json', '.env'];
    return extensions.some((ext) => file.endsWith(ext));
  }

  auditConfiguration() {
    console.log('\n🔍 Auditing Configuration...');

    // Check environment files
    const envFiles = ['.env', '.env.local', '.env.production', '.env.staging'];
    envFiles.forEach((envFile) => {
      if (fs.existsSync(envFile)) {
        const content = fs.readFileSync(envFile, 'utf8');

        // Check for hardcoded secrets
        if (content.includes('password=') || content.includes('secret=')) {
          this.addFinding(
            'HIGH',
            'HARDCODED_SECRETS',
            'Potential hardcoded secrets in environment file',
            envFile
          );
        }

        // Check for weak configurations
        if (content.includes('NODE_ENV=development')) {
          this.addFinding(
            'MEDIUM',
            'DEVELOPMENT_CONFIG',
            'Development configuration detected',
            envFile
          );
        }
      }
    });

    // Check Next.js configuration
    if (fs.existsSync('next.config.js')) {
      const content = fs.readFileSync('next.config.js', 'utf8');

      if (!content.includes('contentSecurityPolicy')) {
        this.addFinding(
          'MEDIUM',
          'MISSING_CSP',
          'Content Security Policy not configured',
          'next.config.js'
        );
      }

      if (!content.includes('X-Frame-Options')) {
        this.addFinding(
          'MEDIUM',
          'MISSING_SECURITY_HEADERS',
          'X-Frame-Options header not configured',
          'next.config.js'
        );
      }
    }

    // Check Docker configuration
    const dockerFiles = ['Dockerfile.frontend', 'Dockerfile.backend'];
    dockerFiles.forEach((dockerFile) => {
      if (fs.existsSync(dockerFile)) {
        const content = fs.readFileSync(dockerFile, 'utf8');

        if (content.includes('USER root')) {
          this.addFinding('HIGH', 'DOCKER_ROOT_USER', 'Container running as root user', dockerFile);
        }

        if (!content.includes('USER ')) {
          this.addFinding(
            'MEDIUM',
            'DOCKER_NO_USER',
            'No non-root user specified in Docker container',
            dockerFile
          );
        }
      }
    });
  }

  auditNetworkSecurity() {
    console.log('\n🔍 Auditing Network Security...');

    // Check for HTTPS enforcement
    const serverFiles = ['backend/main.py', 'next.config.js'];
    serverFiles.forEach((file) => {
      if (fs.existsSync(file)) {
        const content = fs.readFileSync(file, 'utf8');

        if (!content.includes('https') && !content.includes('ssl')) {
          this.addFinding('HIGH', 'NO_HTTPS_ENFORCEMENT', 'HTTPS enforcement not detected', file);
        }
      }
    });

    // Check CORS configuration
    if (fs.existsSync('backend/main.py')) {
      const content = fs.readFileSync('backend/main.py', 'utf8');

      if (content.includes('allow_origins=["*"]')) {
        this.addFinding(
          'HIGH',
          'PERMISSIVE_CORS',
          'CORS configured to allow all origins',
          'backend/main.py'
        );
      }
    }
  }

  auditCryptographicImplementation() {
    console.log('\n🔍 Auditing Cryptographic Implementation...');

    const cryptoFiles = this.getAllFiles('backend/app/services').filter(
      (file) => file.includes('crypto') || file.includes('hash')
    );

    cryptoFiles.forEach((file) => {
      const content = fs.readFileSync(file, 'utf8');

      // Check for weak algorithms
      if (content.includes('DES') && !content.includes('3DES')) {
        this.addFinding(
          'CRITICAL',
          'WEAK_ENCRYPTION',
          'DES encryption algorithm detected - use AES instead',
          file
        );
      }

      if (content.includes('MD5') && !content.includes('warning')) {
        this.addFinding(
          'HIGH',
          'WEAK_HASH',
          'MD5 hash algorithm used without security warning',
          file
        );
      }

      // Check for proper key generation
      if (content.includes('Random') && !content.includes('SystemRandom')) {
        this.addFinding(
          'MEDIUM',
          'WEAK_KEY_GENERATION',
          'Non-cryptographic random number generator used',
          file
        );
      }
    });
  }

  generateReport() {
    console.log('\n📊 Security Audit Report');
    console.log('========================');
    console.log(`Critical Issues: ${this.criticalIssues}`);
    console.log(`High Issues: ${this.highIssues}`);
    console.log(`Medium Issues: ${this.mediumIssues}`);
    console.log(`Low Issues: ${this.lowIssues}`);
    console.log(`Total Issues: ${this.findings.length}`);

    // Generate detailed report
    const report = {
      summary: {
        total: this.findings.length,
        critical: this.criticalIssues,
        high: this.highIssues,
        medium: this.mediumIssues,
        low: this.lowIssues,
        timestamp: new Date().toISOString(),
      },
      findings: this.findings,
    };

    fs.writeFileSync('security-audit-report.json', JSON.stringify(report, null, 2));
    console.log('\n📄 Detailed report saved to security-audit-report.json');

    // Return exit code based on severity
    if (this.criticalIssues > 0) {
      console.log('\n❌ CRITICAL issues found - immediate action required');
      process.exit(1);
    } else if (this.highIssues > 0) {
      console.log('\n⚠️  HIGH severity issues found - review recommended');
      process.exit(1);
    } else if (this.mediumIssues > 0) {
      console.log('\n⚠️  MEDIUM severity issues found - consider addressing');
    } else {
      console.log('\n✅ No critical security issues found');
    }
  }

  async run() {
    console.log('🔒 Starting Security Audit for CryptoGuard Pro');
    console.log('===============================================');

    await this.auditDependencies();
    this.auditSourceCode();
    this.auditConfiguration();
    this.auditNetworkSecurity();
    this.auditCryptographicImplementation();

    this.generateReport();
  }
}

// Run the audit
if (require.main === module) {
  const auditor = new SecurityAuditor();
  auditor.run().catch(console.error);
}

module.exports = SecurityAuditor;
