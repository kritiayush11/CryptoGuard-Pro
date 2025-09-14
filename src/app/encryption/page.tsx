'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Lock, FileText, BarChart3, ArrowRight, Shield, Key } from 'lucide-react';

export default function EncryptionPage() {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Encryption Suite</h1>
        <p className="text-muted-foreground">
          Comprehensive encryption and decryption tools for text, files, and batch operations
        </p>
      </div>

      {/* Feature Cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Text Encryption Playground */}
        <Card className="group transition-all duration-200 hover:shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              Encryption Playground
            </CardTitle>
            <CardDescription>
              Interactive text encryption and decryption with multiple algorithms
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="mb-4 space-y-1 text-sm text-muted-foreground">
              <li>• AES, RSA, ECC encryption</li>
              <li>• Real-time encryption/decryption</li>
              <li>• Algorithm comparison</li>
              <li>• Educational visualizations</li>
            </ul>
            <Link href="/encryption/playground">
              <Button className="w-full group-hover:bg-primary/90">
                Open Playground
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* File Encryption */}
        <Card className="group transition-all duration-200 hover:shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              File Encryption
            </CardTitle>
            <CardDescription>Encrypt and decrypt files with drag-and-drop support</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="mb-4 space-y-1 text-sm text-muted-foreground">
              <li>• Drag & drop file upload</li>
              <li>• Multiple file formats</li>
              <li>• Progress tracking</li>
              <li>• Secure file handling</li>
            </ul>
            <Link href="/encryption/files">
              <Button className="w-full group-hover:bg-primary/90">
                Encrypt Files
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>

        {/* Batch Processing */}
        <Card className="group transition-all duration-200 hover:shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Batch Processing
            </CardTitle>
            <CardDescription>
              Process multiple files simultaneously with advanced queuing
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="mb-4 space-y-1 text-sm text-muted-foreground">
              <li>• Multiple file processing</li>
              <li>• Queue management</li>
              <li>• Bulk operations</li>
              <li>• Progress monitoring</li>
            </ul>
            <Link href="/encryption/batch">
              <Button className="w-full group-hover:bg-primary/90">
                Batch Process
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="mt-8">
        <h2 className="mb-4 text-xl font-semibold text-foreground">Quick Actions</h2>
        <div className="flex flex-wrap gap-4">
          <Link href="/keys/generate">
            <Button variant="outline" className="flex items-center gap-2">
              <Key className="h-4 w-4" />
              Generate Keys
            </Button>
          </Link>
          <Link href="/education/visualizations">
            <Button variant="outline" className="flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Learn Cryptography
            </Button>
          </Link>
        </div>
      </div>

      {/* Security Notice */}
      <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <Shield className="mt-0.5 h-5 w-5 text-amber-600 dark:text-amber-400" />
          <div>
            <h3 className="font-semibold text-amber-800 dark:text-amber-200">Security Notice</h3>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              This is a demonstration platform. For production use, ensure proper key management,
              secure key storage, and follow cryptographic best practices.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
