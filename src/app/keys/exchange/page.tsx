'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Network, Key, ArrowRightLeft, Shield } from 'lucide-react';

export default function KeyExchangePage() {
  const [exchangeType, setExchangeType] = useState<'diffie-hellman' | 'ecdh' | 'rsa'>(
    'diffie-hellman'
  );

  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Key Exchange</h1>
        <p className="text-muted-foreground">
          Secure key exchange protocols for establishing shared secrets
        </p>
      </div>

      {/* Exchange Type Selector */}
      <div className="mb-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Select Exchange Protocol</h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card
            className={`cursor-pointer transition-all ${
              exchangeType === 'diffie-hellman' ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => setExchangeType('diffie-hellman')}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5" />
                Diffie-Hellman
              </CardTitle>
              <CardDescription>
                Classic key exchange protocol using discrete logarithms
              </CardDescription>
            </CardHeader>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${
              exchangeType === 'ecdh' ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => setExchangeType('ecdh')}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Network className="h-5 w-5" />
                ECDH
              </CardTitle>
              <CardDescription>
                Elliptic Curve Diffie-Hellman for efficient key exchange
              </CardDescription>
            </CardHeader>
          </Card>

          <Card
            className={`cursor-pointer transition-all ${
              exchangeType === 'rsa' ? 'ring-2 ring-primary' : ''
            }`}
            onClick={() => setExchangeType('rsa')}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                RSA Exchange
              </CardTitle>
              <CardDescription>RSA-based key exchange with public key encryption</CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>

      {/* Key Exchange Interface */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            {exchangeType.toUpperCase()} Key Exchange
          </CardTitle>
          <CardDescription>Simulate secure key exchange between two parties</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/50 p-4">
              <h3 className="mb-2 text-lg font-semibold text-foreground">How it works:</h3>
              <ul className="space-y-1 text-sm text-muted-foreground">
                <li>• Both parties generate their private keys</li>
                <li>• Public parameters are shared openly</li>
                <li>• Each party computes the shared secret independently</li>
                <li>• The shared secret can be used for symmetric encryption</li>
              </ul>
            </div>

            <div className="flex justify-center">
              <Button className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4" />
                Start Key Exchange Demo
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
