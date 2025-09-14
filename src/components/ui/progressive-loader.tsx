'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export interface ProgressiveLoaderProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  delay?: number;
  threshold?: number;
  rootMargin?: string;
  className?: string;
  onLoad?: () => void;
  priority?: boolean;
}

export function ProgressiveLoader({
  children,
  fallback = <div className="h-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />,
  delay = 0,
  threshold = 0.1,
  rootMargin = '50px',
  className = '',
  onLoad,
  priority = false,
}: ProgressiveLoaderProps) {
  const [isVisible, setIsVisible] = useState(priority);
  const [isLoaded, setIsLoaded] = useState(false);
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (priority) {
      // Load immediately if priority is set
      const timer = setTimeout(() => {
        setIsLoaded(true);
        onLoad?.();
      }, delay);
      return () => clearTimeout(timer);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      {
        threshold,
        rootMargin,
      }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => observer.disconnect();
  }, [priority, delay, threshold, rootMargin, onLoad]);

  useEffect(() => {
    if (isVisible && !isLoaded) {
      const timer = setTimeout(() => {
        setIsLoaded(true);
        onLoad?.();
      }, delay);
      return () => clearTimeout(timer);
    }
  }, [isVisible, isLoaded, delay, onLoad]);

  return (
    <div ref={elementRef} className={className}>
      <AnimatePresence mode="wait">
        {isLoaded ? (
          <motion.div
            key="content"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        ) : (
          <motion.div
            key="fallback"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {fallback}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface LazyComponentProps<T = any> {
  loader: () => Promise<{ default: React.ComponentType<T> }>;
  fallback?: React.ReactNode;
  delay?: number;
  props?: T;
  onLoad?: () => void;
  onError?: (error: Error) => void;
}

export function LazyComponent<T = any>({
  loader,
  fallback = <div className="h-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />,
  delay = 0,
  props,
  onLoad,
  onError,
}: LazyComponentProps<T>) {
  const [Component, setComponent] = useState<React.ComponentType<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadComponent = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, delay));
        const module = await loader();

        if (mounted) {
          setComponent(() => module.default);
          setLoading(false);
          onLoad?.();
        }
      } catch (err) {
        if (mounted) {
          const error = err instanceof Error ? err : new Error('Failed to load component');
          setError(error);
          setLoading(false);
          onError?.(error);
        }
      }
    };

    loadComponent();

    return () => {
      mounted = false;
    };
  }, [loader, delay, onLoad, onError]);

  if (error) {
    return (
      <div className="rounded border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
        <p className="text-red-600 dark:text-red-400">Failed to load component</p>
        <p className="mt-1 text-sm text-red-500 dark:text-red-300">{error.message}</p>
      </div>
    );
  }

  if (loading || !Component) {
    return <>{fallback}</>;
  }

  return <Component {...(props as T)} />;
}

export interface ProgressiveImageProps {
  src: string;
  alt: string;
  placeholder?: string;
  className?: string;
  onLoad?: () => void;
  onError?: () => void;
}

export function ProgressiveImage({
  src,
  alt,
  placeholder,
  className = '',
  onLoad,
  onError,
}: ProgressiveImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    );

    if (imgRef.current) {
      observer.observe(imgRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
    onLoad?.();
  }, [onLoad]);

  const handleError = useCallback(() => {
    setHasError(true);
    onError?.();
  }, [onError]);

  return (
    <div ref={imgRef} className={`relative overflow-hidden ${className}`}>
      {/* Placeholder */}
      <AnimatePresence>
        {!isLoaded && !hasError && (
          <motion.div
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 animate-pulse bg-gray-200 dark:bg-gray-700"
          >
            {placeholder && (
              <img
                src={placeholder}
                alt=""
                className="h-full w-full scale-110 object-cover blur-sm filter"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main image */}
      {isVisible && (
        <motion.img
          src={src}
          alt={alt}
          className={`h-full w-full object-cover ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: isLoaded ? 1 : 0 }}
          transition={{ duration: 0.3 }}
          onLoad={handleLoad}
          onError={handleError}
        />
      )}

      {/* Error state */}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <div className="text-center text-gray-500 dark:text-gray-400">
            <div className="mb-2 text-2xl">📷</div>
            <p className="text-sm">Failed to load image</p>
          </div>
        </div>
      )}
    </div>
  );
}

// Hook for progressive content loading
export function useProgressiveLoader(threshold: number = 0.1, rootMargin: string = '50px') {
  const [isVisible, setIsVisible] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const elementRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
    }

    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  const markAsLoaded = useCallback(() => {
    setIsLoaded(true);
  }, []);

  return {
    elementRef,
    isVisible,
    isLoaded,
    markAsLoaded,
  };
}

// Content skeleton components
export function ContentSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse space-y-4 ${className}`}>
      <div className="h-4 w-3/4 rounded bg-gray-200 dark:bg-gray-700"></div>
      <div className="h-4 w-1/2 rounded bg-gray-200 dark:bg-gray-700"></div>
      <div className="h-4 w-5/6 rounded bg-gray-200 dark:bg-gray-700"></div>
      <div className="h-32 rounded bg-gray-200 dark:bg-gray-700"></div>
    </div>
  );
}

export function CardSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg border p-4 ${className}`}>
      <div className="mb-4 flex items-center space-x-4">
        <div className="h-10 w-10 rounded-full bg-gray-200 dark:bg-gray-700"></div>
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/2 rounded bg-gray-200 dark:bg-gray-700"></div>
          <div className="h-3 w-1/3 rounded bg-gray-200 dark:bg-gray-700"></div>
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 rounded bg-gray-200 dark:bg-gray-700"></div>
        <div className="h-3 w-5/6 rounded bg-gray-200 dark:bg-gray-700"></div>
      </div>
    </div>
  );
}
