'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ProgressiveContentLoaderProps {
  children: React.ReactNode;
  threshold?: number;
  loadingMessage?: string;
  showLoadMore?: boolean;
  onLoadMore?: () => void;
}

export function ProgressiveContentLoader({
  children,
  threshold = 0.1,
  loadingMessage = 'Loading content...',
  showLoadMore = false,
  onLoadMore,
}: ProgressiveContentLoaderProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          // Add a small delay to prevent loading too many components at once
          setTimeout(() => setIsLoaded(true), 100);
          observer.disconnect();
        }
      },
      { threshold }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [threshold]);

  if (!isVisible) {
    return (
      <div ref={ref} className="min-h-[200px]">
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <div className="mx-auto mb-4 h-8 w-8 rounded-full bg-gray-200 dark:bg-gray-700" />
              <p className="text-sm text-gray-500">Content will load when visible</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div ref={ref} className="min-h-[200px]">
        <Card>
          <CardContent className="flex items-center justify-center p-8">
            <div className="text-center">
              <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-blue-500" />
              <p className="text-sm text-gray-600 dark:text-gray-300">{loadingMessage}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div ref={ref}>
      {children}
      {showLoadMore && onLoadMore && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={onLoadMore}>
            <ChevronDown className="mr-2 h-4 w-4" />
            Load More Content
          </Button>
        </div>
      )}
    </div>
  );
}

// Hook for managing progressive content loading
export function useProgressiveContent<T>(
  items: T[],
  initialCount: number = 6,
  increment: number = 6
) {
  const [visibleCount, setVisibleCount] = useState(initialCount);
  const [isLoading, setIsLoading] = useState(false);

  const loadMore = () => {
    setIsLoading(true);
    // Simulate loading delay
    setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + increment, items.length));
      setIsLoading(false);
    }, 500);
  };

  const hasMore = visibleCount < items.length;
  const visibleItems = items.slice(0, visibleCount);

  return {
    visibleItems,
    hasMore,
    isLoading,
    loadMore,
    visibleCount,
    totalCount: items.length,
  };
}
