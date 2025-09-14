'use client';

import { useState, useEffect } from 'react';
import { Metadata } from 'next';
import { KeyDashboard } from '@/components/keys/KeyDashboard';
import { keyService, StoredKey } from '@/lib/services/key.service';

export default function KeysPage() {
  const [keys, setKeys] = useState<StoredKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadKeys();
  }, []);

  const loadKeys = async () => {
    try {
      setLoading(true);
      setError(null);
      const keyList = await keyService.listKeys();
      setKeys(keyList);
    } catch (err) {
      console.error('Failed to load keys:', err);
      setError('Failed to load keys. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDeleted = (keyId: string) => {
    setKeys((prev) => prev.filter((key) => key.id !== keyId));
  };

  const handleKeyGenerated = (newKey: StoredKey) => {
    setKeys((prev) => [newKey, ...prev]);
  };

  const handleKeyImported = (importedKey: StoredKey) => {
    setKeys((prev) => [importedKey, ...prev]);
  };

  const handleKeyUpdated = (updatedKey: StoredKey) => {
    setKeys((prev) => prev.map((key) => (key.id === updatedKey.id ? updatedKey : key)));
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Key Management</h1>
          <p className="text-muted-foreground">Manage your cryptographic keys securely</p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Key Management</h1>
          <p className="text-muted-foreground">Manage your cryptographic keys securely</p>
        </div>
        <div className="crypto-card">
          <div className="py-8 text-center">
            <div className="mb-2 text-destructive">⚠️ Error</div>
            <p className="mb-4 text-muted-foreground">{error}</p>
            <button onClick={loadKeys} className="crypto-button-primary">
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Key Management</h1>
        <p className="text-muted-foreground">
          Generate, import, export, and manage your cryptographic keys securely
        </p>
      </div>

      <KeyDashboard
        keys={keys}
        onKeyDeleted={handleKeyDeleted}
        onKeyGenerated={handleKeyGenerated}
        onKeyImported={handleKeyImported}
        onKeyUpdated={handleKeyUpdated}
        onRefresh={loadKeys}
      />
    </div>
  );
}
