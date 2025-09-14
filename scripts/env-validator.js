#!/usr/bin/env node

/**
 * Environment Configuration Validator
 * Validates all environment configurations for production readiness
 */

const fs = require('fs');
const path = require('path');

class EnvironmentValidator {
  constructor() {
    this.validationResults = [];
    this.errors = [];
    this.warnings = [];
  }

  async validateEnvironments() {
    console.log('🔍 Validating environment configurations...\n');

    await this.validateProductionEnv();
    await this.validateStagingEnv();
    await this.validateDevelopmentEnv();
    await this.validateDockerConfig();
    await this.validateSecuritySettings();
    await this.validatePerformanceSettings();

    this.generateValidationReport();
  }

  async validateProductionEnv() {
    console.log('🏭 Validating production environment...');

    const prodEnvPath = path.join(process.cwd(), '.env.production');
    const prodExamplePath = path.join(process.cwd(), '.env.production.example');

    try {
      // Check if production env files exist
      if (!fs.existsSync(prodExamplePath)) {
        this.errors.push({
          type: 'production-env',
          severity: 'error',
          message: '.env.production.example file is missing',
        });
        return;
      }

      const prodExample = this.parseEnvFile(prodExamplePath);

      // Validate required production variables
      const requiredProdVars = [
        'NODE_ENV',
        'NEXT_PUBLIC_API_URL',
        'NEXT_PUBLIC_WS_URL',
        'SECRET_KEY',
        'JWT_SECRET',
      ];

      const missingVars = requiredProdVars.filter((varName) => !prodExample[varName]);

      if (missingVars.length > 0) {
        this.errors.push({
          type: 'production-env',
          severity: 'error',
          message: `Missing required production variables: ${missingVars.join(', ')}`,
        });
      }

      // Validate production-specific settings
      this.validateProductionSettings(prodExample);

      this.validationResults.push({
        type: 'production-env',
        status: 'validated',
        details: `Checked ${Object.keys(prodExample).length} environment variables`,
      });
    } catch (error) {
      this.errors.push({
        type: 'production-env',
        severity: 'error',
        message: `Failed to validate production environment: ${error.message}`,
      });
    }
  }

  validateProductionSettings(envVars) {
    // Check NODE_ENV
    if (envVars.NODE_ENV !== 'production') {
      this.warnings.push({
        type: 'production-env',
        severity: 'warning',
        message: 'NODE_ENV should be set to "production" in production environment',
      });
    }

    // Check HTTPS URLs
    if (envVars.NEXT_PUBLIC_API_URL && !envVars.NEXT_PUBLIC_API_URL.startsWith('https://')) {
      this.errors.push({
        type: 'production-env',
        severity: 'error',
        message: 'NEXT_PUBLIC_API_URL must use HTTPS in production',
      });
    }

    if (envVars.NEXT_PUBLIC_WS_URL && !envVars.NEXT_PUBLIC_WS_URL.startsWith('wss://')) {
      this.errors.push({
        type: 'production-env',
        severity: 'error',
        message: 'NEXT_PUBLIC_WS_URL must use WSS in production',
      });
    }

    // Check secret keys
    if (envVars.SECRET_KEY && envVars.SECRET_KEY.includes('your_secret_key_here')) {
      this.errors.push({
        type: 'production-env',
        severity: 'error',
        message: 'SECRET_KEY contains placeholder value - must be changed for production',
      });
    }

    if (envVars.JWT_SECRET && envVars.JWT_SECRET.includes('your_jwt_secret_here')) {
      this.errors.push({
        type: 'production-env',
        severity: 'error',
        message: 'JWT_SECRET contains placeholder value - must be changed for production',
      });
    }

    // Check SSL configuration
    if (!envVars.SSL_CERT_PATH || !envVars.SSL_KEY_PATH) {
      this.warnings.push({
        type: 'production-env',
        severity: 'warning',
        message: 'SSL certificate paths not configured - ensure SSL is properly set up',
      });
    }
  }

  async validateStagingEnv() {
    console.log('🧪 Validating staging environment...');

    const stagingEnvPath = path.join(process.cwd(), '.env.staging');

    try {
      if (fs.existsSync(stagingEnvPath)) {
        const stagingEnv = this.parseEnvFile(stagingEnvPath);

        // Validate staging-specific settings
        if (stagingEnv.NODE_ENV !== 'staging' && stagingEnv.NODE_ENV !== 'production') {
          this.warnings.push({
            type: 'staging-env',
            severity: 'warning',
            message: 'NODE_ENV should be "staging" or "production" in staging environment',
          });
        }

        this.validationResults.push({
          type: 'staging-env',
          status: 'validated',
          details: `Checked ${Object.keys(stagingEnv).length} staging environment variables`,
        });
      } else {
        this.warnings.push({
          type: 'staging-env',
          severity: 'warning',
          message: 'No staging environment file found (.env.staging)',
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'staging-env',
        severity: 'error',
        message: `Failed to validate staging environment: ${error.message}`,
      });
    }
  }

  async validateDevelopmentEnv() {
    console.log('🛠️  Validating development environment...');

    const devEnvPath = path.join(process.cwd(), '.env.example');

    try {
      if (fs.existsSync(devEnvPath)) {
        const devEnv = this.parseEnvFile(devEnvPath);

        // Check for development-specific settings
        const devRequiredVars = [
          'HOST',
          'PORT',
          'CORS_ORIGINS',
          'NEXT_PUBLIC_API_URL',
          'NEXT_PUBLIC_WS_URL',
        ];

        const missingDevVars = devRequiredVars.filter((varName) => !devEnv[varName]);

        if (missingDevVars.length > 0) {
          this.warnings.push({
            type: 'development-env',
            severity: 'warning',
            message: `Missing development variables: ${missingDevVars.join(', ')}`,
          });
        }

        this.validationResults.push({
          type: 'development-env',
          status: 'validated',
          details: `Checked ${Object.keys(devEnv).length} development environment variables`,
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'development-env',
        severity: 'error',
        message: `Failed to validate development environment: ${error.message}`,
      });
    }
  }

  async validateDockerConfig() {
    console.log('🐳 Validating Docker configuration...');

    try {
      const dockerComposePath = path.join(process.cwd(), 'docker-compose.yml');
      const dockerComposeDevPath = path.join(process.cwd(), 'docker-compose.dev.yml');

      if (fs.existsSync(dockerComposePath)) {
        const dockerConfig = fs.readFileSync(dockerComposePath, 'utf8');

        // Check for security best practices
        if (dockerConfig.includes('privileged: true')) {
          this.warnings.push({
            type: 'docker-config',
            severity: 'warning',
            message: 'Privileged containers detected - review security implications',
          });
        }

        if (!dockerConfig.includes('restart:') && !dockerConfig.includes('restart_policy:')) {
          this.warnings.push({
            type: 'docker-config',
            severity: 'warning',
            message: 'No restart policy configured for containers',
          });
        }

        this.validationResults.push({
          type: 'docker-config',
          status: 'validated',
          details: 'Docker Compose configuration checked',
        });
      }

      // Check Dockerfiles
      const frontendDockerfile = path.join(process.cwd(), 'Dockerfile.frontend');
      const backendDockerfile = path.join(process.cwd(), 'Dockerfile.backend');

      if (fs.existsSync(frontendDockerfile)) {
        this.validateDockerfile(frontendDockerfile, 'frontend');
      }

      if (fs.existsSync(backendDockerfile)) {
        this.validateDockerfile(backendDockerfile, 'backend');
      }
    } catch (error) {
      this.errors.push({
        type: 'docker-config',
        severity: 'error',
        message: `Failed to validate Docker configuration: ${error.message}`,
      });
    }
  }

  validateDockerfile(dockerfilePath, type) {
    try {
      const dockerfile = fs.readFileSync(dockerfilePath, 'utf8');

      // Check for security best practices
      if (!dockerfile.includes('USER ') || dockerfile.includes('USER root')) {
        this.warnings.push({
          type: 'docker-config',
          severity: 'warning',
          message: `${type} Dockerfile should use non-root user`,
        });
      }

      if (dockerfile.includes('ADD ') && !dockerfile.includes('COPY ')) {
        this.warnings.push({
          type: 'docker-config',
          severity: 'warning',
          message: `${type} Dockerfile should prefer COPY over ADD`,
        });
      }

      this.validationResults.push({
        type: 'docker-config',
        status: 'validated',
        details: `${type} Dockerfile validated`,
      });
    } catch (error) {
      this.errors.push({
        type: 'docker-config',
        severity: 'error',
        message: `Failed to validate ${type} Dockerfile: ${error.message}`,
      });
    }
  }

  async validateSecuritySettings() {
    console.log('🔒 Validating security settings...');

    try {
      // Check Next.js config for security headers
      const nextConfigPath = path.join(process.cwd(), 'next.config.js');

      if (fs.existsSync(nextConfigPath)) {
        const nextConfig = fs.readFileSync(nextConfigPath, 'utf8');

        const securityHeaders = [
          'X-Frame-Options',
          'X-Content-Type-Options',
          'Referrer-Policy',
          'Content-Security-Policy',
        ];

        const missingHeaders = securityHeaders.filter((header) => !nextConfig.includes(header));

        if (missingHeaders.length > 0) {
          this.warnings.push({
            type: 'security-settings',
            severity: 'warning',
            message: `Missing security headers: ${missingHeaders.join(', ')}`,
          });
        }

        // Check for poweredByHeader disabled
        if (!nextConfig.includes('poweredByHeader: false')) {
          this.warnings.push({
            type: 'security-settings',
            severity: 'warning',
            message: 'poweredByHeader should be disabled in production',
          });
        }

        this.validationResults.push({
          type: 'security-settings',
          status: 'validated',
          details: 'Next.js security configuration checked',
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'security-settings',
        severity: 'error',
        message: `Failed to validate security settings: ${error.message}`,
      });
    }
  }

  async validatePerformanceSettings() {
    console.log('⚡ Validating performance settings...');

    try {
      const nextConfigPath = path.join(process.cwd(), 'next.config.js');

      if (fs.existsSync(nextConfigPath)) {
        const nextConfig = fs.readFileSync(nextConfigPath, 'utf8');

        // Check for performance optimizations
        const performanceFeatures = [
          'compress: true',
          'optimizePackageImports',
          'optimizeCss',
          "output: 'standalone'",
        ];

        const missingFeatures = performanceFeatures.filter(
          (feature) => !nextConfig.includes(feature)
        );

        if (missingFeatures.length > 0) {
          this.warnings.push({
            type: 'performance-settings',
            severity: 'warning',
            message: `Missing performance optimizations: ${missingFeatures.join(', ')}`,
          });
        }

        this.validationResults.push({
          type: 'performance-settings',
          status: 'validated',
          details: 'Performance configuration checked',
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'performance-settings',
        severity: 'error',
        message: `Failed to validate performance settings: ${error.message}`,
      });
    }
  }

  parseEnvFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    const env = {};

    content.split('\n').forEach((line) => {
      line = line.trim();
      if (line && !line.startsWith('#')) {
        const [key, ...valueParts] = line.split('=');
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join('=').trim();
        }
      }
    });

    return env;
  }

  generateValidationReport() {
    console.log('\n📋 Environment Validation Report:');
    console.log(`✅ Validations: ${this.validationResults.length}`);
    console.log(`⚠️  Warnings: ${this.warnings.length}`);
    console.log(`❌ Errors: ${this.errors.length}\n`);

    // Show validation results
    if (this.validationResults.length > 0) {
      console.log('✅ VALIDATIONS PASSED:');
      this.validationResults.forEach((result) => {
        console.log(`   • ${result.type}: ${result.details}`);
      });
      console.log('');
    }

    // Show warnings
    if (this.warnings.length > 0) {
      console.log('⚠️  WARNINGS:');
      this.warnings.forEach((warning) => {
        console.log(`   • ${warning.type}: ${warning.message}`);
      });
      console.log('');
    }

    // Show errors
    if (this.errors.length > 0) {
      console.log('❌ ERRORS:');
      this.errors.forEach((error) => {
        console.log(`   • ${error.type}: ${error.message}`);
      });
      console.log('');
    }

    // Generate detailed report
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        validations: this.validationResults.length,
        warnings: this.warnings.length,
        errors: this.errors.length,
        overallStatus: this.errors.length === 0 ? 'PASS' : 'FAIL',
      },
      validationResults: this.validationResults,
      warnings: this.warnings,
      errors: this.errors,
    };

    fs.writeFileSync(
      path.join(process.cwd(), 'environment-validation-report.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log('📄 Detailed validation report saved to: environment-validation-report.json');

    // Exit with error code if there are critical errors
    if (this.errors.length > 0) {
      console.log('\n❌ Environment validation failed. Please fix the errors above.');
      process.exit(1);
    } else {
      console.log('\n✅ Environment validation passed!');
    }
  }
}

// Run the environment validator
if (require.main === module) {
  const validator = new EnvironmentValidator();
  validator.validateEnvironments().catch((error) => {
    console.error('❌ Environment validation failed:', error);
    process.exit(1);
  });
}

module.exports = EnvironmentValidator;
