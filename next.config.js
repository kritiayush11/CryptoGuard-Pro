/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fix workspace root detection
  outputFileTracingRoot: __dirname,

  // Allow cross-origin requests in development
  allowedDevOrigins: ['192.168.29.207'],

  // Production optimizations
  compress: true,
  poweredByHeader: false,
  generateEtags: false,

  // Enable standalone output for Docker optimization
  output: 'standalone',

  // Image optimization
  images: {
    formats: ['image/webp', 'image/avif'],
    minimumCacheTTL: 31536000, // 1 year
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  // External packages for server components
  serverExternalPackages: ['crypto'],

  experimental: {
    optimizePackageImports: ['framer-motion', 'lucide-react', 'recharts'],
    // Enable modern bundling optimizations
    optimizeCss: true,
    gzipSize: true,
  },
  typescript: {
    // Type checking is handled by separate script
    ignoreBuildErrors: false,
  },
  eslint: {
    // ESLint is handled by separate script
    ignoreDuringBuilds: true,
  },
  // Bundle optimization
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    // Optimize bundle splitting
    if (!dev && !isServer) {
      config.optimization.splitChunks = {
        chunks: 'all',
        cacheGroups: {
          default: false,
          vendors: false,
          // Framework chunk
          framework: {
            chunks: 'all',
            name: 'framework',
            test: /(?<!node_modules.*)[\\/]node_modules[\\/](react|react-dom|scheduler|prop-types|use-subscription)[\\/]/,
            priority: 40,
            enforce: true,
          },
          // Common libraries
          lib: {
            test(module) {
              return module.size() > 160000 && /node_modules[/\\]/.test(module.identifier());
            },
            name(module) {
              const hash = require('crypto').createHash('sha1');
              hash.update(module.identifier());
              return hash.digest('hex').substring(0, 8);
            },
            priority: 30,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // UI components
          ui: {
            name: 'ui',
            test: /[\\/]src[\\/]components[\\/]ui[\\/]/,
            priority: 20,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // Education components (lazy loaded)
          education: {
            name: 'education',
            test: /[\\/]src[\\/]components[\\/]education[\\/]/,
            priority: 15,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // Encryption components
          encryption: {
            name: 'encryption',
            test: /[\\/]src[\\/]components[\\/]encryption[\\/]/,
            priority: 15,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // Services
          services: {
            name: 'services',
            test: /[\\/]src[\\/]lib[\\/]services[\\/]/,
            priority: 10,
            minChunks: 1,
            reuseExistingChunk: true,
          },
          // Common chunk
          common: {
            name: 'common',
            minChunks: 2,
            priority: 5,
            reuseExistingChunk: true,
          },
        },
      };
    }

    // Add performance monitoring in development
    if (dev) {
      config.plugins.push(
        new webpack.DefinePlugin({
          'process.env.BUNDLE_ANALYZE': JSON.stringify(process.env.BUNDLE_ANALYZE || 'false'),
        })
      );
    }

    return config;
  },
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:;",
          },
        ],
      },
    ];
  },
  // API configuration with environment-specific URLs
  async rewrites() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },

  // Environment-specific configuration
  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
    BUILD_TIME: new Date().toISOString(),
    BUILD_ID: process.env.BUILD_ID || 'development',
  },

  // Static optimization
  trailingSlash: false,

  // Bundle analyzer configuration
  ...(process.env.ANALYZE === 'true' && {
    webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
      // Apply bundle analyzer only in production builds
      if (!dev && !isServer) {
        try {
          const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
          config.plugins.push(
            new BundleAnalyzerPlugin({
              analyzerMode: 'static',
              openAnalyzer: false,
              reportFilename: '../bundle-analyzer-report.html',
            })
          );
        } catch (error) {
          console.warn('Bundle analyzer not available:', error.message);
        }
      }
      return config;
    },
  }),
};

module.exports = nextConfig;
