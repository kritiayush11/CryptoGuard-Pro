export const testConfig = {
  // Base URLs for different environments
  baseUrls: {
    development: 'http://localhost:3000',
    staging: 'https://staging.cryptoguard-pro.com',
    production: 'https://cryptoguard-pro.com',
  },

  // API endpoints
  api: {
    baseUrl: process.env.API_BASE_URL || 'http://localhost:8000',
    endpoints: {
      crypto: '/api/crypto',
      hash: '/api/hash',
      network: '/api/network',
      files: '/api/files',
      tutorials: '/api/tutorials',
    },
  },

  // Test timeouts
  timeouts: {
    short: 5000,
    medium: 15000,
    long: 30000,
    veryLong: 60000,
  },

  // Browser configurations
  browsers: {
    chromium: {
      headless: process.env.CI === 'true',
      slowMo: process.env.CI === 'true' ? 0 : 100,
    },
    firefox: {
      headless: process.env.CI === 'true',
      slowMo: process.env.CI === 'true' ? 0 : 100,
    },
    webkit: {
      headless: process.env.CI === 'true',
      slowMo: process.env.CI === 'true' ? 0 : 100,
    },
  },

  // Visual testing configuration
  visual: {
    threshold: 0.2,
    updateSnapshots: process.env.UPDATE_SNAPSHOTS === 'true',
  },

  // Performance testing thresholds
  performance: {
    pageLoad: 3000,
    encryption: 5000,
    fileProcessing: 15000,
    memoryUsage: 50 * 1024 * 1024, // 50MB
  },

  // Test data paths
  paths: {
    testData: './tests/data',
    screenshots: './test-results/screenshots',
    reports: './test-results/reports',
  },

  // Feature flags for testing
  features: {
    enableMockServer: process.env.USE_MOCK_SERVER === 'true',
    enableVisualTesting: process.env.ENABLE_VISUAL_TESTS !== 'false',
    enablePerformanceTesting: process.env.ENABLE_PERFORMANCE_TESTS !== 'false',
  },
};

export const getEnvironmentConfig = () => {
  const env = process.env.NODE_ENV || 'development';
  return {
    ...testConfig,
    baseUrl:
      testConfig.baseUrls[env as keyof typeof testConfig.baseUrls] ||
      testConfig.baseUrls.development,
  };
};
