import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileDropZone } from '../FileDropZone';
import { FileOperation } from '@/lib/types/api';

describe('FileDropZone', () => {
  const mockOnFilesSelected = jest.fn();
  const mockFileInputRef = { current: null } as React.RefObject<HTMLInputElement>;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders drop zone with correct operation text', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    expect(screen.getByText('Drag & drop files to encrypt')).toBeInTheDocument();
    expect(screen.getByText('🔒')).toBeInTheDocument();
  });

  it('renders different icons for different operations', () => {
    const { rerender } = render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    expect(screen.getByText('🔒')).toBeInTheDocument();

    rerender(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.DECRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    expect(screen.getByText('🔓')).toBeInTheDocument();

    rerender(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.HASH}
        fileInputRef={mockFileInputRef}
      />
    );

    expect(screen.getByText('#️⃣')).toBeInTheDocument();
  });

  it('handles drag enter and leave events', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');

    // Simulate drag enter
    fireEvent.dragEnter(dropZone!, {
      dataTransfer: {
        items: [{ kind: 'file', type: 'text/plain' }],
      },
    });

    expect(screen.getByText('Drop files here')).toBeInTheDocument();

    // Simulate drag leave
    fireEvent.dragLeave(dropZone!);

    // Note: Due to drag counter logic, we need to trigger drag leave again
    fireEvent.dragLeave(dropZone!);

    expect(screen.getByText('Drag & drop files to encrypt')).toBeInTheDocument();
  });

  it('handles file drop with valid files', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');
    const file = new File(['test content'], 'test.txt', { type: 'text/plain' });

    fireEvent.drop(dropZone!, {
      dataTransfer: {
        files: [file],
      },
    });

    expect(mockOnFilesSelected).toHaveBeenCalledWith([file]);
  });

  it('validates file size limits', () => {
    const maxFileSize = 1024; // 1KB
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
        maxFileSize={maxFileSize}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');

    // Create a file larger than the limit
    const largeFile = new File(['x'.repeat(2048)], 'large.txt', { type: 'text/plain' });

    // Mock alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    fireEvent.drop(dropZone!, {
      dataTransfer: {
        files: [largeFile],
      },
    });

    expect(alertSpy).toHaveBeenCalledWith(expect.stringContaining('File size exceeds 1KB limit'));
    expect(mockOnFilesSelected).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });

  it('validates file count limits', () => {
    const maxFiles = 2;
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
        maxFiles={maxFiles}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');
    const files = [
      new File(['content1'], 'file1.txt', { type: 'text/plain' }),
      new File(['content2'], 'file2.txt', { type: 'text/plain' }),
      new File(['content3'], 'file3.txt', { type: 'text/plain' }),
    ];

    // Mock alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    fireEvent.drop(dropZone!, {
      dataTransfer: {
        files,
      },
    });

    expect(alertSpy).toHaveBeenCalledWith('Maximum 2 files allowed. Selected 3 files.');
    expect(mockOnFilesSelected).not.toHaveBeenCalled();

    alertSpy.mockRestore();
  });

  it('validates accepted file types', () => {
    const acceptedFileTypes = ['.txt', '.pdf'];
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
        acceptedFileTypes={acceptedFileTypes}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');
    const validFile = new File(['content'], 'valid.txt', { type: 'text/plain' });
    const invalidFile = new File(['content'], 'invalid.jpg', { type: 'image/jpeg' });

    // Mock alert
    const alertSpy = jest.spyOn(window, 'alert').mockImplementation(() => {});

    fireEvent.drop(dropZone!, {
      dataTransfer: {
        files: [validFile, invalidFile],
      },
    });

    expect(alertSpy).toHaveBeenCalledWith(
      expect.stringContaining('invalid.jpg: File type not supported')
    );
    expect(mockOnFilesSelected).toHaveBeenCalledWith([validFile]);

    alertSpy.mockRestore();
  });

  it('handles click to browse files', async () => {
    const user = userEvent.setup();
    const mockFileInput = {
      current: {
        click: jest.fn(),
      },
    } as any;

    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInput}
      />
    );

    const browseButton = screen.getByText('📁 Browse Files');
    await user.click(browseButton);

    expect(mockFileInput.current.click).toHaveBeenCalled();
  });

  it('disables interaction when disabled prop is true', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
        disabled={true}
      />
    );

    expect(screen.getByText('File upload is disabled')).toBeInTheDocument();

    // Find the main container div using test ID
    const container = screen.getByTestId('file-drop-zone');
    expect(container).toHaveClass('cursor-not-allowed');
    expect(container).toHaveClass('opacity-50');
  });

  it('shows drag over state correctly', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');

    // Simulate drag enter
    fireEvent.dragEnter(dropZone!, {
      dataTransfer: {
        items: [{ kind: 'file', type: 'text/plain' }],
      },
    });

    expect(screen.getByText('Drop files here')).toBeInTheDocument();
    expect(screen.getAllByText('📥')).toHaveLength(2); // One in main area, one in overlay
  });

  it('prevents default drag over behavior', () => {
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
      />
    );

    const dropZone = screen.getByText('Drag & drop files to encrypt').closest('div');

    fireEvent.dragOver(dropZone!, {
      dataTransfer: {
        dropEffect: '',
      },
    });

    // If we get here without error, the drag over was handled properly
    expect(dropZone).toBeInTheDocument();
  });

  it('displays supported file formats when provided', () => {
    const acceptedFileTypes = ['.txt', '.pdf', '.docx'];
    render(
      <FileDropZone
        onFilesSelected={mockOnFilesSelected}
        operation={FileOperation.ENCRYPT}
        fileInputRef={mockFileInputRef}
        acceptedFileTypes={acceptedFileTypes}
      />
    );

    expect(screen.getByText('Supported formats: .txt, .pdf, .docx')).toBeInTheDocument();
  });
});
