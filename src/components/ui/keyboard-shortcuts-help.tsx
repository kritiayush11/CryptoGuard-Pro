'use client';

import { useEffect, useState } from 'react';
import { useKeyboardShortcutsHelp, KeyboardShortcut } from '@/lib/hooks/useKeyboardShortcuts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface KeyboardShortcutsHelpProps {
  shortcuts: KeyboardShortcut[];
  isOpen: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsHelp({ shortcuts, isOpen, onClose }: KeyboardShortcutsHelpProps) {
  const { formatShortcut, groupShortcutsByCategory } = useKeyboardShortcutsHelp();
  const [groupedShortcuts, setGroupedShortcuts] = useState<Record<string, KeyboardShortcut[]>>({});

  useEffect(() => {
    setGroupedShortcuts(groupShortcutsByCategory(shortcuts));
  }, [shortcuts, groupShortcutsByCategory]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      aria-describedby="shortcuts-description"
    >
      <Card className="max-h-[80vh] w-full max-w-4xl overflow-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle id="shortcuts-title">Keyboard Shortcuts</CardTitle>
              <CardDescription id="shortcuts-description">
                Use these keyboard shortcuts to navigate and interact with the application more
                efficiently.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              aria-label="Close keyboard shortcuts help"
            >
              ✕
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 md:grid-cols-2">
            {Object.entries(groupedShortcuts).map(([category, categoryShortcuts]) => (
              <div key={category}>
                <h3 className="mb-3 text-lg font-semibold text-foreground">{category}</h3>
                <div className="space-y-2">
                  {categoryShortcuts.map((shortcut, index) => (
                    <div
                      key={`${category}-${index}`}
                      className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2"
                    >
                      <span className="text-sm text-muted-foreground">{shortcut.description}</span>
                      <kbd className="rounded border border-border bg-background px-2 py-1 font-mono text-xs">
                        {formatShortcut(shortcut)}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-lg bg-muted/30 p-4">
            <h4 className="mb-2 font-medium">Tips:</h4>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>• Shortcuts work when not typing in form fields</li>
              <li>
                • Press{' '}
                <kbd className="rounded border bg-background px-1 py-0.5 text-xs">Shift + ?</kbd> to
                show this help dialog
              </li>
              <li>
                • Press{' '}
                <kbd className="rounded border bg-background px-1 py-0.5 text-xs">Escape</kbd> to
                close dialogs
              </li>
              <li>
                • Use <kbd className="rounded border bg-background px-1 py-0.5 text-xs">Tab</kbd> to
                navigate between interactive elements
              </li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default KeyboardShortcutsHelp;
