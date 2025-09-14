/**
 * Tests for KeyCard component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyCard } from '../KeyCard';
import { StoredKey, keyService } from '@/lib/services/key.service';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

// Mock the key service
jest.mock('@/lib/services/key.service', () => ({
  keyService: {
    getKey: jest.fn(),
    exportKey: jest.fn(),
    updateKey: jest.fn(),
    deleteKey: jest.fn(),
  },
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(),
  },
});

// Mock URL.createObjectURL
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

const mockKey: StoredKey = {
  id: 'test-key',
  name: 'Test Key',
  algorithm: 'AES-GCM',
  keySize: 256,
  type: 'symmetric',
  createdAt: '2024-01-01T00:00:00Z',
  tags: ['test', 'development'],
  usage: ['encrypt', 'decrypt'],
  metadata: {},
};

const mockProps = {
  key: mockKey,
  selected: false,
  onSelect: jest.fn(),
  onDeleted: jest.fn(),
  onUpdated: jest.fn(),
};

describe('KeyCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render key information', () => {
    render(<KeyCard {...mockProps} />);

    expect(screen.getByText('Test Key')).toBeInTheDocument();
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('256 bits')).toBeInTheDocument();
    expect(screen.getByText('symmetric')).toBeInTheDocument();
    expect(screen.getByText('test')).toBeInTheDocument();
    expect(screen.getByText('development')).toBeInTheDocument();
  });

  it('should handle selection', () => {
    render(<KeyCard {...mockProps} />);

    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);

    expect(mockProps.onSelect).toHaveBeenCalledWith(true);
  });

  it('should show selected state', () => {
    render(<KeyCard {...mockProps} selected={true} />);

    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toBeChecked();
  });

  it('should toggle details panel', () => {
    render(<KeyCard {...mockProps} />);

    const detailsButton = screen.getByText('Details');
    fireEvent.click(detailsButton);

    expect(screen.getByText('Hide')).toBeInTheDocument();
    expect(screen.getByText('Key ID:')).toBeInTheDocument();
    expect(screen.getByText('test-key')).toBeInTheDocument();
  });

  it('should enter edit mode', () => {
    render(<KeyCard {...mockProps} />);

    const editButton = screen.getByText('Edit');
    fireEvent.click(editButton);

    expect(screen.getByDisplayValue('Test Key')).toBeInTheDocument();
    expect(screen.getByDisplayValue('test, development')).toBeInTheDocument();
    expect(screen.getByText('Save')).toBeInTheDocument();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('should save edits', async () => {
    const updatedKey = { ...mockKey, name: 'Updated Key', tags: ['updated'] };
    (keyService.updateKey as jest.Mock).mockResolvedValue(updatedKey);

    render(<KeyCard {...mockProps} />);

    // Enter edit mode
    fireEvent.click(screen.getByText('Edit'));

    // Change name
    const nameInput = screen.getByDisplayValue('Test Key');
    fireEvent.change(nameInput, { target: { value: 'Updated Key' } });

    // Change tags
    const tagsInput = screen.getByDisplayValue('test, development');
    fireEvent.change(tagsInput, { target: { value: 'updated' } });

    // Save
    fireEvent.click(screen.getByText('Save'));

    await waitFor(() => {
      expect(keyService.updateKey).toHaveBeenCalledWith('test-key', {
        name: 'Updated Key',
        tags: ['updated'],
      });
      expect(mockProps.onUpdated).toHaveBeenCalledWith(updatedKey);
    });
  });

  it('should cancel edits', () => {
    render(<KeyCard {...mockProps} />);

    // Enter edit mode
    fireEvent.click(screen.getByText('Edit'));

    // Change name
    const nameInput = screen.getByDisplayValue('Test Key');
    fireEvent.change(nameInput, { target: { value: 'Changed Name' } });

    // Cancel
    fireEvent.click(screen.getByText('Cancel'));

    // Should exit edit mode and revert changes
    expect(screen.getByText('Test Key')).toBeInTheDocument();
    expect(screen.getByText('Edit')).toBeInTheDocument();
  });

  it('should delete key with confirmation', async () => {
    // Mock window.confirm
    global.confirm = jest.fn(() => true);
    (keyService.deleteKey as jest.Mock).mockResolvedValue(undefined);

    render(<KeyCard {...mockProps} />);

    const deleteButton = screen.getByText('Delete');
    fireEvent.click(deleteButton);

    await waitFor(() => {
      expect(global.confirm).toHaveBeenCalledWith(
        'Are you sure you want to delete the key "Test Key"? This action cannot be undone.'
      );
      expect(keyService.deleteKey).toHaveBeenCalledWith('test-key');
      expect(mockProps.onDeleted).toHaveBeenCalled();
    });
  });

  it('should not delete key when confirmation is cancelled', async () => {
    global.confirm = jest.fn(() => false);

    render(<KeyCard {...mockProps} />);

    const deleteButton = screen.getByText('Delete');
    fireEvent.click(deleteButton);

    expect(keyService.deleteKey).not.toHaveBeenCalled();
    expect(mockProps.onDeleted).not.toHaveBeenCalled();
  });

  it('should load and display key material', async () => {
    const fullKey = {
      ...mockKey,
      publicKey: 'mock-public-key',
      privateKey: 'mock-private-key',
    };
    (keyService.getKey as jest.Mock).mockResolvedValue(fullKey);

    render(<KeyCard {...mockProps} />);

    // Open details
    fireEvent.click(screen.getByText('Details'));

    // Load key
    fireEvent.click(screen.getByText('Load Key'));

    await waitFor(() => {
      expect(keyService.getKey).toHaveBeenCalledWith('test-key');
    });

    // Show key material
    fireEvent.click(screen.getByText('Show'));

    expect(screen.getByText('Public Key:')).toBeInTheDocument();
    expect(screen.getByText('Private Key:')).toBeInTheDocument();
  });

  it('should export key in different formats', async () => {
    (keyService.exportKey as jest.Mock).mockResolvedValue('exported-key-data');

    render(<KeyCard {...mockProps} />);

    // Open details
    fireEvent.click(screen.getByText('Details'));

    // Export PEM
    fireEvent.click(screen.getByText('Export Raw'));

    await waitFor(() => {
      expect(keyService.exportKey).toHaveBeenCalledWith('test-key', {
        format: 'raw',
        includePrivate: false,
      });
    });
  });

  it('should copy key material to clipboard', async () => {
    const fullKey = {
      ...mockKey,
      publicKey: 'mock-public-key',
    };
    (keyService.getKey as jest.Mock).mockResolvedValue(fullKey);

    render(<KeyCard {...mockProps} />);

    // Open details and load key
    fireEvent.click(screen.getByText('Details'));
    fireEvent.click(screen.getByText('Load Key'));

    await waitFor(() => {
      fireEvent.click(screen.getByText('Show'));
    });

    // Copy public key
    const copyButtons = screen.getAllByText('Copy');
    fireEvent.click(copyButtons[0]);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('mock-public-key');
  });

  it('should show expiring soon warning', () => {
    const expiringKey = {
      ...mockKey,
      expiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(), // 15 days from now
    };

    render(<KeyCard {...mockProps} key={expiringKey} />);

    expect(screen.getByText('⚠️ Expiring Soon')).toBeInTheDocument();
  });

  it('should handle asymmetric key display', () => {
    const asymmetricKey: StoredKey = {
      ...mockKey,
      algorithm: 'RSA',
      keySize: 2048,
      type: 'asymmetric',
    };

    render(<KeyCard {...mockProps} key={asymmetricKey} />);

    expect(screen.getByText('RSA')).toBeInTheDocument();
    expect(screen.getByText('2048 bits')).toBeInTheDocument();
    expect(screen.getByText('asymmetric')).toBeInTheDocument();
  });
});
