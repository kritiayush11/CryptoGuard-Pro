'use client';

import React, { useState } from 'react';
import { QuickAction } from '../../lib/services/dashboard.service';

interface QuickActionsProps {
  actions: QuickAction[];
}

export function QuickActions({ actions }: QuickActionsProps) {
  const [loadingActions, setLoadingActions] = useState<Set<string>>(new Set());

  const handleActionClick = async (action: QuickAction) => {
    if (loadingActions.has(action.id)) return;

    setLoadingActions((prev) => new Set(prev).add(action.id));

    try {
      await action.action();
    } catch (error) {
      console.error(`Error executing action ${action.id}:`, error);
    } finally {
      setLoadingActions((prev) => {
        const newSet = new Set(prev);
        newSet.delete(action.id);
        return newSet;
      });
    }
  };

  return (
    <div className="crypto-card">
      <h3 className="mb-4 text-lg font-semibold">Quick Actions</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {actions.map((action) => {
          const isLoading = loadingActions.has(action.id);

          return (
            <button
              key={action.id}
              onClick={() => handleActionClick(action)}
              disabled={isLoading}
              className="group flex items-center gap-3 rounded-lg border border-border p-4 text-left transition-all hover:border-primary/50 hover:bg-muted/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex-shrink-0 text-2xl transition-transform group-hover:scale-110">
                {action.icon}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-medium">{action.title}</h4>
                  {isLoading && (
                    <div className="h-4 w-4 flex-shrink-0 animate-spin rounded-full border-2 border-primary border-t-transparent"></div>
                  )}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{action.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
