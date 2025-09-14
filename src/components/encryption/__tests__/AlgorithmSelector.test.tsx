import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AlgorithmSelector } from '../AlgorithmSelector';
import { Algorithm, SecurityLevel, AlgorithmType } from '@/lib/types/api';

const mockAlgorithms: Algorithm[] = [
  {
    id: 'AES-GCM',
    name: 'AES-GCM',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [128, 192, 256],
    description: 'Advanced Encryption Standard with Galois/Counter Mode',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'AES-EAX',
    name: 'AES-EAX',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [128, 256],
    description: 'Advanced Encryption Standard with EAX mode',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'RSA',
    name: 'RSA',
    type: AlgorithmType.ASYMMETRIC,
    key_sizes: [1024, 2048, 4096],
    description: 'RSA public-key cryptosystem',
    security_level: SecurityLevel.HIGH,
    deprecated: false,
  },
  {
    id: 'DES',
    name: 'DES',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [56],
    description: 'Data Encryption Standard (deprecated)',
    security_level: SecurityLevel.LOW,
    deprecated: true,
  },
];

const mockOnAlgorithmChange = jest.fn();

describe('AlgorithmSelector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders algorithm selector with all algorithms', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(screen.getByText('Algorithm Selection')).toBeInTheDocument();
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('RSA')).toBeInTheDocument();
    expect(screen.getByText('4 of 4 algorithms')).toBeInTheDocument();
  });

  it('shows selected algorithm', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={mockAlgorithms[0]}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(screen.getByText('Selected: AES-GCM')).toBeInTheDocument();
  });

  it('calls onAlgorithmChange when algorithm is selected', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const aesButton = screen.getByText('AES-GCM');
    await user.click(aesButton);

    expect(mockOnAlgorithmChange).toHaveBeenCalledWith(mockAlgorithms[0]);
  });

  it('filters algorithms by search term', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search algorithms...');
    await user.type(searchInput, 'RSA');

    expect(screen.getByText('RSA')).toBeInTheDocument();
    expect(screen.queryByText('AES-GCM')).not.toBeInTheDocument();
    expect(screen.getByText('1 of 4 algorithms')).toBeInTheDocument();
  });

  it('filters algorithms by type', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const typeSelect = screen.getByDisplayValue('All');
    await user.selectOptions(typeSelect, 'symmetric');

    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.queryByText('RSA')).not.toBeInTheDocument();
    expect(screen.getByText('3 of 4 algorithms')).toBeInTheDocument();
  });

  it('hides deprecated algorithms by default', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(screen.queryByText('DES')).not.toBeInTheDocument();
    expect(screen.getByText('3 of 4 algorithms')).toBeInTheDocument();
  });

  it('shows deprecated algorithms when checkbox is checked', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const showDeprecatedCheckbox = screen.getByLabelText('Show deprecated');
    await user.click(showDeprecatedCheckbox);

    expect(screen.getByText('DES')).toBeInTheDocument();
    expect(screen.getByText('DEPRECATED')).toBeInTheDocument();
    expect(screen.getByText('4 of 4 algorithms')).toBeInTheDocument();
  });

  it('displays security level badges correctly', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const highSecurityBadges = screen.getAllByText('HIGH');
    expect(highSecurityBadges).toHaveLength(2); // AES-GCM and RSA
  });

  it('groups algorithms by type', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(screen.getByText('SYMMETRIC ENCRYPTION')).toBeInTheDocument();
    expect(screen.getByText('ASYMMETRIC ENCRYPTION')).toBeInTheDocument();
  });

  it('shows algorithm descriptions and key sizes', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(
      screen.getByText('Advanced Encryption Standard with Galois/Counter Mode')
    ).toBeInTheDocument();
    expect(screen.getByText('Key sizes: 128, 192, 256 bits')).toBeInTheDocument();
  });

  it('shows no results message when no algorithms match filters', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search algorithms...');
    await user.type(searchInput, 'nonexistent');

    expect(screen.getByText('No algorithms found matching your criteria.')).toBeInTheDocument();
    expect(screen.getByText('Clear search')).toBeInTheDocument();
  });

  it('clears search when clear search button is clicked', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search algorithms...');
    await user.type(searchInput, 'nonexistent');

    const clearButton = screen.getByText('Clear search');
    await user.click(clearButton);

    expect(searchInput).toHaveValue('');
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
  });

  it('shows deprecated warning for selected deprecated algorithm', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={mockAlgorithms[3]} // DES
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    expect(screen.getByText('Selected: DES')).toBeInTheDocument();
    expect(
      screen.getByText('⚠️ This algorithm is deprecated and not recommended for production use.')
    ).toBeInTheDocument();
  });

  it('disables interaction when disabled prop is true', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
        disabled={true}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search algorithms...');
    const typeSelect = screen.getByDisplayValue('All');
    const showDeprecatedCheckbox = screen.getByLabelText('Show deprecated');

    expect(searchInput).toBeDisabled();
    expect(typeSelect).toBeDisabled();
    expect(showDeprecatedCheckbox).toBeDisabled();
  });

  it('shows algorithm card as selected with proper styling', () => {
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={mockAlgorithms[0]}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    const selectedCard = screen.getByText('AES-GCM').closest('button');
    expect(selectedCard).toHaveClass('border-primary');
  });

  it('shows warning for deprecated algorithms in card', async () => {
    const user = userEvent.setup();
    render(
      <AlgorithmSelector
        algorithms={mockAlgorithms}
        selectedAlgorithm={null}
        onAlgorithmChange={mockOnAlgorithmChange}
      />
    );

    // Show deprecated algorithms
    const showDeprecatedCheckbox = screen.getByLabelText('Show deprecated');
    await user.click(showDeprecatedCheckbox);

    expect(screen.getByText('⚠️ Not recommended')).toBeInTheDocument();
  });
});
