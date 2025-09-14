'use client';

import { useState, useEffect } from 'react';
import { KeyCard } from '@/components/keys';
import { Button } from '@/components/ui/button';
import { Key, Trash2, Download, Upload } from 'lucide-react';

export default function KeyStoragePage() {
  const [keys, setKeys] = useState<any[]>([]);

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Key Storage</h1>
        <p className="text-muted-foreground">Securely store and manage your cryptographic keys</p>
      </div>

      {/* Storage Actions */}
      <div className="mb-6 flex flex-wrap gap-4">
        <Button variant="outline" className="flex items-center gap-2">
          <Upload className="h-4 w-4" />
          Import Keys
        </Button>
        <Button variant="outline" className="flex items-center gap-2">
          <Download className="h-4 w-4" />
          Export Keys
        </Button>
        <Button variant="outline" className="flex items-center gap-2">
          <Trash2 className="h-4 w-4" />
          Clear All
        </Button>
      </div>

      {/* Key Storage Info */}
      <div className="mb-6 rounded-lg border border-border bg-muted/50 p-4">
        <h2 className="mb-2 text-lg font-semibold text-foreground">Secure Key Storage</h2>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>• Keys are stored securely in browser local storage</li>
          <li>• Automatic encryption of stored keys</li>
          <li>• Export/import functionality for key backup</li>
          <li>• Key lifecycle management and expiration tracking</li>
        </ul>
      </div>

      {/* Keys List */}
      <div className="space-y-4">
        {keys.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-8 text-center">
            <Key className="mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="mb-2 text-lg font-semibold text-foreground">No Keys Stored</h3>
            <p className="text-muted-foreground">
              Generate or import keys to get started with secure key storage
            </p>
          </div>
        ) : (
          keys.map((key, index) => <KeyCard key={index} keyData={key} />)
        )}
      </div>
    </div>
  );
}
