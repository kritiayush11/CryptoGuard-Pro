'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Users,
  Key,
  Eye,
  EyeOff,
} from 'lucide-react';

interface DHState {
  step: string;
  p: number; // Prime modulus
  g: number; // Generator
  alicePrivate: number;
  bobPrivate: number;
  alicePublic: number;
  bobPublic: number;
  aliceSharedSecret: number;
  bobSharedSecret: number;
  explanation: string;
  calculation: string;
}

interface DHStep {
  id: string;
  name: string;
  description: string;
  actor?: 'alice' | 'bob' | 'both' | 'public';
}

// Small primes for demonstration
const DEMO_PRIMES = [23, 47, 59, 71, 83, 97, 101, 103, 107, 109];
const DEMO_GENERATORS = [2, 3, 5, 7, 11, 13];

export function DiffieHellmanVisualization() {
  const [currentState, setCurrentState] = useState<DHState>({
    step: 'setup',
    p: 23,
    g: 5,
    alicePrivate: 0,
    bobPrivate: 0,
    alicePublic: 0,
    bobPublic: 0,
    aliceSharedSecret: 0,
    bobSharedSecret: 0,
    explanation: 'Alice and Bob agree on public parameters p (prime) and g (generator)',
    calculation: 'p = 23, g = 5 (publicly known)',
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2000);
  const [showPrivateKeys, setShowPrivateKeys] = useState(false);
  const [useColorAnalogy, setUseColorAnalogy] = useState(true);

  const steps: DHStep[] = [
    {
      id: 'setup',
      name: 'Public Setup',
      description: 'Alice and Bob agree on public parameters p and g',
      actor: 'public',
    },
    {
      id: 'alice-private',
      name: "Alice's Private Key",
      description: 'Alice chooses a secret private key',
      actor: 'alice',
    },
    {
      id: 'bob-private',
      name: "Bob's Private Key",
      description: 'Bob chooses a secret private key',
      actor: 'bob',
    },
    {
      id: 'alice-public',
      name: "Alice's Public Key",
      description: 'Alice computes and shares her public key',
      actor: 'alice',
    },
    {
      id: 'bob-public',
      name: "Bob's Public Key",
      description: 'Bob computes and shares his public key',
      actor: 'bob',
    },
    {
      id: 'alice-secret',
      name: "Alice's Shared Secret",
      description: "Alice computes the shared secret using Bob's public key",
      actor: 'alice',
    },
    {
      id: 'bob-secret',
      name: "Bob's Shared Secret",
      description: "Bob computes the shared secret using Alice's public key",
      actor: 'bob',
    },
    {
      id: 'complete',
      name: 'Key Exchange Complete',
      description: 'Both parties now have the same shared secret',
      actor: 'both',
    },
  ];

  const modPow = (base: number, exponent: number, modulus: number): number => {
    let result = 1;
    base = base % modulus;
    while (exponent > 0) {
      if (exponent % 2 === 1) {
        result = (result * base) % modulus;
      }
      exponent = Math.floor(exponent / 2);
      base = (base * base) % modulus;
    }
    return result;
  };

  const getRandomInRange = (min: number, max: number): number => {
    return Math.floor(Math.random() * (max - min + 1)) + min; // OK for educational/demo purposes
  };

  const getColorForActor = (actor: string): string => {
    switch (actor) {
      case 'alice':
        return 'bg-pink-100 dark:bg-pink-900/20 border-pink-300';
      case 'bob':
        return 'bg-blue-100 dark:bg-blue-900/20 border-blue-300';
      case 'both':
        return 'bg-purple-100 dark:bg-purple-900/20 border-purple-300';
      case 'public':
        return 'bg-green-100 dark:bg-green-900/20 border-green-300';
      default:
        return 'bg-gray-100 dark:bg-gray-800 border-gray-300';
    }
  };

  const nextStep = () => {
    const currentStepIndex = steps.findIndex((s) => s.id === currentState.step);
    const nextStepIndex = (currentStepIndex + 1) % steps.length;
    const nextStep = steps[nextStepIndex];

    let newState = { ...currentState };

    switch (nextStep.id) {
      case 'setup':
        const p = DEMO_PRIMES[Math.floor(Math.random() * DEMO_PRIMES.length)]; // OK for educational/demo purposes
        const g = DEMO_GENERATORS[Math.floor(Math.random() * DEMO_GENERATORS.length)];
        newState = {
          ...newState,
          step: nextStep.id,
          p,
          g,
          alicePrivate: 0,
          bobPrivate: 0,
          alicePublic: 0,
          bobPublic: 0,
          aliceSharedSecret: 0,
          bobSharedSecret: 0,
          explanation: 'Alice and Bob agree on public parameters p (prime) and g (generator)',
          calculation: `p = ${p}, g = ${g} (publicly known)`,
        };
        break;

      case 'alice-private':
        const alicePrivate = getRandomInRange(2, currentState.p - 2);
        newState = {
          ...newState,
          step: nextStep.id,
          alicePrivate,
          explanation: 'Alice chooses a secret private key (kept secret)',
          calculation: `Alice's private key: a = ${alicePrivate} (secret)`,
        };
        break;

      case 'bob-private':
        const bobPrivate = getRandomInRange(2, currentState.p - 2);
        newState = {
          ...newState,
          step: nextStep.id,
          bobPrivate,
          explanation: 'Bob chooses a secret private key (kept secret)',
          calculation: `Bob's private key: b = ${bobPrivate} (secret)`,
        };
        break;

      case 'alice-public':
        const alicePublic = modPow(currentState.g, currentState.alicePrivate, currentState.p);
        newState = {
          ...newState,
          step: nextStep.id,
          alicePublic,
          explanation: 'Alice computes her public key and sends it to Bob',
          calculation: `Alice's public key: A = g^a mod p = ${currentState.g}^${currentState.alicePrivate} mod ${currentState.p} = ${alicePublic}`,
        };
        break;

      case 'bob-public':
        const bobPublic = modPow(currentState.g, currentState.bobPrivate, currentState.p);
        newState = {
          ...newState,
          step: nextStep.id,
          bobPublic,
          explanation: 'Bob computes his public key and sends it to Alice',
          calculation: `Bob's public key: B = g^b mod p = ${currentState.g}^${currentState.bobPrivate} mod ${currentState.p} = ${bobPublic}`,
        };
        break;

      case 'alice-secret':
        const aliceSharedSecret = modPow(
          currentState.bobPublic,
          currentState.alicePrivate,
          currentState.p
        );
        newState = {
          ...newState,
          step: nextStep.id,
          aliceSharedSecret,
          explanation:
            "Alice computes the shared secret using Bob's public key and her private key",
          calculation: `Alice's shared secret: s = B^a mod p = ${currentState.bobPublic}^${currentState.alicePrivate} mod ${currentState.p} = ${aliceSharedSecret}`,
        };
        break;

      case 'bob-secret':
        const bobSharedSecret = modPow(
          currentState.alicePublic,
          currentState.bobPrivate,
          currentState.p
        );
        newState = {
          ...newState,
          step: nextStep.id,
          bobSharedSecret,
          explanation:
            "Bob computes the shared secret using Alice's public key and his private key",
          calculation: `Bob's shared secret: s = A^b mod p = ${currentState.alicePublic}^${currentState.bobPrivate} mod ${currentState.p} = ${bobSharedSecret}`,
        };
        break;

      case 'complete':
        newState = {
          ...newState,
          step: nextStep.id,
          explanation:
            'Both Alice and Bob now have the same shared secret! They can use this for encryption.',
          calculation: `Shared secret: ${currentState.aliceSharedSecret} = ${currentState.bobSharedSecret} ✓`,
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
      step: 'setup',
      p: 23,
      g: 5,
      alicePrivate: 0,
      bobPrivate: 0,
      alicePublic: 0,
      bobPublic: 0,
      aliceSharedSecret: 0,
      bobSharedSecret: 0,
      explanation: 'Alice and Bob agree on public parameters p (prime) and g (generator)',
      calculation: 'p = 23, g = 5 (publicly known)',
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

  const renderParticipant = (name: string, actor: 'alice' | 'bob') => {
    const isActive = steps.find((s) => s.id === currentState.step)?.actor === actor;
    const privateKey = actor === 'alice' ? currentState.alicePrivate : currentState.bobPrivate;
    const publicKey = actor === 'alice' ? currentState.alicePublic : currentState.bobPublic;
    const sharedSecret =
      actor === 'alice' ? currentState.aliceSharedSecret : currentState.bobSharedSecret;

    return (
      <div
        className={`rounded-lg border-2 p-4 transition-all ${
          isActive ? getColorForActor(actor) : 'border-gray-200 dark:border-gray-700'
        }`}
      >
        <div className="mb-3 flex items-center gap-2">
          <Users className="h-5 w-5" />
          <h4 className="font-medium">{name}</h4>
          {isActive && <Badge variant="secondary">Active</Badge>}
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Private Key:</span>
            <span className="font-mono">
              {privateKey ? (showPrivateKeys ? privateKey : '•••') : '—'}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Public Key:</span>
            <span className="font-mono">{publicKey || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span>Shared Secret:</span>
            <span className="font-mono">{sharedSecret || '—'}</span>
          </div>
        </div>

        {useColorAnalogy && (
          <div className="mt-3 rounded bg-gray-50 p-2 text-xs dark:bg-gray-800">
            <strong>Color Analogy:</strong>
            <br />
            {actor === 'alice' ? 'Alice has pink paint (private)' : 'Bob has blue paint (private)'}
          </div>
        )}
      </div>
    );
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Key className="h-5 w-5" />
          Diffie-Hellman Key Exchange Visualization
        </CardTitle>
        <CardDescription>
          Watch how Alice and Bob establish a shared secret over an insecure channel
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
            <Button
              onClick={() => setShowPrivateKeys(!showPrivateKeys)}
              variant="outline"
              size="sm"
            >
              {showPrivateKeys ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </Button>
            <Button
              onClick={() => setUseColorAnalogy(!useColorAnalogy)}
              variant={useColorAnalogy ? 'default' : 'outline'}
              size="sm"
            >
              Color Analogy
            </Button>
          </div>
        </div>

        {/* Current Step Info */}
        <div
          className={`rounded-lg border p-4 ${getColorForActor(steps.find((s) => s.id === currentState.step)?.actor || 'public')}`}
        >
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="secondary">{steps.find((s) => s.id === currentState.step)?.name}</Badge>
          </div>
          <p className="mb-2 text-sm text-gray-700 dark:text-gray-300">
            {currentState.explanation}
          </p>
          <div className="rounded border bg-white p-2 font-mono text-sm dark:bg-gray-800">
            {currentState.calculation}
          </div>
        </div>

        {/* Public Parameters */}
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
          <h4 className="mb-2 font-medium text-green-800 dark:text-green-200">Public Parameters</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600 dark:text-gray-400">Prime (p):</span>
              <span className="ml-2 font-mono">{currentState.p}</span>
            </div>
            <div>
              <span className="text-gray-600 dark:text-gray-400">Generator (g):</span>
              <span className="ml-2 font-mono">{currentState.g}</span>
            </div>
          </div>
          <p className="mt-2 text-xs text-green-600 dark:text-green-400">
            These values are known to everyone, including eavesdroppers
          </p>
        </div>

        {/* Participants */}
        <div className="grid gap-4 md:grid-cols-2">
          {renderParticipant('Alice', 'alice')}
          {renderParticipant('Bob', 'bob')}
        </div>

        {/* Shared Secret Verification */}
        {currentState.step === 'complete' &&
          currentState.aliceSharedSecret === currentState.bobSharedSecret && (
            <div className="rounded-lg border border-purple-200 bg-purple-50 p-4 dark:border-purple-800 dark:bg-purple-900/20">
              <h4 className="mb-2 font-medium text-purple-800 dark:text-purple-200">
                🎉 Key Exchange Successful!
              </h4>
              <p className="text-sm text-purple-700 dark:text-purple-300">
                Both Alice and Bob have computed the same shared secret:{' '}
                <strong>{currentState.aliceSharedSecret}</strong>
              </p>
              <p className="mt-2 text-xs text-purple-600 dark:text-purple-400">
                This secret can now be used as a key for symmetric encryption
              </p>
            </div>
          )}

        {/* Step Progress */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Key Exchange Steps:</h4>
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
          <h4 className="mb-2 font-medium">About Diffie-Hellman Key Exchange:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• Allows two parties to establish a shared secret over an insecure channel</li>
            <li>• Security relies on the discrete logarithm problem being computationally hard</li>
            <li>
              • An eavesdropper sees p, g, A, and B but cannot easily compute the shared secret
            </li>
            <li>• In practice, much larger numbers (2048+ bits) are used for security</li>
            <li>• The shared secret is typically used as a key for symmetric encryption</li>
          </ul>
        </div>

        {/* Color Analogy Explanation */}
        {useColorAnalogy && (
          <div className="rounded-lg bg-yellow-50 p-4 dark:bg-yellow-900/20">
            <h4 className="mb-2 font-medium">Paint Mixing Analogy:</h4>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
              <li>• Yellow paint = public parameters (p, g)</li>
              <li>• Alice's pink paint = Alice's private key (secret)</li>
              <li>• Bob's blue paint = Bob's private key (secret)</li>
              <li>• Mixed colors sent publicly, but original colors stay secret</li>
              <li>• Both end up with the same final color (shared secret)</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
