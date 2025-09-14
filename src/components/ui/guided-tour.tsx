'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, Play, Square, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface TourStep {
  id: string;
  title: string;
  content: string;
  target: string; // CSS selector for the element to highlight
  position: 'top' | 'bottom' | 'left' | 'right';
  action?: 'click' | 'hover' | 'focus' | 'none';
  actionText?: string;
  optional?: boolean;
}

interface GuidedTour {
  id: string;
  title: string;
  description: string;
  category: string;
  estimatedTime: number; // in minutes
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  steps: TourStep[];
}

interface GuidedTourProps {
  tourId: string;
  isActive: boolean;
  onComplete: () => void;
  onCancel: () => void;
}

// Available guided tours
const tours: Record<string, GuidedTour> = {
  'first-time-user': {
    id: 'first-time-user',
    title: 'Welcome to CryptoGuard Pro',
    description: 'A quick introduction to the main features and navigation',
    category: 'Getting Started',
    estimatedTime: 5,
    difficulty: 'beginner',
    steps: [
      {
        id: 'welcome',
        title: 'Welcome!',
        content:
          'Welcome to CryptoGuard Pro! This tour will introduce you to the main features and help you get started.',
        target: 'body',
        position: 'bottom',
        action: 'none',
      },
      {
        id: 'navigation',
        title: 'Main Navigation',
        content:
          'Use the sidebar to navigate between different sections. Each section provides specialized cryptographic tools.',
        target: 'nav[role="navigation"], .sidebar',
        position: 'right',
        action: 'none',
      },
      {
        id: 'dashboard',
        title: 'Dashboard Overview',
        content:
          'The dashboard shows real-time security metrics and provides quick access to common actions.',
        target: '[href="/dashboard"], [data-tour="dashboard"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Click to visit Dashboard',
      },
      {
        id: 'encryption-playground',
        title: 'Encryption Playground',
        content:
          'This is where you can encrypt and decrypt text or files using various algorithms.',
        target: '[href="/encryption"], [data-tour="encryption"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Click to visit Encryption',
      },
      {
        id: 'key-management',
        title: 'Key Management',
        content: 'Generate, store, and manage your cryptographic keys securely in your browser.',
        target: '[href="/keys"], [data-tour="keys"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Click to visit Key Management',
      },
      {
        id: 'help-system',
        title: 'Getting Help',
        content:
          'Look for help icons throughout the interface for contextual assistance. Press Shift+? for keyboard shortcuts.',
        target: '[data-tour="help"], .help-button',
        position: 'left',
        action: 'none',
      },
    ],
  },
  'encryption-basics': {
    id: 'encryption-basics',
    title: 'Encryption Basics',
    description: 'Learn how to encrypt your first piece of data',
    category: 'Encryption',
    estimatedTime: 8,
    difficulty: 'beginner',
    steps: [
      {
        id: 'select-algorithm',
        title: 'Choose an Algorithm',
        content:
          'Start by selecting an encryption algorithm. AES-256-GCM is recommended for most use cases.',
        target: '[data-tour="algorithm-selector"], select[name="algorithm"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Select AES-256-GCM',
      },
      {
        id: 'enter-text',
        title: 'Enter Text to Encrypt',
        content:
          'Type or paste the text you want to encrypt in this area. Try entering "Hello, World!" as an example.',
        target: '[data-tour="text-input"], textarea[name="plaintext"]',
        position: 'top',
        action: 'focus',
        actionText: 'Click to enter text',
      },
      {
        id: 'generate-key',
        title: 'Generate a Key',
        content:
          'Click this button to generate a secure encryption key. The key will be created using cryptographically secure random numbers.',
        target: '[data-tour="generate-key"], button[data-action="generate-key"]',
        position: 'left',
        action: 'click',
        actionText: 'Generate Key',
      },
      {
        id: 'encrypt-data',
        title: 'Encrypt Your Data',
        content:
          'Now click the encrypt button to encrypt your text. The encrypted result will appear in the output area.',
        target: '[data-tour="encrypt-button"], button[data-action="encrypt"]',
        position: 'top',
        action: 'click',
        actionText: 'Encrypt',
      },
      {
        id: 'view-result',
        title: 'View the Result',
        content:
          'Your encrypted data appears here. You can copy it to clipboard or download it as a file.',
        target: '[data-tour="output"], .encryption-output',
        position: 'top',
        action: 'none',
      },
      {
        id: 'decrypt-data',
        title: 'Try Decryption',
        content: 'Switch to decrypt mode to reverse the process and get your original text back.',
        target: '[data-tour="decrypt-tab"], button[data-mode="decrypt"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Switch to Decrypt',
        optional: true,
      },
    ],
  },
  'key-management-tour': {
    id: 'key-management-tour',
    title: 'Key Management Essentials',
    description: 'Learn to generate, store, and manage cryptographic keys',
    category: 'Key Management',
    estimatedTime: 10,
    difficulty: 'intermediate',
    steps: [
      {
        id: 'key-dashboard',
        title: 'Key Dashboard',
        content: 'This dashboard shows all your stored keys, their types, and expiration status.',
        target: '[data-tour="key-dashboard"], .key-list',
        position: 'top',
        action: 'none',
      },
      {
        id: 'generate-new-key',
        title: 'Generate New Key',
        content:
          'Click here to create a new cryptographic key. You can choose the algorithm and key size.',
        target: '[data-tour="new-key"], button[data-action="new-key"]',
        position: 'bottom',
        action: 'click',
        actionText: 'Generate New Key',
      },
      {
        id: 'key-properties',
        title: 'Set Key Properties',
        content:
          'Configure your key properties including algorithm, size, expiration date, and tags for organization.',
        target: '[data-tour="key-form"], .key-generation-form',
        position: 'left',
        action: 'none',
      },
      {
        id: 'save-key',
        title: 'Save Your Key',
        content:
          "Save the key to your browser's secure storage. It will be encrypted and stored locally.",
        target: '[data-tour="save-key"], button[type="submit"]',
        position: 'top',
        action: 'click',
        actionText: 'Save Key',
      },
      {
        id: 'export-key',
        title: 'Export Keys',
        content:
          'You can export keys for backup or sharing. Always use password protection for exported keys.',
        target: '[data-tour="export-key"], button[data-action="export"]',
        position: 'left',
        action: 'none',
        optional: true,
      },
    ],
  },
};

export function GuidedTour({ tourId, isActive, onComplete, onCancel }: GuidedTourProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [highlightedElement, setHighlightedElement] = useState<Element | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const tour = tours[tourId];

  if (!tour || !isActive) {
    return null;
  }

  const currentStep = tour.steps[currentStepIndex];
  const progress = ((currentStepIndex + 1) / tour.steps.length) * 100;

  // Highlight target element
  useEffect(() => {
    if (!currentStep || !isActive) {
      setHighlightedElement(null);
      return;
    }

    const targetElement = document.querySelector(currentStep.target);
    if (targetElement) {
      setHighlightedElement(targetElement);

      // Scroll element into view
      targetElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'center',
      });
    }
  }, [currentStep, isActive]);

  // Position tooltip relative to highlighted element
  useEffect(() => {
    if (!highlightedElement || !tooltipRef.current) return;

    const updateTooltipPosition = () => {
      const rect = highlightedElement.getBoundingClientRect();
      const tooltip = tooltipRef.current!;
      const tooltipRect = tooltip.getBoundingClientRect();

      let top = 0;
      let left = 0;

      switch (currentStep.position) {
        case 'top':
          top = rect.top - tooltipRect.height - 10;
          left = rect.left + (rect.width - tooltipRect.width) / 2;
          break;
        case 'bottom':
          top = rect.bottom + 10;
          left = rect.left + (rect.width - tooltipRect.width) / 2;
          break;
        case 'left':
          top = rect.top + (rect.height - tooltipRect.height) / 2;
          left = rect.left - tooltipRect.width - 10;
          break;
        case 'right':
          top = rect.top + (rect.height - tooltipRect.height) / 2;
          left = rect.right + 10;
          break;
      }

      // Keep tooltip within viewport
      const padding = 10;
      top = Math.max(padding, Math.min(top, window.innerHeight - tooltipRect.height - padding));
      left = Math.max(padding, Math.min(left, window.innerWidth - tooltipRect.width - padding));

      tooltip.style.top = `${top}px`;
      tooltip.style.left = `${left}px`;
    };

    updateTooltipPosition();
    window.addEventListener('resize', updateTooltipPosition);
    window.addEventListener('scroll', updateTooltipPosition);

    return () => {
      window.removeEventListener('resize', updateTooltipPosition);
      window.removeEventListener('scroll', updateTooltipPosition);
    };
  }, [highlightedElement, currentStep]);

  const handleNext = () => {
    if (currentStepIndex < tour.steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleComplete = () => {
    setIsPlaying(false);
    onComplete();
  };

  const handleCancel = () => {
    setIsPlaying(false);
    onCancel();
  };

  const handleRestart = () => {
    setCurrentStepIndex(0);
    setIsPlaying(true);
  };

  const handleStepAction = () => {
    if (currentStep.action === 'click' && highlightedElement) {
      (highlightedElement as HTMLElement).click();
    } else if (currentStep.action === 'focus' && highlightedElement) {
      (highlightedElement as HTMLElement).focus();
    }
  };

  const getHighlightStyle = () => {
    if (!highlightedElement) return {};

    const rect = highlightedElement.getBoundingClientRect();
    return {
      top: rect.top - 4,
      left: rect.left - 4,
      width: rect.width + 8,
      height: rect.height + 8,
    };
  };

  return (
    <>
      {/* Overlay */}
      <div
        ref={overlayRef}
        className="fixed inset-0 z-50 bg-black/50"
        style={{ pointerEvents: isPlaying ? 'auto' : 'none' }}
      >
        {/* Highlight cutout */}
        {highlightedElement && (
          <div
            className="absolute rounded-lg border-2 border-blue-500 bg-transparent shadow-lg"
            style={{
              ...getHighlightStyle(),
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
              pointerEvents: 'none',
            }}
          />
        )}
      </div>

      {/* Tooltip */}
      <div ref={tooltipRef} className="fixed z-50 max-w-sm" style={{ pointerEvents: 'auto' }}>
        <Card className="border-2 border-blue-200 shadow-xl dark:border-blue-800">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Badge variant="outline" className="text-xs">
                  {tour.category}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  Step {currentStepIndex + 1} of {tour.steps.length}
                </Badge>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                className="h-6 w-6 p-0"
                aria-label="Close tour"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div>
              <CardTitle className="text-lg">{currentStep.title}</CardTitle>
              <Progress value={progress} className="mt-2" />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <CardDescription className="text-sm leading-relaxed">
              {currentStep.content}
            </CardDescription>

            {currentStep.action && currentStep.action !== 'none' && (
              <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-950">
                <p className="mb-2 text-sm font-medium text-blue-800 dark:text-blue-200">
                  Try it now:
                </p>
                <Button size="sm" onClick={handleStepAction} className="w-full">
                  {currentStep.actionText || `${currentStep.action} the highlighted element`}
                </Button>
              </div>
            )}

            {currentStep.optional && (
              <div className="text-xs text-muted-foreground">
                This step is optional and can be skipped.
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between border-t pt-2">
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePrevious}
                  disabled={currentStepIndex === 0}
                >
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Previous
                </Button>

                <Button variant="outline" size="sm" onClick={handleRestart} title="Restart tour">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex items-center space-x-2">
                {currentStep.optional && (
                  <Button variant="ghost" size="sm" onClick={handleNext}>
                    Skip
                  </Button>
                )}

                <Button size="sm" onClick={handleNext}>
                  {currentStepIndex === tour.steps.length - 1 ? (
                    <>
                      Complete
                      <Square className="ml-1 h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Next
                      <ChevronRight className="ml-1 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

// Tour launcher component
interface TourLauncherProps {
  availableTours?: string[];
  onStartTour: (tourId: string) => void;
}

export function TourLauncher({
  availableTours = Object.keys(tours),
  onStartTour,
}: TourLauncherProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleStartTour = (tourId: string) => {
    setIsOpen(false);
    onStartTour(tourId);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Guided Tours</h3>
        <Button variant="outline" size="sm" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Hide Tours' : 'Show Tours'}
        </Button>
      </div>

      {isOpen && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {availableTours.map((tourId) => {
            const tour = tours[tourId];
            if (!tour) return null;

            const difficultyColors = {
              beginner: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
              intermediate: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
              advanced: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
            };

            return (
              <Card key={tourId} className="cursor-pointer transition-shadow hover:shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="text-xs">
                      {tour.category}
                    </Badge>
                    <Badge className={`text-xs ${difficultyColors[tour.difficulty]}`}>
                      {tour.difficulty}
                    </Badge>
                  </div>
                  <CardTitle className="text-base">{tour.title}</CardTitle>
                </CardHeader>

                <CardContent className="space-y-3">
                  <CardDescription className="text-sm">{tour.description}</CardDescription>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{tour.steps.length} steps</span>
                    <span>~{tour.estimatedTime} min</span>
                  </div>

                  <Button size="sm" className="w-full" onClick={() => handleStartTour(tourId)}>
                    <Play className="mr-2 h-4 w-4" />
                    Start Tour
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default GuidedTour;
