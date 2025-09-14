'use client';

import { lazy } from 'react';

// Lazy load all visualization components
export const LazyAESVisualization = lazy(() =>
  import('./visualizations/AESVisualization').then((module) => ({
    default: module.AESVisualization,
  }))
);

export const LazyRSAVisualization = lazy(() =>
  import('./visualizations/RSAVisualization').then((module) => ({
    default: module.RSAVisualization,
  }))
);

export const LazyHashAvalancheVisualization = lazy(() =>
  import('./visualizations/HashAvalancheVisualization').then((module) => ({
    default: module.HashAvalancheVisualization,
  }))
);

export const LazyDiffieHellmanVisualization = lazy(() =>
  import('./visualizations/DiffieHellmanVisualization').then((module) => ({
    default: module.DiffieHellmanVisualization,
  }))
);

export const LazyECCVisualization = lazy(() =>
  import('./visualizations/ECCVisualization').then((module) => ({
    default: module.ECCVisualization,
  }))
);

export const LazyBlockCipherModesVisualization = lazy(() =>
  import('./visualizations/BlockCipherModesVisualization').then((module) => ({
    default: module.BlockCipherModesVisualization,
  }))
);

// Lazy load cryptanalysis components (these are default exports)
export const LazyBruteForceCalculator = lazy(() => import('./cryptanalysis/BruteForceCalculator'));

export const LazyFrequencyAnalyzer = lazy(() => import('./cryptanalysis/FrequencyAnalyzer'));

export const LazyHashCollisionFinder = lazy(() => import('./cryptanalysis/HashCollisionFinder'));

export const LazyPaddingOracleDemo = lazy(() => import('./cryptanalysis/PaddingOracleDemo'));

export const LazyTimingAttackSimulator = lazy(
  () => import('./cryptanalysis/TimingAttackSimulator')
);

export const LazyWeakKeyDetector = lazy(() => import('./cryptanalysis/WeakKeyDetector'));

// Lazy load tutorial components (check if these are named or default exports)
export const LazyTutorialViewer = lazy(() =>
  import('./TutorialViewer').then((module) => ({ default: module.TutorialViewer }))
);

export const LazyQuizRenderer = lazy(() =>
  import('./QuizRenderer').then((module) => ({ default: module.QuizRenderer }))
);

export const LazyInteractiveElementRenderer = lazy(() =>
  import('./InteractiveElementRenderer').then((module) => ({
    default: module.InteractiveElementRenderer,
  }))
);
