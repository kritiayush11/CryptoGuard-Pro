'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Shield, AlertTriangle, Calculator, Search, Target, Lock, Clock, Eye } from 'lucide-react';
import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import {
  LazyFrequencyAnalyzer,
  LazyBruteForceCalculator,
  LazyPaddingOracleDemo,
  LazyTimingAttackSimulator,
  LazyWeakKeyDetector,
  LazyHashCollisionFinder,
} from '@/components/education/lazy-visualizations';

const analysisTools = [
  {
    id: 'frequency-analysis',
    title: 'Frequency Analysis',
    description: 'Analyze character frequency patterns in encrypted text',
    category: 'Classical Cryptanalysis',
    riskLevel: 'Educational',
    features: ['Character frequency charts', 'Pattern recognition', 'Caesar cipher breaking'],
    icon: <Search className="h-6 w-6" />,
    targetCiphers: ['Caesar', 'Substitution', 'Vigenère'],
  },
  {
    id: 'brute-force-calculator',
    title: 'Brute Force Time Calculator',
    description: 'Calculate time required for brute force attacks on different key sizes',
    category: 'Attack Simulation',
    riskLevel: 'Educational',
    features: ['Key space calculation', 'Time estimation', 'Hardware comparison'],
    icon: <Calculator className="h-6 w-6" />,
    targetCiphers: ['DES', 'AES', 'RSA'],
  },
  {
    id: 'padding-oracle',
    title: 'Padding Oracle Attack Demo',
    description: 'Demonstrate padding oracle vulnerabilities in CBC mode',
    category: 'Modern Attacks',
    riskLevel: 'Demonstration',
    features: ['Step-by-step attack', 'Mitigation strategies', 'Real-world examples'],
    icon: <Target className="h-6 w-6" />,
    targetCiphers: ['AES-CBC', 'Block Ciphers'],
  },
  {
    id: 'timing-attack',
    title: 'Timing Attack Simulation',
    description: 'Show how timing differences can leak cryptographic information',
    category: 'Side-Channel Attacks',
    riskLevel: 'Demonstration',
    features: ['Timing measurement', 'Statistical analysis', 'Countermeasures'],
    icon: <Clock className="h-6 w-6" />,
    targetCiphers: ['RSA', 'ECDSA', 'Hash Functions'],
  },
  {
    id: 'weak-key-detector',
    title: 'Weak Key Detection',
    description: 'Identify potentially weak cryptographic keys and parameters',
    category: 'Key Analysis',
    riskLevel: 'Educational',
    features: ['Entropy analysis', 'Pattern detection', 'Strength scoring'],
    icon: <Eye className="h-6 w-6" />,
    targetCiphers: ['RSA', 'DH', 'ECC'],
  },
  {
    id: 'collision-finder',
    title: 'Hash Collision Finder',
    description: 'Demonstrate hash collision attacks on weak hash functions',
    category: 'Hash Analysis',
    riskLevel: 'Educational',
    features: ['Birthday attack simulation', 'Collision detection', 'Hash comparison'],
    icon: <Lock className="h-6 w-6" />,
    targetCiphers: ['MD5', 'SHA-1', 'Custom Hashes'],
  },
];

const getRiskLevelColor = (riskLevel: string) => {
  switch (riskLevel) {
    case 'Educational':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'Demonstration':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'Advanced':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

const getCategoryColor = (category: string) => {
  switch (category) {
    case 'Classical Cryptanalysis':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case 'Modern Attacks':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    case 'Side-Channel Attacks':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
    case 'Key Analysis':
      return 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200';
    case 'Hash Analysis':
      return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

export default function CryptanalysisPage() {
  const [activeTool, setActiveTool] = useState<string | null>(null);

  const renderActiveTool = () => {
    const LoadingFallback = () => (
      <Card className="min-h-[400px]">
        <CardContent className="flex items-center justify-center p-8">
          <div className="text-center">
            <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-blue-500" />
            <p className="text-lg font-medium text-gray-900 dark:text-white">
              Loading Analysis Tool...
            </p>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
              Preparing cryptanalysis environment
            </p>
          </div>
        </CardContent>
      </Card>
    );

    switch (activeTool) {
      case 'frequency-analysis':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyFrequencyAnalyzer />
          </Suspense>
        );
      case 'brute-force-calculator':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyBruteForceCalculator />
          </Suspense>
        );
      case 'padding-oracle':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyPaddingOracleDemo />
          </Suspense>
        );
      case 'timing-attack':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyTimingAttackSimulator />
          </Suspense>
        );
      case 'weak-key-detector':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyWeakKeyDetector />
          </Suspense>
        );
      case 'collision-finder':
        return (
          <Suspense fallback={<LoadingFallback />}>
            <LazyHashCollisionFinder />
          </Suspense>
        );
      default:
        return null;
    }
  };

  if (activeTool) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={() => setActiveTool(null)}>
            ← Back to Tools
          </Button>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            {analysisTools.find((tool) => tool.id === activeTool)?.title}
          </h2>
        </div>
        {renderActiveTool()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="mb-8 text-center">
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Cryptanalysis Tools
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          Understand cryptographic vulnerabilities through educational demonstrations
        </p>
      </div>

      {/* Educational Warning */}
      <Alert className="border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-800 dark:text-amber-200">
          <strong>Educational Purpose Only:</strong> These tools are designed for learning about
          cryptographic vulnerabilities and should never be used for malicious purposes. Always use
          cryptography ethically and responsibly.
        </AlertDescription>
      </Alert>

      {/* Analysis Tools Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {analysisTools.map((tool) => (
          <Card key={tool.id} className="transition-shadow hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800">{tool.icon}</div>
                  <div className="flex flex-col gap-1">
                    <Badge className={getCategoryColor(tool.category)} variant="secondary">
                      {tool.category}
                    </Badge>
                    <Badge className={getRiskLevelColor(tool.riskLevel)} variant="secondary">
                      {tool.riskLevel}
                    </Badge>
                  </div>
                </div>
              </div>
              <CardTitle className="text-lg">{tool.title}</CardTitle>
              <CardDescription className="text-sm">{tool.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Target Ciphers */}
              <div className="space-y-2">
                <span className="text-sm font-medium">Target Algorithms:</span>
                <div className="flex flex-wrap gap-2">
                  {tool.targetCiphers.map((cipher) => (
                    <Badge key={cipher} variant="outline" className="text-xs">
                      {cipher}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Features */}
              <div className="space-y-2">
                <span className="text-sm font-medium">Features:</span>
                <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
                  {tool.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-gray-400" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Button */}
              <Button className="w-full" onClick={() => setActiveTool(tool.id)}>
                <Shield className="mr-2 h-4 w-4" />
                Launch Analysis Tool
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Security Best Practices */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Understanding Cryptographic Security</CardTitle>
          <CardDescription>
            Learn how these attacks inform modern cryptographic design
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 text-sm text-gray-600 dark:text-gray-300">
            <div>
              <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Why Study Attacks?</h4>
              <p>
                Understanding how cryptographic systems can be broken is essential for building
                secure systems. These educational tools help you learn about historical
                vulnerabilities and how modern cryptography addresses them.
              </p>
            </div>
            <div>
              <h4 className="mb-2 font-medium text-gray-900 dark:text-white">Modern Defenses</h4>
              <ul className="ml-4 space-y-1">
                <li>• Use of authenticated encryption modes (GCM, ChaCha20-Poly1305)</li>
                <li>• Constant-time implementations to prevent timing attacks</li>
                <li>• Proper random number generation and key management</li>
                <li>• Regular security audits and cryptographic reviews</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ethical Guidelines */}
      <Card>
        <CardHeader>
          <CardTitle>Ethical Guidelines</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
            <p>
              <strong>✓ Do:</strong> Use these tools to learn about cryptographic security and
              improve your understanding
            </p>
            <p>
              <strong>✓ Do:</strong> Practice on your own systems and with explicit permission
            </p>
            <p>
              <strong>✗ Don&apos;t:</strong> Use these techniques against systems you don&apos;t own
              or without permission
            </p>
            <p>
              <strong>✗ Don&apos;t:</strong> Apply these methods for malicious purposes or illegal
              activities
            </p>
            <p className="mt-4 text-xs text-gray-500">
              Remember: The goal is education and building better security, not breaking systems.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
