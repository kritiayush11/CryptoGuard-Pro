/**
 * Tests for KeyList component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyList } from '../KeyList';
import { StoredKey, KeyFilter } from '@/lib/services/key.service';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock KeyCard component
jest.mock('../KeyCard', () => ({
  KeyCard: ({ key, selected, onSelect, onDeleted, onUpdated }: any) => (
    <div data-testid={`key-card-${key.id}`}>
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => onSelect(e.target.checked)}
        data-testid={`checkbox-${key.id}`}
      />
      <span>{key.name}</span>
      <button onClick={() => onDeleted()} data-testid={`delete-${key.id}`}>
        Delete
      </button>
      <button
        onClick={() => onUpdated({ ...key, name: 'Updated' })}
        data-testid={`update-${key.id}`}
      >
        Update
      </button>
    </div>
  ),
}));

// Mock KeyFilter component
jest.mock('../KeyFilter', () => ({
  KeyFilter: ({ filter, onFilterChange, totalKeys, filteredKeys }: any) => (
    <div data-testid="key-filter">
      <input
        placeholder="Search keys"
        value={filter.search || ''}
        onChange={(e) => onFilterChange({ ...filter, search: e.target.value })}
        data-testid="search-input"
      />
      <span data-testid="filter-summary">
        {filteredKeys} of {totalKeys} keys
      </span>
    </div>
  ),
}));

const mockKeys: StoredKey[] = [
  {
    id: 'key1',
    name: 'Test Key 1',
    algorithm: 'AES-GCM',
    keySize: 256,
    type: 'symmetric',
    createdAt: '2024-01-01T00:00:00Z',
    tags: ['test', 'development'],
    usage: ['encrypt'],
    metadata: {},
  },
  {
    id: 'key2',
    name: 'Test Key 2',
    algorithm: 'RSA',
    keySize: 2048,
    type: 'asymmetric',
    createdAt: '2024-01-02T00:00:00Z',
    tags: ['production'],
    usage: ['sign'],
    metadata: {},
  },
  {
    id: 'key3',
    name: 'Another Key',
    algorithm: 'ECC',
    keySize: 256,
    type: 'asymmetric',
    createdAt: '2024-01-03T00:00:00Z',
    tags: ['test'],
    usage: ['keyAgreement'],
    metadata: {},
  },
];

const mockProps = {
  keys: mockKeys,
  filter: {} as KeyFilter,
  onFilterChange: jest.fn(),
  onKeyDeleted: jest.fn(),
  onKeyUpdated: jest.fn(),
  onRefresh: jest.fn(),
};

describe('KeyList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render key list with all keys', () => {
    render(<KeyList {...mockProps} />);

    expect(screen.getByTestId('key-card-key1')).toBeInTheDocument();
    expect(screen.getByTestId('key-card-key2')).toBeInTheDocument();
    expect(screen.getByTestId('key-card-key3')).toBeInTheDocument();
  });

  it('should render filter component', () => {
    render(<KeyList {...mockProps} />);

    expect(screen.getByTestId('key-filter')).toBeInTheDocument();
    expect(screen.getByTestId('filter-summary')).toHaveTextContent('3 of 3 keys');
  });

  it('should handle key selection', () => {
    render(<KeyList {...mockProps} />);

    const checkbox = screen.getByTestId('checkbox-key1');
    fireEvent.click(checkbox);

    expect(checkbox).toBeChecked();
  });

  it('should handle select all functionality', () => {
    render(<KeyList {...mockProps} />);

    const selectAllCheckbox = screen.getByLabelText(/Select All/);
    fireEvent.click(selectAllCheckbox);

    expect(screen.getByTestId('checkbox-key1')).toBeChecked();
    expect(screen.getByTestId('checkbox-key2')).toBeChecked();
    expect(screen.getByTestId('checkbox-key3')).toBeChecked();
  });

  it('should handle deselect all functionality', () => {
    render(<KeyList {...mockProps} />);

    // First select all
    const selectAllCheckbox = screen.getByLabelText(/Select All/);
    fireEvent.click(selectAllCheckbox);

    // Then deselect all
    fireEvent.click(selectAllCheckbox);

    expect(screen.getByTestId('checkbox-key1')).not.toBeChecked();
    expect(screen.getByTestId('checkbox-key2')).not.toBeChecked();
    expect(screen.getByTestId('checkbox-key3')).not.toBeChecked();
  });

  it('should show bulk delete button when keys are selected', () => {
    render(<KeyList {...mockProps} />);

    // Select a key
    fireEvent.click(screen.getByTestId('checkbox-key1'));

    expect(screen.getByText('Delete Selected (1)')).toBeInTheDocument();
  });

  it('should handle bulk delete with confirmation', async () => {
    // Mock window.confirm
    global.confirm = jest.fn(() => true);

    render(<KeyList {...mockProps} />);

    // Select keys
    fireEvent.click(screen.getByTestId('checkbox-key1'));
    fireEvent.click(screen.getByTestId('checkbox-key2'));

    // Click bulk delete
    fireEvent.click(screen.getByText('Delete Selected (2)'));

    expect(global.confirm).toHaveBeenCalledWith(
      'Are you sure you want to delete 2 key(s)? This action cannot be undone.'
    );

    await waitFor(() => {
      expect(mockProps.onKeyDeleted).toHaveBeenCalledWith('key1');
      expect(mockProps.onKeyDeleted).toHaveBeenCalledWith('key2');
    });
  });

  it('should not delete when bulk delete is cancelled', () => {
    global.confirm = jest.fn(() => false);

    render(<KeyList {...mockProps} />);

    // Select a key
    fireEvent.click(screen.getByTestId('checkbox-key1'));

    // Click bulk delete
    fireEvent.click(screen.getByText('Delete Selected (1)'));

    expect(mockProps.onKeyDeleted).not.toHaveBeenCalled();
  });

  it('should handle refresh action', () => {
    render(<KeyList {...mockProps} />);

    fireEvent.click(screen.getByText('🔄 Refresh'));

    expect(mockProps.onRefresh).toHaveBeenCalled();
  });

  it('should handle sorting by different fields', () => {
    render(<KeyList {...mockProps} />);

    // Click on Name sort button
    fireEvent.click(screen.getByText('Name'));

    // Keys should be sorted by name (alphabetically)
    const keyCards = screen.getAllByTestId(/key-card-/);
    expect(keyCards[0]).toHaveAttribute('data-testid', 'key-card-key3'); // "Another Key"
    expect(keyCards[1]).toHaveAttribute('data-testid', 'key-card-key1'); // "Test Key 1"
    expect(keyCards[2]).toHaveAttribute('data-testid', 'key-card-key2'); // "Test Key 2"
  });

  it('should toggle sort order when clicking same field', () => {
    render(<KeyList {...mockProps} />);

    // Click Name twice to reverse order
    fireEvent.click(screen.getByText('Name'));
    fireEvent.click(screen.getByText('Name'));

    // Should be in descending order now
    const keyCards = screen.getAllByTestId(/key-card-/);
    expect(keyCards[0]).toHaveAttribute('data-testid', 'key-card-key2'); // "Test Key 2"
    expect(keyCards[1]).toHaveAttribute('data-testid', 'key-card-key1'); // "Test Key 1"
    expect(keyCards[2]).toHaveAttribute('data-testid', 'key-card-key3'); // "Another Key"
  });

  it('should sort by algorithm', () => {
    render(<KeyList {...mockProps} />);

    fireEvent.click(screen.getByText('Algorithm'));

    // Should be sorted by algorithm alphabetically
    const keyCards = screen.getAllByTestId(/key-card-/);
    expect(keyCards[0]).toHaveAttribute('data-testid', 'key-card-key1'); // AES-GCM
    expect(keyCards[1]).toHaveAttribute('data-testid', 'key-card-key3'); // ECC
    expect(keyCards[2]).toHaveAttribute('data-testid', 'key-card-key2'); // RSA
  });

  it('should sort by type', () => {
    render(<KeyList {...mockProps} />);

    fireEvent.click(screen.getByText('Type'));

    // Should be sorted by type (asymmetric comes before symmetric alphabetically)
    const keyCards = screen.getAllByTestId(/key-card-/);
    expect(keyCards[0]).toHaveAttribute('data-testid', 'key-card-key2'); // asymmetric
    expect(keyCards[1]).toHaveAttribute('data-testid', 'key-card-key3'); // asymmetric
    expect(keyCards[2]).toHaveAttribute('data-testid', 'key-card-key1'); // symmetric
  });

  it('should sort by creation date (default)', () => {
    render(<KeyList {...mockProps} />);

    // Default sort should be by creation date, descending (newest first)
    const keyCards = screen.getAllByTestId(/key-card-/);
    expect(keyCards[0]).toHaveAttribute('data-testid', 'key-card-key3'); // 2024-01-03
    expect(keyCards[1]).toHaveAttribute('data-testid', 'key-card-key2'); // 2024-01-02
    expect(keyCards[2]).toHaveAttribute('data-testid', 'key-card-key1'); // 2024-01-01
  });

  it('should show sort indicators', () => {
    render(<KeyList {...mockProps} />);

    // Default sort by created should show down arrow
    expect(screen.getByText('Created ↓')).toBeInTheDocument();

    // Click to change sort order
    fireEvent.click(screen.getByText('Created'));

    expect(screen.getByText('Created ↑')).toBeInTheDocument();
  });

  it('should handle individual key deletion', async () => {
    render(<KeyList {...mockProps} />);

    fireEvent.click(screen.getByTestId('delete-key1'));

    await waitFor(() => {
      expect(mockProps.onKeyDeleted).toHaveBeenCalledWith('key1');
    });
  });

  it('should handle individual key updates', async () => {
    render(<KeyList {...mockProps} />);

    fireEvent.click(screen.getByTestId('update-key1'));

    await waitFor(() => {
      expect(mockProps.onKeyUpdated).toHaveBeenCalledWith({
        ...mockKeys[0],
        name: 'Updated',
      });
    });
  });

  it('should show empty state when no keys', () => {
    render(<KeyList {...mockProps} keys={[]} />);

    expect(screen.getByText('No keys found')).toBeInTheDocument();
    expect(
      screen.getByText('Generate or import your first cryptographic key to get started.')
    ).toBeInTheDocument();
    expect(screen.getByText('Generate Key')).toBeInTheDocument();
    expect(screen.getByText('Import Key')).toBeInTheDocument();
  });

  it('should show filtered empty state', () => {
    render(<KeyList {...mockProps} keys={[]} />);

    // Simulate having keys but none matching filter
    const propsWithFilter = {
      ...mockProps,
      keys: mockKeys, // Original keys exist
    };

    // Re-render with empty filtered results
    render(<KeyList {...propsWithFilter} keys={[]} />);

    expect(screen.getByText('No keys match your filter')).toBeInTheDocument();
    expect(screen.getByText('Try adjusting your search or filter criteria.')).toBeInTheDocument();
  });

  it('should show results summary', () => {
    render(<KeyList {...mockProps} />);

    expect(screen.getByText('Showing 3 of 3 keys')).toBeInTheDocument();
  });

  it('should handle filter changes', () => {
    render(<KeyList {...mockProps} />);

    const searchInput = screen.getByTestId('search-input');
    fireEvent.change(searchInput, { target: { value: 'test search' } });

    expect(mockProps.onFilterChange).toHaveBeenCalledWith({
      search: 'test search',
    });
  });

  it('should update selection count display', () => {
    render(<KeyList {...mockProps} />);

    // Select one key
    fireEvent.click(screen.getByTestId('checkbox-key1'));

    expect(screen.getByText('Select All (1 selected)')).toBeInTheDocument();

    // Select another key
    fireEvent.click(screen.getByTestId('checkbox-key2'));

    expect(screen.getByText('Select All (2 selected)')).toBeInTheDocument();
  });

  it('should clear selection after bulk delete', async () => {
    global.confirm = jest.fn(() => true);

    render(<KeyList {...mockProps} />);

    // Select keys
    fireEvent.click(screen.getByTestId('checkbox-key1'));
    fireEvent.click(screen.getByTestId('checkbox-key2'));

    // Bulk delete
    fireEvent.click(screen.getByText('Delete Selected (2)'));

    await waitFor(() => {
      // Selection should be cleared
      expect(screen.getByText('Select All (0 selected)')).toBeInTheDocument();
    });
  });
});
