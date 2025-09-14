'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import {
  useRealTimeMonitor,
  useLogger,
  useBackupManager,
  monitoringManager,
  performanceMonitor,
  errorTracker,
} from '@/lib/monitoring';
import {
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Clock,
  Database,
  Shield,
  Zap,
  Download,
  Upload,
  Settings,
} from 'lucide-react';

interface MonitoringDashboardProps {
  className?: string;
}

export function MonitoringDashboard({ className }: MonitoringDashboardProps) {
  const { alerts, stats, acknowledgeAlert, clearAlerts } = useRealTimeMonitor();
  const { getAnalytics, getStats: getLogStats } = useLogger();
  const { backups, stats: backupStats, createBackup } = useBackupManager();

  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [performanceData, setPerformanceData] = useState<any>(null);
  const [errorData, setErrorData] = useState<any>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);

  useEffect(() => {
    const fetchSystemHealth = async () => {
      try {
        const response = await fetch('/api/health');
        const data = await response.json();
        setSystemHealth(data.data);
      } catch (error) {
        console.error('Failed to fetch system health:', error);
      }
    };

    const updateData = () => {
      setPerformanceData(performanceMonitor.getPerformanceSummary());
      setErrorData(errorTracker.getErrorStats());
    };

    // Initial fetch
    fetchSystemHealth();
    updateData();

    // Set up intervals
    const healthInterval = setInterval(fetchSystemHealth, 30000); // 30 seconds
    const dataInterval = setInterval(updateData, 5000); // 5 seconds

    return () => {
      clearInterval(healthInterval);
      clearInterval(dataInterval);
    };
  }, []);

  const handleCreateBackup = async () => {
    setIsCreatingBackup(true);
    try {
      await createBackup();
    } catch (error) {
      console.error('Failed to create backup:', error);
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
        return 'text-green-600';
      case 'degraded':
        return 'text-yellow-600';
      case 'unhealthy':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'degraded':
        return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
      case 'unhealthy':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <Activity className="h-5 w-5 text-gray-600" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'destructive';
      case 'high':
        return 'destructive';
      case 'medium':
        return 'default';
      case 'low':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Monitoring Dashboard</h1>
          <p className="text-muted-foreground">Real-time system monitoring and observability</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleCreateBackup} disabled={isCreatingBackup} variant="outline">
            <Database className="mr-2 h-4 w-4" />
            {isCreatingBackup ? 'Creating...' : 'Create Backup'}
          </Button>
          <Button variant="outline">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </Button>
        </div>
      </div>

      {/* System Health Overview */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
            {systemHealth && getStatusIcon(systemHealth.status)}
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {systemHealth ? (
                <span className={getStatusColor(systemHealth.status)}>
                  {systemHealth.status.charAt(0).toUpperCase() + systemHealth.status.slice(1)}
                </span>
              ) : (
                'Loading...'
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Last updated:{' '}
              {systemHealth ? new Date(systemHealth.timestamp * 1000).toLocaleTimeString() : 'N/A'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.unacknowledgedAlerts || 0}</div>
            <p className="text-xs text-muted-foreground">{stats.criticalAlerts || 0} critical</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Error Rate</CardTitle>
            <XCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {errorData
                ? `${((errorData.errorCount / Math.max(errorData.totalRequests, 1)) * 100).toFixed(2)}%`
                : '0%'}
            </div>
            <p className="text-xs text-muted-foreground">{errorData?.errorCount || 0} errors</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Backups</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{backupStats.totalBackups || 0}</div>
            <p className="text-xs text-muted-foreground">
              Last:{' '}
              {backupStats.newestBackup
                ? new Date(backupStats.newestBackup).toLocaleDateString()
                : 'Never'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Resource Usage */}
      {systemHealth && (
        <Card>
          <CardHeader>
            <CardTitle>Resource Usage</CardTitle>
            <CardDescription>Current system resource utilization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>CPU Usage</span>
                  <span>{systemHealth.system?.cpu_percent?.toFixed(1)}%</span>
                </div>
                <Progress value={systemHealth.system?.cpu_percent || 0} />
              </div>
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Memory Usage</span>
                  <span>{systemHealth.system?.memory?.percent?.toFixed(1)}%</span>
                </div>
                <Progress value={systemHealth.system?.memory?.percent || 0} />
              </div>
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Disk Usage</span>
                  <span>{systemHealth.system?.disk?.percent?.toFixed(1)}%</span>
                </div>
                <Progress value={systemHealth.system?.disk?.percent || 0} />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active Alerts */}
      {alerts.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Active Alerts</CardTitle>
              <CardDescription>Recent system alerts and notifications</CardDescription>
            </div>
            <Button onClick={clearAlerts} variant="outline" size="sm">
              Clear All
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {alerts.slice(0, 10).map((alert) => (
                <Alert key={alert.id} className="relative">
                  <AlertTriangle className="h-4 w-4" />
                  <div className="flex-1">
                    <div className="mb-1 flex items-center justify-between">
                      <h4 className="font-semibold">{alert.title}</h4>
                      <div className="flex items-center gap-2">
                        <Badge variant={getSeverityColor(alert.severity)}>{alert.severity}</Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(alert.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                    <AlertDescription>{alert.message}</AlertDescription>
                    {!alert.acknowledged && (
                      <Button
                        onClick={() => acknowledgeAlert(alert.id)}
                        size="sm"
                        variant="outline"
                        className="mt-2"
                      >
                        Acknowledge
                      </Button>
                    )}
                  </div>
                </Alert>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Performance Metrics */}
      {performanceData && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Performance Metrics</CardTitle>
              <CardDescription>Key performance indicators</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(performanceData).map(([metric, data]: [string, any]) => (
                  <div key={metric} className="flex items-center justify-between">
                    <span className="text-sm font-medium capitalize">
                      {metric.replace(/_/g, ' ')}
                    </span>
                    <div className="text-right">
                      <div className="font-mono text-sm">
                        {data.latest?.toFixed(2)} {data.unit || 'ms'}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Avg: {data.avg?.toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Backups</CardTitle>
              <CardDescription>Backup history and status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {backups.slice(0, 5).map((backup) => (
                  <div
                    key={backup.id}
                    className="flex items-center justify-between rounded border p-3"
                  >
                    <div>
                      <div className="font-medium">
                        {backup.type.charAt(0).toUpperCase() + backup.type.slice(1)} Backup
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {new Date(backup.timestamp).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-sm">{(backup.size / 1024).toFixed(1)} KB</div>
                      <Badge variant="outline">{backup.version}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Connection Status */}
      <Card>
        <CardHeader>
          <CardTitle>Connection Status</CardTitle>
          <CardDescription>Real-time monitoring connections</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`h-3 w-3 rounded-full ${stats.isConnected ? 'bg-green-500' : 'bg-red-500'}`}
              />
              <span className="text-sm">
                WebSocket: {stats.isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <div className="text-sm text-muted-foreground">Monitoring services active</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
