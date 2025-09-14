'use client';

import React from 'react';
import { FileOperation, Algorithm } from '@/lib/types/api';
import { fileService } from '@/lib/services/file.service';

export interface FileListProps {
  files: File[];
  onFileRemove: (index: number) => void;
  onClearAll: () => void;
  disabled?: boolean;
  operation: FileOperation;
  algorithm: Algorithm | null;
}

export const FileList: React.FC<FileListProps> = ({
  files,
  onFileRemove,
  onClearAll,
  disabled = false,
  operation,
  algorithm,
}) => {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';

    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const getFileIcon = (file: File): string => {
    const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
    const mimeType = file.type.toLowerCase();

    // Image files
    if (mimeType.startsWith('image/')) return '🖼️';

    // Document files
    if (mimeType.includes('pdf')) return '📄';
    if (mimeType.includes('word') || extension === '.doc' || extension === '.docx') return '📝';
    if (mimeType.includes('excel') || extension === '.xls' || extension === '.xlsx') return '📊';
    if (mimeType.includes('powerpoint') || extension === '.ppt' || extension === '.pptx')
      return '📈';

    // Text files
    if (mimeType.startsWith('text/') || extension === '.txt') return '📄';

    // Archive files
    if (['.zip', '.rar', '.7z', '.tar', '.gz'].includes(extension)) return '🗜️';

    // Video files
    if (mimeType.startsWith('video/')) return '🎥';

    // Audio files
    if (mimeType.startsWith('audio/')) return '🎵';

    // Code files
    if (
      ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.cpp', '.c', '.html', '.css'].includes(
        extension
      )
    )
      return '💻';

    return '📁';
  };

  const getEstimatedTime = (file: File): string => {
    if (!algorithm) return 'Unknown';

    const timeInSeconds = fileService.estimateProcessingTime(file, operation, algorithm.id);

    if (timeInSeconds < 60) {
      return `~${timeInSeconds}s`;
    } else if (timeInSeconds < 3600) {
      return `~${Math.ceil(timeInSeconds / 60)}m`;
    } else {
      return `~${Math.ceil(timeInSeconds / 3600)}h`;
    }
  };

  const getTotalSize = (): string => {
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    return formatFileSize(totalBytes);
  };

  const getTotalEstimatedTime = (): string => {
    if (!algorithm) return 'Unknown';

    const totalSeconds = files.reduce((sum, file) => {
      return sum + fileService.estimateProcessingTime(file, operation, algorithm.id);
    }, 0);

    if (totalSeconds < 60) {
      return `~${Math.ceil(totalSeconds)}s`;
    } else if (totalSeconds < 3600) {
      return `~${Math.ceil(totalSeconds / 60)}m`;
    } else {
      return `~${Math.ceil(totalSeconds / 3600)}h`;
    }
  };

  return (
    <div className="crypto-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Selected Files ({files.length})</h3>
        <button
          onClick={onClearAll}
          disabled={disabled}
          className="crypto-button-secondary text-sm"
        >
          Clear All
        </button>
      </div>

      {/* Summary */}
      <div className="mb-4 rounded-lg bg-muted/50 p-3">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Size:</span>
            <span className="font-medium text-foreground">{getTotalSize()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Est. Time:</span>
            <span className="font-medium text-foreground">{getTotalEstimatedTime()}</span>
          </div>
        </div>
      </div>

      {/* File list */}
      <div className="max-h-64 space-y-2 overflow-y-auto">
        {files.map((file, index) => (
          <div
            key={`${file.name}-${file.size}-${index}`}
            className="flex items-center gap-3 rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted/50"
          >
            {/* File icon */}
            <div className="flex-shrink-0 text-2xl">{getFileIcon(file)}</div>

            {/* File info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between">
                <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                <button
                  onClick={() => onFileRemove(index)}
                  disabled={disabled}
                  className="p-1 text-muted-foreground transition-colors hover:text-destructive"
                  title="Remove file"
                >
                  ×
                </button>
              </div>

              <div className="mt-1 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{formatFileSize(file.size)}</span>
                <span className="text-xs text-muted-foreground">{getEstimatedTime(file)}</span>
              </div>

              {/* File type info */}
              {file.type && <p className="mt-1 text-xs text-muted-foreground">{file.type}</p>}
            </div>
          </div>
        ))}
      </div>

      {/* Empty state */}
      {files.length === 0 && (
        <div className="py-8 text-center text-muted-foreground">
          <div className="mb-2 text-4xl">📁</div>
          <p>No files selected</p>
          <p className="text-sm">Drag and drop files or click browse to get started</p>
        </div>
      )}
    </div>
  );
};
