'use client';

import React, { useState } from 'react';
import { Algorithm, SecurityLevel } from '@/lib/types/api';

interface AlgorithmSelectorProps {
  algorithms: Algorithm[];
  selectedAlgorithm: Algorithm | null;
  onAlgorithmChange: (algorithm: Algorithm) => void;
  disabled?: boolean;
}

const SecurityLevelBadge: React.FC<{ level: SecurityLevel }> = ({ level }) => {
  const getSecurityStyles = (level: SecurityLevel) => {
    switch (level) {
      case SecurityLevel.HIGH:
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case SecurityLevel.MEDIUM:
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case SecurityLevel.LOW:
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${getSecurityStyles(level)}`}
    >
      {level.toUpperCase()}
    </span>
  );
};

const AlgorithmCard: React.FC<{
  algorithm: Algorithm;
  isSelected: boolean;
  onClick: () => void;
  disabled?: boolean;
}> = ({ algorithm, isSelected, onClick, disabled }) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        w-full rounded-lg border p-4 text-left transition-all duration-200
        ${
          isSelected
            ? 'border-primary bg-primary/10 ring-2 ring-primary/20'
            : 'border-border hover:border-primary/50 hover:bg-accent/50'
        }
        ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}
        ${algorithm.deprecated ? 'border-destructive/50 bg-destructive/5' : ''}
      `}
    >
      <div className="mb-2 flex items-start justify-between">
        <div>
          <h4 className="font-semibold text-foreground">{algorithm.name}</h4>
          <p className="text-sm capitalize text-muted-foreground">{algorithm.type}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <SecurityLevelBadge level={algorithm.security_level} />
          {algorithm.deprecated && (
            <span className="text-xs font-medium text-destructive">DEPRECATED</span>
          )}
        </div>
      </div>

      <p className="mb-2 text-sm text-muted-foreground">{algorithm.description}</p>

      {/* Educational information */}
      {algorithm.id === 'AES-GCM' && (
        <div className="mb-2 text-xs text-blue-600 dark:text-blue-400">
          💡 Recommended: Provides both confidentiality and authenticity
        </div>
      )}
      {algorithm.id === 'RSA' && (
        <div className="mb-2 text-xs text-blue-600 dark:text-blue-400">
          💡 Asymmetric: Uses public/private key pairs for encryption
        </div>
      )}
      {algorithm.deprecated && (
        <div className="mb-2 text-xs text-orange-600 dark:text-orange-400">
          ⚠️ Educational only: Use modern alternatives in production
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Key sizes: {algorithm.key_sizes.join(', ')} bits</span>
        {algorithm.deprecated && <span className="text-destructive">⚠️ Not recommended</span>}
      </div>
    </button>
  );
};

export const AlgorithmSelector: React.FC<AlgorithmSelectorProps> = ({
  algorithms,
  selectedAlgorithm,
  onAlgorithmChange,
  disabled = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'symmetric' | 'asymmetric'>('all');
  const [showDeprecated, setShowDeprecated] = useState(false);

  const filteredAlgorithms = algorithms.filter((algorithm) => {
    const matchesSearch =
      algorithm.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      algorithm.description.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = filterType === 'all' || algorithm.type === filterType;

    const matchesDeprecated = showDeprecated || !algorithm.deprecated;

    return matchesSearch && matchesType && matchesDeprecated;
  });

  const groupedAlgorithms = {
    symmetric: filteredAlgorithms.filter((alg) => alg.type === 'symmetric'),
    asymmetric: filteredAlgorithms.filter((alg) => alg.type === 'asymmetric'),
  };

  return (
    <div className="crypto-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Algorithm Selection</h3>
        <div className="text-sm text-muted-foreground">
          {filteredAlgorithms.length} of {algorithms.length} algorithms
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mb-4 space-y-3">
        <input
          type="text"
          placeholder="Search algorithms..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="crypto-input"
          disabled={disabled}
        />

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <label className="text-sm text-muted-foreground">Type:</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as typeof filterType)}
              className="crypto-input py-1 text-sm"
              disabled={disabled}
            >
              <option value="all">All</option>
              <option value="symmetric">Symmetric</option>
              <option value="asymmetric">Asymmetric</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={showDeprecated}
              onChange={(e) => setShowDeprecated(e.target.checked)}
              className="rounded border-input"
              disabled={disabled}
            />
            Show deprecated
          </label>
        </div>
      </div>

      {/* Algorithm List */}
      <div className="max-h-96 space-y-4 overflow-y-auto">
        {groupedAlgorithms.symmetric.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Symmetric Encryption
            </h4>
            <div className="space-y-2">
              {groupedAlgorithms.symmetric.map((algorithm) => (
                <AlgorithmCard
                  key={algorithm.id}
                  algorithm={algorithm}
                  isSelected={selectedAlgorithm?.id === algorithm.id}
                  onClick={() => onAlgorithmChange(algorithm)}
                  disabled={disabled}
                />
              ))}
            </div>
          </div>
        )}

        {groupedAlgorithms.asymmetric.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Asymmetric Encryption
            </h4>
            <div className="space-y-2">
              {groupedAlgorithms.asymmetric.map((algorithm) => (
                <AlgorithmCard
                  key={algorithm.id}
                  algorithm={algorithm}
                  isSelected={selectedAlgorithm?.id === algorithm.id}
                  onClick={() => onAlgorithmChange(algorithm)}
                  disabled={disabled}
                />
              ))}
            </div>
          </div>
        )}

        {filteredAlgorithms.length === 0 && (
          <div className="py-8 text-center text-muted-foreground">
            <p>No algorithms found matching your criteria.</p>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="mt-2 text-sm text-primary hover:text-primary/80"
              >
                Clear search
              </button>
            )}
          </div>
        )}
      </div>

      {/* Selected Algorithm Info */}
      {selectedAlgorithm && (
        <div className="mt-4 rounded-lg border bg-accent/50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="font-medium text-foreground">Selected: {selectedAlgorithm.name}</h4>
            <SecurityLevelBadge level={selectedAlgorithm.security_level} />
          </div>
          <p className="text-sm text-muted-foreground">{selectedAlgorithm.description}</p>
          {selectedAlgorithm.deprecated && (
            <div className="mt-2 rounded border border-destructive/20 bg-destructive/10 p-2 text-sm text-destructive">
              ⚠️ This algorithm is deprecated and not recommended for production use.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
