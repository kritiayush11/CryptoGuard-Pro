'use client';

import React, { useEffect, useState } from 'react';
import { dashboardService, DashboardData } from '../../lib/services/dashboard.service';
import { MetricCard } from '../../components/dashboard/MetricCard';
import { MetricChart } from '../../components/dashboard/MetricChart';
import { ActivityFeed } from '../../components/dashboard/ActivityFeed';
import { QuickActions } from '../../components/dashboard/QuickActions';
import { NetworkStatus } from '../../components/dashboard/NetworkStatus';

export default function DashboardPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const initializeDashboard = async () => {
      try {
        // Start the dashboard service
        await dashboardService.start();

        // Get initial data
        const initialData = dashboardService.getCurrentData();
        if (mounted) {
          setDashboardData(initialData);
          setLoading(false);
        }

        // Subscribe to updates
        const unsubscribe = dashboardService.onUpdate((data) => {
          if (mounted) {
            setDashboardData(data);
          }
        });

        return unsubscribe;
      } catch (err) {
        console.error('Error initializing dashboard:', err);
        if (mounted) {
          setError('Failed to load dashboard data');
          setLoading(false);
        }
      }
    };

    const cleanup = initializeDashboard();

    return () => {
      mounted = false;
      cleanup.then((unsubscribe) => {
        if (unsubscribe) unsubscribe();
      });
      dashboardService.stop();
    };
  }, []);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getSecurityScoreColor = (score: number): 'success' | 'warning' | 'error' => {
    if (score >= 80) return 'success';
    if (score >= 60) return 'warning';
    return 'error';
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your security metrics and recent activities
          </p>
        </div>

        {/* Loading skeleton */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <MetricCard key={i} title="Loading..." value="--" loading={true} />
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="crypto-card animate-pulse">
            <div className="mb-4 h-5 w-32 rounded bg-muted"></div>
            <div className="space-y-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-12 rounded bg-muted"></div>
              ))}
            </div>
          </div>
          <div className="crypto-card animate-pulse">
            <div className="mb-4 h-5 w-32 rounded bg-muted"></div>
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 rounded bg-muted"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your security metrics and recent activities
          </p>
        </div>

        <div className="crypto-card py-12 text-center">
          <div className="mb-4 text-4xl text-red-500">⚠️</div>
          <h3 className="mb-2 text-lg font-semibold">Dashboard Error</h3>
          <p className="mb-4 text-muted-foreground">{error}</p>
          <button onClick={() => window.location.reload()} className="crypto-button-primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return null;
  }

  const { metrics, activities, quickActions, networkStats, chartData } = dashboardData;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground">
            Overview of your security metrics and recent activities
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <div className="h-2 w-2 animate-pulse rounded-full bg-green-500"></div>
          <span>Live Data</span>
        </div>
      </div>

      {/* Main Metrics */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Encryption Operations"
          value={metrics.encryptionOperations}
          subtitle="Total operations"
          icon="🔒"
          color="primary"
        />

        <MetricCard
          title="Keys Generated"
          value={metrics.keysGenerated}
          subtitle="Active keys"
          icon="🔑"
          color="primary"
        />

        <MetricCard
          title="Files Processed"
          value={metrics.filesProcessed}
          subtitle="Total files"
          icon="📁"
          color="primary"
        />

        <MetricCard
          title="Security Score"
          value={`${metrics.securityScore}%`}
          subtitle={
            metrics.securityScore >= 80
              ? 'Excellent'
              : metrics.securityScore >= 60
                ? 'Good'
                : 'Needs Attention'
          }
          icon="🛡️"
          color={getSecurityScoreColor(metrics.securityScore)}
        />
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Network Connections"
          value={metrics.networkConnections}
          subtitle="Active connections"
          icon="🌐"
          color="primary"
        />

        <MetricCard
          title="Recent Scans"
          value={metrics.recentScans}
          subtitle="Last hour"
          icon="🔍"
          color={
            metrics.recentScans > 5 ? 'error' : metrics.recentScans > 2 ? 'warning' : 'success'
          }
        />

        <MetricCard
          title="Active Jobs"
          value={metrics.activeJobs}
          subtitle="Processing"
          icon="⚙️"
          color="primary"
        />

        <MetricCard
          title="System Load"
          value={`${metrics.systemLoad.toFixed(1)}%`}
          subtitle="CPU usage"
          icon="📊"
          color={
            metrics.systemLoad > 80 ? 'error' : metrics.systemLoad > 60 ? 'warning' : 'success'
          }
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-4">
        <MetricChart
          data={chartData.encryptionOperations}
          title="Encryption Operations"
          color="#3b82f6"
          formatValue={(value) => value.toString()}
        />

        <MetricChart
          data={chartData.networkTraffic}
          title="Network Traffic"
          color="#10b981"
          formatValue={formatBytes}
        />

        <MetricChart
          data={chartData.securityEvents}
          title="Security Events"
          color="#f59e0b"
          formatValue={(value) => value.toString()}
        />

        <MetricChart
          data={chartData.systemPerformance}
          title="System Performance"
          color="#8b5cf6"
          formatValue={(value) => `${value.toFixed(1)}%`}
        />
      </div>

      {/* Network Status */}
      <NetworkStatus networkStats={networkStats} />

      {/* Quick Actions and Activities */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <QuickActions actions={quickActions} />
        <ActivityFeed activities={activities} maxItems={10} />
      </div>
    </div>
  );
}
