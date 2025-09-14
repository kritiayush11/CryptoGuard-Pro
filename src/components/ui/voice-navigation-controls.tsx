'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  useVoiceNavigation,
  DEFAULT_VOICE_COMMANDS,
  VoiceCommand,
} from '@/lib/hooks/useVoiceNavigation';
import { Mic, MicOff, Volume2, HelpCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VoiceNavigationControlsProps {
  className?: string;
  commands?: VoiceCommand[];
  variant?: 'default' | 'compact' | 'card';
}

export function VoiceNavigationControls({
  className,
  commands = DEFAULT_VOICE_COMMANDS,
  variant = 'default',
}: VoiceNavigationControlsProps) {
  const [enabled, setEnabled] = useState(false);
  const [showCommands, setShowCommands] = useState(false);

  const {
    isListening,
    isSupported,
    lastCommand,
    confidence,
    error,
    startListening,
    stopListening,
    toggleListening,
  } = useVoiceNavigation(commands, { enabled });

  const handleToggleVoice = () => {
    if (!enabled) {
      setEnabled(true);
      setTimeout(() => startListening(), 100);
    } else {
      setEnabled(false);
      stopListening();
    }
  };

  const groupCommandsByCategory = (commands: VoiceCommand[]) => {
    return commands.reduce(
      (groups, command) => {
        const category = command.category || 'General';
        if (!groups[category]) {
          groups[category] = [];
        }
        groups[category].push(command);
        return groups;
      },
      {} as Record<string, VoiceCommand[]>
    );
  };

  if (!isSupported) {
    return (
      <div className={cn('rounded-lg bg-muted/50 p-4', className)}>
        <p className="text-sm text-muted-foreground">
          Voice navigation is not supported in this browser.
        </p>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <Button
          variant={isListening ? 'default' : 'outline'}
          size="sm"
          onClick={handleToggleVoice}
          disabled={!isSupported}
          aria-label={isListening ? 'Stop voice navigation' : 'Start voice navigation'}
          className={cn(
            'transition-colors',
            isListening && 'bg-red-500 text-white hover:bg-red-600'
          )}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>

        {isListening && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Volume2 className="h-3 w-3 animate-pulse" />
            <span>Listening...</span>
          </div>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowCommands(!showCommands)}
          aria-label="Show voice commands help"
        >
          <HelpCircle className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  if (variant === 'card') {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="h-5 w-5" />
            Voice Navigation
          </CardTitle>
          <CardDescription>Control the application using voice commands</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Button
              variant={isListening ? 'destructive' : 'default'}
              onClick={handleToggleVoice}
              disabled={!isSupported}
              className="flex items-center gap-2"
            >
              {isListening ? (
                <>
                  <MicOff className="h-4 w-4" />
                  Stop Listening
                </>
              ) : (
                <>
                  <Mic className="h-4 w-4" />
                  Start Listening
                </>
              )}
            </Button>

            <Button
              variant="outline"
              onClick={() => setShowCommands(!showCommands)}
              className="flex items-center gap-2"
            >
              <HelpCircle className="h-4 w-4" />
              {showCommands ? 'Hide' : 'Show'} Commands
            </Button>
          </div>

          {isListening && (
            <div className="rounded-md border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
              <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
                <Volume2 className="h-4 w-4 animate-pulse" />
                <span className="font-medium">Listening for commands...</span>
              </div>
              {lastCommand && (
                <p className="mt-1 text-sm text-green-600 dark:text-green-400">
                  Last heard: "{lastCommand}" (confidence: {Math.round(confidence * 100)}%)
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 dark:border-red-800 dark:bg-red-900/20">
              <p className="text-sm text-red-700 dark:text-red-300">Error: {error}</p>
            </div>
          )}

          {showCommands && (
            <div className="space-y-4">
              <h4 className="font-medium">Available Commands:</h4>
              {Object.entries(groupCommandsByCategory(commands)).map(
                ([category, categoryCommands]) => (
                  <div key={category}>
                    <h5 className="mb-2 text-sm font-medium text-muted-foreground">{category}</h5>
                    <div className="space-y-2">
                      {categoryCommands.map((command, index) => (
                        <div
                          key={`${category}-${index}`}
                          className="flex items-start justify-between rounded-md bg-muted/50 p-2"
                        >
                          <div>
                            <p className="text-sm font-medium">"{command.command}"</p>
                            {command.aliases && command.aliases.length > 0 && (
                              <p className="text-xs text-muted-foreground">
                                Also: {command.aliases.map((alias) => `"${alias}"`).join(', ')}
                              </p>
                            )}
                          </div>
                          <p className="max-w-[200px] text-right text-xs text-muted-foreground">
                            {command.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div className="flex items-center gap-2">
        <Button
          variant={isListening ? 'destructive' : 'default'}
          onClick={handleToggleVoice}
          disabled={!isSupported}
          className="flex items-center gap-2"
        >
          {isListening ? (
            <>
              <MicOff className="h-4 w-4" />
              Stop Voice Navigation
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              Start Voice Navigation
            </>
          )}
        </Button>

        <Button
          variant="outline"
          onClick={() => setShowCommands(!showCommands)}
          className="flex items-center gap-2"
        >
          <HelpCircle className="h-4 w-4" />
          Voice Commands
        </Button>
      </div>

      {isListening && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
          <div className="mb-2 flex items-center gap-2 text-green-700 dark:text-green-300">
            <Volume2 className="h-5 w-5 animate-pulse" />
            <span className="font-medium">Voice navigation is active</span>
          </div>
          <p className="text-sm text-green-600 dark:text-green-400">
            Say a command or "help" to see available options.
          </p>
          {lastCommand && (
            <p className="mt-2 text-sm text-green-600 dark:text-green-400">
              Last command: "{lastCommand}" (confidence: {Math.round(confidence * 100)}%)
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-900/20">
          <p className="text-sm text-red-700 dark:text-red-300">Voice navigation error: {error}</p>
        </div>
      )}
    </div>
  );
}

export default VoiceNavigationControls;
