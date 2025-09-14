'use client';

import React from 'react';
import { Activity } from '../../lib/services/dashboard.service';

interface ActivityFeedProps {
  activities: Activity[];
  maxItems?: number;
  showTimestamp?: boolean;
}

export function ActivityFeed({
  activities,
  maxItems = 10,
  showTimestamp = true,
}: ActivityFeedProps) {
  const displayActivities = activities.slice(0, maxItems);

  const getStatusIcon = (status: Activity['status']) => {
    switch (status) {
      case 'success':
        return '✅';
      case 'error':
        return '❌';
      case 'warning':
        return '⚠️';
      case 'info':
      default:
        return 'ℹ️';
    }
  };

  const getStatusColor = (status: Activity['status']) => {
    switch (status) {
      case 'success':
        return 'text-green-600 dark:text-green-400';
      case 'error':
        return 'text-red-600 dark:text-red-400';
      case 'warning':
        return 'text-yellow-600 dark:text-yellow-400';
      case 'info':
      default:
        return 'text-blue-600 dark:text-blue-400';
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - timestamp.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
  };

  if (displayActivities.length === 0) {
    return (
      <div className="crypto-card">
        <h3 className="mb-4 text-lg font-semibold">Recent Activities</h3>
        <div className="py-8 text-center text-muted-foreground">
          <p>No recent activities</p>
          <p className="mt-1 text-sm">Activities will appear here as you use the application</p>
        </div>
      </div>
    );
  }

  return (
    <div className="crypto-card">
      <h3 className="mb-4 text-lg font-semibold">Recent Activities</h3>
      <div className="max-h-96 space-y-3 overflow-y-auto">
        {displayActivities.map((activity) => (
          <div
            key={activity.id}
            className="flex items-start gap-3 rounded-lg bg-muted/30 p-3 transition-colors hover:bg-muted/50"
          >
            <span className="mt-0.5 flex-shrink-0 text-lg" role="img">
              {getStatusIcon(activity.status)}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <p className="text-sm font-medium">{activity.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{activity.description}</p>

                  {activity.metadata && (
                    <div className="mt-2 text-xs text-muted-foreground">
                      {Object.entries(activity.metadata).map(([key, value]) => (
                        <span key={key} className="mr-3 inline-block">
                          <span className="font-medium">{key}:</span> {String(value)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {showTimestamp && (
                  <span className="flex-shrink-0 text-xs text-muted-foreground">
                    {formatTimestamp(activity.timestamp)}
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {activities.length > maxItems && (
        <div className="mt-4 text-center">
          <button className="text-sm text-primary hover:underline">
            View all activities ({activities.length})
          </button>
        </div>
      )}
    </div>
  );
}
