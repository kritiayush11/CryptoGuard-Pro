import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ResultDisplay } from '../ResultDisplay';
import { Algorithm, SecurityLevel, AlgorithmType, EncryptionResult } from '@/lib/types/api';

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn().mockResolvedValue(undefined),
  },
});

const mockAlgorithm: Algorithm = {
  id: 'AES-GCM',
  name: 'AES-GCM',
  type: AlgorithmType.SYMMETRIC,
  key_sizes: [128, 192, 256],
  description: 'Advanced Encryption Standard with Galois/Counter Mode',
  security_level: SecurityLevel.HIGH,
  deprecated: false,
};

const mockDeprecatedAlgorithm: Algorithm = {
  id: 'DES',
  name: 'DES',
  type: AlgorithmType.SYMMETRIC,
  key_sizes: [56],
  description: 'Data Encryption Standard (deprecated)',
  security_level: SecurityLevel.LOW,
  deprecated: true,
};

const mockEncryptionResult: EncryptionResult = {
  encrypted_data: 'encrypted-data-base64',
  nonce: 'nonce-base64',
  tag: 'tag-base64',
  algorithm: 'AES-GCM',
  key_id: 'key-123',
  timestamp: '2024-01-15T10:30:00Z',
};

const mockProps = {
  mode: 'encrypt' as const,
  result: null,
  outputText: '',
  algorithm: null,
  isProcessing: false,
};

describe('ResultDisplay', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders result display interface', () => {
    render(<ResultDisplay {...mockProps} />);

    expect(screen.getByText('Encryption Results')).toBeInTheDocument();
  });

  it('shows decryption results in decrypt mode', () => {
    render(<ResultDisplay {...mockProps} mode="decrypt" />);

    expect(screen.getByText('Decryption Results')).toBeInTheDocument();
  });

  it('shows processing state when isProcessing is true', () => {
    render(<ResultDisplay {...mockProps} isProcessing={true} />);

    expect(screen.getByText('Processing your encryption request...')).toBeInTheDocument();
  });

  it('shows empty state when no results', () => {
    render(<ResultDisplay {...mockProps} />);

    expect(
      screen.getByText('Enter text and click encrypt to see results here')
    ).toBeInTheDocument();
  });

  it('shows empty state for decrypt mode', () => {
    render(<ResultDisplay {...mockProps} mode="decrypt" />);

    expect(
      screen.getByText('Enter encrypted text and click decrypt to see results here')
    ).toBeInTheDocument();
  });

  it('displays operation summary when algorithm is provided', () => {
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test output" />);

    expect(screen.getByText('Encryption Successful')).toBeInTheDocument();
    expect(screen.getByText('Algorithm: AES-GCM')).toBeInTheDocument();
  });

  it('displays decryption summary in decrypt mode', () => {
    render(
      <ResultDisplay
        {...mockProps}
        mode="decrypt"
        algorithm={mockAlgorithm}
        outputText="test output"
      />
    );

    expect(screen.getByText('Decryption Successful')).toBeInTheDocument();
  });

  it('shows output tab by default', () => {
    render(<ResultDisplay {...mockProps} outputText="test output" />);

    const outputTab = screen.getByText('Output');
    expect(outputTab).toHaveClass('border-primary');
  });

  it('displays output text in output tab', () => {
    render(<ResultDisplay {...mockProps} outputText="encrypted-output-text" />);

    expect(screen.getByText('encrypted-output-text')).toBeInTheDocument();
    expect(screen.getByText('Length: 21 characters | 21 bytes')).toBeInTheDocument();
  });

  it('shows metadata tab when encryption result is available', () => {
    render(<ResultDisplay {...mockProps} result={mockEncryptionResult} />);

    expect(screen.getByText('Metadata')).toBeInTheDocument();
  });

  it('displays encryption metadata in metadata tab', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} result={mockEncryptionResult} />);

    const metadataTab = screen.getByText('Metadata');
    await user.click(metadataTab);

    expect(screen.getByText('Encryption Metadata')).toBeInTheDocument();
    expect(screen.getByText('ALGORITHM')).toBeInTheDocument();
    expect(screen.getByText('NONCE/IV')).toBeInTheDocument();
    expect(screen.getByText('AUTHENTICATION TAG')).toBeInTheDocument();
  });

  it('shows security tab when algorithm is available', () => {
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test" />);

    expect(screen.getByText('Security')).toBeInTheDocument();
  });

  it('displays security information in security tab', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test" />);

    const securityTab = screen.getByText('Security');
    await user.click(securityTab);

    expect(screen.getByText('Security Information')).toBeInTheDocument();
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('symmetric')).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
  });

  it('shows deprecated warning for deprecated algorithms', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} algorithm={mockDeprecatedAlgorithm} outputText="test" />);

    const securityTab = screen.getByText('Security');
    await user.click(securityTab);

    expect(screen.getByText('⚠️ Deprecated')).toBeInTheDocument();
    expect(
      screen.getByText('• Consider migrating to a non-deprecated algorithm')
    ).toBeInTheDocument();
  });

  it('copies result to clipboard when copy button is clicked', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} outputText="test output" />);

    const copyButton = screen.getByTitle('Copy result');
    await user.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test output');
  });

  it('copies metadata fields to clipboard', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} result={mockEncryptionResult} />);

    const metadataTab = screen.getByText('Metadata');
    await user.click(metadataTab);

    const copyButtons = screen.getAllByText('📋');
    await user.click(copyButtons[0]); // Copy algorithm

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('AES-GCM');
  });

  it('shows/hides sensitive metadata fields', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} result={mockEncryptionResult} />);

    const metadataTab = screen.getByText('Metadata');
    await user.click(metadataTab);

    // Nonce should be hidden by default
    expect(screen.getByText('••••••••••••••••••••••••••••••••')).toBeInTheDocument();

    const showButton = screen.getAllByText('👁️ Show')[0];
    await user.click(showButton);

    expect(screen.getByText('nonce-base64')).toBeInTheDocument();
  });

  it('shows important notice in metadata tab', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} result={mockEncryptionResult} />);

    const metadataTab = screen.getByText('Metadata');
    await user.click(metadataTab);

    expect(screen.getByText('Important:')).toBeInTheDocument();
    expect(screen.getByText(/Save the nonce\/IV and authentication tag/)).toBeInTheDocument();
  });

  it('shows best practices in security tab', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test" />);

    const securityTab = screen.getByText('Security');
    await user.click(securityTab);

    expect(screen.getByText('Best Practices')).toBeInTheDocument();
    expect(screen.getByText('• Never reuse nonces/IVs with the same key')).toBeInTheDocument();
    expect(
      screen.getByText('• Store keys securely and separately from encrypted data')
    ).toBeInTheDocument();
  });

  it('formats timestamp correctly', () => {
    render(
      <ResultDisplay {...mockProps} algorithm={mockAlgorithm} result={mockEncryptionResult} />
    );

    // Should format the timestamp from the result
    expect(screen.getByText(/Completed:/)).toBeInTheDocument();
  });

  it('handles invalid timestamp gracefully', () => {
    const resultWithInvalidTimestamp = {
      ...mockEncryptionResult,
      timestamp: 'invalid-timestamp',
    };

    render(
      <ResultDisplay {...mockProps} algorithm={mockAlgorithm} result={resultWithInvalidTimestamp} />
    );

    expect(screen.getByText(/Completed: invalid-timestamp/)).toBeInTheDocument();
  });

  it('shows success indicator with correct styling', () => {
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test" />);

    const successIndicator = screen.getByText('Encryption Successful').previousElementSibling;
    expect(successIndicator).toHaveClass('bg-green-500');
  });

  it('shows correct security level colors', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} algorithm={mockAlgorithm} outputText="test" />);

    const securityTab = screen.getByText('Security');
    await user.click(securityTab);

    const securityLevel = screen.getByText('high');
    expect(securityLevel).toHaveClass('text-green-600');
  });

  it('shows low security level with red color', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} algorithm={mockDeprecatedAlgorithm} outputText="test" />);

    const securityTab = screen.getByText('Security');
    await user.click(securityTab);

    const securityLevel = screen.getByText('low');
    expect(securityLevel).toHaveClass('text-red-600');
  });

  it('handles missing optional metadata fields', async () => {
    const user = userEvent.setup();
    const resultWithoutTag = {
      ...mockEncryptionResult,
      tag: undefined,
      key_id: undefined,
    };

    render(<ResultDisplay {...mockProps} result={resultWithoutTag} />);

    const metadataTab = screen.getByText('Metadata');
    await user.click(metadataTab);

    expect(screen.queryByText('AUTHENTICATION TAG')).not.toBeInTheDocument();
    expect(screen.queryByText('KEY ID')).not.toBeInTheDocument();
  });

  it('shows copy success state', async () => {
    const user = userEvent.setup();
    render(<ResultDisplay {...mockProps} outputText="test output" />);

    const copyButton = screen.getByTitle('Copy result');
    await user.click(copyButton);

    expect(screen.getByText('✓ Copied')).toBeInTheDocument();
  });

  it('handles copy error gracefully', async () => {
    const user = userEvent.setup();
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    // Mock clipboard to reject
    (navigator.clipboard.writeText as jest.Mock).mockRejectedValue(new Error('Copy failed'));

    render(<ResultDisplay {...mockProps} outputText="test output" />);

    const copyButton = screen.getByTitle('Copy result');
    await user.click(copyButton);

    expect(consoleSpy).toHaveBeenCalledWith('Failed to copy:', expect.any(Error));

    consoleSpy.mockRestore();
  });
});
