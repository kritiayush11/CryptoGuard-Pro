'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  Clock,
  BookOpen,
  Trophy,
  Target,
} from 'lucide-react';
import { tutorialService, TutorialModule, TutorialStep, UserProgress } from '@/lib/services';
import { InteractiveElementRenderer } from './InteractiveElementRenderer';
import { QuizRenderer } from './QuizRenderer';
import { ProgressiveLoader, LazyComponent } from '@/components/ui/progressive-loader';

interface TutorialViewerProps {
  moduleId: string;
  onComplete?: () => void;
  onExit?: () => void;
}

export function TutorialViewer({ moduleId, onComplete, onExit }: TutorialViewerProps) {
  const [module, setModule] = useState<TutorialModule | null>(null);
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stepCompleted, setStepCompleted] = useState(false);

  useEffect(() => {
    loadTutorial();
  }, [moduleId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (module && progress) {
      // Find current step index based on progress
      const currentStep = progress.current_step;
      if (currentStep) {
        const index = module.steps.findIndex((step) => step.id === currentStep);
        if (index >= 0) {
          setCurrentStepIndex(index);
        }
      }
    }
  }, [module, progress]);

  const loadTutorial = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load module and progress in parallel
      const [moduleData, progressData] = await Promise.all([
        tutorialService.getModule(moduleId),
        tutorialService.getProgress(moduleId).catch(() => null), // Progress might not exist yet
      ]);

      setModule(moduleData);

      if (progressData) {
        setProgress(progressData.progress);
      } else {
        // Start the module if no progress exists
        const newProgress = await tutorialService.startModule(moduleId);
        setProgress(newProgress);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tutorial');
    } finally {
      setLoading(false);
    }
  };

  const handleStepComplete = async () => {
    if (!module || !progress) return;

    const currentStep = module.steps[currentStepIndex];
    if (!currentStep) return;

    try {
      const updatedProgress = await tutorialService.completeStep(moduleId, currentStep.id);
      setProgress(updatedProgress);
      setStepCompleted(true);

      // Check if tutorial is complete
      if (updatedProgress.progress_percentage >= 100) {
        onComplete?.();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete step');
    }
  };

  const handleNextStep = () => {
    if (!module) return;

    if (currentStepIndex < module.steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
      setStepCompleted(false);
    }
  };

  const handlePreviousStep = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
      setStepCompleted(false);
    }
  };

  const handleInteractiveComplete = async (
    elementId: string,
    completionData?: Record<string, any>
  ) => {
    if (!module) return;

    const currentStep = module.steps[currentStepIndex];
    if (!currentStep) return;

    try {
      await tutorialService.completeInteractiveElement({
        element_id: elementId,
        module_id: moduleId,
        step_id: currentStep.id,
        completion_data: completionData,
      });

      // Mark step as completed after interactive element
      await handleStepComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to complete interactive element');
    }
  };

  const handleQuizComplete = async (isCorrect: boolean, points: number) => {
    if (isCorrect) {
      await handleStepComplete();
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-b-2 border-blue-600"></div>
          <p>Loading tutorial...</p>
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

  if (!module || !progress) {
    return (
      <Alert className="m-4">
        <AlertDescription>Tutorial not found</AlertDescription>
      </Alert>
    );
  }

  const currentStep = module.steps[currentStepIndex];
  const isStepCompleted = progress.completed_steps.includes(currentStep?.id || '');
  const canProceed = isStepCompleted || stepCompleted;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button variant="outline" size="sm" onClick={onExit}>
            <ChevronLeft className="mr-2 h-4 w-4" />
            Back to Tutorials
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{module.title}</h1>
            <p className="text-gray-600 dark:text-gray-300">{module.description}</p>
          </div>
        </div>
        <Badge className={tutorialService.getDifficultyColor(module.difficulty)}>
          {module.difficulty}
        </Badge>
      </div>

      {/* Progress Bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span>Progress</span>
              <span>{Math.round(progress.progress_percentage)}% Complete</span>
            </div>
            <Progress value={progress.progress_percentage} className="h-2" />

            <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-300">
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1">
                  <BookOpen className="h-4 w-4" />
                  <span>
                    Step {currentStepIndex + 1} of {module.steps.length}
                  </span>
                </div>
                <div className="flex items-center space-x-1">
                  <Clock className="h-4 w-4" />
                  <span>
                    {tutorialService.formatEstimatedTime(currentStep?.estimated_time || 0)}
                  </span>
                </div>
              </div>
              <div className="flex items-center space-x-1">
                <Trophy className="h-4 w-4" />
                <span>
                  {progress.total_score} / {progress.max_possible_score} points
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current Step */}
      {currentStep && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <span>{currentStep.title}</span>
                  {isStepCompleted && <CheckCircle className="h-5 w-5 text-green-600" />}
                </CardTitle>
                <CardDescription>
                  Step {currentStepIndex + 1} of {module.steps.length}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Step Content */}
            <ProgressiveLoader delay={300} priority={currentStepIndex < 3}>
              <div
                className="prose dark:prose-invert max-w-none"
                dangerouslySetInnerHTML={{ __html: currentStep.content.replace(/\n/g, '<br>') }}
              />
            </ProgressiveLoader>

            {/* Interactive Element */}
            {currentStep.interactive_element && (
              <ProgressiveLoader
                delay={500}
                fallback={
                  <div className="animate-pulse rounded-lg border bg-gray-50 p-4 dark:bg-gray-800">
                    <div className="h-32 rounded bg-gray-200 dark:bg-gray-700"></div>
                  </div>
                }
              >
                <div className="rounded-lg border bg-gray-50 p-4 dark:bg-gray-800">
                  <LazyComponent
                    loader={() =>
                      import('./InteractiveElementRenderer').then((m) => ({
                        default: m.InteractiveElementRenderer,
                      }))
                    }
                    props={{
                      element: currentStep.interactive_element,
                      onComplete: handleInteractiveComplete,
                    }}
                    fallback={
                      <div className="animate-pulse">
                        <div className="mb-4 h-24 rounded bg-gray-200 dark:bg-gray-700"></div>
                        <div className="h-8 w-1/3 rounded bg-gray-200 dark:bg-gray-700"></div>
                      </div>
                    }
                  />
                </div>
              </ProgressiveLoader>
            )}

            {/* Quiz */}
            {currentStep.quiz && (
              <ProgressiveLoader
                delay={600}
                fallback={
                  <div className="animate-pulse rounded-lg border bg-blue-50 p-4 dark:bg-blue-900/20">
                    <div className="mb-4 h-24 rounded bg-blue-200 dark:bg-blue-800"></div>
                    <div className="h-8 w-1/2 rounded bg-blue-200 dark:bg-blue-800"></div>
                  </div>
                }
              >
                <div className="rounded-lg border bg-blue-50 p-4 dark:bg-blue-900/20">
                  <LazyComponent
                    loader={() =>
                      import('./QuizRenderer').then((m) => ({ default: m.QuizRenderer }))
                    }
                    props={{
                      quiz: currentStep.quiz,
                      moduleId: moduleId,
                      stepId: currentStep.id,
                      onComplete: handleQuizComplete,
                    }}
                    fallback={
                      <div className="animate-pulse">
                        <div className="mb-4 h-16 rounded bg-blue-200 dark:bg-blue-800"></div>
                        <div className="space-y-2">
                          <div className="h-4 w-3/4 rounded bg-blue-200 dark:bg-blue-800"></div>
                          <div className="h-4 w-1/2 rounded bg-blue-200 dark:bg-blue-800"></div>
                        </div>
                      </div>
                    }
                  />
                </div>
              </ProgressiveLoader>
            )}

            {/* Step Actions */}
            <div className="flex items-center justify-between border-t pt-4">
              <Button
                variant="outline"
                onClick={handlePreviousStep}
                disabled={currentStepIndex === 0}
              >
                <ChevronLeft className="mr-2 h-4 w-4" />
                Previous
              </Button>

              <div className="flex items-center space-x-2">
                {!isStepCompleted &&
                  !stepCompleted &&
                  !currentStep.interactive_element &&
                  !currentStep.quiz && (
                    <Button onClick={handleStepComplete}>
                      <Target className="mr-2 h-4 w-4" />
                      Mark Complete
                    </Button>
                  )}

                <Button
                  onClick={handleNextStep}
                  disabled={!canProceed || currentStepIndex === module.steps.length - 1}
                >
                  Next
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completion Message */}
      {progress.progress_percentage >= 100 && (
        <Alert>
          <Trophy className="h-4 w-4" />
          <AlertDescription>
            Congratulations! You&apos;ve completed the tutorial with a score of{' '}
            {progress.total_score} out of {progress.max_possible_score} points.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
