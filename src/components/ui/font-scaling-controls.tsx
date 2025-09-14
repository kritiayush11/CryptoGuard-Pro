'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useFontScaling, FontSize } from '@/lib/hooks/useFontScaling';
import { Minus, Plus, RotateCcw, Type } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FontScalingControlsProps {
  className?: string;
  showLabels?: boolean;
  variant?: 'default' | 'compact' | 'card';
}

export function FontScalingControls({
  className,
  showLabels = true,
  variant = 'default',
}: FontScalingControlsProps) {
  const {
    fontSize,
    canIncrease,
    canDecrease,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    setFontSize,
    getFontSizeLabel,
  } = useFontScaling();

  const fontSizes: FontSize[] = ['xs', 'sm', 'base', 'lg', 'xl', 'xxl'];

  if (variant === 'card') {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Type className="h-5 w-5" />
            Text Size
          </CardTitle>
          <CardDescription>Adjust the text size for better readability</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={decreaseFontSize}
              disabled={!canDecrease}
              aria-label="Decrease font size"
            >
              <Minus className="h-4 w-4" />
              {showLabels && <span className="ml-1">Smaller</span>}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={resetFontSize}
              aria-label="Reset font size to normal"
            >
              <RotateCcw className="h-4 w-4" />
              {showLabels && <span className="ml-1">Reset</span>}
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={increaseFontSize}
              disabled={!canIncrease}
              aria-label="Increase font size"
            >
              <Plus className="h-4 w-4" />
              {showLabels && <span className="ml-1">Larger</span>}
            </Button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">
              Current size: {getFontSizeLabel(fontSize)}
            </label>
            <div className="flex flex-wrap gap-1">
              {fontSizes.map((size) => (
                <Button
                  key={size}
                  variant={fontSize === size ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFontSize(size)}
                  className="text-xs"
                  aria-label={`Set font size to ${getFontSizeLabel(size)}`}
                  aria-pressed={fontSize === size}
                >
                  {getFontSizeLabel(size)}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={cn('flex items-center gap-1', className)}>
        <Button
          variant="ghost"
          size="sm"
          onClick={decreaseFontSize}
          disabled={!canDecrease}
          aria-label="Decrease font size"
          title="Decrease font size (Ctrl + -)"
        >
          <Minus className="h-4 w-4" />
        </Button>

        <span className="min-w-[60px] px-2 text-center text-xs text-muted-foreground">
          {getFontSizeLabel(fontSize)}
        </span>

        <Button
          variant="ghost"
          size="sm"
          onClick={increaseFontSize}
          disabled={!canIncrease}
          aria-label="Increase font size"
          title="Increase font size (Ctrl + =)"
        >
          <Plus className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={resetFontSize}
          aria-label="Reset font size"
          title="Reset font size (Ctrl + 0)"
        >
          <RotateCcw className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Button
        variant="outline"
        size="sm"
        onClick={decreaseFontSize}
        disabled={!canDecrease}
        aria-label="Decrease font size"
        title="Decrease font size (Ctrl + -)"
      >
        <Minus className="h-4 w-4" />
        {showLabels && <span className="ml-1">Smaller</span>}
      </Button>

      <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-1">
        <Type className="h-4 w-4 text-muted-foreground" />
        <span className="min-w-[80px] text-sm font-medium">{getFontSizeLabel(fontSize)}</span>
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={increaseFontSize}
        disabled={!canIncrease}
        aria-label="Increase font size"
        title="Increase font size (Ctrl + =)"
      >
        <Plus className="h-4 w-4" />
        {showLabels && <span className="ml-1">Larger</span>}
      </Button>

      <Button
        variant="outline"
        size="sm"
        onClick={resetFontSize}
        aria-label="Reset font size to normal"
        title="Reset font size (Ctrl + 0)"
      >
        <RotateCcw className="h-4 w-4" />
        {showLabels && <span className="ml-1">Reset</span>}
      </Button>
    </div>
  );
}

export default FontScalingControls;
