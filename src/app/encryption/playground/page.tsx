'use client';

import { Metadata } from 'next';
import { useState } from 'react';
import { EncryptionPlayground, FileEncryption } from '@/components/encryption';

// Note: metadata export removed since this is now a client component
// export const metadata: Metadata = {
//   title: 'Encryption Playground - CryptoGuard Pro',
//   description: 'Interactive encryption and decryption playground',
// };

type PlaygroundMode = 'text' | 'file';

export default function EncryptionPlaygroundPage() {
  const [mode, setMode] = useState<PlaygroundMode>('text');

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Encryption Playground</h1>
        <p className="text-muted-foreground">
          Interactive environment for testing encryption algorithms with text and files
        </p>
      </div>

      {/* Mode Selector */}
      <div className="mb-6">
        <div className="flex w-fit items-center gap-2 rounded-lg bg-muted p-1">
          <button
            onClick={() => setMode('text')}
            className={`
              rounded-md px-4 py-2 text-sm font-medium transition-all
              ${
                mode === 'text'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }
            `}
          >
            📝 Text Encryption
          </button>
          <button
            onClick={() => setMode('file')}
            className={`
              rounded-md px-4 py-2 text-sm font-medium transition-all
              ${
                mode === 'file'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }
            `}
          >
            📁 File Encryption
          </button>
        </div>
      </div>

      {/* Content */}
      {mode === 'text' ? <EncryptionPlayground /> : <FileEncryption />}
    </div>
  );
}
