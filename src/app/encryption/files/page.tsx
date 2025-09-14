'use client';

import { FileEncryption } from '@/components/encryption';

export default function FileEncryptionPage() {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">File Encryption</h1>
        <p className="text-muted-foreground">
          Encrypt and decrypt files with drag-and-drop support and batch processing
        </p>
      </div>

      <FileEncryption />
    </div>
  );
}
