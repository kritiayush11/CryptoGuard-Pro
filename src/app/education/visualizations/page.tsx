'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Play, Eye, BarChart3, Zap, Calculator, Hash, Users, Key } from 'lucide-react';
import { Suspense } from 'react';
import {
  LazyAESVisualization,
  LazyRSAVisualization,
  LazyHashAvalancheVisualization,
  LazyDiffieHellmanVisualization,
  LazyECCVisualization,
  LazyBlockCipherModesVisualization,
} from '@/components/education/lazy-visualizations';
import { Loader2 } from 'lucide-react';

const visualizations = [
  {
    id: 'aes-encryption',
    title: 'AES Encryption Process',
    description: 'Step-by-step visualization of AES encryption rounds',
    type: 'Interactive',
    difficulty: 'Intermediate',
    features: ['Round-by-round breakdown', 'SubBytes visualization', 'Key schedule display'],
    icon: <Zap className="h-6 w-6" />,
    component: LazyAESVisualization,
  },
  {
    id: 'rsa-key-generation',
    title: 'RSA Key Generation',
    description: 'Watch how RSA public and private keys are mathematically generated',
    type: 'Animated',
    difficulty: 'Beginner',
    features: ['Prime number selection', 'Modular arithmetic', 'Key pair creation'],
    icon: <Calculator className="h-6 w-6" />,
    component: LazyRSAVisualization,
  },
  {
    id: 'hash-avalanche',
    title: 'Hash Function Avalanche Effect',
    description: 'Demonstrate how small input changes create dramatic hash changes',
    type: 'Interactive',
    difficulty: 'Beginner',
    features: ['Real-time comparison', 'Bit difference highlighting', 'Multiple algorithms'],
    icon: <Hash className="h-6 w-6" />,
    component: LazyHashAvalancheVisualization,
  },
  {
    id: 'diffie-hellman',
    title: 'Diffie-Hellman Key Exchange',
    description: 'Visualize secure key exchange over an insecure channel',
    type: 'Animated',
    difficulty: 'Intermediate',
    features: ['Color mixing analogy', 'Mathematical operations', 'Security analysis'],
    icon: <Users className="h-6 w-6" />,
    component: LazyDiffieHellmanVisualization,
  },
  {
    id: 'ecc-operations',
    title: 'Elliptic Curve Operations',
    description: 'Interactive elliptic curve point addition and scalar multiplication',
    type: 'Interactive',
    difficulty: 'Advanced',
    features: ['Point plotting', 'Curve visualization', 'Operation animation'],
    icon: <Eye className="h-6 w-6" />,
    component: LazyECCVisualization,
  },
  {
    id: 'block-cipher-modes',
    title: 'Block Cipher Modes of Operation',
    description: 'Compare ECB, CBC, CTR, and GCM modes visually',
    type: 'Comparative',
    difficulty: 'Intermediate',
    features: ['Side-by-side comparison', 'Pattern analysis', 'Security implications'],
    icon: <Key className="h-6 w-6" />,
    component: LazyBlockCipherModesVisualization,
  },
];

const getTypeColor = (type: string) => {
  switch (type) {
    case 'Interactive':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case 'Animated':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    case 'Comparative':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

const getDifficultyColor = (difficulty: string) => {
  switch (difficulty) {
    case 'Beginner':
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'Intermediate':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'Advanced':
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

export default function VisualizationsPage() {
  const [selectedVisualization, setSelectedVisualization] = useState<string | null>(null);

  const selectedViz = visualizations.find((v) => v.id === selectedVisualization);

  if (selectedVisualization && selectedViz) {
    const VisualizationComponent = selectedViz.component;
    return (
      <div className="space-y-6">
        {/* Back Button */}
        <Button onClick={() => setSelectedVisualization(null)} variant="outline" className="mb-4">
          ← Back to Visualizations
        </Button>

        {/* Selected Visualization with Loading */}
        <Suspense
          fallback={
            <Card className="min-h-[500px]">
              <CardContent className="flex items-center justify-center p-8">
                <div className="text-center">
                  <Loader2 className="mx-auto mb-4 h-8 w-8 animate-spin text-blue-500" />
                  <p className="text-lg font-medium text-gray-900 dark:text-white">
                    Loading {selectedViz.title}...
                  </p>
                  <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
                    Preparing interactive visualization
                  </p>
                </div>
              </CardContent>
            </Card>
          }
        >
          <VisualizationComponent />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="mb-8 text-center">
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Algorithm Visualizations
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          See cryptographic algorithms in action through interactive demonstrations
        </p>
      </div>

      {/* Visualizations Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {visualizations.map((viz) => (
          <Card key={viz.id} className="transition-shadow hover:shadow-lg">
            <CardHeader>
              <div className="mb-2 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800">{viz.icon}</div>
                  <div className="flex flex-col gap-1">
                    <Badge className={getTypeColor(viz.type)} variant="secondary">
                      {viz.type}
                    </Badge>
                    <Badge className={getDifficultyColor(viz.difficulty)} variant="secondary">
                      {viz.difficulty}
                    </Badge>
                  </div>
                </div>
              </div>
              <CardTitle className="text-lg">{viz.title}</CardTitle>
              <CardDescription className="text-sm">{viz.description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Features */}
              <div className="space-y-2">
                <span className="text-sm font-medium">Features:</span>
                <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
                  {viz.features.map((feature, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <div className="h-1.5 w-1.5 rounded-full bg-gray-400" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action Button */}
              <Button className="w-full" onClick={() => setSelectedVisualization(viz.id)}>
                <Play className="mr-2 h-4 w-4" />
                Launch Visualization
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Performance Comparison Section */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Algorithm Performance Comparison</CardTitle>
          <CardDescription>
            Interactive charts comparing speed, security, and resource usage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center text-gray-500">
            <BarChart3 className="mx-auto mb-4 h-12 w-12 opacity-50" />
            <p className="mb-2 text-lg font-medium">Performance Benchmarks</p>
            <p className="text-sm">
              Interactive performance comparison charts will be available soon
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Educational Notes */}
      <Card>
        <CardHeader>
          <CardTitle>How to Use Visualizations</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
            <p>
              <strong>Interactive:</strong> Click, drag, and modify parameters to see real-time
              changes
            </p>
            <p>
              <strong>Animated:</strong> Watch step-by-step processes unfold automatically
            </p>
            <p>
              <strong>Comparative:</strong> Side-by-side analysis of different approaches
            </p>
            <p className="mt-4 text-xs text-gray-500">
              All visualizations include detailed explanations and educational context
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
