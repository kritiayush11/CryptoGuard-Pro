'use client';

import { useState } from 'react';
import { KeyGenerationForm } from '@/components/keys';
import { StoredKey } from '@/lib/services/key.service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Key, Download, Copy } from 'lucide-react';

export default function KeyGeneratorPage() {
  const [generatedKey, setGeneratedKey] = useState<StoredKey | null>(null);
  const [showForm, setShowForm] = useState(true);

  const handleKeyGenerated = (key: StoredKey) => {
    setGeneratedKey(key);
    setShowForm(false);
  };

  const handleGenerateAnother = () => {
    setGeneratedKey(null);
    setShowForm(true);
  };

  const handleCopyKey = async (keyData: string, label: string) => {
    try {
      await navigator.clipboard.writeText(keyData);
      // You could add a toast notification here
      console.log(`${label} copied to clipboard`);
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Key Generator</h1>
        <p className="text-muted-foreground">
          Generate secure cryptographic keys for various algorithms
        </p>
      </div>

      {showForm ? (
        <KeyGenerationForm onKeyGenerated={handleKeyGenerated} onCancel={() => {}} />
      ) : generatedKey ? (
        <div className="space-y-6">
          {/* Success Message */}
          <Card className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-green-800 dark:text-green-200">
                <Key className="h-5 w-5" />
                Key Generated Successfully
              </CardTitle>
              <CardDescription className="text-green-700 dark:text-green-300">
                Your cryptographic key has been generated and stored securely.
              </CardDescription>
            </CardHeader>
          </Card>

          {/* Key Details */}
          <Card>
            <CardHeader>
              <CardTitle>Key Details</CardTitle>
              <CardDescription>Generated key information and export options</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-foreground">{generatedKey.name}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Algorithm</label>
                  <p className="text-foreground">{generatedKey.algorithm}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Key Size</label>
                  <p className="text-foreground">{generatedKey.keySize} bits</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Created</label>
                  <p className="text-foreground">
                    {new Date(generatedKey.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Key Export Options */}
              <div className="space-y-4 border-t pt-4">
                <h3 className="text-lg font-semibold">Export Options</h3>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleCopyKey(generatedKey.publicKey || '', 'Public Key')}
                    className="flex items-center gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy Public Key
                  </Button>
                  {generatedKey.privateKey && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyKey(generatedKey.privateKey || '', 'Private Key')}
                      className="flex items-center gap-2"
                    >
                      <Copy className="h-4 w-4" />
                      Copy Private Key
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    Download Key File
                  </Button>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-4 border-t pt-4">
                <Button onClick={handleGenerateAnother}>Generate Another Key</Button>
                <Button variant="outline" onClick={() => (window.location.href = '/keys')}>
                  View All Keys
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
