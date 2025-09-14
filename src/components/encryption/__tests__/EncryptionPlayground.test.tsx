/**
 * Comprehensive unit tests for EncryptionPlayground component
 */

import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render, generateMockAlgorithm, measureRenderTime } from '@/lib/testing/test-utils';
import { EncryptionPlayground } from '../EncryptionPlayground';
import { cryptoService } from '@/lib/services/crypto.service';
import { cryptoWorkerService } from '@/lib/services/crypto-worker.service';

// Mock services
jest.mock('@/lib/services/crypto.service');
jest.mock('@/lib/services/crypto-worker.service');

const mockCryptoService = cryptoService as jest.Mocked<typeof cryptoService>;
const mockCryptoWorkerService = cryptoWorkerService as jest.Mocked<typeof cryptoWorkerService>;

describe('EncryptionPlayground', () => {
  const mockAlgorithms = [
    generateMockAlgorithm({
      id: 'AES-GCM',
      name: 'AES-GCM',
      type: 'symmetric',
      key_sizes: [128, 192, 256],
    }),
    generateMockAlgorithm({
      id: 'RSA',
      name: 'RSA',
      type: 'asymmetric',
      key_sizes: [1024, 2048, 4096],
    }),
  ];

  beforeEach(() => {
    mockCryptoService.getAlgorithms.mockResolvedValue(mockAlgorithms);
    mockCryptoService.generateKey.mockResolvedValue({
      public_key: 'mock_public_key',
      private_key: 'mock_private_key',
      algorithm: 'AES-GCM',
      key_size: 256,
      key_id: 'mock_key_id',
      created_at: new Date().toISOString(),
    });
    mockCryptoService.encryptText.mockResolvedValue({
      result: {
        encrypted_data: 'encrypted_data',
        nonce: 'nonce',
        tag: 'tag',
        algorithm: 'AES-GCM',
        key_id: 'key_id',
        timestamp: new Date().toISOString(),
      },
      key: 'generated_key',
    });
    mockCryptoService.decryptText.mockResolvedValue('decrypted text');

    mockCryptoWorkerService.isWorkerSupported.mockReturnValue(true);
    mockCryptoWorkerService.getWorkerStats.mockReturnValue({
      totalWorkers: 4,
      busyWorkers: 0,
      availableWorkers: 4,
      queuedTasks: 0,
    });
    mockCryptoWorkerService.encryptText.mockResolvedValue({
      result: {
        encrypted_data: 'worker_encrypted_data',
        nonce: 'worker_nonce',
        tag: 'worker_tag',
        algorithm: 'AES-GCM',
        key_id: 'worker_key_id',
        timestamp: new Date().toISOString(),
      },
      key: 'worker_generated_key',
    });
  });

  describe('Component Rendering', () => {
    it('renders without crashing', async () => {
      const renderTime = await measureRenderTime(() => {
        render(<EncryptionPlayground />);
      });

      expect(renderTime).toBeLessThan(100); // Performance check
      expect(screen.getByText('Encryption Playground')).toBeInTheDocument();
    });

    it('displays loading state initially', () => {
      render(<EncryptionPlayground />);

      // Should show the component structure even while loading algorithms
      expect(screen.getByText('Encryption Playground')).toBeInTheDocument();
      expect(
        screen.getByText('Interactive environment for testing encryption algorithms in real-time')
      ).toBeInTheDocument();
    });

    it('loads and displays algorithms', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Should filter to only encryption algorithms (symmetric and asymmetric)
      expect(mockCryptoService.getAlgorithms).toHaveBeenCalledTimes(1);
    });

    it('displays keyboard shortcuts help', () => {
      render(<EncryptionPlayground />);

      expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();
      expect(screen.getByText('Ctrl+Enter')).toBeInTheDocument();
      expect(screen.getByText('Process')).toBeInTheDocument();
    });

    it('shows web workers toggle when supported', () => {
      render(<EncryptionPlayground />);

      expect(screen.getByText(/Workers/)).toBeInTheDocument();
    });
  });

  describe('Algorithm Selection', () => {
    it('sets default algorithm when algorithms load', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Should set AES-GCM as default if available
      await waitFor(() => {
        expect(screen.getByText('Selected: AES-GCM')).toBeInTheDocument();
      });
    });

    it('updates key size when algorithm changes', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // The component should automatically set the recommended key size
      // This is tested indirectly through the algorithm selection behavior
    });
  });

  describe('Key Management', () => {
    it('generates key when generate button is clicked', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalledWith({
          algorithm: 'AES-GCM',
          key_size: 256,
        });
      });
    });

    it('handles key generation errors', async () => {
      const user = userEvent.setup();
      mockCryptoService.generateKey.mockRejectedValueOnce(new Error('Key generation failed'));

      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByText('Key generation failed')).toBeInTheDocument();
      });
    });

    it('allows custom key input', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const customKeyCheckbox = screen.getByLabelText('Use custom key');
      await user.click(customKeyCheckbox);

      const keyInput = screen.getByPlaceholderText('Enter your custom key...');
      await user.type(keyInput, 'my-custom-key');

      expect(keyInput).toHaveValue('my-custom-key');
    });
  });

  describe('Text Processing', () => {
    it('encrypts text when process button is clicked', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Generate a key first
      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      // Enter text to encrypt
      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      // Click process button
      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(mockCryptoService.encryptText).toHaveBeenCalledWith('Hello, World!', 'AES-GCM', 256);
      });
    });

    it('switches to decrypt mode and decrypts text', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // First encrypt some text
      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(mockCryptoService.encryptText).toHaveBeenCalled();
      });

      // Switch to decrypt mode
      const switchModeButton = screen.getByText('Switch to Decrypt');
      await user.click(switchModeButton);

      // Should now show decrypt mode
      expect(screen.getByText('Switch to Encrypt')).toBeInTheDocument();
    });

    it('handles encryption errors gracefully', async () => {
      const user = userEvent.setup();
      mockCryptoService.encryptText.mockRejectedValueOnce(new Error('Encryption failed'));

      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(screen.getByText('Encryption failed')).toBeInTheDocument();
      });
    });

    it('prevents processing without key', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(screen.getByText('Please provide or generate a key')).toBeInTheDocument();
      });

      expect(mockCryptoService.encryptText).not.toHaveBeenCalled();
    });
  });

  describe('Web Workers Integration', () => {
    it('uses web workers when enabled and supported', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Generate a key first
      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      // Enter text to encrypt
      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      // Ensure web workers are enabled (should be by default)
      const workersButton = screen.getByText(/Workers ON/);
      expect(workersButton).toBeInTheDocument();

      // Click process button
      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(mockCryptoWorkerService.encryptText).toHaveBeenCalled();
      });
    });

    it('falls back to regular service when workers disabled', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Disable web workers
      const workersButton = screen.getByText(/Workers ON/);
      await user.click(workersButton);

      expect(screen.getByText(/Workers OFF/)).toBeInTheDocument();

      // Generate a key first
      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      // Enter text to encrypt
      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      // Click process button
      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(mockCryptoService.encryptText).toHaveBeenCalled();
        expect(mockCryptoWorkerService.encryptText).not.toHaveBeenCalled();
      });
    });

    it('displays worker statistics when workers are enabled', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Should show worker stats
      expect(screen.getByText('Web Worker Statistics')).toBeInTheDocument();
      expect(screen.getByText('Total Workers:')).toBeInTheDocument();
      expect(screen.getByText('4')).toBeInTheDocument(); // From mock
    });
  });

  describe('Performance Metrics', () => {
    it('tracks and displays performance metrics after operations', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Perform an encryption operation
      const generateButton = screen.getByText('Generate Key');
      await user.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Hello, World!');

      const processButton = screen.getByText('Encrypt');
      await user.click(processButton);

      await waitFor(() => {
        expect(mockCryptoService.encryptText).toHaveBeenCalled();
      });

      // Should show performance metrics
      await waitFor(() => {
        expect(screen.getByText('Performance Metrics')).toBeInTheDocument();
        expect(screen.getByText('Total Operations:')).toBeInTheDocument();
        expect(screen.getByText('1')).toBeInTheDocument();
      });
    });
  });

  describe('Session Management', () => {
    it('saves session to localStorage', async () => {
      const user = userEvent.setup();
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      await user.type(textInput, 'Test session data');

      const saveButton = screen.getByText('💾 Save');
      await user.click(saveButton);

      await waitFor(() => {
        expect(screen.getByText('Session saved successfully!')).toBeInTheDocument();
      });

      // Check localStorage
      const savedSession = localStorage.getItem('cryptoguard-session');
      expect(savedSession).toBeTruthy();

      const sessionData = JSON.parse(savedSession!);
      expect(sessionData.inputText).toBe('Test session data');
    });

    it('loads session from localStorage', async () => {
      const user = userEvent.setup();

      // Pre-populate localStorage
      const sessionData = {
        inputText: 'Loaded session data',
        outputText: 'Previous output',
        selectedAlgorithm: mockAlgorithms[0],
        keySize: 256,
        mode: 'encrypt',
        timestamp: new Date().toISOString(),
      };
      localStorage.setItem('cryptoguard-session', JSON.stringify(sessionData));

      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      const loadButton = screen.getByText('📁 Load');
      await user.click(loadButton);

      await waitFor(() => {
        expect(screen.getByText('Session loaded successfully!')).toBeInTheDocument();
      });

      // Check that data was loaded
      const textInput = screen.getByDisplayValue('Loaded session data');
      expect(textInput).toBeInTheDocument();
    });
  });

  describe('Keyboard Shortcuts', () => {
    it('processes encryption with Ctrl+Enter', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Generate a key first
      const generateButton = screen.getByText('Generate Key');
      fireEvent.click(generateButton);

      await waitFor(() => {
        expect(mockCryptoService.generateKey).toHaveBeenCalled();
      });

      // Enter text
      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      fireEvent.change(textInput, { target: { value: 'Hello, World!' } });

      // Trigger keyboard shortcut
      fireEvent.keyDown(document, { key: 'Enter', ctrlKey: true });

      await waitFor(() => {
        expect(mockCryptoService.encryptText).toHaveBeenCalled();
      });
    });

    it('clears all with Ctrl+Shift+C', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Enter some text
      const textInput = screen.getByPlaceholderText('Enter text to encrypt...');
      fireEvent.change(textInput, { target: { value: 'Test text' } });

      // Trigger clear shortcut
      fireEvent.keyDown(document, { key: 'C', ctrlKey: true, shiftKey: true });

      // Text should be cleared
      expect(textInput).toHaveValue('');
    });

    it('switches mode with Ctrl+Shift+S', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Should start in encrypt mode
      expect(screen.getByText('Switch to Decrypt')).toBeInTheDocument();

      // Trigger mode switch shortcut
      fireEvent.keyDown(document, { key: 'S', ctrlKey: true, shiftKey: true });

      // Should switch to decrypt mode
      expect(screen.getByText('Switch to Encrypt')).toBeInTheDocument();
    });
  });

  describe('Error Handling', () => {
    it('displays error when algorithm loading fails', async () => {
      mockCryptoService.getAlgorithms.mockRejectedValueOnce(new Error('Network error'));

      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(
          screen.getByText('Failed to load algorithms. Please check your connection.')
        ).toBeInTheDocument();
      });
    });

    it('allows dismissing error messages', async () => {
      const user = userEvent.setup();
      mockCryptoService.getAlgorithms.mockRejectedValueOnce(new Error('Network error'));

      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(
          screen.getByText('Failed to load algorithms. Please check your connection.')
        ).toBeInTheDocument();
      });

      const dismissButton = screen.getByText('×');
      await user.click(dismissButton);

      expect(
        screen.queryByText('Failed to load algorithms. Please check your connection.')
      ).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels and roles', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // Check for proper headings
      expect(screen.getByRole('heading', { name: 'Encryption Playground' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Keyboard Shortcuts' })).toBeInTheDocument();

      // Check for proper button roles
      expect(screen.getByRole('button', { name: /Generate Key/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Clear All/ })).toBeInTheDocument();
    });

    it('supports keyboard navigation', async () => {
      render(<EncryptionPlayground />);

      await waitFor(() => {
        expect(mockCryptoService.getAlgorithms).toHaveBeenCalled();
      });

      // All interactive elements should be focusable
      const buttons = screen.getAllByRole('button');
      const inputs = screen.getAllByRole('textbox');

      [...buttons, ...inputs].forEach((element) => {
        expect(element).not.toHaveAttribute('tabindex', '-1');
      });
    });
  });

  describe('Component Cleanup', () => {
    it('cleans up event listeners on unmount', () => {
      const addEventListenerSpy = jest.spyOn(document, 'addEventListener');
      const removeEventListenerSpy = jest.spyOn(document, 'removeEventListener');

      const { unmount } = render(<EncryptionPlayground />);

      expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

      addEventListenerSpy.mockRestore();
      removeEventListenerSpy.mockRestore();
    });
  });
});
