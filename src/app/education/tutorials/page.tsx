'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BookOpen, Clock, Users, Star, Trophy } from 'lucide-react';
import { tutorialService, TutorialModule, UserProgress } from '@/lib/services';
import { LazyTutorialViewer } from '@/components/education/lazy-visualizations';
import {
  ProgressiveContentLoader,
  useProgressiveContent,
} from '@/components/ui/progressive-content-loader';
import { Suspense } from 'react';

export default function TutorialsPage() {
  const [modules, setModules] = useState<TutorialModule[]>([]);
  const [userProgress, setUserProgress] = useState<Record<string, UserProgress>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedModule, setSelectedModule] = useState<string | null>(null);

  // Progressive loading for modules
  const {
    visibleItems: visibleModules,
    hasMore,
    isLoading: loadingMore,
    loadMore,
  } = useProgressiveContent(modules, 4, 4);

  useEffect(() => {
    loadTutorials();
  }, []);

  const loadTutorials = async () => {
    try {
      setLoading(true);
      setError(null);

      // Try to load from API, fallback to mock data if API is unavailable
      try {
        const [modulesData, progressData] = await Promise.all([
          tutorialService.getModules(),
          tutorialService.getUserProgress().catch(() => ({ user_id: 'default_user', modules: {} })),
        ]);

        setModules(modulesData.modules);
        setUserProgress(progressData.modules);
      } catch (apiError) {
        // Fallback to mock data when API is unavailable
        console.log('API unavailable, using mock data');
        const mockModules = [
          {
            id: 'crypto-basics',
            title: 'Cryptography Fundamentals',
            description:
              'Learn the basic concepts of cryptography, including encryption, decryption, and key management.',
            difficulty: 'beginner' as const,
            estimated_time: 45,
            prerequisites: [],
            topics: [
              'Symmetric Encryption',
              'Asymmetric Encryption',
              'Hash Functions',
              'Digital Signatures',
            ],
            steps: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_published: true,
          },
          {
            id: 'aes-deep-dive',
            title: 'Advanced Encryption Standard (AES)',
            description:
              'Deep dive into AES encryption algorithm, its modes of operation, and practical applications.',
            difficulty: 'intermediate' as const,
            estimated_time: 60,
            prerequisites: ['crypto-basics'],
            topics: ['AES Algorithm', 'Block Cipher Modes', 'Key Sizes', 'Security Analysis'],
            steps: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_published: true,
          },
          {
            id: 'rsa-cryptosystem',
            title: 'RSA Cryptosystem',
            description:
              'Understanding RSA public-key cryptography, key generation, and security considerations.',
            difficulty: 'intermediate' as const,
            estimated_time: 75,
            prerequisites: ['crypto-basics'],
            topics: [
              'Public Key Cryptography',
              'RSA Algorithm',
              'Key Generation',
              'Digital Signatures',
            ],
            steps: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_published: true,
          },
          {
            id: 'elliptic-curves',
            title: 'Elliptic Curve Cryptography',
            description:
              'Advanced topic covering elliptic curve cryptography and its advantages over traditional methods.',
            difficulty: 'advanced' as const,
            estimated_time: 90,
            prerequisites: ['crypto-basics', 'rsa-cryptosystem'],
            topics: ['Elliptic Curves', 'ECDSA', 'ECDH', 'Performance Benefits'],
            steps: [],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            is_published: true,
          },
        ];

        setModules(mockModules);
        setUserProgress({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tutorials');
    } finally {
      setLoading(false);
    }
  };

  const handleStartTutorial = async (moduleId: string) => {
    try {
      await tutorialService.startModule(moduleId);
      setSelectedModule(moduleId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start tutorial');
    }
  };

  const handleTutorialComplete = () => {
    // Refresh progress and return to list
    loadTutorials();
    setSelectedModule(null);
  };

  const handleExitTutorial = () => {
    setSelectedModule(null);
  };

  if (selectedModule) {
    return (
      <Suspense
        fallback={
          <div className="flex items-center justify-center p-8">
            <div className="text-center">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
              <p>Loading tutorial content...</p>
            </div>
          </div>
        }
      >
        <LazyTutorialViewer
          moduleId={selectedModule}
          onComplete={handleTutorialComplete}
          onExit={handleExitTutorial}
        />
      </Suspense>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p>Loading tutorials...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert className="m-4">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="mb-8 text-center">
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Interactive Cryptography Tutorials
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          Master cryptography through hands-on learning experiences
        </p>
      </div>

      {/* Tutorial Modules Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {visibleModules.map((module) => {
          const progress = userProgress[module.id];
          const progressPercentage = progress?.progress_percentage || 0;

          return (
            <Card key={module.id} className="transition-shadow hover:shadow-lg">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="mb-2 text-lg">{module.title}</CardTitle>
                    <CardDescription className="text-sm">{module.description}</CardDescription>
                  </div>
                  <Badge className={tutorialService.getDifficultyColor(module.difficulty)}>
                    {module.difficulty}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Progress Bar */}
                {progressPercentage > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Progress</span>
                      <span>{Math.round(progressPercentage)}%</span>
                    </div>
                    <Progress value={progressPercentage} className="h-2" />
                  </div>
                )}

                {/* Module Stats */}
                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-300">
                  <div className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {tutorialService.formatEstimatedTime(module.estimated_time)}
                  </div>
                  <div className="flex items-center gap-1">
                    <BookOpen className="h-4 w-4" />
                    {module.steps.length} steps
                  </div>
                  {progress && (
                    <div className="flex items-center gap-1">
                      <Trophy className="h-4 w-4" />
                      {progress.total_score}/{progress.max_possible_score}
                    </div>
                  )}
                </div>

                {/* Topics */}
                <div className="space-y-2">
                  <span className="text-sm font-medium">Topics covered:</span>
                  <div className="flex flex-wrap gap-2">
                    {module.topics.map((topic) => (
                      <Badge key={topic} variant="secondary" className="text-xs">
                        {topic}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Action Button */}
                <Button className="w-full" onClick={() => handleStartTutorial(module.id)}>
                  <BookOpen className="mr-2 h-4 w-4" />
                  {progressPercentage > 0 ? 'Continue Tutorial' : 'Start Tutorial'}
                </Button>

                {/* Completion Badge */}
                {progressPercentage >= 100 && (
                  <div className="flex justify-center">
                    <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                      <Trophy className="mr-1 h-3 w-3" />
                      Completed
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Load More Button */}
      {hasMore && (
        <div className="text-center">
          <Button
            variant="outline"
            onClick={loadMore}
            disabled={loadingMore}
            className="min-w-[200px]"
          >
            {loadingMore ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-b-2 border-current"></div>
                Loading...
              </>
            ) : (
              <>
                <BookOpen className="mr-2 h-4 w-4" />
                Load More Tutorials
              </>
            )}
          </Button>
        </div>
      )}

      {/* Learning Path Section */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Recommended Learning Path</CardTitle>
          <CardDescription>Follow this sequence for optimal learning experience</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="text-sm text-gray-600 dark:text-gray-300">
              <p className="mb-2">
                <strong>1. Start with Encryption Fundamentals</strong> - Build your foundation
              </p>
              <p className="mb-2">
                <strong>2. Learn Hash Functions & Digital Signatures</strong> - Understand data
                integrity
              </p>
              <p className="mb-2">
                <strong>3. Explore Key Exchange Protocols</strong> - Master secure communication
              </p>
              <p>
                <strong>4. Advance to Modern Cryptography</strong> - Explore cutting-edge concepts
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
