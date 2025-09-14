import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProcessingQueue } from '../ProcessingQueue';
import { fileService } from '@/lib/services/file.service';
import {
  FileOperation,
  Algorithm,
  AlgorithmType,
  SecurityLevel,
  ProcessingStatus,
  FileProcessingJob,
} from '@/lib/types/api';

// Mock the file service
jest.mock('@/lib/services/file.service');

const mockFileService = fileService as jest.Mocked<typeof fileService>;

const mockAlgorithm: Algorithm = {
  id: 'AES-GCM',
  name: 'AES-GCM',
  type: AlgorithmType.SYMMETRIC,
  key_sizes: [128, 192, 256],
  description: 'Advanced Encryption Standard with Galois/Counter Mode',
  security_level: SecurityLevel.HIGH,
};

const mockFile = new File(['test content'], 'test.txt', { type: 'text/plain' });

const mockJob: FileProcessingJob = {
  job_id: 'job-123',
  operation: FileOperation.ENCRYPT,
  algorithm: 'AES-GCM',
  status: ProcessingStatus.PENDING,
  progress: {
    processed_bytes: 0,
    total_bytes: 1024,
    percentage: 0,
  },
  file_info: {
    filename: 'test.txt',
    size: 1024,
    mime_type: 'text/plain',
  },
  created_at: '2024-01-01T00:00:00Z',
  metadata: {
    keySize: 256,
    usePassword: false,
  },
};

describe('ProcessingQueue', () => {
  const defaultProps = {
    files: [mockFile],
    processingJobs: new Map(),
    completedJobs: [],
    selectedAlgorithm: mockAlgorithm,
    keySize: 256,
    password: '',
    usePassword: false,
    operation: FileOperation.ENCRYPT,
    isProcessing: false,
    onProcessingStateChange: jest.fn(),
    onJobUpdate: jest.fn(),
    onJobComplete: jest.fn(),
    onError: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders processing queue interface', () => {
    render(<ProcessingQueue {...defaultProps} />);

    expect(screen.getByText('Processing Queue')).toBeInTheDocument();
    expect(screen.getByText('🚀 Start Processing')).toBeInTheDocument();
  });

  it('shows empty state when no jobs exist', () => {
    render(<ProcessingQueue {...defaultProps} />);

    expect(screen.getByText('No processing jobs')).toBeInTheDocument();
    expect(screen.getByText('Add files and click "Start Processing" to begin')).toBeInTheDocument();
  });

  it('disables start button when requirements not met', () => {
    const props = {
      ...defaultProps,
      selectedAlgorithm: null,
    };

    render(<ProcessingQueue {...props} />);

    const startButton = screen.getByText('🚀 Start Processing');
    expect(startButton).toBeDisabled();
  });

  it('disables start button when password required but not provided', () => {
    const props = {
      ...defaultProps,
      usePassword: true,
      password: '',
    };

    render(<ProcessingQueue {...props} />);

    const startButton = screen.getByText('🚀 Start Processing');
    expect(startButton).toBeDisabled();
  });

  it('enables start button when all requirements are met', () => {
    render(<ProcessingQueue {...defaultProps} />);

    const startButton = screen.getByText('🚀 Start Processing');
    expect(startButton).not.toBeDisabled();
  });

  it('starts processing when start button is clicked', async () => {
    const user = userEvent.setup();
    mockFileService.uploadFile.mockResolvedValue({
      job_id: 'job-123',
      status: ProcessingStatus.PENDING,
      message: 'File uploaded successfully',
      websocket_url: 'ws://localhost:8000/ws',
    });

    render(<ProcessingQueue {...defaultProps} />);

    const startButton = screen.getByText('🚀 Start Processing');
    await user.click(startButton);

    expect(defaultProps.onProcessingStateChange).toHaveBeenCalledWith(true);
    expect(mockFileService.uploadFile).toHaveBeenCalledWith(
      mockFile,
      {
        operation: FileOperation.ENCRYPT,
        algorithm: 'AES-GCM',
        keySize: 256,
        outputFormat: 'binary',
      },
      expect.any(Function)
    );
  });

  it('handles processing errors', async () => {
    const user = userEvent.setup();
    mockFileService.uploadFile.mockRejectedValue(new Error('Upload failed'));

    render(<ProcessingQueue {...defaultProps} />);

    const startButton = screen.getByText('🚀 Start Processing');
    await user.click(startButton);

    await waitFor(() => {
      expect(defaultProps.onError).toHaveBeenCalledWith(
        expect.stringContaining('Failed to start processing test.txt')
      );
    });
  });

  it('displays job information correctly', () => {
    const jobsMap = new Map([['job-123', mockJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('test.txt')).toBeInTheDocument();
    expect(screen.getByText('PENDING')).toBeInTheDocument();
    expect(screen.getByText('AES-GCM')).toBeInTheDocument();
    expect(screen.getByText('1 KB')).toBeInTheDocument();
  });

  it('shows progress bar for processing jobs', () => {
    const processingJob = {
      ...mockJob,
      status: ProcessingStatus.PROCESSING,
      progress: {
        processed_bytes: 512,
        total_bytes: 1024,
        percentage: 50,
      },
    };

    const jobsMap = new Map([['job-123', processingJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('Progress')).toBeInTheDocument();
    expect(screen.getByText('50.0% (1KB / 1KB)')).toBeInTheDocument();

    // Check progress bar
    const progressBar = screen.getByRole('progressbar', { hidden: true });
    expect(progressBar).toHaveStyle('width: 50%');
  });

  it('shows download button for completed jobs', () => {
    const completedJob = {
      ...mockJob,
      status: ProcessingStatus.COMPLETED,
      progress: {
        processed_bytes: 1024,
        total_bytes: 1024,
        percentage: 100,
      },
    };

    const jobsMap = new Map([['job-123', completedJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
      completedJobs: ['job-123'],
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('📥 Download')).toBeInTheDocument();
  });

  it('handles file download', async () => {
    const user = userEvent.setup();
    mockFileService.downloadFile.mockResolvedValue(new Blob(['encrypted content']));

    const completedJob = {
      ...mockJob,
      status: ProcessingStatus.COMPLETED,
    };

    const jobsMap = new Map([['job-123', completedJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
      completedJobs: ['job-123'],
    };

    render(<ProcessingQueue {...props} />);

    const downloadButton = screen.getByText('📥 Download');

    await act(async () => {
      await user.click(downloadButton);
    });

    await waitFor(() => {
      expect(mockFileService.downloadFile).toHaveBeenCalledWith('job-123', 'test.txt');
    });
  });

  it('handles download errors', async () => {
    const user = userEvent.setup();
    mockFileService.downloadFile.mockRejectedValue(new Error('Download failed'));

    const completedJob = {
      ...mockJob,
      status: ProcessingStatus.COMPLETED,
    };

    const jobsMap = new Map([['job-123', completedJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
      completedJobs: ['job-123'],
    };

    render(<ProcessingQueue {...props} />);

    const downloadButton = screen.getByText('📥 Download');

    await act(async () => {
      await user.click(downloadButton);
    });

    await waitFor(() => {
      expect(defaultProps.onError).toHaveBeenCalledWith(
        'Failed to download test.txt: Download failed'
      );
    });
  });

  it('shows cancel button for processing jobs', () => {
    const processingJob = {
      ...mockJob,
      status: ProcessingStatus.PROCESSING,
    };

    const jobsMap = new Map([['job-123', processingJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('handles job cancellation', async () => {
    const user = userEvent.setup();
    mockFileService.cancelJob.mockResolvedValue();

    const processingJob = {
      ...mockJob,
      status: ProcessingStatus.PROCESSING,
    };

    const jobsMap = new Map([['job-123', processingJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
    };

    render(<ProcessingQueue {...props} />);

    const cancelButton = screen.getByText('Cancel');
    await user.click(cancelButton);

    expect(mockFileService.cancelJob).toHaveBeenCalledWith('job-123');
  });

  it('displays error message for failed jobs', () => {
    const failedJob = {
      ...mockJob,
      status: ProcessingStatus.FAILED,
      error_message: 'Encryption failed',
    };

    const jobsMap = new Map([['job-123', failedJob]]);
    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('Error: Encryption failed')).toBeInTheDocument();
  });

  it('shows batch download option when multiple jobs are completed', () => {
    const completedJob1 = { ...mockJob, job_id: 'job-1', status: ProcessingStatus.COMPLETED };
    const completedJob2 = { ...mockJob, job_id: 'job-2', status: ProcessingStatus.COMPLETED };

    const jobsMap = new Map([
      ['job-1', completedJob1],
      ['job-2', completedJob2],
    ]);

    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
      completedJobs: ['job-1', 'job-2'],
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('2 files ready for download')).toBeInTheDocument();
    expect(screen.getByText('📦 Download All')).toBeInTheDocument();
  });

  it('displays queue statistics', () => {
    const job1 = { ...mockJob, job_id: 'job-1', status: ProcessingStatus.COMPLETED };
    const job2 = { ...mockJob, job_id: 'job-2', status: ProcessingStatus.PROCESSING };

    const jobsMap = new Map([
      ['job-1', job1],
      ['job-2', job2],
    ]);

    const props = {
      ...defaultProps,
      processingJobs: jobsMap,
      completedJobs: ['job-1'],
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('Total Jobs:')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Completed:')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('shows processing state in start button', () => {
    const props = {
      ...defaultProps,
      isProcessing: true,
    };

    render(<ProcessingQueue {...props} />);

    expect(screen.getByText('Processing...')).toBeInTheDocument();
    expect(screen.getByText('⚙️')).toBeInTheDocument();
  });
});
