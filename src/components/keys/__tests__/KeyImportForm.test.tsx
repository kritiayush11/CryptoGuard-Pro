/**
 * Tests for KeyImportForm component
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { KeyImportForm } from '../KeyImportForm';
import { keyService, StoredKey } from '@/lib/services/key.service';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

// Mock the key service
jest.mock('@/lib/services/key.service', () => ({
  keyService: {
    importKey: jest.fn(),
  },
}));

const mockProps = {
  onKeyImported: jest.fn(),
  onCancel: jest.fn(),
};

describe('KeyImportForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render import form with format selection', () => {
    render(<KeyImportForm {...mockProps} />);

    expect(screen.getByText('Import Key')).toBeInTheDocument();
    expect(screen.getByText('PEM')).toBeInTheDocument();
    expect(screen.getByText('JWK')).toBeInTheDocument();
    expect(screen.getByText('Raw')).toBeInTheDocument();
  });

  it('should select format and update description', () => {
    render(<KeyImportForm {...mockProps} />);

    const jwkButton = screen.getByText('JWK');
    fireEvent.click(jwkButton);

    expect(
      screen.getByText('JSON Web Key format (JSON object with key parameters)')
    ).toBeInTheDocument();
  });

  it('should handle file drag and drop', () => {
    // Mock FileReader
    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: 'test key content',
    };

    global.FileReader = jest.fn(() => mockFileReader) as any;

    render(<KeyImportForm {...mockProps} />);

    const dropZone = screen.getByText(/Drag and drop a key file here/).parentElement;

    // Mock file
    const file = new File(['test key content'], 'test.pem', { type: 'text/plain' });

    const dropEvent = {
      preventDefault: jest.fn(),
      dataTransfer: {
        files: [file],
      },
    };

    fireEvent.drop(dropZone!, dropEvent as any);

    // Simulate FileReader onload
    if (mockFileReader.onload) {
      mockFileReader.onload({ target: { result: 'test key content' } } as any);
    }

    expect(mockFileReader.readAsText).toHaveBeenCalledWith(file);
  });

  it('should handle file input selection', () => {
    const file = new File(['test key content'], 'test.pem', { type: 'text/plain' });

    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: 'test key content',
    };

    global.FileReader = jest.fn(() => mockFileReader) as any;

    render(<KeyImportForm {...mockProps} />);

    const fileInput = screen.getByLabelText('Choose File');

    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });

    fireEvent.change(fileInput);

    expect(mockFileReader.readAsText).toHaveBeenCalledWith(file);
  });

  it('should auto-detect format from file extension', () => {
    render(<KeyImportForm {...mockProps} />);

    const file = new File(['{"kty":"RSA"}'], 'test.jwk', { type: 'application/json' });

    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: '{"kty":"RSA"}',
    };

    global.FileReader = jest.fn(() => mockFileReader) as any;

    const fileInput = screen.getByLabelText('Choose File');

    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });

    fireEvent.change(fileInput);

    // Simulate FileReader onload
    mockFileReader.onload({ target: { result: '{"kty":"RSA"}' } } as any);

    // Should auto-select JWK format
    const jwkButton = screen.getByText('JWK');
    expect(jwkButton).toHaveClass('border-primary');
  });

  it('should generate default name from filename', () => {
    render(<KeyImportForm {...mockProps} />);

    const file = new File(['test content'], 'my-key.pem', { type: 'text/plain' });

    const mockFileReader = {
      readAsText: jest.fn(),
      onload: null as any,
      result: 'test content',
    };

    global.FileReader = jest.fn(() => mockFileReader) as any;

    const fileInput = screen.getByLabelText('Choose File');

    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });

    fireEvent.change(fileInput);

    // Simulate FileReader onload
    mockFileReader.onload({ target: { result: 'test content' } } as any);

    expect(screen.getByDisplayValue('Imported my-key')).toBeInTheDocument();
  });

  it('should validate PEM format', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select PEM format
    fireEvent.click(screen.getByText('PEM'));

    // Enter invalid PEM data
    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, { target: { value: 'invalid pem data' } });

    // Fill required fields
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Try to import
    fireEvent.click(screen.getByText('Import Key'));

    expect(
      screen.getByText('Invalid PEM format. Key should contain BEGIN and END markers.')
    ).toBeInTheDocument();
  });

  it('should validate JWK format', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select JWK format
    fireEvent.click(screen.getByText('JWK'));

    // Enter invalid JSON
    const textArea = screen.getByPlaceholderText(/Paste your JWK key data/);
    fireEvent.change(textArea, { target: { value: 'invalid json' } });

    // Fill required fields
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Try to import
    fireEvent.click(screen.getByText('Import Key'));

    expect(
      screen.getByText('Invalid JWK format. Key data should be valid JSON.')
    ).toBeInTheDocument();
  });

  it('should validate JWK structure', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select JWK format
    fireEvent.click(screen.getByText('JWK'));

    // Enter valid JSON but missing kty
    const textArea = screen.getByPlaceholderText(/Paste your JWK key data/);
    fireEvent.change(textArea, { target: { value: '{"alg":"RS256"}' } });

    // Fill required fields
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Try to import
    fireEvent.click(screen.getByText('Import Key'));

    expect(
      screen.getByText('Invalid JWK format. Missing key type (kty) field.')
    ).toBeInTheDocument();
  });

  it('should validate raw key length', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select Raw format
    fireEvent.click(screen.getByText('Raw'));

    // Enter short key data
    const textArea = screen.getByPlaceholderText(/Paste your RAW key data/);
    fireEvent.change(textArea, { target: { value: 'short' } });

    // Fill required fields
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Try to import
    fireEvent.click(screen.getByText('Import Key'));

    expect(
      screen.getByText('Raw key data seems too short. Please verify the key is complete.')
    ).toBeInTheDocument();
  });

  it('should import key successfully', async () => {
    const mockImportedKey: StoredKey = {
      id: 'imported-key',
      name: 'Test Imported Key',
      algorithm: 'RSA',
      keySize: 2048,
      type: 'asymmetric',
      createdAt: '2024-01-01T00:00:00Z',
      tags: ['imported'],
      usage: ['encrypt', 'decrypt'],
      metadata: {},
    };

    (keyService.importKey as jest.Mock).mockResolvedValue(mockImportedKey);

    render(<KeyImportForm {...mockProps} />);

    // Select PEM format
    fireEvent.click(screen.getByText('PEM'));

    // Enter valid PEM data
    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, {
      target: { value: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----' },
    });

    // Fill required fields
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Imported Key' } });

    const tagsInput = screen.getByPlaceholderText(/imported, production, backup/);
    fireEvent.change(tagsInput, { target: { value: 'imported, test' } });

    // Import key
    fireEvent.click(screen.getByText('Import Key'));

    await waitFor(() => {
      expect(keyService.importKey).toHaveBeenCalledWith(
        '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----',
        {
          format: 'pem',
          password: undefined,
          name: 'Test Imported Key',
          tags: ['imported', 'test'],
        }
      );
      expect(mockProps.onKeyImported).toHaveBeenCalledWith(mockImportedKey);
    });
  });

  it('should handle import with password', async () => {
    const mockImportedKey: StoredKey = {
      id: 'imported-key',
      name: 'Test Key',
      algorithm: 'RSA',
      keySize: 2048,
      type: 'asymmetric',
      createdAt: '2024-01-01T00:00:00Z',
      tags: [],
      usage: ['encrypt', 'decrypt'],
      metadata: {},
    };

    (keyService.importKey as jest.Mock).mockResolvedValue(mockImportedKey);

    render(<KeyImportForm {...mockProps} />);

    // Enter key data and name
    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, {
      target: { value: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----' },
    });

    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Enable password protection
    const passwordCheckbox = screen.getByLabelText('Key is password protected');
    fireEvent.click(passwordCheckbox);

    const passwordInput = screen.getByPlaceholderText('Enter key password');
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });

    // Import key
    fireEvent.click(screen.getByText('Import Key'));

    await waitFor(() => {
      expect(keyService.importKey).toHaveBeenCalledWith(
        '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----',
        {
          format: 'pem',
          password: 'secret123',
          name: 'Test Key',
          tags: [],
        }
      );
    });
  });

  it('should handle import errors', async () => {
    (keyService.importKey as jest.Mock).mockRejectedValue(new Error('Import failed'));

    render(<KeyImportForm {...mockProps} />);

    // Enter valid data
    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, {
      target: { value: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----' },
    });

    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    // Try to import
    fireEvent.click(screen.getByText('Import Key'));

    await waitFor(() => {
      expect(screen.getByText('Failed to import key: Import failed')).toBeInTheDocument();
    });
  });

  it('should show format examples', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select PEM format
    fireEvent.click(screen.getByText('PEM'));

    expect(screen.getByText('PEM Format Example:')).toBeInTheDocument();
    expect(screen.getByText(/-----BEGIN PRIVATE KEY-----/)).toBeInTheDocument();
  });

  it('should use format example', () => {
    render(<KeyImportForm {...mockProps} />);

    // Select JWK format
    fireEvent.click(screen.getByText('JWK'));

    // Click use example
    fireEvent.click(screen.getByText('Use Example'));

    const textArea = screen.getByPlaceholderText(/Paste your JWK key data/);
    expect(textArea).toHaveValue(expect.stringContaining('"kty": "RSA"'));
  });

  it('should handle cancel action', () => {
    render(<KeyImportForm {...mockProps} />);

    fireEvent.click(screen.getByText('Cancel'));

    expect(mockProps.onCancel).toHaveBeenCalled();
  });

  it('should disable import button when required fields are missing', () => {
    render(<KeyImportForm {...mockProps} />);

    const importButton = screen.getByText('Import Key');
    expect(importButton).toBeDisabled();

    // Add key data but no name
    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, {
      target: { value: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY_DATA\n-----END PRIVATE KEY-----' },
    });

    expect(importButton).toBeDisabled();

    // Add name
    const nameInput = screen.getByPlaceholderText('Enter a descriptive name');
    fireEvent.change(nameInput, { target: { value: 'Test Key' } });

    expect(importButton).toBeEnabled();
  });

  it('should show key data length', () => {
    render(<KeyImportForm {...mockProps} />);

    const textArea = screen.getByPlaceholderText(/Paste your PEM key data/);
    fireEvent.change(textArea, { target: { value: 'test data' } });

    expect(screen.getByText('Key data length: 9 characters')).toBeInTheDocument();
  });

  it('should handle drag over and leave events', () => {
    render(<KeyImportForm {...mockProps} />);

    const dropZone = screen.getByText(/Drag and drop a key file here/);

    // Drag over
    fireEvent.dragOver(dropZone);
    expect(dropZone.parentElement).toHaveClass('border-primary');

    // Drag leave
    fireEvent.dragLeave(dropZone);
    expect(dropZone.parentElement).not.toHaveClass('border-primary');
  });
});
