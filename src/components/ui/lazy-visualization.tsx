'use client';

import { Suspense, lazy, ComponentType, useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

interface LazyVisualizationProps {
  componentPath: string;
  fallback?: React.ReactNode;
}

// Loading fallback component
const VisualizationLoader = () => (
  <Card className="min-h-[400px]">
    <CardContent className="flex items-center justify-center p-8">
      <div className="text-center">
        <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-blue-500" />
        <p className="text-sm text-gray-600 dark:text-gray-300">Loading visualization...</p>
        <p className="mt-1 text-xs text-gray-500">This may take a moment for complex algorithms</p>
      </div>
    </CardContent>
  </Card>
);

// Cache for lazy-loaded components
const componentCache = new Map<string, ComponentType<any>>();

export function LazyVisualization({ componentPath, fallback }: LazyVisualizationProps) {
  // Check if component is already cached
  if (!componentCache.has(componentPath)) {
    // Create lazy component and cache it
    const LazyComponent = lazy(() => import(componentPath));
    componentCache.set(componentPath, LazyComponent);
  }

  const Component = componentCache.get(componentPath)!;

  return (
    <Suspense fallback={fallback || <VisualizationLoader />}>
      <Component />
    </Suspense>
  );
}

// Higher-order component for creating lazy visualization components
export function createLazyVisualization(componentPath: string) {
  return function LazyVisualizationWrapper(props: any) {
    return <LazyVisualization componentPath={componentPath} {...props} />;
  };
}

// Progressive loading hook for heavy components
export function useProgressiveLoading(threshold = 1000) {
  const [isVisible, setIsVisible] = useState(false);
  const [ref, setRef] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!ref) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Add a small delay to avoid loading too many components at once
          setTimeout(() => setIsVisible(true), threshold);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(ref);

    return () => observer.disconnect();
  }, [ref, threshold]);

  return { isVisible, ref: setRef };
}
