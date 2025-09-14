'use client';

import { useState } from 'react';
import { FileEncryption } from '@/components/encryption';

export default function BatchProcessingPage() {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Batch Processing</h1>
        <p className="text-muted-foreground">
          Process multiple files simultaneously with advanced batch encryption and decryption
        </p>
      </div>

      {/* Focus on batch processing features */}
      <div className="mb-6 rounded-lg border border-border bg-muted/50 p-4">
        <h2 className="mb-2 text-lg font-semibold text-foreground">Batch Processing Features</h2>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Process multiple files with the same algorithm and settings</li>
          <li>• Real-time progress tracking for each file</li>
          <li>• Automatic retry on failed operations</li>
          <li>• Bulk download of processed files</li>
          <li>• Queue management with priority settings</li>
        </ul>
      </div>

      <FileEncryption />
    </div>
  );
}
