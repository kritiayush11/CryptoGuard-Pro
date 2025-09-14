'use client';

import React, { useState, useCallback, useRef } from 'react';
import { FileOperation } from '@/lib/types/api';

export interface FileDropZoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  operation: FileOperation;
  fileInputRef: React.RefObject<HTMLInputElement>;
  maxFiles?: number;
  maxFileSize?: number; // in bytes
  acceptedFileTypes?: string[];
}

export const FileDropZone: React.FC<FileDropZoneProps> = ({
  onFilesSelected,
  disabled = false,
  operation,
  fileInputRef,
  maxFiles = 10,
  maxFileSize = 100 * 1024 * 1024, // 100MB
  acceptedFileTypes = [],
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const [dragCounter, setDragCounter] = useState(0);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (disabled) return;

      setDragCounter((prev) => prev + 1);

      if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
        setIsDragOver(true);
      }
    },
    [disabled]
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (disabled) return;

      setDragCounter((prev) => {
        const newCounter = prev - 1;
        if (newCounter === 0) {
          setIsDragOver(false);
        }
        return newCounter;
      });
    },
    [disabled]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (disabled) return;

      // Set the dropEffect to show the appropriate cursor
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    },
    [disabled]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (disabled) return;

      setIsDragOver(false);
      setDragCounter(0);

      const files = Array.from(e.dataTransfer.files);

      if (files.length === 0) return;

      // Validate file count
      if (files.length > maxFiles) {
        alert(`Maximum ${maxFiles} files allowed. Selected ${files.length} files.`);
        return;
      }

      // Validate file sizes and types
      const validFiles: File[] = [];
      const errors: string[] = [];

      files.forEach((file) => {
        // Check file size
        if (file.size > maxFileSize) {
          const maxSizeMB = maxFileSize / (1024 * 1024);
          const sizeLabel =
            maxSizeMB >= 1 ? `${Math.round(maxSizeMB)}MB` : `${Math.round(maxFileSize / 1024)}KB`;
          errors.push(`${file.name}: File size exceeds ${sizeLabel} limit`);
          return;
        }

        // Check file type if specified
        if (acceptedFileTypes.length > 0) {
          const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
          const mimeType = file.type.toLowerCase();

          const isAccepted = acceptedFileTypes.some((type) => {
            if (type.startsWith('.')) {
              return fileExtension === type.toLowerCase();
            } else if (type.includes('/')) {
              return (
                mimeType === type.toLowerCase() ||
                mimeType.startsWith(type.toLowerCase().replace('*', ''))
              );
            }
            return false;
          });

          if (!isAccepted) {
            errors.push(`${file.name}: File type not supported`);
            return;
          }
        }

        validFiles.push(file);
      });

      if (errors.length > 0) {
        alert(`File validation errors:\n${errors.join('\n')}`);
      }

      if (validFiles.length > 0) {
        onFilesSelected(validFiles);
      }
    },
    [disabled, maxFiles, maxFileSize, acceptedFileTypes, onFilesSelected]
  );

  const handleClick = useCallback(() => {
    if (disabled) return;
    fileInputRef.current?.click();
  }, [disabled, fileInputRef]);

  const getOperationIcon = () => {
    switch (operation) {
      case FileOperation.ENCRYPT:
        return '🔒';
      case FileOperation.DECRYPT:
        return '🔓';
      case FileOperation.HASH:
        return '#️⃣';
      default:
        return '📁';
    }
  };

  const getOperationText = () => {
    switch (operation) {
      case FileOperation.ENCRYPT:
        return 'encrypt';
      case FileOperation.DECRYPT:
        return 'decrypt';
      case FileOperation.HASH:
        return 'hash';
      default:
        return 'process';
    }
  };

  return (
    <div
      ref={dropZoneRef}
      data-testid="file-drop-zone"
      className={`
        relative rounded-lg border-2 border-dashed p-8 text-center transition-all duration-200
        ${
          disabled
            ? 'cursor-not-allowed border-muted bg-muted/20 opacity-50'
            : isDragOver
              ? 'scale-105 border-primary bg-primary/10'
              : 'cursor-pointer border-muted-foreground/25 bg-muted/10 hover:border-primary/50 hover:bg-primary/5'
        }
      `}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      {/* Visual feedback overlay */}
      {isDragOver && !disabled && (
        <div className="absolute inset-0 animate-pulse rounded-lg border-2 border-dashed border-primary bg-primary/20" />
      )}

      <div className="relative z-10 space-y-4">
        {/* Icon */}
        <div className="flex justify-center">
          <div
            className={`
            text-6xl transition-transform duration-200
            ${isDragOver && !disabled ? 'scale-110' : ''}
          `}
          >
            {isDragOver && !disabled ? '📥' : getOperationIcon()}
          </div>
        </div>

        {/* Main text */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">
            {isDragOver && !disabled
              ? 'Drop files here'
              : `Drag & drop files to ${getOperationText()}`}
          </h3>
          <p className="text-sm text-muted-foreground">
            {disabled
              ? 'File upload is disabled'
              : `Or click to browse files (max ${maxFiles} files, ${Math.round(maxFileSize / (1024 * 1024))}MB each)`}
          </p>
        </div>

        {/* Supported formats */}
        {acceptedFileTypes.length > 0 && (
          <div className="text-xs text-muted-foreground">
            <p>Supported formats: {acceptedFileTypes.join(', ')}</p>
          </div>
        )}

        {/* Upload button */}
        {!disabled && (
          <button
            type="button"
            className="crypto-button-primary mx-auto"
            onClick={(e) => {
              e.stopPropagation();
              handleClick();
            }}
          >
            📁 Browse Files
          </button>
        )}
      </div>

      {/* Drag overlay instructions */}
      {isDragOver && !disabled && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-primary/10">
          <div className="text-center">
            <div className="mb-2 text-4xl">📥</div>
            <p className="text-lg font-semibold text-primary">Release to upload files</p>
          </div>
        </div>
      )}
    </div>
  );
};
