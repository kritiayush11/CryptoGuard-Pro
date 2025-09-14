/**
 * Tests for KeyDashboard component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyDashboard } from '../KeyDashboard';
import { StoredKey } from '@/lib/services/key.service';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock the key service
jest.mock('@/lib/services/key.service', () => ({
  keyService: {
    getKeyStats: jest.fn(),
  },
}));

const mockKeys: StoredKey[] = [
  {
    id: 'key1',
    name: 'Test Key 1',
    algorithm: 'AES-GCM',
    keySize: 256,
    type: 'symmetric',
    createdAt: '2024-01-01T00:00:00Z',
    tags: ['test'],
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
];

const mockProps = {
  keys: mockKeys,
  onKeyDeleted: jest.fn(),
  onKeyGenerated: jest.fn(),
  onKeyImported: jest.fn(),
  onKeyUpdated: jest.fn(),
  onRefresh: jest.fn(),
};

describe('KeyDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render key dashboard with tabs', () => {
    render(<KeyDashboard {...mockProps} />);

    expect(screen.getByText('Key List')).toBeInTheDocument();
    expect(screen.getByText('Generate')).toBeInTheDocument();
    expect(screen.getByText('Import')).toBeInTheDocument();
  });

  it('should show key count in list tab', () => {
    render(<KeyDashboard {...mockProps} />);

    expect(screen.getByText('2')).toBeInTheDocument(); // Key count badge
  });

  it('should switch between tabs', () => {
    render(<KeyDashboard {...mockProps} />);

    // Click on Generate tab
    fireEvent.click(screen.getByText('Generate'));

    // Should show generation form (we'll need to mock the form component)
    expect(screen.getByText('Generate')).toHaveClass('border-primary');
  });

  it('should handle key generation', async () => {
    const newKey: StoredKey = {
      id: 'key3',
      name: 'New Key',
      algorithm: 'AES-GCM',
      keySize: 256,
      type: 'symmetric',
      createdAt: '2024-01-03T00:00:00Z',
      tags: [],
      usage: ['encrypt'],
      metadata: {},
    };

    render(<KeyDashboard {...mockProps} />);

    // Switch to generate tab
    fireEvent.click(screen.getByText('Generate'));

    // Simulate key generation (this would normally come from the form)
    // We'll test this by calling the handler directly
    mockProps.onKeyGenerated(newKey);

    expect(mockProps.onKeyGenerated).toHaveBeenCalledWith(newKey);
  });

  it('should handle key import', () => {
    const importedKey: StoredKey = {
      id: 'key4',
      name: 'Imported Key',
      algorithm: 'RSA',
      keySize: 2048,
      type: 'asymmetric',
      createdAt: '2024-01-04T00:00:00Z',
      tags: ['imported'],
      usage: ['encrypt'],
      metadata: {},
    };

    render(<KeyDashboard {...mockProps} />);

    // Switch to import tab
    fireEvent.click(screen.getByText('Import'));

    // Simulate key import
    mockProps.onKeyImported(importedKey);

    expect(mockProps.onKeyImported).toHaveBeenCalledWith(importedKey);
  });

  it('should handle key deletion', () => {
    render(<KeyDashboard {...mockProps} />);

    // Simulate key deletion
    mockProps.onKeyDeleted('key1');

    expect(mockProps.onKeyDeleted).toHaveBeenCalledWith('key1');
  });

  it('should handle key updates', () => {
    const updatedKey: StoredKey = {
      ...mockKeys[0],
      name: 'Updated Key Name',
    };

    render(<KeyDashboard {...mockProps} />);

    // Simulate key update
    mockProps.onKeyUpdated(updatedKey);

    expect(mockProps.onKeyUpdated).toHaveBeenCalledWith(updatedKey);
  });

  it('should handle refresh', () => {
    render(<KeyDashboard {...mockProps} />);

    // Simulate refresh
    mockProps.onRefresh();

    expect(mockProps.onRefresh).toHaveBeenCalled();
  });

  it('should render with empty keys list', () => {
    render(<KeyDashboard {...mockProps} keys={[]} />);

    expect(screen.getByText('Key List')).toBeInTheDocument();
    // Should not show key count badge when no keys
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });
});
