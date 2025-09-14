'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyList } from './KeyList';
import { KeyGenerationForm } from './KeyGenerationForm';
import { KeyImportForm } from './KeyImportForm';
import { KeyStats } from './KeyStats';
import { KeyLifecycleManager } from './KeyLifecycleManager';
import { StoredKey, KeyFilter, keyService } from '@/lib/services/key.service';

interface KeyDashboardProps {
  keys: StoredKey[];
  onKeyDeleted: (keyId: string) => void;
  onKeyGenerated: (key: StoredKey) => void;
  onKeyImported: (key: StoredKey) => void;
  onKeyUpdated: (key: StoredKey) => void;
  onRefresh: () => void;
}

type ActiveTab = 'list' | 'generate' | 'import' | 'lifecycle';

export const KeyDashboard: React.FC<KeyDashboardProps> = ({
  keys,
  onKeyDeleted,
  onKeyGenerated,
  onKeyImported,
  onKeyUpdated,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('list');
  const [filter, setFilter] = useState<KeyFilter>({});
  const [filteredKeys, setFilteredKeys] = useState<StoredKey[]>(keys);
  const [stats, setStats] = useState<any>(null);
  const [selectedKeyForLifecycle, setSelectedKeyForLifecycle] = useState<string | null>(null);

  useEffect(() => {
    setFilteredKeys(keys);
    loadStats();
  }, [keys]);

  useEffect(() => {
    applyFilter();
  }, [filter, keys, applyFilter]);

  const loadStats = async () => {
    try {
      const keyStats = await keyService.getKeyStats();
      setStats(keyStats);
    } catch (error) {
      console.error('Failed to load key stats:', error);
    }
  };

  const applyFilter = useCallback(() => {
    let filtered = [...keys];

    if (filter.algorithm) {
      filtered = filtered.filter((key) => key.algorithm === filter.algorithm);
    }

    if (filter.type) {
      filtered = filtered.filter((key) => key.type === filter.type);
    }

    if (filter.tags && filter.tags.length > 0) {
      filtered = filtered.filter((key) => filter.tags!.some((tag) => key.tags.includes(tag)));
    }

    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      filtered = filtered.filter(
        (key) =>
          key.name.toLowerCase().includes(searchLower) ||
          key.algorithm.toLowerCase().includes(searchLower) ||
          key.tags.some((tag) => tag.toLowerCase().includes(searchLower))
      );
    }

    setFilteredKeys(filtered);
  }, [keys, filter]);

  const handleTabChange = (tab: ActiveTab) => {
    setActiveTab(tab);
  };

  const handleKeyGenerated = (key: StoredKey) => {
    onKeyGenerated(key);
    setActiveTab('list');
    loadStats();
  };

  const handleKeyImported = (key: StoredKey) => {
    onKeyImported(key);
    setActiveTab('list');
    loadStats();
  };

  const handleKeyDeleted = (keyId: string) => {
    onKeyDeleted(keyId);
    loadStats();
  };

  const handleManageLifecycle = (keyId: string) => {
    setSelectedKeyForLifecycle(keyId);
    setActiveTab('lifecycle');
  };

  const handleLifecycleClose = () => {
    setSelectedKeyForLifecycle(null);
    setActiveTab('list');
  };

  const handleLifecycleKeyUpdated = (key: StoredKey) => {
    onKeyUpdated(key);
    loadStats();
  };

  const tabs = [
    { id: 'list' as const, label: 'Key List', icon: '🔑' },
    { id: 'generate' as const, label: 'Generate', icon: '⚡' },
    { id: 'import' as const, label: 'Import', icon: '📥' },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      {stats && <KeyStats stats={stats} />}

      {/* Tab Navigation */}
      <div className="crypto-card">
        <div className="border-b border-border">
          <nav className="flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`
                  flex items-center gap-2 border-b-2 px-1 py-4 text-sm font-medium transition-colors
                  ${
                    activeTab === tab.id
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:border-muted-foreground hover:text-foreground'
                  }
                `}
              >
                <span>{tab.icon}</span>
                {tab.label}
                {tab.id === 'list' && keys.length > 0 && (
                  <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {keys.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
              {activeTab === 'list' && (
                <KeyList
                  keys={filteredKeys}
                  filter={filter}
                  onFilterChange={setFilter}
                  onKeyDeleted={handleKeyDeleted}
                  onKeyUpdated={onKeyUpdated}
                  onRefresh={onRefresh}
                  onManageLifecycle={handleManageLifecycle}
                />
              )}

              {activeTab === 'generate' && (
                <KeyGenerationForm
                  onKeyGenerated={handleKeyGenerated}
                  onCancel={() => setActiveTab('list')}
                />
              )}

              {activeTab === 'import' && (
                <KeyImportForm
                  onKeyImported={handleKeyImported}
                  onCancel={() => setActiveTab('list')}
                />
              )}

              {activeTab === 'lifecycle' && selectedKeyForLifecycle && (
                <KeyLifecycleManager
                  keyId={selectedKeyForLifecycle}
                  onKeyUpdated={handleLifecycleKeyUpdated}
                  onClose={handleLifecycleClose}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
