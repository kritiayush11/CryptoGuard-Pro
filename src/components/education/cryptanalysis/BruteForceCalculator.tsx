'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calculator, Clock, Cpu, Zap, AlertTriangle } from 'lucide-react';

interface HardwareProfile {
  name: string;
  description: string;
  keysPerSecond: number;
  cost: string;
  category: 'consumer' | 'professional' | 'specialized' | 'theoretical';
}

interface AlgorithmProfile {
  name: string;
  keySpace: (keySize: number) => bigint;
  defaultKeySize: number;
  keySizes: number[];
  description: string;
  status: 'secure' | 'deprecated' | 'broken';
}

const HARDWARE_PROFILES: HardwareProfile[] = [
  {
    name: 'Modern CPU (Single Core)',
    description: 'Intel i7/AMD Ryzen single thread',
    keysPerSecond: 1000000, // 1M keys/sec
    cost: '$300-800',
    category: 'consumer',
  },
  {
    name: 'Modern CPU (All Cores)',
    description: '8-core CPU with multithreading',
    keysPerSecond: 10000000, // 10M keys/sec
    cost: '$300-800',
    category: 'consumer',
  },
  {
    name: 'High-End GPU',
    description: 'NVIDIA RTX 4090 / AMD RX 7900 XTX',
    keysPerSecond: 1000000000, // 1B keys/sec
    cost: '$1,000-2,000',
    category: 'consumer',
  },
  {
    name: 'GPU Cluster (10 GPUs)',
    description: 'Professional mining/compute setup',
    keysPerSecond: 10000000000, // 10B keys/sec
    cost: '$15,000-30,000',
    category: 'professional',
  },
  {
    name: 'ASIC Miner',
    description: 'Application-specific integrated circuit',
    keysPerSecond: 100000000000, // 100B keys/sec
    cost: '$5,000-50,000',
    category: 'specialized',
  },
  {
    name: 'Supercomputer',
    description: 'Top-500 supercomputer (estimated)',
    keysPerSecond: 1000000000000, // 1T keys/sec
    cost: '$100M+',
    category: 'specialized',
  },
  {
    name: 'Quantum Computer (Future)',
    description: 'Theoretical fault-tolerant quantum computer',
    keysPerSecond: Number.MAX_SAFE_INTEGER,
    cost: 'Unknown',
    category: 'theoretical',
  },
];

const ALGORITHMS: { [key: string]: AlgorithmProfile } = {
  DES: {
    name: 'DES (Data Encryption Standard)',
    keySpace: () => BigInt(2) ** BigInt(56), // 56-bit effective key
    defaultKeySize: 56,
    keySizes: [56],
    description: 'Broken in 1999, 56-bit effective key space',
    status: 'broken',
  },
  '3DES': {
    name: '3DES (Triple DES)',
    keySpace: () => BigInt(2) ** BigInt(112), // 112-bit effective security
    defaultKeySize: 112,
    keySizes: [112],
    description: 'Deprecated, effective 112-bit security',
    status: 'deprecated',
  },
  AES: {
    name: 'AES (Advanced Encryption Standard)',
    keySpace: (keySize: number) => BigInt(2) ** BigInt(keySize),
    defaultKeySize: 128,
    keySizes: [128, 192, 256],
    description: 'Current standard, quantum-resistant for 256-bit',
    status: 'secure',
  },
  RSA: {
    name: 'RSA',
    keySpace: (keySize: number) => {
      // Simplified: actual RSA breaking is more complex (factoring)
      // This represents equivalent symmetric key strength
      if (keySize <= 1024) return BigInt(2) ** BigInt(80);
      if (keySize <= 2048) return BigInt(2) ** BigInt(112);
      if (keySize <= 3072) return BigInt(2) ** BigInt(128);
      return BigInt(2) ** BigInt(256);
    },
    defaultKeySize: 2048,
    keySizes: [1024, 2048, 3072, 4096],
    description: 'Asymmetric encryption, vulnerable to quantum attacks',
    status: 'secure',
  },
  ECC: {
    name: 'ECC (Elliptic Curve)',
    keySpace: (keySize: number) => BigInt(2) ** BigInt(keySize / 2), // Simplified
    defaultKeySize: 256,
    keySizes: [160, 224, 256, 384, 521],
    description: 'Efficient asymmetric crypto, quantum-vulnerable',
    status: 'secure',
  },
};

interface TimeBreakdown {
  seconds: number;
  minutes: number;
  hours: number;
  days: number;
  years: number;
  millennia: number;
}

export default function BruteForceCalculator() {
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<string>('AES');
  const [keySize, setKeySize] = useState<number>(128);
  const [selectedHardware, setSelectedHardware] = useState<string>('Modern CPU (All Cores)');
  const [customKeysPerSecond, setCustomKeysPerSecond] = useState<string>('');
  const [useCustomHardware, setUseCustomHardware] = useState(false);

  const calculation = useMemo(() => {
    const algorithm = ALGORITHMS[selectedAlgorithm];
    if (!algorithm) return null;

    const hardware = HARDWARE_PROFILES.find((h) => h.name === selectedHardware);
    const keysPerSecond = useCustomHardware
      ? parseFloat(customKeysPerSecond) || 0
      : hardware?.keysPerSecond || 0;

    if (keysPerSecond === 0) return null;

    const keySpace = algorithm.keySpace(keySize);
    const averageAttempts = keySpace / BigInt(2); // On average, find key halfway through

    // Handle quantum computer case
    if (keysPerSecond === Number.MAX_SAFE_INTEGER) {
      return {
        keySpace,
        averageAttempts,
        keysPerSecond,
        timeSeconds: 0,
        timeBreakdown: {
          seconds: 0,
          minutes: 0,
          hours: 0,
          days: 0,
          years: 0,
          millennia: 0,
        },
        isQuantumVulnerable: selectedAlgorithm === 'RSA' || selectedAlgorithm === 'ECC',
        isInstantaneous: true,
      };
    }

    const timeSeconds = Number(averageAttempts) / keysPerSecond;

    const timeBreakdown: TimeBreakdown = {
      seconds: timeSeconds,
      minutes: timeSeconds / 60,
      hours: timeSeconds / 3600,
      days: timeSeconds / 86400,
      years: timeSeconds / (365.25 * 86400),
      millennia: timeSeconds / (1000 * 365.25 * 86400),
    };

    return {
      keySpace,
      averageAttempts,
      keysPerSecond,
      timeSeconds,
      timeBreakdown,
      isQuantumVulnerable: selectedAlgorithm === 'RSA' || selectedAlgorithm === 'ECC',
      isInstantaneous: false,
    };
  }, [selectedAlgorithm, keySize, selectedHardware, customKeysPerSecond, useCustomHardware]);

  const formatLargeNumber = (num: bigint | number): string => {
    const n = typeof num === 'bigint' ? Number(num) : num;
    if (n < 1000) return n.toString();
    if (n < 1000000) return (n / 1000).toFixed(1) + 'K';
    if (n < 1000000000) return (n / 1000000).toFixed(1) + 'M';
    if (n < 1000000000000) return (n / 1000000000).toFixed(1) + 'B';
    if (n < 1000000000000000) return (n / 1000000000000).toFixed(1) + 'T';
    return n.toExponential(2);
  };

  const formatTime = (breakdown: TimeBreakdown): string => {
    if (breakdown.millennia >= 1) {
      return `${breakdown.millennia.toExponential(2)} millennia`;
    } else if (breakdown.years >= 1000000) {
      return `${breakdown.years.toExponential(2)} years`;
    } else if (breakdown.years >= 1) {
      return `${breakdown.years.toFixed(0)} years`;
    } else if (breakdown.days >= 1) {
      return `${breakdown.days.toFixed(0)} days`;
    } else if (breakdown.hours >= 1) {
      return `${breakdown.hours.toFixed(1)} hours`;
    } else if (breakdown.minutes >= 1) {
      return `${breakdown.minutes.toFixed(1)} minutes`;
    } else {
      return `${breakdown.seconds.toFixed(1)} seconds`;
    }
  };

  const getSecurityLevel = (
    timeYears: number
  ): { level: string; color: string; description: string } => {
    if (timeYears < 1) {
      return {
        level: 'BROKEN',
        color: 'bg-red-100 text-red-800',
        description: 'Can be broken in less than a year',
      };
    } else if (timeYears < 100) {
      return {
        level: 'WEAK',
        color: 'bg-orange-100 text-orange-800',
        description: 'Vulnerable to well-funded attackers',
      };
    } else if (timeYears < 1000000) {
      return {
        level: 'MODERATE',
        color: 'bg-yellow-100 text-yellow-800',
        description: 'Secure against current technology',
      };
    } else {
      return {
        level: 'STRONG',
        color: 'bg-green-100 text-green-800',
        description: 'Computationally infeasible to break',
      };
    }
  };

  const algorithm = ALGORITHMS[selectedAlgorithm];
  const hardware = HARDWARE_PROFILES.find((h) => h.name === selectedHardware);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Brute Force Time Calculator
          </CardTitle>
          <CardDescription>
            Calculate the time required to break cryptographic keys using brute force attacks
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Algorithm Selection */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Algorithm</label>
              <Select value={selectedAlgorithm} onValueChange={setSelectedAlgorithm}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(ALGORITHMS).map(([key, alg]) => (
                    <SelectItem key={key} value={key}>
                      <div className="flex items-center gap-2">
                        {alg.name}
                        <Badge
                          variant="secondary"
                          className={
                            alg.status === 'secure'
                              ? 'bg-green-100 text-green-800'
                              : alg.status === 'deprecated'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-red-100 text-red-800'
                          }
                        >
                          {alg.status}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Key Size (bits)</label>
              <Select
                value={keySize.toString()}
                onValueChange={(value) => setKeySize(parseInt(value))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {algorithm?.keySizes.map((size) => (
                    <SelectItem key={size} value={size.toString()}>
                      {size} bits
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Hardware Selection */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Attack Hardware</label>
            <Select value={selectedHardware} onValueChange={setSelectedHardware}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HARDWARE_PROFILES.map((hw) => (
                  <SelectItem key={hw.name} value={hw.name}>
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        {hw.name}
                        <Badge variant="outline">{formatLargeNumber(hw.keysPerSecond)}/sec</Badge>
                      </div>
                      <div className="text-xs text-gray-500">{hw.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Custom Hardware Option */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="custom-hardware"
              checked={useCustomHardware}
              onChange={(e) => setUseCustomHardware(e.target.checked)}
            />
            <label htmlFor="custom-hardware" className="text-sm">
              Use custom hardware performance
            </label>
          </div>

          {useCustomHardware && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Keys per Second</label>
              <Input
                type="number"
                placeholder="Enter keys per second..."
                value={customKeysPerSecond}
                onChange={(e) => setCustomKeysPerSecond(e.target.value)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {calculation && (
        <>
          {/* Results */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Brute Force Analysis Results
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="text-center">
                  <div className="text-lg font-bold text-blue-600">
                    {formatLargeNumber(calculation.keySpace)}
                  </div>
                  <div className="text-sm text-gray-600">Total Key Space</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-green-600">
                    {formatLargeNumber(calculation.averageAttempts)}
                  </div>
                  <div className="text-sm text-gray-600">Average Attempts</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-purple-600">
                    {formatLargeNumber(calculation.keysPerSecond)}
                  </div>
                  <div className="text-sm text-gray-600">Keys/Second</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-orange-600">
                    {calculation.isInstantaneous
                      ? 'Instant'
                      : formatTime(calculation.timeBreakdown)}
                  </div>
                  <div className="text-sm text-gray-600">Time to Break</div>
                </div>
              </div>

              {!calculation.isInstantaneous && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-medium">Security Level</span>
                    <Badge className={getSecurityLevel(calculation.timeBreakdown.years).color}>
                      {getSecurityLevel(calculation.timeBreakdown.years).level}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600">
                    {getSecurityLevel(calculation.timeBreakdown.years).description}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Hardware Comparison */}
          <Card>
            <CardHeader>
              <CardTitle>Hardware Performance Comparison</CardTitle>
              <CardDescription>
                Time to break {algorithm?.name} {keySize}-bit key with different hardware
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {HARDWARE_PROFILES.map((hw) => {
                  const timeSeconds = Number(calculation.averageAttempts) / hw.keysPerSecond;
                  const timeBreakdown: TimeBreakdown = {
                    seconds: timeSeconds,
                    minutes: timeSeconds / 60,
                    hours: timeSeconds / 3600,
                    days: timeSeconds / 86400,
                    years: timeSeconds / (365.25 * 86400),
                    millennia: timeSeconds / (1000 * 365.25 * 86400),
                  };

                  const isQuantumInstant = hw.keysPerSecond === Number.MAX_SAFE_INTEGER;

                  return (
                    <div
                      key={hw.name}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`rounded-lg p-2 ${
                            hw.category === 'consumer'
                              ? 'bg-blue-100'
                              : hw.category === 'professional'
                                ? 'bg-green-100'
                                : hw.category === 'specialized'
                                  ? 'bg-purple-100'
                                  : 'bg-red-100'
                          }`}
                        >
                          {hw.category === 'consumer' ? (
                            <Cpu className="h-4 w-4" />
                          ) : hw.category === 'theoretical' ? (
                            <Zap className="h-4 w-4" />
                          ) : (
                            <Calculator className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="font-medium">{hw.name}</div>
                          <div className="text-sm text-gray-600">{hw.cost}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium">
                          {isQuantumInstant && calculation.isQuantumVulnerable
                            ? 'Instant*'
                            : isQuantumInstant
                              ? formatTime(timeBreakdown)
                              : formatTime(timeBreakdown)}
                        </div>
                        <div className="text-sm text-gray-600">
                          {formatLargeNumber(hw.keysPerSecond)}/sec
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Warnings and Educational Content */}
          {calculation.isQuantumVulnerable && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <strong>Quantum Vulnerability:</strong> {algorithm?.name} is vulnerable to quantum
                attacks using Shor&apos;s algorithm. A sufficiently large quantum computer could
                break this encryption much faster than classical brute force methods.
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Understanding the Results</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-gray-600">
              <div>
                <strong>Key Space:</strong> The total number of possible keys (2^{keySize} ={' '}
                {formatLargeNumber(calculation.keySpace)})
              </div>
              <div>
                <strong>Average Case:</strong> On average, the correct key is found halfway through
                the search space
              </div>
              <div>
                <strong>Worst Case:</strong> The key might be the very last one tried, taking twice
                as long
              </div>
              <div>
                <strong>Real-World Factors:</strong> Actual attack times may vary due to
                implementation optimizations, parallel processing efficiency, and algorithm-specific
                vulnerabilities
              </div>
              {algorithm?.status === 'broken' && (
                <div className="text-red-600">
                  <strong>Security Warning:</strong> This algorithm has been cryptographically
                  broken and should not be used for securing sensitive data.
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
