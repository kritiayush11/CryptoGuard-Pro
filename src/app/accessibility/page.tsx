'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FontScalingControls } from '@/components/ui/font-scaling-controls';
import { VoiceNavigationControls } from '@/components/ui/voice-navigation-controls';
import { KeyboardShortcutsHelp } from '@/components/ui/keyboard-shortcuts-help';
import { useKeyboardShortcuts, DEFAULT_SHORTCUTS } from '@/lib/hooks/useKeyboardShortcuts';
import { useFontScaling } from '@/lib/hooks/useFontScaling';
import { useHighContrast, useReducedMotion } from '@/lib/hooks/useAccessibility';
import {
  Settings,
  Keyboard,
  Type,
  Volume2,
  Eye,
  Zap,
  HelpCircle,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';

export default function AccessibilityPage() {
  const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
  const { fontSize, getFontSizeLabel } = useFontScaling();
  const { isHighContrast } = useHighContrast();
  const { prefersReducedMotion } = useReducedMotion();

  useKeyboardShortcuts(DEFAULT_SHORTCUTS);

  const accessibilityFeatures = [
    {
      title: 'WCAG 2.1 AA Compliance',
      description: 'Meets Web Content Accessibility Guidelines',
      status: 'active',
      icon: CheckCircle,
    },
    {
      title: 'Screen Reader Support',
      description: 'Compatible with NVDA, JAWS, and VoiceOver',
      status: 'active',
      icon: Volume2,
    },
    {
      title: 'Keyboard Navigation',
      description: 'Full keyboard accessibility with shortcuts',
      status: 'active',
      icon: Keyboard,
    },
    {
      title: 'High Contrast Mode',
      description: isHighContrast ? 'Currently active' : 'Available when needed',
      status: isHighContrast ? 'active' : 'available',
      icon: Eye,
    },
    {
      title: 'Reduced Motion',
      description: prefersReducedMotion ? 'Respecting your preference' : 'Animations enabled',
      status: prefersReducedMotion ? 'active' : 'available',
      icon: Zap,
    },
    {
      title: 'Scalable Text',
      description: `Currently set to ${getFontSizeLabel(fontSize)}`,
      status: fontSize !== 'base' ? 'active' : 'available',
      icon: Type,
    },
  ];

  return (
    <div className="container mx-auto space-y-8 px-4 py-8">
      <div className="space-y-2">
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          <Settings className="h-8 w-8" />
          Accessibility Settings
        </h1>
        <p className="text-muted-foreground">
          Customize your experience with accessibility features and preferences.
        </p>
      </div>

      {/* Accessibility Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Accessibility Features Status</CardTitle>
          <CardDescription>Overview of currently active accessibility features</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accessibilityFeatures.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="flex items-start gap-3 rounded-lg border p-3">
                  <div
                    className={`rounded-md p-2 ${
                      feature.status === 'active'
                        ? 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium">{feature.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{feature.description}</p>
                  </div>
                  {feature.status === 'active' && (
                    <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-500" />
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Font Scaling Controls */}
      <FontScalingControls variant="card" />

      {/* Voice Navigation Controls */}
      <VoiceNavigationControls variant="card" />

      {/* Keyboard Shortcuts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5" />
            Keyboard Shortcuts
          </CardTitle>
          <CardDescription>Navigate efficiently using keyboard shortcuts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button onClick={() => setShowKeyboardHelp(true)} className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4" />
              View All Keyboard Shortcuts
            </Button>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-muted/50 p-3">
                <h4 className="mb-2 text-sm font-medium">Quick Navigation</h4>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Dashboard</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Alt + D</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Encryption</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Alt + E</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Keys</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Alt + K</kbd>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-muted/50 p-3">
                <h4 className="mb-2 text-sm font-medium">Accessibility</h4>
                <div className="space-y-1 text-xs text-muted-foreground">
                  <div className="flex justify-between">
                    <span>Show Help</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Shift + ?</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Increase Font</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Ctrl + =</kbd>
                  </div>
                  <div className="flex justify-between">
                    <span>Toggle Theme</span>
                    <kbd className="rounded border bg-background px-1 py-0.5">Ctrl + Shift + T</kbd>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Accessibility Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5" />
            Accessibility Tips
          </CardTitle>
          <CardDescription>Make the most of the accessibility features</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <h4 className="font-medium">For Screen Reader Users</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>• Use headings to navigate page structure</li>
                  <li>• Form fields have descriptive labels</li>
                  <li>• Status updates are announced automatically</li>
                  <li>• Skip links available at page top</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">For Keyboard Users</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>• Tab through interactive elements</li>
                  <li>• Use arrow keys in menus and lists</li>
                  <li>• Press Enter or Space to activate buttons</li>
                  <li>• Escape key closes dialogs and menus</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Visual Preferences</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>• Adjust font size for comfortable reading</li>
                  <li>• Toggle between light and dark themes</li>
                  <li>• High contrast mode automatically detected</li>
                  <li>• Animations respect motion preferences</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium">Voice Navigation</h4>
                <ul className="space-y-1 text-sm text-muted-foreground">
                  <li>• Say "go home" to navigate to homepage</li>
                  <li>• Use "show help" for available commands</li>
                  <li>• Commands work in supported browsers</li>
                  <li>• Clear speech improves recognition</li>
                </ul>
              </div>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-5 w-5 text-blue-600 dark:text-blue-400" />
                <div>
                  <h4 className="font-medium text-blue-900 dark:text-blue-100">
                    Need Additional Support?
                  </h4>
                  <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                    If you encounter any accessibility barriers or need additional accommodations,
                    please contact our support team. We're committed to making CryptoGuard Pro
                    accessible to everyone.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts Help Modal */}
      <KeyboardShortcutsHelp
        shortcuts={DEFAULT_SHORTCUTS}
        isOpen={showKeyboardHelp}
        onClose={() => setShowKeyboardHelp(false)}
      />
    </div>
  );
}
