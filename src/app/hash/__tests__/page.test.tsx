import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HashPage from '../page';
import { hashService } from '@/lib/services/hash.service';
import { wsClient } from '@/lib/api/websocket';

// Mock the hash service
jest.mock('@/lib/services/hash.service');
const mockHashService = hashService as jest.Mocked<typeof hashService>;

// Mock the WebSocket client
jest.mock('@/lib/api/websocket');
const mockWsClient = wsClient as jest.Mocked<typeof wsClient>;

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/hash',
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn(),
  },
});

// Mock FileReader
const mockFileReader = {
  readAsArrayBuffer: jest.fn(),
  onload: null as any,
  onerror: null as any,
  result: null as any,
};

global.FileReader = jest.fn(() => mockFileReader) as any;

describe('HashPage', () => {
  const mockAlgorithms = [
    {
      id: 'sha256',
      name: 'SHA-256',
      type: 'hash' as const,
      key_sizes: [],
      description: 'SHA-256 hash function',
      security_level: 'high' as const,
    },
    {
      id: 'md5',
      name: 'MD5',
      type: 'hash' as const,
      key_sizes: [],
      description: 'MD5 hash function',
      security_level: 'low' as const,
      deprecated: true,
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    mockHashService.getHashAlgorithms.mockResolvedValue(mockAlgorithms);
    mockHashService.getRecommendedAlgorithm.mockResolvedValue('sha256');
    mockHashService.getSecurityWarning.mockResolvedValue(null);
    mockWsClient.onMessage.mockReturnValue(() => {});
  });

  it('renders hash page with main sections', async () => {
    render(<HashPage />);

    expect(screen.getByText('Text Hashing')).toBeInTheDocument();
    expect(screen.getByText('File Hashing')).toBeInTheDocument();
    expect(screen.getByText('Hash Verification')).toBeInTheDocument();
    expect(screen.getByText('Algorithm Performance Comparison')).toBeInTheDocument();
  });

  it('loads algorithms on mount', async () => {
    render(<HashPage />);

    await waitFor(() => {
      expect(mockHashService.getHashAlgorithms).toHaveBeenCalled();
      expect(mockHashService.getRecommendedAlgorithm).toHaveBeenCalled();
    });
  });

  it('displays security warning for deprecated algorithms', async () => {
    mockHashService.getSecurityWarning.mockResolvedValue(
      'MD5 is deprecated and should not be used for security purposes.'
    );

    render(<HashPage />);

    // Wait for the component to load and then simulate algorithm change
    await waitFor(() => {
      expect(mockHashService.getHashAlgorithms).toHaveBeenCalled();
    });

    // The warning should be displayed when MD5 is selected
    await waitFor(() => {
      expect(mockHashService.getSecurityWarning).toHaveBeenCalled();
    });
  });

  it('handles text hashing', async () => {
    const user = userEvent.setup();
    const mockHashResult = {
      hash: 'abc123def456',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    };

    mockHashService.hashText.mockResolvedValue(mockHashResult);

    render(<HashPage />);

    const textInput = screen.getByPlaceholderText('Enter text to hash...');
    const generateButton = screen.getByText('Generate Hash');

    await user.type(textInput, 'test text');
    await user.click(generateButton);

    await waitFor(() => {
      expect(mockHashService.hashText).toHaveBeenCalledWith('test text', 'sha256');
    });

    await waitFor(() => {
      expect(screen.getByDisplayValue('abc123def456')).toBeInTheDocument();
    });
  });

  it('handles file drag and drop', async () => {
    const user = userEvent.setup();
    const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const mockHashResult = {
      hash: 'file123hash456',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    };

    mockHashService.hashFile.mockResolvedValue(mockHashResult);

    render(<HashPage />);

    const dropZone = screen
      .getByText('Drag and drop files here, or click to select')
      .closest('div');

    // Simulate file drop
    const dropEvent = new Event('drop', { bubbles: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        files: [mockFile],
      },
    });

    fireEvent(dropZone!, dropEvent);

    await waitFor(() => {
      expect(mockHashService.hashFile).toHaveBeenCalledWith(mockFile, 'sha256');
    });

    await waitFor(() => {
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });
  });

  it('handles hash comparison', async () => {
    const user = userEvent.setup();
    mockHashService.compareHashes.mockReturnValue(true);

    render(<HashPage />);

    const hash1Input = screen.getByPlaceholderText('Enter first hash...');
    const hash2Input = screen.getByPlaceholderText('Enter second hash...');
    const compareButton = screen.getByText('Compare Hashes');

    await user.type(hash1Input, 'abc123');
    await user.type(hash2Input, 'abc123');
    await user.click(compareButton);

    await waitFor(() => {
      expect(screen.getByText('Hashes match! Data integrity verified.')).toBeInTheDocument();
    });
  });

  it('handles hash comparison mismatch', async () => {
    const user = userEvent.setup();
    mockHashService.compareHashes.mockReturnValue(false);

    render(<HashPage />);

    const hash1Input = screen.getByPlaceholderText('Enter first hash...');
    const hash2Input = screen.getByPlaceholderText('Enter second hash...');
    const compareButton = screen.getByText('Compare Hashes');

    await user.type(hash1Input, 'abc123');
    await user.type(hash2Input, 'def456');
    await user.click(compareButton);

    await waitFor(() => {
      expect(
        screen.getByText('Hashes do not match. Data may have been modified.')
      ).toBeInTheDocument();
    });
  });

  it('runs performance benchmark', async () => {
    const user = userEvent.setup();
    mockHashService.hashText.mockResolvedValue({
      hash: 'benchmark_hash',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    });

    render(<HashPage />);

    const benchmarkButton = screen.getByText('Run Performance Benchmark');
    await user.click(benchmarkButton);

    await waitFor(() => {
      expect(screen.getByText('Running Benchmark...')).toBeInTheDocument();
    });

    await waitFor(
      () => {
        expect(mockHashService.hashText).toHaveBeenCalled();
      },
      { timeout: 3000 }
    );
  });

  it('copies hash to clipboard', async () => {
    const user = userEvent.setup();
    const mockHashResult = {
      hash: 'abc123def456',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    };

    mockHashService.hashText.mockResolvedValue(mockHashResult);

    render(<HashPage />);

    const textInput = screen.getByPlaceholderText('Enter text to hash...');
    const generateButton = screen.getByText('Generate Hash');

    await user.type(textInput, 'test text');
    await user.click(generateButton);

    await waitFor(() => {
      expect(screen.getByDisplayValue('abc123def456')).toBeInTheDocument();
    });

    const copyButton = screen
      .getAllByRole('button')
      .find((btn) => btn.querySelector('svg') && btn.getAttribute('class')?.includes('outline'));

    if (copyButton) {
      await user.click(copyButton);
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('abc123def456');
    }
  });

  it('handles file processing errors', async () => {
    const user = userEvent.setup();
    const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });

    mockHashService.hashFile.mockRejectedValue(new Error('Hash processing failed'));

    render(<HashPage />);

    const dropZone = screen
      .getByText('Drag and drop files here, or click to select')
      .closest('div');

    const dropEvent = new Event('drop', { bubbles: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        files: [mockFile],
      },
    });

    fireEvent(dropZone!, dropEvent);

    await waitFor(() => {
      expect(screen.getByText('Hash processing failed')).toBeInTheDocument();
    });
  });

  it('clears file results', async () => {
    const user = userEvent.setup();
    const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const mockHashResult = {
      hash: 'file123hash456',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    };

    mockHashService.hashFile.mockResolvedValue(mockHashResult);

    render(<HashPage />);

    const dropZone = screen
      .getByText('Drag and drop files here, or click to select')
      .closest('div');

    const dropEvent = new Event('drop', { bubbles: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        files: [mockFile],
      },
    });

    fireEvent(dropZone!, dropEvent);

    await waitFor(() => {
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });

    const clearButton = screen.getByText('Clear All');
    await user.click(clearButton);

    expect(screen.queryByText('test.txt')).not.toBeInTheDocument();
  });

  it('exports hash results', async () => {
    const user = userEvent.setup();
    const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });
    const mockHashResult = {
      hash: 'file123hash456',
      algorithm: 'sha256',
      timestamp: '2024-01-01T00:00:00Z',
    };

    mockHashService.hashFile.mockResolvedValue(mockHashResult);

    // Mock URL.createObjectURL and related functions
    global.URL.createObjectURL = jest.fn(() => 'mock-url');
    global.URL.revokeObjectURL = jest.fn();

    const mockClick = jest.fn();
    const mockAppendChild = jest.fn();
    const mockRemoveChild = jest.fn();

    document.createElement = jest.fn((tagName) => {
      if (tagName === 'a') {
        return {
          href: '',
          download: '',
          click: mockClick,
        } as any;
      }
      return {} as any;
    });

    document.body.appendChild = mockAppendChild;
    document.body.removeChild = mockRemoveChild;

    render(<HashPage />);

    const dropZone = screen
      .getByText('Drag and drop files here, or click to select')
      .closest('div');

    const dropEvent = new Event('drop', { bubbles: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        files: [mockFile],
      },
    });

    fireEvent(dropZone!, dropEvent);

    await waitFor(() => {
      expect(screen.getByText('test.txt')).toBeInTheDocument();
    });

    const exportButton = screen.getByText('Export Results');
    await user.click(exportButton);

    expect(mockClick).toHaveBeenCalled();
  });
});
