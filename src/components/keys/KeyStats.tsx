'use client';

import React from 'react';
import { motion } from 'framer-motion';

interface KeyStatsProps {
  stats: {
    total: number;
    byType: Record<string, number>;
    byAlgorithm: Record<string, number>;
    expiringSoon: number;
  };
}

export const KeyStats: React.FC<KeyStatsProps> = ({ stats }) => {
  const statCards = [
    {
      title: 'Total Keys',
      value: stats.total,
      icon: '🔑',
      color: 'text-blue-600',
      bgColor: 'bg-blue-50 dark:bg-blue-950',
    },
    {
      title: 'Symmetric Keys',
      value: stats.byType.symmetric || 0,
      icon: '🔐',
      color: 'text-green-600',
      bgColor: 'bg-green-50 dark:bg-green-950',
    },
    {
      title: 'Asymmetric Keys',
      value: stats.byType.asymmetric || 0,
      icon: '🔏',
      color: 'text-purple-600',
      bgColor: 'bg-purple-50 dark:bg-purple-950',
    },
    {
      title: 'Expiring Soon',
      value: stats.expiringSoon,
      icon: '⚠️',
      color: stats.expiringSoon > 0 ? 'text-orange-600' : 'text-gray-600',
      bgColor:
        stats.expiringSoon > 0 ? 'bg-orange-50 dark:bg-orange-950' : 'bg-gray-50 dark:bg-gray-950',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statCards.map((card, index) => (
        <motion.div
          key={card.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.1 }}
          className={`crypto-card ${card.bgColor}`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
              <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
            </div>
            <div className="text-2xl opacity-80">{card.icon}</div>
          </div>
        </motion.div>
      ))}

      {/* Algorithm Distribution */}
      {Object.keys(stats.byAlgorithm).length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.4 }}
          className="crypto-card md:col-span-2 lg:col-span-4"
        >
          <h3 className="mb-4 text-lg font-semibold text-foreground">Algorithm Distribution</h3>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {Object.entries(stats.byAlgorithm).map(([algorithm, count]) => (
              <div key={algorithm} className="rounded-lg bg-muted/50 p-3 text-center">
                <div className="text-lg font-bold text-primary">{count}</div>
                <div className="text-xs text-muted-foreground">{algorithm}</div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};
