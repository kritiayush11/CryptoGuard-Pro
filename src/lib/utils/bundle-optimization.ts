/**
 * Bundle optimization utilities for CryptoGuard Pro
 * Helps with code splitting and lazy loading optimization
 */

// Dynamic import helper with error handling
export async function dynamicImport<T>(
  importFn: () => Promise<T>,
  fallback?: T,
  retries: number = 3
): Promise<T> {
  let lastError: Error | null = null;

  for (let i = 0; i < retries; i++) {
    try {
      return await importFn();
    } catch (error) {
      lastError = error as Error;

      // Wait before retrying (exponential backoff)
      if (i < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, Math.pow(2, i) * 1000));
      }
    }
  }

  if (fallback !== undefined) {
    console.warn('Failed to load module, using fallback:', lastError);
    return fallback;
  }

  throw lastError;
}

// Preload critical components
export function preloadComponent(importFn: () => Promise<any>) {
  // Only preload in browser environment
  if (typeof window !== 'undefined') {
    // Use requestIdleCallback if available, otherwise setTimeout
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => {
        importFn().catch(() => {
          // Silently fail preloading
        });
      });
    } else {
      setTimeout(() => {
        importFn().catch(() => {
          // Silently fail preloading
        });
      }, 100);
    }
  }
}

// Bundle size analyzer (development only)
export function analyzeBundleSize() {
  if (process.env.NODE_ENV === 'development') {
    // Log bundle information for development
    console.group('Bundle Analysis');
    console.log('Main bundle loaded');

    // Track dynamic imports
    const originalImport = window.import || (() => Promise.reject('Dynamic import not supported'));

    if (typeof window !== 'undefined') {
      (window as any).import = function (specifier: string) {
        console.log('Dynamic import:', specifier);
        return originalImport.call(this, specifier);
      };
    }

    console.groupEnd();
  }
}

// Chunk loading optimization
export class ChunkLoadOptimizer {
  private loadingChunks = new Set<string>();
  private loadedChunks = new Set<string>();

  async loadChunk(chunkId: string, importFn: () => Promise<any>) {
    // Avoid loading the same chunk multiple times
    if (this.loadedChunks.has(chunkId)) {
      return;
    }

    if (this.loadingChunks.has(chunkId)) {
      // Wait for existing load to complete
      return new Promise((resolve) => {
        const checkLoaded = () => {
          if (this.loadedChunks.has(chunkId)) {
            resolve(undefined);
          } else {
            setTimeout(checkLoaded, 50);
          }
        };
        checkLoaded();
      });
    }

    this.loadingChunks.add(chunkId);

    try {
      await importFn();
      this.loadedChunks.add(chunkId);
    } finally {
      this.loadingChunks.delete(chunkId);
    }
  }

  isLoaded(chunkId: string): boolean {
    return this.loadedChunks.has(chunkId);
  }

  isLoading(chunkId: string): boolean {
    return this.loadingChunks.has(chunkId);
  }
}

// Global chunk optimizer instance
export const chunkOptimizer = new ChunkLoadOptimizer();

// Resource hints for better loading performance
export function addResourceHints() {
  if (typeof document === 'undefined') return;

  // Preconnect to external resources
  const preconnectUrls = [
    // Add any external CDN URLs here if needed
  ];

  preconnectUrls.forEach((url) => {
    const link = document.createElement('link');
    link.rel = 'preconnect';
    link.href = url;
    document.head.appendChild(link);
  });

  // DNS prefetch for external domains
  const dnsPrefetchUrls = [
    // Add any external domains here if needed
  ];

  dnsPrefetchUrls.forEach((url) => {
    const link = document.createElement('link');
    link.rel = 'dns-prefetch';
    link.href = url;
    document.head.appendChild(link);
  });
}

// Initialize bundle optimizations
export function initializeBundleOptimizations() {
  if (typeof window !== 'undefined') {
    // Add resource hints
    addResourceHints();

    // Initialize bundle analysis in development
    analyzeBundleSize();

    // Preload critical components after initial load
    window.addEventListener('load', () => {
      // Preload commonly used components
      preloadComponent(() => import('@/components/ui/button'));
      preloadComponent(() => import('@/components/ui/card'));
      preloadComponent(() => import('@/components/ui/input'));
    });
  }
}
