import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { KeyManager } from '../KeyManager';
import { Algorithm, SecurityLevel, AlgorithmType } from '@/lib/types/api';

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn().mockResolvedValue(undefined),
    readText: jest.fn().mockResolvedValue('pasted text'),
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

const mockAsymmetricAlgorithm: Algorithm = {
  id: 'RSA',
  name: 'RSA',
  type: AlgorithmType.ASYMMETRIC,
  key_sizes: [1024, 2048, 4096],
  description: 'RSA public-key cryptosystem',
  security_level: SecurityLevel.HIGH,
  deprecated: false,
};

const mockProps = {
  selectedAlgorithm: mockAlgorithm,
  keySize: 256,
  onKeySizeChange: jest.fn(),
  customKey: '',
  onCustomKeyChange: jest.fn(),
  useCustomKey: false,
  onUseCustomKeyChange: jest.fn(),
  generatedKey: '',
  onGenerateKey: jest.fn(),
  isProcessing: false,
};

describe('KeyManager', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders key manager interface', () => {
    render(<KeyManager {...mockProps} />);

    expect(screen.getByText('Key Management')).toBeInTheDocument();
    expect(screen.getByText('Key Size')).toBeInTheDocument();
    expect(screen.getByText('Key Source')).toBeInTheDocument();
  });

  it('displays available key sizes for selected algorithm', () => {
    render(<KeyManager {...mockProps} />);

    expect(screen.getByText('128 bits')).toBeInTheDocument();
    expect(screen.getByText('192 bits')).toBeInTheDocument();
    expect(screen.getByText('256 bits')).toBeInTheDocument();
  });

  it('highlights selected key size', () => {
    render(<KeyManager {...mockProps} />);

    const selectedButton = screen.getByText('256 bits');
    expect(selectedButton).toHaveClass('bg-primary');
  });

  it('calls onKeySizeChange when key size is selected', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} />);

    const button128 = screen.getByText('128 bits');
    await user.click(button128);

    expect(mockProps.onKeySizeChange).toHaveBeenCalledWith(128);
  });

  it('shows key strength indicator', () => {
    render(<KeyManager {...mockProps} />);

    expect(screen.getByText('Strength:')).toBeInTheDocument();
    expect(screen.getByText('Very Strong')).toBeInTheDocument();
  });

  it('shows different strength for different key sizes', () => {
    render(<KeyManager {...mockProps} keySize={128} />);

    expect(screen.getByText('Strong')).toBeInTheDocument();
  });

  it('shows generate key option by default', () => {
    render(<KeyManager {...mockProps} />);

    const generateRadio = screen.getByLabelText('Generate new key');
    expect(generateRadio).toBeChecked();
  });

  it('switches to custom key when radio is selected', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} />);

    const customKeyRadio = screen.getByLabelText('Use custom key');
    await user.click(customKeyRadio);

    expect(mockProps.onUseCustomKeyChange).toHaveBeenCalledWith(true);
  });

  it('shows generate key button and calls onGenerateKey', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} />);

    const generateButton = screen.getByText('Generate New Key');
    await user.click(generateButton);

    expect(mockProps.onGenerateKey).toHaveBeenCalled();
  });

  it('displays generated key when available', () => {
    render(<KeyManager {...mockProps} generatedKey="generated-key-base64" />);

    expect(screen.getByText(/generated-key-base64/)).toBeInTheDocument();
  });

  it('shows/hides generated key when toggle button is clicked', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} generatedKey="generated-key-base64" />);

    const showButton = screen.getByText('👁️ Show');
    await user.click(showButton);

    expect(screen.getByText('👁️ Hide')).toBeInTheDocument();
  });

  it('shows custom key input when useCustomKey is true', () => {
    render(<KeyManager {...mockProps} useCustomKey={true} />);

    expect(screen.getByPlaceholderText('Enter base64 or hexadecimal key...')).toBeInTheDocument();
  });

  it('shows different placeholder for asymmetric algorithms', () => {
    render(
      <KeyManager {...mockProps} selectedAlgorithm={mockAsymmetricAlgorithm} useCustomKey={true} />
    );

    expect(screen.getByPlaceholderText('Enter PEM formatted key...')).toBeInTheDocument();
  });

  it('validates custom key input', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} useCustomKey={true} />);

    const keyInput = screen.getByPlaceholderText('Enter base64 or hexadecimal key...');
    await user.type(keyInput, 'invalid-key!@#');

    expect(mockProps.onCustomKeyChange).toHaveBeenCalledWith('invalid-key!@#');
  });

  it('shows validation error for invalid key format', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} useCustomKey={true} />);

    const keyInput = screen.getByPlaceholderText('Enter base64 or hexadecimal key...');
    await user.type(keyInput, 'invalid-key!@#');

    expect(
      screen.getByText('⚠️ Key should be in base64 or hexadecimal format')
    ).toBeInTheDocument();
  });

  it('shows key length for custom key', () => {
    render(<KeyManager {...mockProps} useCustomKey={true} customKey="validbase64key" />);

    expect(screen.getByText('Key length: 14 characters')).toBeInTheDocument();
  });

  it('shows key requirements information', () => {
    render(<KeyManager {...mockProps} />);

    expect(screen.getByText('Key Requirements')).toBeInTheDocument();
    expect(screen.getByText('Algorithm: AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('Type: symmetric')).toBeInTheDocument();
    expect(screen.getByText('Key size: 256 bits')).toBeInTheDocument();
    expect(screen.getByText('Format: Base64 or hexadecimal')).toBeInTheDocument();
  });

  it('shows PEM format requirement for asymmetric algorithms', () => {
    render(<KeyManager {...mockProps} selectedAlgorithm={mockAsymmetricAlgorithm} />);

    expect(screen.getByText('Format: PEM (PKCS#1 or PKCS#8)')).toBeInTheDocument();
  });

  it('disables controls when processing', () => {
    render(<KeyManager {...mockProps} isProcessing={true} />);

    const generateButton = screen.getByText('Generate New Key');
    const keySizeButtons = screen.getAllByText(/bits/);
    const generateRadio = screen.getByLabelText('Generate new key');

    expect(generateButton).toBeDisabled();
    keySizeButtons.forEach((button) => expect(button).toBeDisabled());
    expect(generateRadio).toBeDisabled();
  });

  it('shows generating state when processing', () => {
    render(<KeyManager {...mockProps} isProcessing={true} />);

    expect(screen.getByText('Generating...')).toBeInTheDocument();
  });

  it('copies key to clipboard when copy button is clicked', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} generatedKey="test-key" />);

    const copyButton = screen.getByTitle('Copy key');
    await user.click(copyButton);

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test-key');
  });

  it('shows copied state after successful copy', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} generatedKey="test-key" />);

    const copyButton = screen.getByTitle('Copy key');
    await user.click(copyButton);

    expect(screen.getByText('✓ Copied')).toBeInTheDocument();
  });

  it('validates asymmetric key format', async () => {
    const user = userEvent.setup();
    render(
      <KeyManager {...mockProps} selectedAlgorithm={mockAsymmetricAlgorithm} useCustomKey={true} />
    );

    const keyInput = screen.getByPlaceholderText('Enter PEM formatted key...');
    await user.type(keyInput, 'invalid-pem-key');

    expect(screen.getByText('⚠️ Asymmetric key should be in PEM format')).toBeInTheDocument();
  });

  it('accepts valid PEM format for asymmetric keys', async () => {
    const user = userEvent.setup();
    const validPemKey =
      '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...\n-----END PRIVATE KEY-----';

    render(
      <KeyManager {...mockProps} selectedAlgorithm={mockAsymmetricAlgorithm} useCustomKey={true} />
    );

    const keyInput = screen.getByPlaceholderText('Enter PEM formatted key...');
    await user.type(keyInput, validPemKey);

    expect(screen.queryByText(/should be in PEM format/)).not.toBeInTheDocument();
  });

  it('shows key length validation error for wrong size', async () => {
    const user = userEvent.setup();
    render(<KeyManager {...mockProps} useCustomKey={true} keySize={128} />);

    const keyInput = screen.getByPlaceholderText('Enter base64 or hexadecimal key...');
    // Enter a key that's too long for 128-bit
    await user.type(
      keyInput,
      'VGhpcyBpcyBhIHZlcnkgbG9uZyBrZXkgdGhhdCBkb2VzIG5vdCBtYXRjaCB0aGUgZXhwZWN0ZWQgc2l6ZQ=='
    );

    expect(screen.getByText(/Key length doesn't match expected size/)).toBeInTheDocument();
  });

  it('handles no selected algorithm gracefully', () => {
    render(<KeyManager {...mockProps} selectedAlgorithm={null} />);

    expect(screen.getByText('Key Management')).toBeInTheDocument();
    expect(screen.queryByText('Key Size')).not.toBeInTheDocument();
  });
});
