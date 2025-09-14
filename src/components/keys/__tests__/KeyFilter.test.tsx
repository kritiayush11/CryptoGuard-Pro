/**
 * Tests for KeyFilter component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyFilter } from '../KeyFilter';
import { KeyFilter as KeyFilterType } from '@/lib/services/key.service';
import { cryptoService } from '@/lib/services/crypto.service';

// Mock the crypto service
jest.mock('@/lib/services/crypto.service', () => ({
  cryptoService: {
    getAlgorithms: jest.fn(),
  },
}));

const mockAlgorithms = [
  {
    id: 'AES-GCM',
    name: 'AES-GCM',
    type: 'symmetric',
    key_sizes: [128, 192, 256],
    description: 'Advanced Encryption Standard with Galois/Counter Mode',
    security_level: 'high',
  },
  {
    id: 'RSA',
    name: 'RSA',
    type: 'asymmetric',
    key_sizes: [1024, 2048, 4096],
    description: 'RSA public-key cryptosystem',
    security_level: 'high',
  },
];

const mockProps = {
  filter: {} as KeyFilterType,
  onFilterChange: jest.fn(),
  totalKeys: 10,
  filteredKeys: 8,
};

describe('KeyFilter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (cryptoService.getAlgorithms as jest.Mock).mockResolvedValue(mockAlgorithms);
  });

  it('should render search input', () => {
    render(<KeyFilter {...mockProps} />);

    expect(screen.getByPlaceholderText(/Search keys by name/)).toBeInTheDocument();
  });

  it('should handle search input changes', () => {
    render(<KeyFilter {...mockProps} />);

    const searchInput = screen.getByPlaceholderText(/Search keys by name/);
    fireEvent.change(searchInput, { target: { value: 'test search' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      search: 'test search',
    });
  });

  it('should clear search when empty', () => {
    render(<KeyFilter {...mockProps} filter={{ search: 'existing' }} />);

    const searchInput = screen.getByDisplayValue('existing');
    fireEvent.change(searchInput, { target: { value: '' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      search: undefined,
    });
  });

  it('should toggle advanced filters', () => {
    render(<KeyFilter {...mockProps} />);

    const filtersButton = screen.getByText('🔧 Filters');
    fireEvent.click(filtersButton);

    expect(screen.getByText('Algorithm')).toBeInTheDocument();
    expect(screen.getByText('Key Type')).toBeInTheDocument();
    expect(screen.getByText('Tags')).toBeInTheDocument();
  });

  it('should show advanced filters when toggled', () => {
    render(<KeyFilter {...mockProps} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    expect(screen.getByText('Algorithm')).toBeInTheDocument();
    expect(screen.getByText('Key Type')).toBeInTheDocument();
    expect(screen.getByText('Tags')).toBeInTheDocument();
  });

  it('should handle algorithm filter changes', async () => {
    render(<KeyFilter {...mockProps} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    // Wait for algorithms to load
    await waitFor(() => {
      const algorithmSelect = screen.getByDisplayValue('All Algorithms');
      fireEvent.change(algorithmSelect, { target: { value: 'AES-GCM' } });

      expect(mockProps.onFilterChange).toHaveBeenCalledWith({
        algorithm: 'AES-GCM',
      });
    });
  });

  it('should handle key type filter changes', () => {
    render(<KeyFilter {...mockProps} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    const typeSelect = screen.getByDisplayValue('All Types');
    fireEvent.change(typeSelect, { target: { value: 'symmetric' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      type: 'symmetric',
    });
  });

  it('should handle tag filter toggles', () => {
    render(<KeyFilter {...mockProps} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    const testTag = screen.getByText('test');
    fireEvent.click(testTag);

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      tags: ['test'],
    });
  });

  it('should toggle tags on and off', () => {
    render(<KeyFilter {...mockProps} filter={{ tags: ['test'] }} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    const testTag = screen.getByText('test');
    fireEvent.click(testTag);

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      tags: undefined,
    });
  });

  it('should handle multiple tag selection', () => {
    render(<KeyFilter {...mockProps} filter={{ tags: ['test'] }} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    const productionTag = screen.getByText('production');
    fireEvent.click(productionTag);

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      tags: ['test', 'production'],
    });
  });

  it('should clear all filters', () => {
    const activeFilter = {
      search: 'test',
      algorithm: 'AES-GCM',
      type: 'symmetric' as const,
      tags: ['test'],
    };

    render(<KeyFilter {...mockProps} filter={activeFilter} />);

    const clearButton = screen.getByText('Clear All');
    fireEvent.click(clearButton);

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({});
  });

  it('should show active filters summary', () => {
    const activeFilter = {
      search: 'test search',
      algorithm: 'AES-GCM',
      type: 'symmetric' as const,
      tags: ['production', 'test'],
    };

    render(<KeyFilter {...mockProps} filter={activeFilter} />);

    // Open advanced filters to see summary
    fireEvent.click(screen.getByText('🔧 Filters'));

    expect(screen.getByText('Active filters:')).toBeInTheDocument();
    expect(screen.getByText(/Search:.*test search/)).toBeInTheDocument();
    expect(screen.getByText(/Algorithm:.*AES-GCM/)).toBeInTheDocument();
    expect(screen.getByText(/Type:.*symmetric/)).toBeInTheDocument();
    expect(screen.getByText(/Tags:.*production, test/)).toBeInTheDocument();
  });

  it('should display results summary', () => {
    render(<KeyFilter {...mockProps} />);

    expect(screen.getByText('8 of 10 keys')).toBeInTheDocument();
  });

  it('should display results summary when all keys match', () => {
    render(<KeyFilter {...mockProps} totalKeys={10} filteredKeys={10} />);

    expect(screen.getByText('10 keys')).toBeInTheDocument();
  });

  it('should show filtered results count when filters are active', () => {
    render(<KeyFilter {...mockProps} filter={{ search: 'test' }} />);

    expect(screen.getByText('8 results found')).toBeInTheDocument();
  });

  it('should handle singular vs plural correctly', () => {
    render(<KeyFilter {...mockProps} totalKeys={1} filteredKeys={1} />);

    expect(screen.getByText('1 key')).toBeInTheDocument();
  });

  it('should reset algorithm filter to all', () => {
    render(<KeyFilter {...mockProps} filter={{ algorithm: 'AES-GCM' }} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    // The select will show "All Algorithms" as the display value since the algorithm options aren't loaded
    const algorithmSelect = screen.getByDisplayValue('All Algorithms');
    fireEvent.change(algorithmSelect, { target: { value: '' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      algorithm: undefined,
    });
  });

  it('should reset type filter to all', () => {
    render(<KeyFilter {...mockProps} filter={{ type: 'symmetric' }} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    const typeSelect = screen.getByDisplayValue('Symmetric');
    fireEvent.change(typeSelect, { target: { value: '' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      type: undefined,
    });
  });

  it('should handle API errors gracefully', async () => {
    (cryptoService.getAlgorithms as jest.Mock).mockRejectedValue(new Error('API Error'));

    render(<KeyFilter {...mockProps} />);

    // Open advanced filters
    fireEvent.click(screen.getByText('🔧 Filters'));

    // Should still render the filter UI even if algorithms fail to load
    expect(screen.getByText('Algorithm')).toBeInTheDocument();
  });
});
