'use client';

import React from 'react';
import { useAriaAttributes } from '@/lib/hooks/useAccessibility';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  icon?: string;
  color?: 'primary' | 'success' | 'warning' | 'error';
  loading?: boolean;
  ariaLabel?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  color = 'primary',
  loading = false,
  ariaLabel,
}: MetricCardProps) {
  const { generateId } = useAriaAttributes();
  const titleId = generateId('metric-title');
  const valueId = generateId('metric-value');
  const trendId = trend ? generateId('metric-trend') : undefined;
  const subtitleId = subtitle ? generateId('metric-subtitle') : undefined;

  const colorClasses = {
    primary: 'text-blue-600 dark:text-blue-400',
    success: 'text-green-600 dark:text-green-400',
    warning: 'text-yellow-600 dark:text-yellow-400',
    error: 'text-red-600 dark:text-red-400',
  };

  const trendColorClasses = {
    positive: 'text-green-600 dark:text-green-400',
    negative: 'text-red-600 dark:text-red-400',
  };

  const describedByIds = [trendId, subtitleId].filter(Boolean).join(' ');

  if (loading) {
    return (
      <div
        className="crypto-card animate-pulse"
        role="status"
        aria-label={`Loading ${title} metric`}
      >
        <div className="mb-2 flex items-center justify-between">
          <div className="h-4 w-24 rounded bg-muted" aria-hidden="true"></div>
          {icon && <div className="h-6 w-6 rounded bg-muted" aria-hidden="true"></div>}
        </div>
        <div className="mb-1 h-8 w-16 rounded bg-muted" aria-hidden="true"></div>
        <div className="h-3 w-20 rounded bg-muted" aria-hidden="true"></div>
        <span className="sr-only">Loading {title} data...</span>
      </div>
    );
  }

  const formattedValue = typeof value === 'number' ? value.toLocaleString() : value;
  const trendText = trend
    ? `${trend.isPositive ? 'increased' : 'decreased'} by ${Math.abs(trend.value)} percent`
    : '';

  const fullAriaLabel =
    ariaLabel ||
    `${title}: ${formattedValue}${trendText ? `, ${trendText}` : ''}${subtitle ? `, ${subtitle}` : ''}`;

  return (
    <article
      className="crypto-card transition-shadow focus-within:shadow-md hover:shadow-md"
      role="article"
      aria-labelledby={titleId}
      aria-describedby={describedByIds || undefined}
      tabIndex={0}
      aria-label={fullAriaLabel}
    >
      <header className="mb-2 flex items-center justify-between">
        <h3 id={titleId} className="text-sm font-medium text-muted-foreground">
          {title}
        </h3>
        {icon && (
          <span
            className="text-xl opacity-60"
            role="img"
            aria-label={`${title} icon`}
            aria-hidden="false"
          >
            {icon}
          </span>
        )}
      </header>

      <div className="mb-1 flex items-baseline gap-2">
        <p
          id={valueId}
          className={`text-2xl font-bold ${colorClasses[color]}`}
          aria-label={`Current value: ${formattedValue}`}
        >
          {formattedValue}
        </p>

        {trend && (
          <span
            id={trendId}
            className={`text-sm font-medium ${
              trend.isPositive ? trendColorClasses.positive : trendColorClasses.negative
            }`}
            aria-label={trendText}
            role="status"
          >
            <span aria-hidden="true">
              {trend.isPositive ? '↗' : '↘'} {Math.abs(trend.value)}%
            </span>
            <span className="sr-only">{trendText}</span>
          </span>
        )}
      </div>

      {subtitle && (
        <p id={subtitleId} className="text-sm text-muted-foreground">
          {subtitle}
        </p>
      )}
    </article>
  );
}
