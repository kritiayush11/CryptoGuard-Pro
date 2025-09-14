'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Play, Pause, RotateCcw, ChevronRight, ChevronLeft } from 'lucide-react';

interface AESState {
  state: number[][];
  roundKey: number[][];
  round: number;
  step: string;
  description: string;
}

const INITIAL_STATE = [
  [0x32, 0x43, 0xf6, 0xa8],
  [0x88, 0x5a, 0x30, 0x8d],
  [0x31, 0x31, 0x98, 0xa2],
  [0xe0, 0x37, 0x07, 0x34],
];

const ROUND_KEYS = [
  [
    [0x2b, 0x7e, 0x15, 0x16],
    [0x28, 0xae, 0xd2, 0xa6],
    [0xab, 0xf7, 0x15, 0x88],
    [0x09, 0xcf, 0x4f, 0x3c],
  ],
  [
    [0xa0, 0xfa, 0xfe, 0x17],
    [0x88, 0x54, 0x2c, 0xb1],
    [0x23, 0xa3, 0x39, 0x39],
    [0x2a, 0x6c, 0x76, 0x05],
  ],
  // Add more round keys as needed
];

const S_BOX = [
  0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
  0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
  // ... rest of S-box
];

export function AESVisualization() {
  const [currentState, setCurrentState] = useState<AESState>({
    state: INITIAL_STATE.map((row) => [...row]),
    roundKey: ROUND_KEYS[0].map((row) => [...row]),
    round: 0,
    step: 'initial',
    description: 'Initial state with plaintext input',
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1000);
  const [highlightedCells, setHighlightedCells] = useState<Set<string>>(new Set());

  const steps = [
    {
      id: 'initial',
      name: 'Initial State',
      description: 'Starting with plaintext arranged in 4x4 matrix',
    },
    { id: 'addroundkey', name: 'AddRoundKey', description: 'XOR state with round key' },
    { id: 'subbytes', name: 'SubBytes', description: 'Substitute bytes using S-box' },
    { id: 'shiftrows', name: 'ShiftRows', description: 'Cyclically shift rows left' },
    {
      id: 'mixcolumns',
      name: 'MixColumns',
      description: 'Mix columns using matrix multiplication',
    },
    { id: 'final', name: 'Round Complete', description: 'Round transformation complete' },
  ];

  const formatByte = (byte: number) => byte.toString(16).padStart(2, '0').toUpperCase();

  const renderMatrix = (matrix: number[][], title: string, highlight = false) => (
    <div className="space-y-2">
      <h4 className="text-center text-sm font-medium">{title}</h4>
      <div className="grid grid-cols-4 gap-1 rounded-lg border bg-gray-50 p-2 dark:bg-gray-800">
        {matrix.map((row, i) =>
          row.map((byte, j) => (
            <div
              key={`${i}-${j}`}
              className={`
                flex h-12 w-12 items-center justify-center rounded border font-mono text-xs
                ${
                  highlight && highlightedCells.has(`${i}-${j}`)
                    ? 'border-blue-400 bg-blue-200 dark:bg-blue-800'
                    : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-700'
                }
                transition-colors duration-300
              `}
            >
              {formatByte(byte)}
            </div>
          ))
        )}
      </div>
    </div>
  );

  const performSubBytes = (state: number[][]) => {
    return state.map((row) => row.map((byte) => S_BOX[byte] || byte));
  };

  const performShiftRows = (state: number[][]) => {
    const newState = state.map((row) => [...row]);
    // Row 0: no shift
    // Row 1: shift left by 1
    [newState[1][0], newState[1][1], newState[1][2], newState[1][3]] = [
      newState[1][1],
      newState[1][2],
      newState[1][3],
      newState[1][0],
    ];
    // Row 2: shift left by 2
    [newState[2][0], newState[2][1], newState[2][2], newState[2][3]] = [
      newState[2][2],
      newState[2][3],
      newState[2][0],
      newState[2][1],
    ];
    // Row 3: shift left by 3
    [newState[3][0], newState[3][1], newState[3][2], newState[3][3]] = [
      newState[3][3],
      newState[3][0],
      newState[3][1],
      newState[3][2],
    ];
    return newState;
  };

  const performAddRoundKey = (state: number[][], roundKey: number[][]) => {
    return state.map((row, i) => row.map((byte, j) => byte ^ roundKey[i][j]));
  };

  const nextStep = () => {
    const currentStepIndex = steps.findIndex((s) => s.id === currentState.step);
    const nextStepIndex = (currentStepIndex + 1) % steps.length;
    const nextStep = steps[nextStepIndex];

    let newState = [...currentState.state.map((row) => [...row])];
    let newRound = currentState.round;

    // Highlight cells being processed
    setHighlightedCells(new Set());

    switch (nextStep.id) {
      case 'addroundkey':
        newState = performAddRoundKey(newState, currentState.roundKey);
        // Highlight all cells
        setHighlightedCells(
          new Set([
            '0-0',
            '0-1',
            '0-2',
            '0-3',
            '1-0',
            '1-1',
            '1-2',
            '1-3',
            '2-0',
            '2-1',
            '2-2',
            '2-3',
            '3-0',
            '3-1',
            '3-2',
            '3-3',
          ])
        );
        break;
      case 'subbytes':
        newState = performSubBytes(newState);
        setHighlightedCells(
          new Set([
            '0-0',
            '0-1',
            '0-2',
            '0-3',
            '1-0',
            '1-1',
            '1-2',
            '1-3',
            '2-0',
            '2-1',
            '2-2',
            '2-3',
            '3-0',
            '3-1',
            '3-2',
            '3-3',
          ])
        );
        break;
      case 'shiftrows':
        newState = performShiftRows(newState);
        setHighlightedCells(
          new Set([
            '1-0',
            '1-1',
            '1-2',
            '1-3',
            '2-0',
            '2-1',
            '2-2',
            '2-3',
            '3-0',
            '3-1',
            '3-2',
            '3-3',
          ])
        );
        break;
      case 'mixcolumns':
        // Simplified mix columns (in real implementation, this would be proper matrix multiplication)
        setHighlightedCells(new Set(['0-0', '1-0', '2-0', '3-0']));
        break;
      case 'final':
        if (currentState.round < 9) {
          newRound = currentState.round + 1;
        }
        break;
      case 'initial':
        newState = INITIAL_STATE.map((row) => [...row]);
        newRound = 0;
        break;
    }

    setCurrentState({
      state: newState,
      roundKey: ROUND_KEYS[Math.min(newRound, ROUND_KEYS.length - 1)].map((row) => [...row]),
      round: newRound,
      step: nextStep.id,
      description: nextStep.description,
    });
  };

  const prevStep = () => {
    const currentStepIndex = steps.findIndex((s) => s.id === currentState.step);
    const prevStepIndex = currentStepIndex === 0 ? steps.length - 1 : currentStepIndex - 1;
    const prevStep = steps[prevStepIndex];

    setCurrentState((prev) => ({
      ...prev,
      step: prevStep.id,
      description: prevStep.description,
    }));
  };

  const reset = () => {
    setCurrentState({
      state: INITIAL_STATE.map((row) => [...row]),
      roundKey: ROUND_KEYS[0].map((row) => [...row]),
      round: 0,
      step: 'initial',
      description: 'Initial state with plaintext input',
    });
    setIsPlaying(false);
    setHighlightedCells(new Set());
  };

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying) {
      interval = setInterval(nextStep, speed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, speed, currentState.step]);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          AES Encryption Visualization
          <Badge variant="outline">Round {currentState.round + 1}/10</Badge>
        </CardTitle>
        <CardDescription>
          Interactive step-by-step visualization of AES encryption rounds
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button onClick={() => setIsPlaying(!isPlaying)} variant="outline" size="sm">
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button onClick={prevStep} variant="outline" size="sm">
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button onClick={nextStep} variant="outline" size="sm">
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button onClick={reset} variant="outline" size="sm">
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm">Speed:</label>
            <Input
              type="range"
              min="200"
              max="2000"
              step="200"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-20"
            />
            <span className="text-sm text-gray-500">{speed}ms</span>
          </div>
        </div>

        {/* Current Step Info */}
        <div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-900/20">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="secondary">{steps.find((s) => s.id === currentState.step)?.name}</Badge>
          </div>
          <p className="text-sm text-gray-700 dark:text-gray-300">{currentState.description}</p>
        </div>

        {/* Matrices */}
        <div className="grid gap-6 md:grid-cols-2">
          {renderMatrix(currentState.state, 'Current State', true)}
          {renderMatrix(currentState.roundKey, 'Round Key')}
        </div>

        {/* Step Progress */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">AES Round Steps:</h4>
          <div className="flex flex-wrap gap-2">
            {steps.map((step, index) => (
              <Badge
                key={step.id}
                variant={step.id === currentState.step ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() =>
                  setCurrentState((prev) => ({
                    ...prev,
                    step: step.id,
                    description: step.description,
                  }))
                }
              >
                {index + 1}. {step.name}
              </Badge>
            ))}
          </div>
        </div>

        {/* Educational Notes */}
        <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
          <h4 className="mb-2 font-medium">About AES Encryption:</h4>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
            <li>• AES operates on 4×4 byte matrices called states</li>
            <li>
              • Each round applies four transformations: SubBytes, ShiftRows, MixColumns,
              AddRoundKey
            </li>
            <li>• AES-128 uses 10 rounds, AES-192 uses 12 rounds, AES-256 uses 14 rounds</li>
            <li>• The final round omits the MixColumns step</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
