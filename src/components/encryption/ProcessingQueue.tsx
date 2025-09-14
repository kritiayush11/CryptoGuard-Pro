'use client';

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  FileOperation,
  Algorithm,
  ProcessingStatus,
  FileProcessingJob,
  ProgressUpdate,
} from '@/lib/types/api';
import { fileService } from '@/lib/services/file.service';
import { VirtualScroll } from '@/components/ui/virtual-scroll';
import { ProgressiveLoader } from '@/components/ui/progressive-loader';

export interface ProcessingQueueProps {
  files: File[];
  processingJobs: Map<string, FileProcessingJob>;
  completedJobs: string[];
  selectedAlgorithm: Algorithm | null;
  keySize: number;
  password: string;
  usePassword: boolean;
  operation: FileOperation;
  isProcessing: boolean;
  onProcessingStateChange: (isProcessing: boolean) => void;
  onJobUpdate: (jobId: string, job: FileProcessingJob) => void;
  onJobComplete: (jobId: string) => void;
  onError: (error: string) => void;
}

export const ProcessingQueue: React.FC<ProcessingQueueProps> = ({
  files,
  processingJobs,
  completedJobs,
  selectedAlgorithm,
  keySize,
  password,
  usePassword,
  operation,
  isProcessing,
  onProcessingStateChange,
  onJobUpdate,
  onJobComplete,
  onError,
}) => {
  const [downloadingJobs, setDownloadingJobs] = useState<Set<string>>(new Set());
  const [containerHeight, setContainerHeight] = useState(400);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use virtual scrolling for large job lists
  const VIRTUAL_SCROLL_THRESHOLD = 20;
  const ITEM_HEIGHT = 140; // Approximate height of job item

  const jobsArray = useMemo(() => Array.from(processingJobs.values()), [processingJobs]);
  const useVirtualScrolling = jobsArray.length > VIRTUAL_SCROLL_THRESHOLD;

  // Measure container height for virtual scrolling
  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const availableHeight = window.innerHeight - rect.top - 200; // Leave margin for other UI
        setContainerHeight(Math.max(300, Math.min(600, availableHeight)));
      }
    };

    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const handleStartProcessing = useCallback(async () => {
    if (!selectedAlgorithm || files.length === 0) {
      onError('Please select an algorithm and add files to process');
      return;
    }

    if (usePassword && !password.trim()) {
      onError('Please enter a password for encryption');
      return;
    }

    onProcessingStateChange(true);

    try {
      const options = {
        operation,
        algorithm: selectedAlgorithm.id,
        keySize,
        ...(usePassword && { password }),
        outputFormat: 'binary',
      };

      // Start processing all files
      const uploadPromises = files.map(async (file) => {
        try {
          const response = await fileService.uploadFile(
            file,
            options,
            (progress: ProgressUpdate) => {
              // Update job progress
              const job = processingJobs.get(progress.job_id);
              if (job) {
                const updatedJob = {
                  ...job,
                  status: progress.status,
                  progress: progress.progress,
                };
                onJobUpdate(progress.job_id, updatedJob);

                // Check if job is complete
                if (progress.status === ProcessingStatus.COMPLETED) {
                  onJobComplete(progress.job_id);
                } else if (progress.status === ProcessingStatus.FAILED) {
                  onError(`Processing failed for ${file.name}`);
                }
              }
            }
          );

          // Create initial job entry
          const initialJob: FileProcessingJob = {
            job_id: response.job_id,
            operation,
            algorithm: selectedAlgorithm.id,
            status: ProcessingStatus.PENDING,
            progress: {
              processed_bytes: 0,
              total_bytes: file.size,
              percentage: 0,
            },
            file_info: {
              filename: file.name,
              size: file.size,
              mime_type: file.type,
            },
            created_at: new Date().toISOString(),
            metadata: {
              keySize,
              usePassword,
            },
          };

          onJobUpdate(response.job_id, initialJob);
          return response;
        } catch (error) {
          onError(
            `Failed to start processing ${file.name}: ${error instanceof Error ? error.message : 'Unknown error'}`
          );
          throw error;
        }
      });

      await Promise.allSettled(uploadPromises);
    } catch (error) {
      onError(
        `Batch processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      onProcessingStateChange(false);
    }
  }, [
    selectedAlgorithm,
    files,
    usePassword,
    password,
    operation,
    keySize,
    processingJobs,
    onProcessingStateChange,
    onJobUpdate,
    onJobComplete,
    onError,
  ]);

  const handleDownloadFile = useCallback(
    async (jobId: string, filename: string) => {
      setDownloadingJobs((prev) => new Set(prev).add(jobId));

      try {
        await fileService.downloadFile(jobId, filename);
      } catch (error) {
        onError(
          `Failed to download ${filename}: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      } finally {
        setDownloadingJobs((prev) => {
          const newSet = new Set(prev);
          newSet.delete(jobId);
          return newSet;
        });
      }
    },
    [onError]
  );

  const handleCancelJob = useCallback(
    async (jobId: string) => {
      try {
        await fileService.cancelJob(jobId);
        // Job will be removed from the map by the parent component
      } catch (error) {
        onError(
          `Failed to cancel job: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    },
    [onError]
  );

  const getStatusIcon = (status: ProcessingStatus): string => {
    switch (status) {
      case ProcessingStatus.PENDING:
        return '⏳';
      case ProcessingStatus.PROCESSING:
        return '⚙️';
      case ProcessingStatus.COMPLETED:
        return '✅';
      case ProcessingStatus.FAILED:
        return '❌';
      case ProcessingStatus.CANCELLED:
        return '🚫';
      default:
        return '❓';
    }
  };

  const getStatusColor = (status: ProcessingStatus): string => {
    switch (status) {
      case ProcessingStatus.PENDING:
        return 'text-yellow-600 dark:text-yellow-400';
      case ProcessingStatus.PROCESSING:
        return 'text-blue-600 dark:text-blue-400';
      case ProcessingStatus.COMPLETED:
        return 'text-green-600 dark:text-green-400';
      case ProcessingStatus.FAILED:
        return 'text-red-600 dark:text-red-400';
      case ProcessingStatus.CANCELLED:
        return 'text-gray-600 dark:text-gray-400';
      default:
        return 'text-muted-foreground';
    }
  };

  const formatProgress = (progress: {
    processed_bytes: number;
    total_bytes: number;
    percentage: number;
  }): string => {
    return `${progress.percentage.toFixed(1)}% (${Math.round(progress.processed_bytes / 1024)}KB / ${Math.round(progress.total_bytes / 1024)}KB)`;
  };

  const canStartProcessing =
    !isProcessing && files.length > 0 && selectedAlgorithm && (!usePassword || password.trim());

  return (
    <div className="crypto-card">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">Processing Queue</h3>
        <button
          onClick={handleStartProcessing}
          disabled={!canStartProcessing}
          className={`
            crypto-button-primary
            ${!canStartProcessing ? 'cursor-not-allowed opacity-50' : ''}
          `}
        >
          {isProcessing ? (
            <>
              <span className="animate-spin">⚙️</span>
              Processing...
            </>
          ) : (
            <>🚀 Start Processing</>
          )}
        </button>
      </div>

      {/* Queue Status */}
      {jobsArray.length > 0 && (
        <div className="mb-4 rounded-lg bg-muted/50 p-3">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Jobs:</span>
              <span className="font-medium text-foreground">{jobsArray.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Completed:</span>
              <span className="font-medium text-green-600">{completedJobs.length}</span>
            </div>
          </div>
        </div>
      )}

      {/* Job List */}
      <div ref={containerRef}>
        {jobsArray.length === 0 ? (
          <ProgressiveLoader delay={200}>
            <div className="py-8 text-center text-muted-foreground">
              <div className="mb-2 text-4xl">📋</div>
              <p>No processing jobs</p>
              <p className="text-sm">Add files and click &ldquo;Start Processing&rdquo; to begin</p>
            </div>
          </ProgressiveLoader>
        ) : useVirtualScrolling ? (
          <VirtualScroll
            items={jobsArray}
            itemHeight={ITEM_HEIGHT}
            containerHeight={containerHeight}
            renderItem={(job, index) => (
              <div className="px-2 py-1">
                <ProgressiveLoader
                  delay={index * 30}
                  fallback={
                    <div className="animate-pulse">
                      <div className="h-32 rounded-lg bg-gray-200 dark:bg-gray-700"></div>
                    </div>
                  }
                >
                  <JobItem
                    job={job}
                    downloadingJobs={downloadingJobs}
                    onDownload={handleDownloadFile}
                    onCancel={handleCancelJob}
                    getStatusIcon={getStatusIcon}
                    getStatusColor={getStatusColor}
                    formatProgress={formatProgress}
                  />
                </ProgressiveLoader>
              </div>
            )}
            getItemKey={(job) => job.job_id}
            className="rounded-lg border"
          />
        ) : (
          <div className="max-h-96 space-y-3 overflow-y-auto">
            {jobsArray.map((job, index) => (
              <ProgressiveLoader
                key={job.job_id}
                delay={index * 50}
                fallback={
                  <div className="animate-pulse">
                    <div className="h-32 rounded-lg bg-gray-200 dark:bg-gray-700"></div>
                  </div>
                }
              >
                <JobItem
                  job={job}
                  downloadingJobs={downloadingJobs}
                  onDownload={handleDownloadFile}
                  onCancel={handleCancelJob}
                  getStatusIcon={getStatusIcon}
                  getStatusColor={getStatusColor}
                  formatProgress={formatProgress}
                />
              </ProgressiveLoader>
            ))}
          </div>
        )}
      </div>

      {/* Batch actions */}
      {completedJobs.length > 0 && (
        <div className="mt-4 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              {completedJobs.length} files ready for download
            </span>
            <button
              onClick={() => {
                completedJobs.forEach((jobId) => {
                  const job = processingJobs.get(jobId);
                  if (job) {
                    handleDownloadFile(jobId, job.file_info.filename);
                  }
                });
              }}
              className="crypto-button-secondary text-sm"
            >
              📦 Download All
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Separate JobItem component for better performance with virtual scrolling
interface JobItemProps {
  job: FileProcessingJob;
  downloadingJobs: Set<string>;
  onDownload: (jobId: string, filename: string) => void;
  onCancel: (jobId: string) => void;
  getStatusIcon: (status: ProcessingStatus) => string;
  getStatusColor: (status: ProcessingStatus) => string;
  formatProgress: (progress: {
    processed_bytes: number;
    total_bytes: number;
    percentage: number;
  }) => string;
}

const JobItem = React.memo<JobItemProps>(
  ({
    job,
    downloadingJobs,
    onDownload,
    onCancel,
    getStatusIcon,
    getStatusColor,
    formatProgress,
  }) => (
    <div className="rounded-lg border border-border bg-background p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">{getStatusIcon(job.status)}</span>
          <span className="truncate font-medium text-foreground">{job.file_info.filename}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-sm font-medium ${getStatusColor(job.status)}`}>
            {job.status.toUpperCase()}
          </span>
          {job.status === ProcessingStatus.PROCESSING && (
            <button
              onClick={() => onCancel(job.job_id)}
              className="text-xs text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-200"
              title="Cancel job"
            >
              Cancel
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {job.status === ProcessingStatus.PROCESSING && (
        <div className="mb-2">
          <div className="mb-1 flex justify-between text-xs text-muted-foreground">
            <span>Progress</span>
            <span>{formatProgress(job.progress)}</span>
          </div>
          <div
            className="h-2 w-full rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={job.progress.percentage}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-2 rounded-full bg-primary transition-all duration-300"
              style={{ width: `${job.progress.percentage}%` }}
            />
          </div>
        </div>
      )}

      {/* Job details */}
      <div className="space-y-1 text-xs text-muted-foreground">
        <div className="flex justify-between">
          <span>Algorithm:</span>
          <span>{job.algorithm}</span>
        </div>
        <div className="flex justify-between">
          <span>File Size:</span>
          <span>{Math.round(job.file_info.size / 1024)} KB</span>
        </div>
        {job.created_at && (
          <div className="flex justify-between">
            <span>Created:</span>
            <span>{new Date(job.created_at).toLocaleTimeString()}</span>
          </div>
        )}
      </div>

      {/* Error message */}
      {job.status === ProcessingStatus.FAILED && job.error_message && (
        <div className="mt-2 rounded border border-red-300 bg-red-100 p-2 text-xs text-red-800 dark:border-red-700 dark:bg-red-900/20 dark:text-red-200">
          Error: {job.error_message}
        </div>
      )}

      {/* Download button */}
      {job.status === ProcessingStatus.COMPLETED && (
        <div className="mt-3 flex justify-end">
          <button
            onClick={() => onDownload(job.job_id, job.file_info.filename)}
            disabled={downloadingJobs.has(job.job_id)}
            className="crypto-button-secondary text-sm"
          >
            {downloadingJobs.has(job.job_id) ? (
              <>
                <span className="animate-spin">⬇️</span>
                Downloading...
              </>
            ) : (
              <>📥 Download</>
            )}
          </button>
        </div>
      )}
    </div>
  )
);
