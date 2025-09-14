'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, RotateCcw, ChevronRight, ChevronLeft, Calculator } from 'lucide-react';

interface RSAStep {
  id: string;
  name: string;
  description: string;
  formula?: string;
  calculation?: string;
  result?: number | string;
}

interface RSAState {
  step: string;
  p: number;
  q: number;
  n: number;
  phi: number;
  e: number;
  d: number;
  currentCalculation: string;
  explanation: string;
}

const SMALL_PRIMES = [
  3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
];

export function RSAVisualization() {
  const [currentState, setCurrentState] = useState<RSAState>({
    step: 'select-primes',
    p: 0,
    q: 0,
    n: 0,
    phi: 0,
    e: 0,
    d: 0,
    currentCalculation: '',
    explanation: 'Select two distinct prime numbers p and q',
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2000);

  const steps: RSAStep[] = [
    {
      id: 'select-primes',
      name: 'Select Primes',
      description: 'Choose two distinct prime numbers p and q',
      formula: 'p ≠ q, both prime',
    },
    {
      id: 'calculate-n',
      name: 'Calculate n',
      description: 'Compute n = p × q (the modulus)',
      formula: 'n = p × q',
    },
    {
      id: 'calculate-phi',
      name: 'Calculate φ(n)',
      description: "Compute Euler's totient function φ(n) = (p-1)(q-1)",
      formula: 'φ(n) = (p-1) × (q-1)',
    },
    {
      id: 'select-e',
      name: 'Select e',
      description: 'Choose e such that 1 < e < φ(n) and gcd(e, φ(n)) = 1',
      formula: 'gcd(e, φ(n)) = 1',
    },
    {
      id: 'calculate-d',
      name: 'Calculate d',
      description: 'Find d such that (d × e) ≡ 1 (mod φ(n))',
      formula: 'd × e ≡ 1 (mod φ(n))',
    },
    {
      id: 'keys-ready',
      name: 'Keys Ready',
      description: 'Public key: (n, e), Private key: (n, d)',
      formula: 'Public: (n, e), Private: (n, d)',
    },
  ];

  const gcd = (a: number, b: number): number => {
    while (b !== 0) {
      [a, b] = [b, a % b];
    }
    return a;
  };

  const modInverse = (a: number, m: number): number => {
    const extendedGcd = (a: number, b: number): [number, number, number] => {
      if (a === 0) return [b, 0, 1];
      const [gcd, x1, y1] = extendedGcd(b % a, a);
      const x = y1 - Math.floor(b / a) * x1;
      const y = x1;
      return [gcd, x, y];
    };

    const [g, x] = extendedGcd(a, m);
    if (g !== 1) throw new Error('Modular inverse does not exist');
    return ((x % m) + m) % m;
  };

  const getRandomPrime = (exclude?: number): number => {
    const availablePrimes = SMALL_PRIMES.filter((p) => p !== exclude);
    return availablePrimes[Math.floor(Math.random() * availablePrimes.length)]; // OK for educational/demo purposes
  };

  const findValidE = (phi: number): number => {
    for (let e = 3; e < phi; e += 2) {
      if (gcd(e, phi) === 1) return e;
    }
    return 65537; // Common choice
  };

  const nextStep = () => {
    const currentStepIndex = steps.findIndex((s) => s.id === currentState.step);
    const nextStepIndex = (currentStepIndex + 1) % steps.length;
    const nextStep = steps[nextStepIndex];

    let newState = { ...currentState };

    switch (nextStep.id) {
      case 'select-primes':
        const p = getRandomPrime();
        const q = getRandomPrime(p);
        newState = {
          ...newState,
          step: nextStep.id,
          p,
          q,
          currentCalculation: `p = ${p}, q = ${q}`,
          explanation: `Selected primes: p = ${p}, q = ${q}. Both are prime numbers and p ≠ q.`,
        };
        break;

      case 'calculate-n':
        const n = currentState.p * currentState.q;
        newState = {
          ...newState,
          step: nextStep.id,
          n,
          currentCalculation: `n = ${currentState.p} × ${currentState.q} = ${n}`,
          explanation: `n = ${n} is the modulus used in both public and private keys. It's the product of our two primes.`,
        };
        break;

      case 'calculate-phi':
        const phi = (currentState.p - 1) * (currentState.q - 1);
        newState = {
          ...newState,
          step: nextStep.id,
          phi,
          currentCalculation: `φ(n) = (${currentState.p}-1) × (${currentState.q}-1) = ${currentState.p - 1} × ${currentState.q - 1} = ${phi}`,
          explanation: `φ(n) = ${phi} represents the count of integers less than n that are coprime to n.`,
        };
        break;

      case 'select-e':
        const e = findValidE(currentState.phi);
        newState = {
          ...newState,
          step: nextStep.id,
          e,
          currentCalculation: `e = ${e}, gcd(${e}, ${currentState.phi}) = ${gcd(e, currentState.phi)}`,
          explanation: `e = ${e} is chosen such that it's coprime to φ(n). This will be part of the public key.`,
        };
        break;

      case 'calculate-d':
        try {
          const d = modInverse(currentState.e, currentState.phi);
          newState = {
            ...newState,
            step: nextStep.id,
            d,
            currentCalculation: `d = ${d} (since ${d} × ${currentState.e} ≡ 1 (mod ${currentState.phi}))`,
            explanation: `d = ${d} is the modular multiplicative inverse of e modulo φ(n). This will be part of the private key.`,
          };
        } catch (error) {
          // Fallback if calculation fails
          newState = {
            ...newState,
            step: nextStep.id,
            d: 0,
            currentCalculation: 'Calculating d...',
            explanation: 'Computing the modular multiplicative inverse...',
          };
        }
        break;

      case 'keys-ready':
        newState = {
          ...newState,
          step: nextStep.id,
          currentCalculation: `Public Key: (${currentState.n}, ${currentState.e}), Private Key: (${currentState.n}, ${currentState.d})`,
          explanation: `RSA key pair generated! Public key can be shared, private key must be kept secret.`,
        };
        break;
    }

    setCurrentState(newState);
  };

  const prevStep = () => {
    const currentStepIndex = steps.findIndex((s) => s.id === currentState.step);
    const prevStepIndex = currentStepIndex === 0 ? steps.length - 1 : currentStepIndex - 1;
    const prevStep = steps[prevStepIndex];

    setCurrentState((prev) => ({
      ...prev,
      step: prevStep.id,
      explanation: prevStep.description,
    }));
  };

  const reset = () => {
    setCurrentState({
      step: 'select-primes',
      p: 0,
      q: 0,
      n: 0,
      phi: 0,
      e: 0,
      d: 0,
      currentCalculation: '',
      explanation: 'Select two distinct prime numbers p and q',
    });
    setIsPlaying(false);
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(nextStep, speed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, speed, currentState.step]);

  const renderValue = (label: string, value: number | string, highlight = false) => (
    <div
      className={`rounded-lg border p-3 ${highlight ? 'border-blue-300 bg-blue-50 dark:bg-blue-900/20' : 'bg-gray-50 dark:bg-gray-800'}`}
    >
      <div className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</div>
      <div className="font-mono text-lg">{value || '—'}</div>
    </div>
  );

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calculator className="h-5 w-5" />
          RSA Key Generation Visualization
        </CardTitle>
        <CardDescription>
          Step-by-step demonstration of RSA public-private key pair generation
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button onClick={() => setIsPlaying(!isPlaying)} variant="outline" size="sm">
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button onClick={prevStep} variant="outline" size="sm">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button onClick={nextStep} variant="outline" size="sm">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button onClick={reset} variant="outline" size="sm">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm">Speed:</label>
            <input
              type="range"
              min="1000"
              max="5000"
              step="500"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-20"
            />
            <span className="text-sm text-gray-500">{speed}ms</span>
          </div>
        </div>

        {/* Current Step Info */}
        <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="secondary">{steps.find((s) => s.id === currentState.step)?.name}</Badge>
          </div>
          <p className="mb-2 text-sm text-gray-700 dark:text-gray-300">
            {currentState.explanation}
          </p>
          {currentState.currentCalculation && (
            <div className="rounded border bg-white p-2 font-mono text-sm dark:bg-gray-800">
              {currentState.currentCalculation}
            </div>
          )}
        </div>

        {/* Values Grid */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {renderValue('Prime p', currentState.p, currentState.step === 'select-primes')}
          {renderValue('Prime q', currentState.q, currentState.step === 'select-primes')}
          {renderValue('Modulus n', currentState.n, currentState.step === 'calculate-n')}
          {renderValue('φ(n)', currentState.phi, currentState.step === 'calculate-phi')}
          {renderValue('Public exponent e', currentState.e, currentState.step === 'select-e')}
          {renderValue('Private exponent d', currentState.d, currentState.step === 'calculate-d')}
        </div>

        {/* Key Display */}
        {currentState.step === 'keys-ready' && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
              <h4 className="mb-2 font-medium text-green-800 dark:text-green-200">Public Key</h4>
              <div className="font-mono text-sm">
                <div>n = {currentState.n}</div>
                <div>e = {currentState.e}</div>
              </div>
              <p className="mt-2 text-xs text-green-600 dark:text-green-400">
                Safe to share publicly
              </p>
            </div>
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
              <h4 className="mb-2 font-medium text-red-800 dark:text-red-200">Private Key</h4>
              <div className="font-mono text-sm">
                <div>n = {currentState.n}</div>
                <div>d = {currentState.d}</div>
              </div>
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">Keep secret!</p>
            </div>
          </div>
        )}

        {/* Step Progress */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">RSA Key Generation Steps:</h4>
          <div className="flex flex-wrap gap-2">
            {steps.map((step, index) => (
              <Badge
                key={step.id}
                variant={step.id === currentState.step ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() =>
                  setCurrentState((prev) => ({
                    ...prev,
                    step: step.id,
                    explanation: step.description,
                  }))
                }
              >
                {index + 1}. {step.name}
              </Badge>
            ))}
          </div>
        </div>

        {/* Educational Notes */}
        <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">About RSA Key Generation:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• RSA security relies on the difficulty of factoring large composite numbers</li>
            <li>• In practice, much larger primes (1024+ bits) are used for security</li>
            <li>• The public key (n, e) is used for encryption and signature verification</li>
            <li>• The private key (n, d) is used for decryption and signature creation</li>
            <li>• Common values for e are 3, 17, or 65537 for efficiency</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
