'use client';

import React, { useState, useEffect } from 'react';
import { KeyFilter as KeyFilterType } from '@/lib/services/key.service';
import { cryptoService } from '@/lib/services/crypto.service';
import { Algorithm } from '@/lib/types/api';

interface KeyFilterProps {
  filter: KeyFilterType;
  onFilterChange: (filter: KeyFilterType) => void;
  totalKeys: number;
  filteredKeys: number;
}

export const KeyFilter: React.FC<KeyFilterProps> = ({
  filter,
  onFilterChange,
  totalKeys,
  filteredKeys,
}) => {
  const [algorithms, setAlgorithms] = useState<Algorithm[]>([]);
  const [availableTags, setAvailableTags] = useState<string[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    loadAlgorithms();
    loadAvailableTags();
  }, []);

  const loadAlgorithms = async () => {
    try {
      const algList = await cryptoService.getAlgorithms();
      setAlgorithms(algList);
    } catch (error) {
      console.error('Failed to load algorithms:', error);
    }
  };

  const loadAvailableTags = () => {
    // In a real implementation, this would come from the key service
    // For now, we'll use common tags
    setAvailableTags([
      'imported',
      'generated',
      'production',
      'development',
      'test',
      'backup',
      'archived',
    ]);
  };

  const handleSearchChange = (search: string) => {
    onFilterChange({ ...filter, search: search || undefined });
  };

  const handleAlgorithmChange = (algorithm: string) => {
    onFilterChange({ ...filter, algorithm: algorithm || undefined });
  };

  const handleTypeChange = (type: string) => {
    onFilterChange({
      ...filter,
      type: type ? (type as 'symmetric' | 'asymmetric') : undefined,
    });
  };

  const handleTagToggle = (tag: string) => {
    const currentTags = filter.tags || [];
    const newTags = currentTags.includes(tag)
      ? currentTags.filter((t) => t !== tag)
      : [...currentTags, tag];

    onFilterChange({
      ...filter,
      tags: newTags.length > 0 ? newTags : undefined,
    });
  };

  const clearFilters = () => {
    onFilterChange({});
  };

  const hasActiveFilters = !!(
    filter.search ||
    filter.algorithm ||
    filter.type ||
    (filter.tags && filter.tags.length > 0)
  );

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search keys by name, algorithm, or tags..."
            value={filter.search || ''}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="crypto-input pl-10"
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 transform text-muted-foreground">
            🔍
          </div>
        </div>

        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          className={`
            crypto-button-secondary flex items-center gap-2
            ${showAdvanced ? 'bg-primary text-primary-foreground' : ''}
          `}
        >
          🔧 Filters
          <span className="text-xs">{showAdvanced ? '▲' : '▼'}</span>
        </button>

        {hasActiveFilters && (
          <button onClick={clearFilters} className="crypto-button-secondary text-destructive">
            Clear All
          </button>
        )}
      </div>

      {/* Advanced Filters */}
      {showAdvanced && (
        <div className="crypto-card bg-muted/50">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Algorithm Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">Algorithm</label>
              <select
                value={filter.algorithm || ''}
                onChange={(e) => handleAlgorithmChange(e.target.value)}
                className="crypto-input"
              >
                <option value="">All Algorithms</option>
                {algorithms.map((alg) => (
                  <option key={alg.id} value={alg.id}>
                    {alg.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">Key Type</label>
              <select
                value={filter.type || ''}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="crypto-input"
              >
                <option value="">All Types</option>
                <option value="symmetric">Symmetric</option>
                <option value="asymmetric">Asymmetric</option>
              </select>
            </div>

            {/* Tags Filter */}
            <div>
              <label className="mb-2 block text-sm font-medium text-foreground">Tags</label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => handleTagToggle(tag)}
                    className={`
                      rounded-full border px-2 py-1 text-xs transition-colors
                      ${
                        filter.tags?.includes(tag)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:border-primary'
                      }
                    `}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active Filters Summary */}
          {hasActiveFilters && (
            <div className="mt-4 border-t border-border pt-4">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Active filters:</span>
                {filter.search && (
                  <span className="rounded bg-primary/10 px-2 py-1 text-primary">
                    Search: &ldquo;{filter.search}&rdquo;
                  </span>
                )}
                {filter.algorithm && (
                  <span className="rounded bg-primary/10 px-2 py-1 text-primary">
                    Algorithm: {filter.algorithm}
                  </span>
                )}
                {filter.type && (
                  <span className="rounded bg-primary/10 px-2 py-1 text-primary">
                    Type: {filter.type}
                  </span>
                )}
                {filter.tags && filter.tags.length > 0 && (
                  <span className="rounded bg-primary/10 px-2 py-1 text-primary">
                    Tags: {filter.tags.join(', ')}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Results Summary */}
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {filteredKeys === totalKeys
            ? `${totalKeys} key${totalKeys !== 1 ? 's' : ''}`
            : `${filteredKeys} of ${totalKeys} key${totalKeys !== 1 ? 's' : ''}`}
        </span>

        {hasActiveFilters && (
          <span className="text-primary">
            {filteredKeys} result{filteredKeys !== 1 ? 's' : ''} found
          </span>
        )}
      </div>
    </div>
  );
};
