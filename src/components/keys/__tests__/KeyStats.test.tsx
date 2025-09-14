/**
 * Tests for KeyStats component
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { KeyStats } from '../KeyStats';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

describe('KeyStats', () => {
  const mockStats = {
    total: 15,
    byType: {
      symmetric: 8,
      asymmetric: 7,
    },
    byAlgorithm: {
      'AES-GCM': 5,
      'AES-EAX': 3,
      RSA: 4,
      ECC: 3,
    },
    expiringSoon: 2,
  };

  it('should render all stat cards', () => {
    render(<KeyStats stats={mockStats} />);

    expect(screen.getByText('Total Keys')).toBeInTheDocument();
    expect(screen.getByText('Symmetric Keys')).toBeInTheDocument();
    expect(screen.getByText('Asymmetric Keys')).toBeInTheDocument();
    expect(screen.getByText('Expiring Soon')).toBeInTheDocument();
  });

  it('should display correct stat values', () => {
    render(<KeyStats stats={mockStats} />);

    expect(screen.getByText('15')).toBeInTheDocument(); // Total
    expect(screen.getByText('8')).toBeInTheDocument(); // Symmetric
    expect(screen.getByText('7')).toBeInTheDocument(); // Asymmetric
    expect(screen.getByText('2')).toBeInTheDocument(); // Expiring Soon
  });

  it('should display correct icons', () => {
    render(<KeyStats stats={mockStats} />);

    expect(screen.getByText('🔑')).toBeInTheDocument(); // Total keys icon
    expect(screen.getByText('🔐')).toBeInTheDocument(); // Symmetric keys icon
    expect(screen.getByText('🔏')).toBeInTheDocument(); // Asymmetric keys icon
    expect(screen.getByText('⚠️')).toBeInTheDocument(); // Expiring soon icon
  });

  it('should handle zero values gracefully', () => {
    const emptyStats = {
      total: 0,
      byType: {},
      byAlgorithm: {},
      expiringSoon: 0,
    };

    render(<KeyStats stats={emptyStats} />);

    expect(screen.getByText('0')).toBeInTheDocument(); // Should show 0 for total
    expect(screen.getAllByText('0')).toHaveLength(4); // All stats should be 0
  });

  it('should handle missing type stats', () => {
    const partialStats = {
      total: 5,
      byType: {
        symmetric: 3,
        // asymmetric missing
      },
      byAlgorithm: {
        'AES-GCM': 3,
      },
      expiringSoon: 0,
    };

    render(<KeyStats stats={partialStats} />);

    expect(screen.getByText('5')).toBeInTheDocument(); // Total
    expect(screen.getByText('3')).toBeInTheDocument(); // Symmetric
    expect(screen.getAllByText('0')).toHaveLength(2); // Asymmetric and expiring should be 0
  });

  it('should render algorithm distribution when algorithms exist', () => {
    render(<KeyStats stats={mockStats} />);

    expect(screen.getByText('Algorithm Distribution')).toBeInTheDocument();
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('AES-EAX')).toBeInTheDocument();
    expect(screen.getByText('RSA')).toBeInTheDocument();
    expect(screen.getByText('ECC')).toBeInTheDocument();
  });

  it('should display correct algorithm counts', () => {
    render(<KeyStats stats={mockStats} />);

    // Find the algorithm distribution section
    const distributionSection = screen.getByText('Algorithm Distribution').closest('div');

    // Check that algorithm counts are displayed
    expect(screen.getByText('5')).toBeInTheDocument(); // AES-GCM count
    expect(screen.getByText('3')).toBeInTheDocument(); // AES-EAX and ECC count
    expect(screen.getByText('4')).toBeInTheDocument(); // RSA count
  });

  it('should not render algorithm distribution when no algorithms', () => {
    const statsWithoutAlgorithms = {
      total: 0,
      byType: {},
      byAlgorithm: {},
      expiringSoon: 0,
    };

    render(<KeyStats stats={statsWithoutAlgorithms} />);

    expect(screen.queryByText('Algorithm Distribution')).not.toBeInTheDocument();
  });

  it('should apply correct styling for expiring soon warning', () => {
    render(<KeyStats stats={mockStats} />);

    // Find the expiring soon card
    const expiringSoonCard = screen.getByText('Expiring Soon').closest('div');
    expect(expiringSoonCard).toHaveClass('bg-orange-50');
  });

  it('should apply correct styling when no keys are expiring', () => {
    const statsNoExpiring = {
      ...mockStats,
      expiringSoon: 0,
    };

    render(<KeyStats stats={statsNoExpiring} />);

    // Find the expiring soon card
    const expiringSoonCard = screen.getByText('Expiring Soon').closest('div');
    expect(expiringSoonCard).toHaveClass('bg-gray-50');
  });

  it('should handle large numbers correctly', () => {
    const largeStats = {
      total: 1000,
      byType: {
        symmetric: 600,
        asymmetric: 400,
      },
      byAlgorithm: {
        'AES-GCM': 500,
        RSA: 400,
        ECC: 100,
      },
      expiringSoon: 50,
    };

    render(<KeyStats stats={largeStats} />);

    expect(screen.getByText('1000')).toBeInTheDocument();
    expect(screen.getByText('600')).toBeInTheDocument();
    expect(screen.getByText('400')).toBeInTheDocument();
    expect(screen.getByText('50')).toBeInTheDocument();
  });

  it('should render with single key correctly', () => {
    const singleKeyStats = {
      total: 1,
      byType: {
        symmetric: 1,
      },
      byAlgorithm: {
        'AES-GCM': 1,
      },
      expiringSoon: 0,
    };

    render(<KeyStats stats={singleKeyStats} />);

    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getAllByText('0')).toHaveLength(2); // Asymmetric and expiring
  });

  it('should handle mixed algorithm types', () => {
    const mixedStats = {
      total: 10,
      byType: {
        symmetric: 6,
        asymmetric: 4,
      },
      byAlgorithm: {
        'AES-GCM': 3,
        'AES-EAX': 2,
        'ChaCha20-Poly1305': 1,
        RSA: 2,
        ECC: 2,
      },
      expiringSoon: 1,
    };

    render(<KeyStats stats={mixedStats} />);

    expect(screen.getByText('ChaCha20-Poly1305')).toBeInTheDocument();
    expect(screen.getByText('Algorithm Distribution')).toBeInTheDocument();
  });
});
