'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, RotateCcw, Plus, X, Eye } from 'lucide-react';

interface Point {
  x: number;
  y: number;
  isInfinity?: boolean;
}

interface ECCState {
  a: number;
  b: number;
  p: number;
  points: Point[];
  selectedPoints: Point[];
  resultPoint: Point | null;
  operation: 'add' | 'double' | 'multiply' | null;
  scalar: number;
  explanation: string;
}

// Simple elliptic curve operations for demonstration
// Using curve y² = x³ + ax + b (mod p)
const DEMO_CURVES = [
  { a: -1, b: 1, p: 23, name: 'y² = x³ - x + 1 (mod 23)' },
  { a: 2, b: 3, p: 17, name: 'y² = x³ + 2x + 3 (mod 17)' },
  { a: 0, b: 7, p: 11, name: 'y² = x³ + 7 (mod 11)' },
];

export function ECCVisualization() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [currentState, setCurrentState] = useState<ECCState>({
    a: -1,
    b: 1,
    p: 23,
    points: [],
    selectedPoints: [],
    resultPoint: null,
    operation: null,
    scalar: 2,
    explanation: 'Select points on the elliptic curve to perform operations',
  });

  const [isAnimating, setIsAnimating] = useState(false);
  const [showCoordinates, setShowCoordinates] = useState(true);

  // Modular arithmetic helpers
  const mod = (n: number, m: number): number => ((n % m) + m) % m;

  const modInverse = (a: number, m: number): number => {
    const extendedGcd = (a: number, b: number): [number, number, number] => {
      if (a === 0) return [b, 0, 1];
      const [gcd, x1, y1] = extendedGcd(b % a, a);
      const x = y1 - Math.floor(b / a) * x1;
      const y = x1;
      return [gcd, x, y];
    };

    const [g, x] = extendedGcd(a, m);
    if (g !== 1) throw new Error('Modular inverse does not exist');
    return mod(x, m);
  };

  // Check if a point is on the curve
  const isOnCurve = (point: Point, a: number, b: number, p: number): boolean => {
    if (point.isInfinity) return true;
    const { x, y } = point;
    const leftSide = mod(y * y, p);
    const rightSide = mod(x * x * x + a * x + b, p);
    return leftSide === rightSide;
  };

  // Generate all points on the curve
  const generateCurvePoints = (a: number, b: number, p: number): Point[] => {
    const points: Point[] = [];

    for (let x = 0; x < p; x++) {
      const rhs = mod(x * x * x + a * x + b, p);

      for (let y = 0; y < p; y++) {
        if (mod(y * y, p) === rhs) {
          points.push({ x, y });
        }
      }
    }

    return points;
  };

  // Point addition on elliptic curve
  const addPoints = (P: Point, Q: Point, a: number, p: number): Point => {
    if (P.isInfinity) return Q;
    if (Q.isInfinity) return P;

    if (P.x === Q.x) {
      if (P.y === Q.y) {
        // Point doubling
        return doublePoint(P, a, p);
      } else {
        // Points are inverses
        return { x: 0, y: 0, isInfinity: true };
      }
    }

    // Regular point addition
    const deltaX = mod(Q.x - P.x, p);
    const deltaY = mod(Q.y - P.y, p);
    const slope = mod(deltaY * modInverse(deltaX, p), p);

    const x3 = mod(slope * slope - P.x - Q.x, p);
    const y3 = mod(slope * (P.x - x3) - P.y, p);

    return { x: x3, y: y3 };
  };

  // Point doubling on elliptic curve
  const doublePoint = (P: Point, a: number, p: number): Point => {
    if (P.isInfinity) return P;

    const numerator = mod(3 * P.x * P.x + a, p);
    const denominator = mod(2 * P.y, p);

    if (denominator === 0) {
      return { x: 0, y: 0, isInfinity: true };
    }

    const slope = mod(numerator * modInverse(denominator, p), p);
    const x3 = mod(slope * slope - 2 * P.x, p);
    const y3 = mod(slope * (P.x - x3) - P.y, p);

    return { x: x3, y: y3 };
  };

  // Scalar multiplication (repeated addition)
  const multiplyPoint = (P: Point, k: number, a: number, p: number): Point => {
    if (k === 0) return { x: 0, y: 0, isInfinity: true };
    if (k === 1) return P;

    let result: Point = { x: 0, y: 0, isInfinity: true };
    let addend = P;

    while (k > 0) {
      if (k % 2 === 1) {
        result = addPoints(result, addend, a, p);
      }
      addend = doublePoint(addend, a, p);
      k = Math.floor(k / 2);
    }

    return result;
  };

  // Canvas drawing functions
  const drawCurve = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 40;
    const gridSize = (width - 2 * padding) / currentState.p;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw grid
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;

    for (let i = 0; i <= currentState.p; i++) {
      const x = padding + i * gridSize;
      const y = padding + i * gridSize;

      // Vertical lines
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, height - padding);
      ctx.stroke();

      // Horizontal lines
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }

    // Draw axes labels
    ctx.fillStyle = '#6b7280';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';

    for (let i = 0; i <= currentState.p; i++) {
      const x = padding + i * gridSize;
      const y = padding + i * gridSize;

      // X-axis labels
      ctx.fillText(i.toString(), x, height - padding + 20);

      // Y-axis labels
      ctx.save();
      ctx.textAlign = 'right';
      ctx.fillText(i.toString(), padding - 10, y + 4);
      ctx.restore();
    }

    // Draw curve points
    currentState.points.forEach((point) => {
      const x = padding + point.x * gridSize;
      const y = height - padding - point.y * gridSize;

      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fill();

      if (showCoordinates) {
        ctx.fillStyle = '#1f2937';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`(${point.x},${point.y})`, x, y - 10);
      }
    });

    // Highlight selected points
    currentState.selectedPoints.forEach((point, index) => {
      const x = padding + point.x * gridSize;
      const y = height - padding - point.y * gridSize;

      ctx.strokeStyle = index === 0 ? '#ef4444' : '#10b981';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, 2 * Math.PI);
      ctx.stroke();
    });

    // Draw result point
    if (currentState.resultPoint && !currentState.resultPoint.isInfinity) {
      const x = padding + currentState.resultPoint.x * gridSize;
      const y = height - padding - currentState.resultPoint.y * gridSize;

      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, 2 * Math.PI);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('R', x, y + 4);
    }
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const padding = 40;
    const gridSize = (canvas.width - 2 * padding) / currentState.p;

    // Convert canvas coordinates to curve coordinates
    const curveX = Math.round((x - padding) / gridSize);
    const curveY = Math.round((canvas.height - padding - y) / gridSize);

    // Find the closest point on the curve
    const clickedPoint = currentState.points.find(
      (point) => point.x === curveX && point.y === curveY
    );

    if (clickedPoint) {
      setCurrentState((prev) => {
        const newSelectedPoints = [...prev.selectedPoints];

        // Remove if already selected
        const existingIndex = newSelectedPoints.findIndex(
          (p) => p.x === clickedPoint.x && p.y === clickedPoint.y
        );

        if (existingIndex >= 0) {
          newSelectedPoints.splice(existingIndex, 1);
        } else if (newSelectedPoints.length < 2) {
          newSelectedPoints.push(clickedPoint);
        } else {
          // Replace the first point if we already have 2
          newSelectedPoints[0] = newSelectedPoints[1];
          newSelectedPoints[1] = clickedPoint;
        }

        return {
          ...prev,
          selectedPoints: newSelectedPoints,
          resultPoint: null,
          explanation:
            newSelectedPoints.length === 0
              ? 'Select points on the elliptic curve to perform operations'
              : newSelectedPoints.length === 1
                ? 'Select another point or perform point doubling'
                : 'Two points selected. Choose an operation.',
        };
      });
    }
  };

  const performOperation = (operation: 'add' | 'double' | 'multiply') => {
    const { selectedPoints, a, p, scalar } = currentState;

    let result: Point | null = null;
    let explanation = '';

    switch (operation) {
      case 'add':
        if (selectedPoints.length === 2) {
          result = addPoints(selectedPoints[0], selectedPoints[1], a, p);
          explanation = `Point addition: (${selectedPoints[0].x},${selectedPoints[0].y}) + (${selectedPoints[1].x},${selectedPoints[1].y}) = ${
            result.isInfinity ? '∞' : `(${result.x},${result.y})`
          }`;
        }
        break;

      case 'double':
        if (selectedPoints.length >= 1) {
          result = doublePoint(selectedPoints[0], a, p);
          explanation = `Point doubling: 2 × (${selectedPoints[0].x},${selectedPoints[0].y}) = ${
            result.isInfinity ? '∞' : `(${result.x},${result.y})`
          }`;
        }
        break;

      case 'multiply':
        if (selectedPoints.length >= 1) {
          result = multiplyPoint(selectedPoints[0], scalar, a, p);
          explanation = `Scalar multiplication: ${scalar} × (${selectedPoints[0].x},${selectedPoints[0].y}) = ${
            result.isInfinity ? '∞' : `(${result.x},${result.y})`
          }`;
        }
        break;
    }

    setCurrentState((prev) => ({
      ...prev,
      resultPoint: result,
      operation,
      explanation,
    }));
  };

  const loadCurve = (curveIndex: number) => {
    const curve = DEMO_CURVES[curveIndex];
    const points = generateCurvePoints(curve.a, curve.b, curve.p);

    setCurrentState({
      a: curve.a,
      b: curve.b,
      p: curve.p,
      points,
      selectedPoints: [],
      resultPoint: null,
      operation: null,
      scalar: 2,
      explanation: `Loaded curve: ${curve.name}. Click on points to select them.`,
    });
  };

  const reset = () => {
    setCurrentState((prev) => ({
      ...prev,
      selectedPoints: [],
      resultPoint: null,
      operation: null,
      explanation: 'Select points on the elliptic curve to perform operations',
    }));
  };

  useEffect(() => {
    // Initialize with first curve
    loadCurve(0);
  }, []);

  useEffect(() => {
    drawCurve();
  }, [currentState, showCoordinates]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Elliptic Curve Operations Visualization
        </CardTitle>
        <CardDescription>
          Interactive demonstration of elliptic curve point addition and scalar multiplication
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <label className="text-sm">Curve:</label>
            <select
              onChange={(e) => loadCurve(Number(e.target.value))}
              className="rounded border px-2 py-1 text-sm"
            >
              {DEMO_CURVES.map((curve, index) => (
                <option key={index} value={index}>
                  {curve.name}
                </option>
              ))}
            </select>
          </div>

          <Button onClick={reset} variant="outline" size="sm">
            <RotateCcw className="h-4 w-4" />
          </Button>

          <Button onClick={() => setShowCoordinates(!showCoordinates)} variant="outline" size="sm">
            <Eye className="mr-2 h-4 w-4" />
            {showCoordinates ? 'Hide' : 'Show'} Coordinates
          </Button>
        </div>

        {/* Current State Info */}
        <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="secondary">
              Curve: y² = x³ {currentState.a >= 0 ? '+' : ''}
              {currentState.a}x {currentState.b >= 0 ? '+' : ''}
              {currentState.b} (mod {currentState.p})
            </Badge>
          </div>
          <p className="text-sm text-gray-700 dark:text-gray-300">{currentState.explanation}</p>
        </div>

        {/* Canvas */}
        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={600}
            height={600}
            onClick={handleCanvasClick}
            className="cursor-crosshair border border-gray-300 dark:border-gray-600"
            style={{ maxWidth: '100%', height: 'auto' }}
          />
        </div>

        {/* Operations */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <h4 className="font-medium">Point Addition</h4>
            <Button
              onClick={() => performOperation('add')}
              disabled={currentState.selectedPoints.length !== 2}
              className="w-full"
              size="sm"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Points
            </Button>
            <p className="text-xs text-gray-500">Select 2 points to add them</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Point Doubling</h4>
            <Button
              onClick={() => performOperation('double')}
              disabled={currentState.selectedPoints.length === 0}
              className="w-full"
              size="sm"
            >
              <X className="mr-2 h-4 w-4" />
              Double Point
            </Button>
            <p className="text-xs text-gray-500">Select 1 point to double it</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium">Scalar Multiplication</h4>
            <div className="flex gap-2">
              <Input
                type="number"
                value={currentState.scalar}
                onChange={(e) =>
                  setCurrentState((prev) => ({ ...prev, scalar: Number(e.target.value) }))
                }
                min="1"
                max="20"
                className="w-16 text-sm"
              />
              <Button
                onClick={() => performOperation('multiply')}
                disabled={currentState.selectedPoints.length === 0}
                className="flex-1"
                size="sm"
              >
                Multiply
              </Button>
            </div>
            <p className="text-xs text-gray-500">Multiply selected point by scalar</p>
          </div>
        </div>

        {/* Selected Points Info */}
        {currentState.selectedPoints.length > 0 && (
          <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
            <h4 className="mb-2 font-medium">Selected Points:</h4>
            <div className="flex flex-wrap gap-2">
              {currentState.selectedPoints.map((point, index) => (
                <Badge key={index} variant="outline">
                  P{index + 1}: ({point.x}, {point.y})
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Result */}
        {currentState.resultPoint && (
          <div className="rounded-lg border border-purple-200 bg-purple-50 p-4 dark:border-purple-800 dark:bg-purple-900/20">
            <h4 className="mb-2 font-medium text-purple-800 dark:text-purple-200">Result:</h4>
            <p className="text-sm text-purple-700 dark:text-purple-300">
              {currentState.resultPoint.isInfinity
                ? 'Point at infinity (∞)'
                : `(${currentState.resultPoint.x}, ${currentState.resultPoint.y})`}
            </p>
          </div>
        )}

        {/* Educational Notes */}
        <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">About Elliptic Curve Operations:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• Points on the curve form a mathematical group under addition</li>
            <li>• Point addition has geometric interpretation: draw line through two points</li>
            <li>• Point doubling: tangent line at the point intersects curve at third point</li>
            <li>• Scalar multiplication: repeated point addition (k × P = P + P + ... + P)</li>
            <li>• ECC security relies on discrete logarithm problem being hard</li>
            <li>• Red circle = first selected point, Green circle = second selected point</li>
            <li>• Purple circle with 'R' = result of operation</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
