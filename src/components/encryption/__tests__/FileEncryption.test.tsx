import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileEncryption } from '../FileEncryption';
import { cryptoService } from '@/lib/services/crypto.service';
import { fileService } from '@/lib/services/file.service';
import { FileOperation, Algorithm, AlgorithmType, SecurityLevel } from '@/lib/types/api';

// Mock the services
jest.mock('@/lib/services/crypto.service');
jest.mock('@/lib/services/file.service');

const mockCryptoService = cryptoService as jest.Mocked<typeof cryptoService>;
const mockFileService = fileService as jest.Mocked<typeof fileService>;

const mockAlgorithms: Algorithm[] = [
  {
    id: 'AES-GCM',
    name: 'AES-GCM',
    type: AlgorithmType.SYMMETRIC,
    key_sizes: [128, 192, 256],
    description: 'Advanced Encryption Standard with Galois/Counter Mode',
    security_level: SecurityLevel.HIGH,
  },
  {
    id: 'RSA',
    name: 'RSA',
    type: AlgorithmType.ASYMMETRIC,
    key_sizes: [2048, 3072, 4096],
    description: 'RSA public-key cryptosystem',
    security_level: SecurityLevel.HIGH,
  },
];

describe('FileEncryption', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCryptoService.getAlgorithms.mockResolvedValue(mockAlgorithms);
    mockFileService.validateFile.mockReturnValue({ valid: true });
  });

  it('renders file encryption interface', async () => {
    render(<FileEncryption />);

    expect(screen.getByText('File Encryption')).toBeInTheDocument();
    expect(
      screen.getByText('Encrypt and decrypt files with drag-and-drop support and batch processing')
    ).toBeInTheDocument();

    // Wait for algorithms to load
    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });
  });

  it('loads algorithms on mount', async () => {
    render(<FileEncryption />);

    await waitFor(() => {
      expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
    });

    // Check if algorithm selector is populated
    await waitFor(() => {
      expect(screen.getByDisplayValue('AES-GCM (symmetric)')).toBeInTheDocument();
    });
  });

  it('handles file selection through drag and drop', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Create a mock file
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });

    // Find the drop zone
    const dropZone = screen.getByText(/Drag & drop files to encrypt/);

    // Simulate file drop
    fireEvent.drop(dropZone, {
      dataTransfer: {
        files: [file],
        items: [{ kind: 'file', type: 'text/plain' }],
        types: ['Files'],
      },
    });

    await waitFor(() => {
      expect(mockFileService.validateFile).toHaveBeenCalledWith(file, FileOperation.ENCRYPT);
    });
  });

  it('validates files before adding to selection', async () => {
    mockFileService.validateFile.mockReturnValue({
      valid: false,
      error: 'File too large',
    });

    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    const file = new File(['test content'], 'large-file.txt', { type: 'text/plain' });
    const dropZone = screen.getByText(/Drag & drop files to encrypt/);

    fireEvent.drop(dropZone, {
      dataTransfer: {
        files: [file],
        items: [{ kind: 'file', type: 'text/plain' }],
        types: ['Files'],
      },
    });

    await waitFor(() => {
      expect(screen.getByText(/File validation errors/)).toBeInTheDocument();
      expect(screen.getByText(/large-file.txt: File too large/)).toBeInTheDocument();
    });
  });

  it('switches between encrypt and decrypt operations', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Initially should be encrypt
    expect(screen.getByRole('button', { name: /🔒 encrypt/i })).toHaveClass('border-primary');

    // Click decrypt button
    await user.click(screen.getByRole('button', { name: /🔓 decrypt/i }));

    expect(screen.getByRole('button', { name: /🔓 decrypt/i })).toHaveClass('border-primary');
  });

  it('handles algorithm selection', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Find and click the algorithm dropdown
    const algorithmSelect = screen.getByDisplayValue('AES-GCM (symmetric)');
    await user.selectOptions(algorithmSelect, 'RSA');

    expect(algorithmSelect).toHaveValue('RSA');
  });

  it('handles key size selection', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Should show key size options for AES-GCM
    expect(screen.getByText('128')).toBeInTheDocument();
    expect(screen.getByText('192')).toBeInTheDocument();
    expect(screen.getByText('256')).toBeInTheDocument();

    // Click on 128-bit key size
    await user.click(screen.getByRole('button', { name: '128' }));

    expect(screen.getByRole('button', { name: '128' })).toHaveClass('border-primary');
  });

  it('handles password protection toggle', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Find and click password protection checkbox
    const passwordCheckbox = screen.getByLabelText('Password Protection');
    await user.click(passwordCheckbox);

    expect(passwordCheckbox).toBeChecked();
    expect(screen.getByPlaceholderText('Enter password for encryption')).toBeInTheDocument();
  });

  it('displays file list when files are selected', async () => {
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const dropZone = screen.getByText(/Drag & drop files to encrypt/);

    fireEvent.drop(dropZone, {
      dataTransfer: {
        files: [file],
        items: [{ kind: 'file', type: 'text/plain' }],
        types: ['Files'],
      },
    });

    await waitFor(() => {
      expect(screen.getByText('Selected Files (1)')).toBeInTheDocument();
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });
  });

  it('removes files from selection', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const dropZone = screen.getByText(/Drag & drop files to encrypt/);

    fireEvent.drop(dropZone, {
      dataTransfer: {
        files: [file],
        items: [{ kind: 'file', type: 'text/plain' }],
        types: ['Files'],
      },
    });

    await waitFor(() => {
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });

    // Click remove button (×)
    const removeButton = screen.getByTitle('Remove file');
    await user.click(removeButton);

    expect(screen.queryByText('test.txt')).not.toBeInTheDocument();
  });

  it('clears all files', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const dropZone = screen.getByText(/Drag & drop files to encrypt/);

    fireEvent.drop(dropZone, {
      dataTransfer: {
        files: [file],
        items: [{ kind: 'file', type: 'text/plain' }],
        types: ['Files'],
      },
    });

    await waitFor(() => {
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });

    // Click clear all button
    const clearAllButton = screen.getByText('Clear All');
    await user.click(clearAllButton);

    expect(screen.queryByText('test.txt')).not.toBeInTheDocument();
  });

  it('displays error messages', async () => {
    // Mock algorithm loading failure
    mockCryptoService.getAlgorithms.mockRejectedValue(new Error('Network error'));

    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText(/Failed to load algorithms/)).toBeInTheDocument();
    });
  });

  it('handles file input fallback', async () => {
    const user = userEvent.setup();
    render(<FileEncryption />);

    await waitFor(() => {
      expect(screen.getByText('Batch Processing Configuration')).toBeInTheDocument();
    });

    // Find the browse files button
    const browseButton = screen.getByText('📁 Browse Files');

    // Mock file input
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const fileInput = screen
      .getByRole('button', { name: /browse files/i })
      .closest('div')
      ?.querySelector('input[type="file"]');

    if (fileInput) {
      Object.defineProperty(fileInput, 'files', {
        value: [file],
        writable: false,
      });

      fireEvent.change(fileInput);

      await waitFor(() => {
        expect(mockFileService.validateFile).toHaveBeenCalledWith(file, FileOperation.ENCRYPT);
      });
    }
  });
});
