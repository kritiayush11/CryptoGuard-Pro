/**
 * Tests for KeyGenerationForm component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyGenerationForm } from '../KeyGenerationForm';
import { keyService } from '@/lib/services/key.service';
import { cryptoService } from '@/lib/services/crypto.service';
import { Algorithm } from '@/lib/types/api';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

// Mock services
jest.mock('@/lib/services/key.service', () => ({
  keyService: {
    generateKey: jest.fn(),
  },
}));

jest.mock('@/lib/services/crypto.service', () => ({
  cryptoService: {
    getAlgorithms: jest.fn(),
  },
}));

const mockAlgorithms: Algorithm[] = [
  {
    id: 'AES-GCM',
    name: 'AES-GCM',
    type: 'symmetric' as any,
    key_sizes: [128, 192, 256],
    description: 'Advanced Encryption Standard with Galois/Counter Mode',
    security_level: 'high' as any,
  },
  {
    id: 'RSA',
    name: 'RSA',
    type: 'asymmetric' as any,
    key_sizes: [1024, 2048, 4096],
    description: 'RSA public-key cryptosystem',
    security_level: 'high' as any,
  },
  {
    id: 'DES',
    name: 'DES',
    type: 'symmetric' as any,
    key_sizes: [56],
    description: 'Data Encryption Standard (deprecated)',
    security_level: 'low' as any,
    deprecated: true,
  },
];

const mockProps = {
  onKeyGenerated: jest.fn(),
  onCancel: jest.fn(),
};

describe('KeyGenerationForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (cryptoService.getAlgorithms as jest.Mock).mockResolvedValue(mockAlgorithms);
  });

  it('should render algorithm selection step', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      expect(screen.getByText('Select Cryptographic Algorithm')).toBeInTheDocument();
      expect(screen.getByText('AES-GCM')).toBeInTheDocument();
      expect(screen.getByText('RSA')).toBeInTheDocument();
      expect(screen.getByText('DES')).toBeInTheDocument();
    });
  });

  it('should show deprecated warning for deprecated algorithms', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      expect(
        screen.getByText('This algorithm is deprecated and not recommended for new keys')
      ).toBeInTheDocument();
    });
  });

  it('should proceed to options step after algorithm selection', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    expect(screen.getByText('Configure Key Options')).toBeInTheDocument();
    expect(screen.getByText('Key Size')).toBeInTheDocument();
    expect(screen.getByText('128 bits')).toBeInTheDocument();
    expect(screen.getByText('192 bits')).toBeInTheDocument();
    expect(screen.getByText('256 bits')).toBeInTheDocument();
  });

  it('should generate default key name', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    const nameInput = screen.getByDisplayValue(/AES-GCM Key/);
    expect(nameInput).toBeInTheDocument();
  });

  it('should allow key size selection', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Select 192 bits
    fireEvent.click(screen.getByText('192 bits'));

    // The 192 bits button should be selected (have primary styling)
    const button192 = screen.getByText('192 bits');
    expect(button192).toHaveClass('bg-primary');
  });

  it('should allow usage selection', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Uncheck decrypt
    const decryptCheckbox = screen.getByLabelText('decrypt');
    fireEvent.click(decryptCheckbox);

    expect(decryptCheckbox).not.toBeChecked();

    // Check sign
    const signCheckbox = screen.getByLabelText('sign');
    fireEvent.click(signCheckbox);

    expect(signCheckbox).toBeChecked();
  });

  it('should proceed to confirmation step', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    // Select algorithm
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Fill in required fields
    const nameInput = screen.getByDisplayValue(/AES-GCM Key/);
    fireEvent.change(nameInput, { target: { value: 'My Test Key' } });

    // Go to next step
    fireEvent.click(screen.getByText('Next'));

    expect(screen.getByText('Confirm Key Generation')).toBeInTheDocument();
    expect(screen.getByText('Key Summary')).toBeInTheDocument();
    expect(screen.getByText('My Test Key')).toBeInTheDocument();
  });

  it('should enable password protection', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    // Navigate to confirmation step
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });
    fireEvent.click(screen.getByText('Next'));

    // Enable password protection
    const passwordCheckbox = screen.getByLabelText(/Protect key with password/);
    fireEvent.click(passwordCheckbox);

    const passwordInput = screen.getByPlaceholderText('Enter a strong password');
    expect(passwordInput).toBeInTheDocument();

    fireEvent.change(passwordInput, { target: { value: 'strongpassword123' } });
    expect(passwordInput).toHaveValue('strongpassword123');
  });

  it('should generate key successfully', async () => {
    const mockGeneratedKey = {
      id: 'generated-key-id',
      name: 'My Test Key',
      algorithm: 'AES-GCM',
      keySize: 256,
      type: 'symmetric' as const,
      createdAt: '2024-01-01T00:00:00Z',
      tags: ['test'],
      usage: ['encrypt', 'decrypt'],
      metadata: {},
    };

    (keyService.generateKey as jest.Mock).mockResolvedValue(mockGeneratedKey);

    render(<KeyGenerationForm {...mockProps} />);

    // Navigate through steps
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    const nameInput = screen.getByDisplayValue(/AES-GCM Key/);
    fireEvent.change(nameInput, { target: { value: 'My Test Key' } });

    const tagsInput = screen.getByPlaceholderText(/production, backup, test/);
    fireEvent.change(tagsInput, { target: { value: 'test' } });

    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Generate Key'));

    await waitFor(() => {
      expect(keyService.generateKey).toHaveBeenCalledWith({
        algorithm: 'AES-GCM',
        key_size: 256,
        password: undefined,
        name: 'My Test Key',
        tags: ['test'],
        usage: ['encrypt', 'decrypt'],
      });
      expect(mockProps.onKeyGenerated).toHaveBeenCalledWith(mockGeneratedKey);
    });
  });

  it('should handle generation errors', async () => {
    (keyService.generateKey as jest.Mock).mockRejectedValue(new Error('Generation failed'));

    render(<KeyGenerationForm {...mockProps} />);

    // Navigate to confirmation and generate
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Generate Key'));

    await waitFor(() => {
      expect(screen.getByText('Failed to generate key: Generation failed')).toBeInTheDocument();
    });
  });

  it('should navigate back through steps', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    // Go to options step
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Go to confirmation step
    fireEvent.click(screen.getByText('Next'));

    // Go back to options
    fireEvent.click(screen.getByText('Back'));

    expect(screen.getByText('Configure Key Options')).toBeInTheDocument();

    // Go back to algorithm selection
    fireEvent.click(screen.getByText('Back'));

    expect(screen.getByText('Select Cryptographic Algorithm')).toBeInTheDocument();
  });

  it('should disable next button when required fields are missing', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    // Should be disabled initially (no algorithm selected)
    expect(screen.getByText('Next')).toBeDisabled();

    // Select algorithm
    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Should be enabled now
    expect(screen.getByText('Next')).toBeEnabled();

    // Clear the name field
    const nameInput = screen.getByDisplayValue(/AES-GCM Key/);
    fireEvent.change(nameInput, { target: { value: '' } });

    // Should be disabled again
    expect(screen.getByText('Next')).toBeDisabled();
  });

  it('should show security level indicators', async () => {
    render(<KeyGenerationForm {...mockProps} />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('AES-GCM'));
    });

    // Should show security level for default key size (256)
    expect(screen.getByText('Security Level: Very Strong')).toBeInTheDocument();

    // Change to smaller key size
    fireEvent.click(screen.getByText('128 bits'));

    expect(screen.getByText('Security Level: Moderate')).toBeInTheDocument();
  });

  it('should handle cancel action', () => {
    render(<KeyGenerationForm {...mockProps} />);

    fireEvent.click(screen.getByText('Cancel'));

    expect(mockProps.onCancel).toHaveBeenCalled();
  });
});
