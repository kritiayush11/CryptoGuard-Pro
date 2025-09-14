#!/usr/bin/env node

/**
 * Performance Optimization Script
 * Optimizes bundle sizes and loading performance
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

class PerformanceOptimizer {
  constructor() {
    this.optimizations = [];
    this.errors = [];
  }

  async optimizePerformance() {
    console.log('🚀 Starting performance optimizations...\n');

    await this.analyzeBundleSize();
    await this.optimizeImages();
    await this.optimizeComponents();
    await this.optimizeImports();
    await this.generateServiceWorker();
    await this.optimizeWebpack();

    this.generateOptimizationReport();
  }

  async analyzeBundleSize() {
    console.log('📊 Analyzing bundle size...');

    try {
      // Build the application first
      console.log('Building application for analysis...');
      execSync('npm run build', { stdio: 'pipe' });

      // Check if .next/static exists
      const staticDir = path.join(process.cwd(), '.next/static');
      if (fs.existsSync(staticDir)) {
        const chunks = this.analyzeBundleChunks(staticDir);
        this.optimizations.push({
          type: 'bundle-analysis',
          description: 'Bundle size analysis completed',
          details: chunks,
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'bundle-analysis',
        error: error.message,
      });
    }
  }

  analyzeBundleChunks(staticDir) {
    const chunks = [];

    try {
      const chunksDir = path.join(staticDir, 'chunks');
      if (fs.existsSync(chunksDir)) {
        const files = fs.readdirSync(chunksDir);

        files.forEach((file) => {
          if (file.endsWith('.js')) {
            const filePath = path.join(chunksDir, file);
            const stats = fs.statSync(filePath);
            const sizeKB = Math.round(stats.size / 1024);

            chunks.push({
              name: file,
              size: sizeKB,
              type: this.getChunkType(file),
            });
          }
        });
      }
    } catch (error) {
      console.warn('Could not analyze chunks:', error.message);
    }

    return chunks.sort((a, b) => b.size - a.size);
  }

  getChunkType(filename) {
    if (filename.includes('framework')) return 'framework';
    if (filename.includes('main')) return 'main';
    if (filename.includes('pages')) return 'pages';
    if (filename.includes('webpack')) return 'webpack';
    return 'other';
  }

  async optimizeImages() {
    console.log('🖼️  Optimizing images...');

    try {
      // Check for image optimization opportunities
      const publicDir = path.join(process.cwd(), 'public');
      if (fs.existsSync(publicDir)) {
        const images = this.findImages(publicDir);

        this.optimizations.push({
          type: 'image-optimization',
          description: `Found ${images.length} images for potential optimization`,
          details: images,
        });
      }
    } catch (error) {
      this.errors.push({
        type: 'image-optimization',
        error: error.message,
      });
    }
  }

  findImages(dir) {
    const images = [];
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp'];

    try {
      const files = fs.readdirSync(dir, { withFileTypes: true });

      files.forEach((file) => {
        const fullPath = path.join(dir, file.name);

        if (file.isDirectory()) {
          images.push(...this.findImages(fullPath));
        } else if (imageExtensions.some((ext) => file.name.toLowerCase().endsWith(ext))) {
          const stats = fs.statSync(fullPath);
          images.push({
            path: fullPath.replace(process.cwd(), ''),
            size: Math.round(stats.size / 1024),
            extension: path.extname(file.name),
          });
        }
      });
    } catch (error) {
      console.warn('Could not scan directory:', dir, error.message);
    }

    return images;
  }

  async optimizeComponents() {
    console.log('⚛️  Optimizing React components...');

    try {
      // Find large components that could benefit from code splitting
      const srcDir = path.join(process.cwd(), 'src');
      const largeComponents = this.findLargeComponents(srcDir);

      // Create dynamic import suggestions
      const suggestions = largeComponents
        .filter((comp) => comp.size > 50) // Components larger than 50KB
        .map((comp) => ({
          file: comp.path,
          size: comp.size,
          suggestion: 'Consider lazy loading with React.lazy() and Suspense',
        }));

      this.optimizations.push({
        type: 'component-optimization',
        description: `Found ${suggestions.length} large components for lazy loading`,
        details: suggestions,
      });
    } catch (error) {
      this.errors.push({
        type: 'component-optimization',
        error: error.message,
      });
    }
  }

  findLargeComponents(dir) {
    const components = [];

    try {
      const files = fs.readdirSync(dir, { withFileTypes: true });

      files.forEach((file) => {
        const fullPath = path.join(dir, file.name);

        if (file.isDirectory()) {
          components.push(...this.findLargeComponents(fullPath));
        } else if (file.name.endsWith('.tsx') || file.name.endsWith('.jsx')) {
          const stats = fs.statSync(fullPath);
          const sizeKB = Math.round(stats.size / 1024);

          if (sizeKB > 10) {
            // Only track components larger than 10KB
            components.push({
              path: fullPath.replace(process.cwd(), ''),
              size: sizeKB,
              name: file.name,
            });
          }
        }
      });
    } catch (error) {
      console.warn('Could not scan components directory:', dir, error.message);
    }

    return components.sort((a, b) => b.size - a.size);
  }

  async optimizeImports() {
    console.log('📦 Optimizing imports...');

    try {
      // Check for barrel exports that could be optimized
      const srcDir = path.join(process.cwd(), 'src');
      const importOptimizations = this.analyzeImports(srcDir);

      this.optimizations.push({
        type: 'import-optimization',
        description: 'Import analysis completed',
        details: importOptimizations,
      });
    } catch (error) {
      this.errors.push({
        type: 'import-optimization',
        error: error.message,
      });
    }
  }

  analyzeImports(dir) {
    const optimizations = [];

    try {
      const files = fs.readdirSync(dir, { withFileTypes: true });

      files.forEach((file) => {
        const fullPath = path.join(dir, file.name);

        if (file.isDirectory()) {
          optimizations.push(...this.analyzeImports(fullPath));
        } else if (file.name.endsWith('.ts') || file.name.endsWith('.tsx')) {
          const content = fs.readFileSync(fullPath, 'utf8');

          // Check for potentially inefficient imports
          const lines = content.split('\n');
          lines.forEach((line, index) => {
            // Check for barrel imports that could be tree-shaken
            if (
              line.includes('import') &&
              line.includes('from') &&
              (line.includes('lucide-react') || line.includes('framer-motion'))
            ) {
              optimizations.push({
                file: fullPath.replace(process.cwd(), ''),
                line: index + 1,
                current: line.trim(),
                suggestion: 'Consider direct imports for better tree-shaking',
              });
            }
          });
        }
      });
    } catch (error) {
      console.warn('Could not analyze imports in:', dir, error.message);
    }

    return optimizations;
  }

  async generateServiceWorker() {
    console.log('🔧 Generating service worker configuration...');

    try {
      const swConfig = {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
          {
            urlPattern: /\/api\/.*/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 5, // 5 minutes
              },
            },
          },
        ],
      };

      fs.writeFileSync(
        path.join(process.cwd(), 'sw-config.json'),
        JSON.stringify(swConfig, null, 2),
        'utf8'
      );

      this.optimizations.push({
        type: 'service-worker',
        description: 'Service worker configuration generated',
        details: swConfig,
      });
    } catch (error) {
      this.errors.push({
        type: 'service-worker',
        error: error.message,
      });
    }
  }

  async optimizeWebpack() {
    console.log('📦 Optimizing webpack configuration...');

    try {
      // Create optimized webpack configuration suggestions
      const webpackOptimizations = {
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            vendor: {
              test: /[\\/]node_modules[\\/]/,
              name: 'vendors',
              chunks: 'all',
              priority: 10,
            },
            common: {
              name: 'common',
              minChunks: 2,
              chunks: 'all',
              priority: 5,
              reuseExistingChunk: true,
            },
          },
        },
        minimize: true,
        sideEffects: false,
      };

      this.optimizations.push({
        type: 'webpack-optimization',
        description: 'Webpack optimization suggestions generated',
        details: webpackOptimizations,
      });
    } catch (error) {
      this.errors.push({
        type: 'webpack-optimization',
        error: error.message,
      });
    }
  }

  generateOptimizationReport() {
    console.log('\n📋 Performance Optimization Report:');
    console.log(`✅ Optimizations: ${this.optimizations.length}`);
    console.log(`❌ Errors: ${this.errors.length}\n`);

    // Group optimizations by type
    const optimizationsByType = this.optimizations.reduce((acc, opt) => {
      if (!acc[opt.type]) acc[opt.type] = [];
      acc[opt.type].push(opt);
      return acc;
    }, {});

    Object.entries(optimizationsByType).forEach(([type, opts]) => {
      console.log(`📊 ${type.toUpperCase()}:`);
      opts.forEach((opt) => {
        console.log(`   • ${opt.description}`);
      });
      console.log('');
    });

    if (this.errors.length > 0) {
      console.log('❌ Errors encountered:');
      this.errors.forEach((error, index) => {
        console.log(`${index + 1}. ${error.type}: ${error.error}`);
      });
    }

    // Generate detailed report
    const report = {
      timestamp: new Date().toISOString(),
      optimizations: this.optimizations,
      errors: this.errors,
      summary: {
        totalOptimizations: this.optimizations.length,
        errorCount: this.errors.length,
        categories: Object.keys(optimizationsByType),
      },
    };

    fs.writeFileSync(
      path.join(process.cwd(), 'performance-optimization-report.json'),
      JSON.stringify(report, null, 2),
      'utf8'
    );

    console.log('📄 Detailed optimization report saved to: performance-optimization-report.json');
  }
}

// Run the performance optimizer
if (require.main === module) {
  const optimizer = new PerformanceOptimizer();
  optimizer.optimizePerformance().catch((error) => {
    console.error('❌ Performance optimization failed:', error);
    process.exit(1);
  });
}

module.exports = PerformanceOptimizer;
