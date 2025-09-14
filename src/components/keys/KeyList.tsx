'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { KeyCard } from './KeyCard';
import { KeyFilter } from './KeyFilter';
import { StoredKey, KeyFilter as KeyFilterType } from '@/lib/services/key.service';
import { VirtualScroll } from '@/components/ui/virtual-scroll';
import { ProgressiveLoader } from '@/components/ui/progressive-loader';

interface KeyListProps {
  keys: StoredKey[];
  filter: KeyFilterType;
  onFilterChange: (filter: KeyFilterType) => void;
  onKeyDeleted: (keyId: string) => void;
  onKeyUpdated: (key: StoredKey) => void;
  onRefresh: () => void;
  onManageLifecycle?: (keyId: string) => void;
}

export const KeyList: React.FC<KeyListProps> = ({
  keys,
  filter,
  onFilterChange,
  onKeyDeleted,
  onKeyUpdated,
  onRefresh,
  onManageLifecycle,
}) => {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<'name' | 'algorithm' | 'created' | 'type'>('created');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [containerHeight, setContainerHeight] = useState(600);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use virtual scrolling for large lists
  const VIRTUAL_SCROLL_THRESHOLD = 50;
  const ITEM_HEIGHT = 120; // Approximate height of KeyCard
  const useVirtualScrolling = keys.length > VIRTUAL_SCROLL_THRESHOLD;

  const handleSelectKey = (keyId: string, selected: boolean) => {
    const newSelected = new Set(selectedKeys);
    if (selected) {
      newSelected.add(keyId);
    } else {
      newSelected.delete(keyId);
    }
    setSelectedKeys(newSelected);
  };

  const handleSelectAll = (selected: boolean) => {
    if (selected) {
      setSelectedKeys(new Set(keys.map((key) => key.id)));
    } else {
      setSelectedKeys(new Set());
    }
  };

  const handleBulkDelete = async () => {
    if (selectedKeys.size === 0) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete ${selectedKeys.size} key(s)? This action cannot be undone.`
    );

    if (confirmed) {
      for (const keyId of selectedKeys) {
        try {
          await onKeyDeleted(keyId);
        } catch (error) {
          console.error(`Failed to delete key ${keyId}:`, error);
        }
      }
      setSelectedKeys(new Set());
    }
  };

  // Measure container height for virtual scrolling
  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const availableHeight = window.innerHeight - rect.top - 100; // Leave some margin
        setContainerHeight(Math.max(400, Math.min(800, availableHeight)));
      }
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const sortedKeys = useMemo(() => {
    return [...keys].sort((a, b) => {
      let aValue: any, bValue: any;

      switch (sortBy) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'algorithm':
          aValue = a.algorithm;
          bValue = b.algorithm;
          break;
        case 'type':
          aValue = a.type;
          bValue = b.type;
          break;
        case 'created':
        default:
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
      }

      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  }, [keys, sortBy, sortOrder]);

  const handleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const getSortIcon = (field: typeof sortBy) => {
    if (sortBy !== field) return '↕️';
    return sortOrder === 'asc' ? '↑' : '↓';
  };

  return (
    <div className="space-y-6">
      {/* Filter and Search */}
      <KeyFilter
        filter={filter}
        onFilterChange={onFilterChange}
        totalKeys={keys.length}
        filteredKeys={sortedKeys.length}
      />

      {/* Bulk Actions */}
      {keys.length > 0 && (
        <div className="flex items-center justify-between rounded-lg bg-muted/50 p-4">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedKeys.size === keys.length && keys.length > 0}
                onChange={(e) => handleSelectAll(e.target.checked)}
                className="rounded border-gray-300"
              />
              <span className="text-sm">Select All ({selectedKeys.size} selected)</span>
            </label>

            {selectedKeys.size > 0 && (
              <button
                onClick={handleBulkDelete}
                className="crypto-button-destructive px-3 py-1 text-sm"
              >
                Delete Selected ({selectedKeys.size})
              </button>
            )}
          </div>

          <button onClick={onRefresh} className="crypto-button-secondary px-3 py-1 text-sm">
            🔄 Refresh
          </button>
        </div>
      )}

      {/* Sort Controls */}
      {keys.length > 0 && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Sort by:</span>
          {[
            { key: 'created' as const, label: 'Created' },
            { key: 'name' as const, label: 'Name' },
            { key: 'algorithm' as const, label: 'Algorithm' },
            { key: 'type' as const, label: 'Type' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => handleSort(key)}
              className={`
                flex items-center gap-1 rounded px-2 py-1 transition-colors
                ${
                  sortBy === key
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80'
                }
              `}
            >
              {label} <span className="text-xs">{getSortIcon(key)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Key List */}
      <div ref={containerRef} className="space-y-4">
        {sortedKeys.length === 0 ? (
          <ProgressiveLoader delay={200}>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12 text-center"
            >
              <div className="mb-4 text-6xl">🔑</div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                {keys.length === 0 ? 'No keys found' : 'No keys match your filter'}
              </h3>
              <p className="mb-4 text-muted-foreground">
                {keys.length === 0
                  ? 'Generate or import your first cryptographic key to get started.'
                  : 'Try adjusting your search or filter criteria.'}
              </p>
              {keys.length === 0 && (
                <div className="flex justify-center gap-2">
                  <button
                    onClick={() => {
                      /* This would switch to generate tab */
                    }}
                    className="crypto-button-primary"
                  >
                    Generate Key
                  </button>
                  <button
                    onClick={() => {
                      /* This would switch to import tab */
                    }}
                    className="crypto-button-secondary"
                  >
                    Import Key
                  </button>
                </div>
              )}
            </motion.div>
          </ProgressiveLoader>
        ) : useVirtualScrolling ? (
          <VirtualScroll
            items={sortedKeys}
            itemHeight={ITEM_HEIGHT}
            containerHeight={containerHeight}
            renderItem={(key, index) => (
              <div className="px-2 py-1">
                <ProgressiveLoader
                  delay={index * 20}
                  fallback={
                    <div className="animate-pulse">
                      <div className="h-24 rounded-lg bg-gray-200 dark:bg-gray-700"></div>
                    </div>
                  }
                >
                  <KeyCard
                    key={key}
                    selected={selectedKeys.has(key.id)}
                    onSelect={(selected) => handleSelectKey(key.id, selected)}
                    onDeleted={() => onKeyDeleted(key.id)}
                    onUpdated={onKeyUpdated}
                    onManageLifecycle={onManageLifecycle}
                  />
                </ProgressiveLoader>
              </div>
            )}
            getItemKey={(key) => key.id}
            className="rounded-lg border"
          />
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {sortedKeys.map((key, index) => (
                <motion.div
                  key={key.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.2, delay: index * 0.05 }}
                >
                  <ProgressiveLoader
                    delay={index * 50}
                    fallback={
                      <div className="animate-pulse">
                        <div className="h-24 rounded-lg bg-gray-200 dark:bg-gray-700"></div>
                      </div>
                    }
                  >
                    <KeyCard
                      key={key}
                      selected={selectedKeys.has(key.id)}
                      onSelect={(selected) => handleSelectKey(key.id, selected)}
                      onDeleted={() => onKeyDeleted(key.id)}
                      onUpdated={onKeyUpdated}
                      onManageLifecycle={onManageLifecycle}
                    />
                  </ProgressiveLoader>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Results Summary */}
      {keys.length > 0 && (
        <div className="text-center text-sm text-muted-foreground">
          Showing {sortedKeys.length} of {keys.length} keys
        </div>
      )}
    </div>
  );
};
