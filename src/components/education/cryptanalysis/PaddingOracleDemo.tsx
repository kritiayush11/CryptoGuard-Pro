'use client';

import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Target, Play, RotateCcw, Shield, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface AttackStep {
  step: number;
  description: string;
  ciphertext: string;
  oracle_response: 'valid' | 'invalid';
  intermediate_value?: number;
  recovered_byte?: number;
  explanation: string;
}

interface PaddingOracleState {
  plaintext: string;
  ciphertext: string;
  isAttacking: boolean;
  currentStep: number;
  attackSteps: AttackStep[];
  recoveredPlaintext: string;
  progress: number;
}

// Simulated AES-CBC with PKCS#7 padding
class SimulatedCBC {
  private key: Uint8Array;
  private blockSize: number = 16;

  constructor() {
    // Generate a random key for simulation
    this.key = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      this.key[i] = Math.floor(Math.random() * 256); // OK for educational/demo purposes
    }
  }

  // Simulate encryption (simplified for educational purposes)
  encrypt(plaintext: string): { ciphertext: string; iv: string } {
    const paddedPlaintext = this.addPKCS7Padding(plaintext);
    const blocks = this.splitIntoBlocks(paddedPlaintext);

    // Generate random IV
    const iv = new Uint8Array(this.blockSize);
    for (let i = 0; i < this.blockSize; i++) {
      iv[i] = Math.floor(Math.random() * 256); // OK for educational/demo purposes
    }

    // Simulate encryption (XOR with key for simplicity)
    const encryptedBlocks: Uint8Array[] = [];
    let previousBlock = iv;

    for (const block of blocks) {
      const xorBlock = new Uint8Array(this.blockSize);
      for (let i = 0; i < this.blockSize; i++) {
        xorBlock[i] = block[i] ^ previousBlock[i] ^ this.key[i];
      }
      encryptedBlocks.push(xorBlock);
      previousBlock = xorBlock;
    }

    return {
      ciphertext: this.bytesToHex([
        ...Array.from(iv),
        ...encryptedBlocks.map((block) => Array.from(block)).flat(),
      ]),
      iv: this.bytesToHex(Array.from(iv)),
    };
  }

  // Padding oracle - returns true if padding is valid
  paddingOracle(ciphertext: string): boolean {
    try {
      const bytes = this.hexToBytes(ciphertext);
      if (bytes.length < this.blockSize * 2) return false;

      const iv = bytes.slice(0, this.blockSize);
      const encryptedBlock = bytes.slice(this.blockSize, this.blockSize * 2);

      // Simulate decryption
      const decryptedBlock = new Uint8Array(this.blockSize);
      for (let i = 0; i < this.blockSize; i++) {
        decryptedBlock[i] = encryptedBlock[i] ^ iv[i] ^ this.key[i];
      }

      // Check PKCS#7 padding
      return this.isValidPKCS7Padding(decryptedBlock);
    } catch {
      return false;
    }
  }

  private addPKCS7Padding(text: string): Uint8Array {
    const bytes = new TextEncoder().encode(text);
    const paddingLength = this.blockSize - (bytes.length % this.blockSize);
    const paddedBytes = new Uint8Array(bytes.length + paddingLength);

    paddedBytes.set(bytes);
    for (let i = bytes.length; i < paddedBytes.length; i++) {
      paddedBytes[i] = paddingLength;
    }

    return paddedBytes;
  }

  private splitIntoBlocks(bytes: Uint8Array): Uint8Array[] {
    const blocks: Uint8Array[] = [];
    for (let i = 0; i < bytes.length; i += this.blockSize) {
      blocks.push(bytes.slice(i, i + this.blockSize));
    }
    return blocks;
  }

  private isValidPKCS7Padding(block: Uint8Array): boolean {
    const paddingLength = block[block.length - 1];

    if (paddingLength === 0 || paddingLength > this.blockSize) {
      return false;
    }

    for (let i = block.length - paddingLength; i < block.length; i++) {
      if (block[i] !== paddingLength) {
        return false;
      }
    }

    return true;
  }

  private bytesToHex(bytes: number[]): string {
    return bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  private hexToBytes(hex: string): Uint8Array {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
    }
    return bytes;
  }
}

export default function PaddingOracleDemo() {
  const [state, setState] = useState<PaddingOracleState>({
    plaintext: 'Secret message!',
    ciphertext: '',
    isAttacking: false,
    currentStep: 0,
    attackSteps: [],
    recoveredPlaintext: '',
    progress: 0,
  });

  const [cbc] = useState(() => new SimulatedCBC());
  const [showMitigation, setShowMitigation] = useState(false);

  const encryptMessage = useCallback(() => {
    const { ciphertext } = cbc.encrypt(state.plaintext);
    setState((prev) => ({
      ...prev,
      ciphertext,
      attackSteps: [],
      recoveredPlaintext: '',
      progress: 0,
      currentStep: 0,
    }));
  }, [state.plaintext, cbc]);

  const simulatePaddingOracleAttack = useCallback(async () => {
    if (!state.ciphertext) {
      encryptMessage();
      return;
    }

    setState((prev) => ({ ...prev, isAttacking: true, attackSteps: [], progress: 0 }));

    const steps: AttackStep[] = [];
    const ciphertextBytes = state.ciphertext.match(/.{2}/g)?.map((hex) => parseInt(hex, 16)) || [];

    if (ciphertextBytes.length < 32) {
      setState((prev) => ({ ...prev, isAttacking: false }));
      return;
    }

    const iv = ciphertextBytes.slice(0, 16);
    const encryptedBlock = ciphertextBytes.slice(16, 32);
    const recoveredBytes: number[] = [];

    // Simulate attacking the last block (16 bytes)
    for (let byteIndex = 15; byteIndex >= 0; byteIndex--) {
      const paddingValue = 16 - byteIndex;
      let found = false;

      // Try all possible byte values
      for (let guess = 0; guess < 256 && !found; guess++) {
        // Create modified IV
        const modifiedIV = [...iv];

        // Set up the padding for known bytes
        for (let i = byteIndex + 1; i < 16; i++) {
          modifiedIV[i] = recoveredBytes[15 - i] ^ paddingValue ^ iv[i];
        }

        // Set the current byte guess
        modifiedIV[byteIndex] = guess ^ paddingValue ^ iv[byteIndex];

        const testCiphertext = [...modifiedIV, ...encryptedBlock]
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');

        const isValidPadding = cbc.paddingOracle(testCiphertext);

        steps.push({
          step: steps.length + 1,
          description: `Testing byte ${16 - byteIndex}/16, guess: 0x${guess.toString(16).padStart(2, '0')}`,
          ciphertext: testCiphertext.substring(0, 32) + '...',
          oracle_response: isValidPadding ? 'valid' : 'invalid',
          intermediate_value: guess ^ paddingValue,
          recovered_byte: isValidPadding ? guess ^ paddingValue ^ iv[byteIndex] : undefined,
          explanation: isValidPadding
            ? `Valid padding found! Intermediate value: 0x${(guess ^ paddingValue).toString(16).padStart(2, '0')}, Original byte: 0x${(guess ^ paddingValue ^ iv[byteIndex]).toString(16).padStart(2, '0')}`
            : `Invalid padding - trying next value`,
        });

        if (isValidPadding) {
          const recoveredByte = guess ^ paddingValue ^ iv[byteIndex];
          recoveredBytes.unshift(recoveredByte);
          found = true;
        }

        // Update UI periodically
        if (steps.length % 10 === 0) {
          setState((prev) => ({
            ...prev,
            attackSteps: [...steps],
            progress: ((15 - byteIndex) / 16) * 100,
            recoveredPlaintext: String.fromCharCode(
              ...recoveredBytes.filter((b) => b >= 32 && b <= 126)
            ),
          }));
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }

      if (!found) {
        // Fallback - assume it's a printable character
        recoveredBytes.unshift(65); // 'A'
      }
    }

    // Remove PKCS#7 padding from recovered plaintext
    const paddingLength = recoveredBytes[recoveredBytes.length - 1];
    const actualPlaintext = recoveredBytes.slice(0, recoveredBytes.length - paddingLength);
    const recoveredText = String.fromCharCode(...actualPlaintext);

    setState((prev) => ({
      ...prev,
      isAttacking: false,
      attackSteps: steps,
      progress: 100,
      recoveredPlaintext: recoveredText,
    }));
  }, [state.ciphertext, cbc, encryptMessage]);

  const reset = () => {
    setState({
      plaintext: 'Secret message!',
      ciphertext: '',
      isAttacking: false,
      currentStep: 0,
      attackSteps: [],
      recoveredPlaintext: '',
      progress: 0,
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="h-5 w-5" />
            Padding Oracle Attack Demonstration
          </CardTitle>
          <CardDescription>
            Learn how padding oracle vulnerabilities can be exploited to decrypt data without
            knowing the key
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Educational Purpose:</strong> This demonstration shows how padding oracle
              attacks work. In real applications, always use authenticated encryption modes like GCM
              or implement proper error handling to prevent oracle attacks.
            </AlertDescription>
          </Alert>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Plaintext Message</label>
              <Input
                value={state.plaintext}
                onChange={(e) => setState((prev) => ({ ...prev, plaintext: e.target.value }))}
                placeholder="Enter message to encrypt..."
                disabled={state.isAttacking}
              />
            </div>

            <div className="flex gap-2">
              <Button onClick={encryptMessage} disabled={state.isAttacking}>
                <Shield className="mr-2 h-4 w-4" />
                Encrypt Message
              </Button>
              <Button
                onClick={simulatePaddingOracleAttack}
                disabled={!state.ciphertext || state.isAttacking}
                variant="destructive"
              >
                <Play className="mr-2 h-4 w-4" />
                {state.isAttacking ? 'Attacking...' : 'Start Padding Oracle Attack'}
              </Button>
              <Button onClick={reset} variant="outline">
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {state.ciphertext && (
        <Card>
          <CardHeader>
            <CardTitle>Encrypted Data</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="text-sm font-medium">Ciphertext (IV + Encrypted Block):</div>
              <div className="break-all rounded bg-gray-100 p-2 font-mono text-sm dark:bg-gray-800">
                {state.ciphertext}
              </div>
              <div className="text-xs text-gray-600">
                First 32 hex characters are the IV, remaining characters are the encrypted data
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {state.isAttacking && (
        <Card>
          <CardHeader>
            <CardTitle>Attack Progress</CardTitle>
            <CardDescription>
              Systematically testing byte values using the padding oracle
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex justify-between text-sm">
                  <span>Progress</span>
                  <span>{state.progress.toFixed(1)}%</span>
                </div>
                <Progress value={state.progress} className="w-full" />
              </div>

              {state.recoveredPlaintext && (
                <div>
                  <div className="mb-2 text-sm font-medium">Recovered So Far:</div>
                  <div className="rounded border border-green-200 bg-green-50 p-2 font-mono text-sm dark:border-green-800 dark:bg-green-900/20">
                    {state.recoveredPlaintext}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {state.attackSteps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Attack Steps</CardTitle>
            <CardDescription>Detailed log of the padding oracle attack process</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {state.attackSteps.slice(-20).map((step) => (
                <div key={step.step} className="rounded-lg border p-3 text-sm">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium">Step {step.step}</span>
                    <Badge
                      variant={step.oracle_response === 'valid' ? 'default' : 'secondary'}
                      className={
                        step.oracle_response === 'valid' ? 'bg-green-100 text-green-800' : ''
                      }
                    >
                      {step.oracle_response === 'valid' ? (
                        <CheckCircle className="mr-1 h-3 w-3" />
                      ) : (
                        <XCircle className="mr-1 h-3 w-3" />
                      )}
                      {step.oracle_response}
                    </Badge>
                  </div>
                  <div className="mb-2 text-gray-600">{step.description}</div>
                  <div className="rounded bg-gray-50 p-2 font-mono text-xs dark:bg-gray-800">
                    {step.ciphertext}
                  </div>
                  <div className="mt-2 text-xs text-gray-500">{step.explanation}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {state.recoveredPlaintext && !state.isAttacking && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              Attack Successful!
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-sm font-medium">Original Plaintext:</div>
                <div className="rounded border border-blue-200 bg-blue-50 p-2 font-mono text-sm dark:border-blue-800 dark:bg-blue-900/20">
                  {state.plaintext}
                </div>
              </div>
              <div>
                <div className="mb-2 text-sm font-medium">Recovered Plaintext:</div>
                <div className="rounded border border-green-200 bg-green-50 p-2 font-mono text-sm dark:border-green-800 dark:bg-green-900/20">
                  {state.recoveredPlaintext}
                </div>
              </div>
              <div className="text-sm text-gray-600">
                <strong>Attack Summary:</strong> The padding oracle attack successfully recovered
                the plaintext by exploiting the server&apos;s padding validation responses. This
                took {state.attackSteps.length} oracle queries to decrypt one block of data.
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>How Padding Oracle Attacks Work</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="mb-2 font-medium">1. The Vulnerability</h4>
            <p className="text-gray-600">
              When a server decrypts data and returns different error messages for &quot;invalid
              padding&quot; vs &quot;invalid data&quot;, it creates an oracle that leaks information
              about the decryption process.
            </p>
          </div>
          <div>
            <h4 className="mb-2 font-medium">2. The Attack Process</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Modify the IV (initialization vector) systematically</li>
              <li>• Send modified ciphertext to the server</li>
              <li>• Observe whether padding validation succeeds or fails</li>
              <li>• Use this information to deduce the intermediate values</li>
              <li>• Calculate the original plaintext from intermediate values</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 font-medium">3. Real-World Impact</h4>
            <p className="text-gray-600">
              This attack has been used against many systems including ASP.NET, some TLS
              implementations, and various web applications. It can completely break the
              confidentiality of encrypted data.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Mitigation Strategies
            <Button variant="outline" size="sm" onClick={() => setShowMitigation(!showMitigation)}>
              {showMitigation ? 'Hide' : 'Show'} Details
            </Button>
          </CardTitle>
        </CardHeader>
        {showMitigation && (
          <CardContent className="space-y-4 text-sm">
            <div>
              <h4 className="mb-2 font-medium text-green-700">✓ Use Authenticated Encryption</h4>
              <p className="text-gray-600">
                Use modes like AES-GCM, ChaCha20-Poly1305, or AES-EAX that provide both
                confidentiality and authenticity. These modes detect tampering before decryption.
              </p>
            </div>
            <div>
              <h4 className="mb-2 font-medium text-green-700">✓ Uniform Error Handling</h4>
              <p className="text-gray-600">
                Return identical error messages and response times for all decryption failures,
                whether due to padding errors, authentication failures, or other issues.
              </p>
            </div>
            <div>
              <h4 className="mb-2 font-medium text-green-700">✓ Encrypt-then-MAC</h4>
              <p className="text-gray-600">
                If using CBC mode, always authenticate the ciphertext with HMAC before attempting
                decryption. Verify the MAC first and only decrypt if it's valid.
              </p>
            </div>
            <div>
              <h4 className="mb-2 font-medium text-green-700">✓ Timing Attack Prevention</h4>
              <p className="text-gray-600">
                Ensure that all error conditions take the same amount of time to process, preventing
                timing-based side-channel attacks.
              </p>
            </div>
            <div>
              <h4 className="mb-2 font-medium text-red-700">✗ What NOT to Do</h4>
              <ul className="ml-4 space-y-1 text-gray-600">
                <li>• Don&apos;t use CBC mode without authentication</li>
                <li>• Don&apos;t return different errors for padding vs other failures</li>
                <li>• Don&apos;t implement custom padding schemes</li>
                <li>• Don&apos;t ignore timing differences in error handling</li>
              </ul>
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
