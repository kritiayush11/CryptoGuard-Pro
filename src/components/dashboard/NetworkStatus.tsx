'use client';

import React from 'react';
import { NetworkStats } from '../../lib/types/api';

interface NetworkStatusProps {
  networkStats: NetworkStats | null;
  loading?: boolean;
}

export function NetworkStatus({ networkStats, loading = false }: NetworkStatusProps) {
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const formatNumber = (num: number): string => {
    return num.toLocaleString();
  };

  if (loading) {
    return (
      <div className="crypto-card animate-pulse">
        <div className="mb-4 h-5 w-32 rounded bg-muted"></div>
        <div className="grid grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-20 rounded bg-muted"></div>
              <div className="h-4 w-16 rounded bg-muted"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!networkStats) {
    return (
      <div className="crypto-card">
        <h3 className="mb-4 text-lg font-semibold">Network Status</h3>
        <div className="py-8 text-center text-muted-foreground">
          <p>Network data unavailable</p>
          <p className="mt-1 text-sm">Check your connection and try again</p>
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Bytes Sent',
      value: formatBytes(networkStats.bytes_sent),
      icon: '📤',
      color: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'Bytes Received',
      value: formatBytes(networkStats.bytes_recv),
      icon: '📥',
      color: 'text-green-600 dark:text-green-400',
    },
    {
      label: 'Packets Sent',
      value: formatNumber(networkStats.packets_sent),
      icon: '📦',
      color: 'text-purple-600 dark:text-purple-400',
    },
    {
      label: 'Packets Received',
      value: formatNumber(networkStats.packets_recv),
      icon: '📨',
      color: 'text-orange-600 dark:text-orange-400',
    },
    {
      label: 'Active Connections',
      value: formatNumber(networkStats.active_connections),
      icon: '🔗',
      color: 'text-cyan-600 dark:text-cyan-400',
    },
    {
      label: 'Errors',
      value: formatNumber(networkStats.errin + networkStats.errout),
      icon: '⚠️',
      color:
        networkStats.errin + networkStats.errout > 0
          ? 'text-red-600 dark:text-red-400'
          : 'text-gray-600 dark:text-gray-400',
    },
  ];

  return (
    <div className="crypto-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold">Network Status</h3>
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 animate-pulse rounded-full bg-green-500"></div>
          <span className="text-sm text-muted-foreground">Live</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg bg-muted/30 p-3 text-center">
            <div className="mb-2 flex items-center justify-center gap-2">
              <span className="text-lg" role="img" aria-label={stat.label}>
                {stat.icon}
              </span>
              <span className="text-xs font-medium text-muted-foreground">{stat.label}</span>
            </div>
            <div className={`text-lg font-bold ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-border pt-4">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Last updated:</span>
          <span>{new Date(networkStats.timestamp).toLocaleTimeString()}</span>
        </div>
      </div>
    </div>
  );
}
