'use client';

import { useState, useCallback, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
} from 'recharts';
import { Clock, Play, RotateCcw, Shield, AlertTriangle, TrendingUp } from 'lucide-react';

interface TimingMeasurement {
  input: string;
  time: number;
  correct_chars: number;
  iteration: number;
}

interface AttackResult {
  recovered_password: string;
  total_attempts: number;
  success_rate: number;
  measurements: TimingMeasurement[];
}

type VulnerabilityType =
  | 'string_comparison'
  | 'hash_verification'
  | 'rsa_signature'
  | 'constant_time';

interface VulnerabilityConfig {
  name: string;
  description: string;
  target_function: (input: string, secret: string) => { result: boolean; timing: number };
  mitigation: string;
}

export default function TimingAttackSimulator() {
  const [vulnerabilityType, setVulnerabilityType] =
    useState<VulnerabilityType>('string_comparison');
  const [targetSecret, setTargetSecret] = useState('admin123');
  const [isAttacking, setIsAttacking] = useState(false);
  const [attackResult, setAttackResult] = useState<AttackResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [showMitigation, setShowMitigation] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const vulnerabilities: Record<VulnerabilityType, VulnerabilityConfig> = {
    string_comparison: {
      name: 'Vulnerable String Comparison',
      description: 'Early termination in string comparison reveals timing information',
      target_function: (input: string, secret: string) => {
        const startTime = performance.now();

        // Vulnerable comparison - stops at first mismatch
        if (input.length !== secret.length) {
          const endTime = performance.now();
          return { result: false, timing: endTime - startTime };
        }

        for (let i = 0; i < input.length; i++) {
          if (input[i] !== secret[i]) {
            const endTime = performance.now();
            return { result: false, timing: endTime - startTime };
          }
          // Simulate processing time per character
          const dummy = Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes * 1000; // Prevent optimization
        }

        const endTime = performance.now();
        return { result: true, timing: endTime - startTime };
      },
      mitigation: 'Use constant-time comparison functions that always check all characters',
    },
    hash_verification: {
      name: 'Hash Verification Timing',
      description: 'Different timing for hash computation vs comparison',
      target_function: (input: string, secret: string) => {
        const startTime = performance.now();

        // Simulate hash computation (takes time)
        let hash = 0;
        for (let i = 0; i < input.length; i++) {
          hash = ((hash << 5) - hash + input.charCodeAt(i)) & 0xffffffff;
          // Simulate computational delay
          for (let j = 0; j < 1000; j++) {
            Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes;
          }
        }

        // Quick comparison if lengths don't match
        if (input.length !== secret.length) {
          const endTime = performance.now();
          return { result: false, timing: endTime - startTime };
        }

        // Simulate secret hash computation
        let secretHash = 0;
        for (let i = 0; i < secret.length; i++) {
          secretHash = ((secretHash << 5) - secretHash + secret.charCodeAt(i)) & 0xffffffff;
          for (let j = 0; j < 1000; j++) {
            Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes;
          }
        }

        const endTime = performance.now();
        return { result: hash === secretHash, timing: endTime - startTime };
      },
      mitigation: 'Always perform full hash computation regardless of input length',
    },
    rsa_signature: {
      name: 'RSA Signature Timing',
      description: 'RSA private key operations leak timing information',
      target_function: (input: string, secret: string) => {
        const startTime = performance.now();

        // Simulate RSA signature verification with timing leak
        // More matching characters = more computation
        let matchingChars = 0;
        for (let i = 0; i < Math.min(input.length, secret.length); i++) {
          if (input[i] === secret[i]) {
            matchingChars++;
            // Simulate additional computation for correct characters
            for (let j = 0; j < 2000; j++) {
              Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes;
            }
          } else {
            break;
          }
        }

        // Base computation time
        for (let i = 0; i < 5000; i++) {
          Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes;
        }

        const endTime = performance.now();
        return { result: input === secret, timing: endTime - startTime };
      },
      mitigation: 'Use constant-time implementations and blinding techniques',
    },
    constant_time: {
      name: 'Constant-Time Implementation',
      description: 'Properly implemented constant-time comparison',
      target_function: (input: string, secret: string) => {
        const startTime = performance.now();

        // Constant-time comparison
        const maxLength = Math.max(input.length, secret.length);
        let result = input.length === secret.length;

        for (let i = 0; i < maxLength; i++) {
          const a = i < input.length ? input.charCodeAt(i) : 0;
          const b = i < secret.length ? secret.charCodeAt(i) : 0;
          result = result && a === b;

          // Constant work per iteration
          for (let j = 0; j < 1000; j++) {
            Math.random(); // OK for educational/demo purposes // OK for educational/demo purposes;
          }
        }

        const endTime = performance.now();
        return { result, timing: endTime - startTime };
      },
      mitigation: 'This is the secure implementation - timing is independent of input',
    },
  };

  const simulateTimingAttack = useCallback(async () => {
    if (isAttacking) return;

    setIsAttacking(true);
    setAttackResult(null);
    setProgress(0);

    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    const vulnerability = vulnerabilities[vulnerabilityType];
    const measurements: TimingMeasurement[] = [];
    let recoveredPassword = '';
    let totalAttempts = 0;

    try {
      // Character set to try
      const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()';

      // Attack each character position
      for (let position = 0; position < targetSecret.length; position++) {
        if (signal.aborted) break;

        let bestChar = '';
        let maxTime = 0;
        const positionMeasurements: TimingMeasurement[] = [];

        // Try each character at this position
        for (let charIndex = 0; charIndex < charset.length; charIndex++) {
          if (signal.aborted) break;

          const testChar = charset[charIndex];
          const testInput =
            recoveredPassword +
            testChar +
            'x'.repeat(Math.max(0, targetSecret.length - position - 1));

          // Take multiple measurements to reduce noise
          const timings: number[] = [];
          for (let measurement = 0; measurement < 5; measurement++) {
            if (signal.aborted) break;

            const { timing } = vulnerability.target_function(testInput, targetSecret);
            timings.push(timing);
            totalAttempts++;

            // Small delay to prevent browser throttling
            await new Promise((resolve) => setTimeout(resolve, 1));
          }

          if (signal.aborted) break;

          // Use median timing to reduce noise
          timings.sort((a, b) => a - b);
          const medianTiming = timings[Math.floor(timings.length / 2)];

          const correctChars = position + (testChar === targetSecret[position] ? 1 : 0);

          positionMeasurements.push({
            input: testInput,
            time: medianTiming,
            correct_chars: correctChars,
            iteration: totalAttempts,
          });

          if (medianTiming > maxTime) {
            maxTime = medianTiming;
            bestChar = testChar;
          }

          // Update progress
          const overallProgress =
            ((position * charset.length + charIndex + 1) / (targetSecret.length * charset.length)) *
            100;
          setProgress(overallProgress);

          // Update UI periodically
          if (totalAttempts % 10 === 0) {
            setAttackResult({
              recovered_password: recoveredPassword + bestChar,
              total_attempts: totalAttempts,
              success_rate: 0,
              measurements: [...measurements, ...positionMeasurements],
            });
          }
        }

        if (signal.aborted) break;

        recoveredPassword += bestChar;
        measurements.push(...positionMeasurements);

        // Early termination if we found the complete password
        if (recoveredPassword === targetSecret) {
          break;
        }
      }

      if (!signal.aborted) {
        const successRate =
          recoveredPassword === targetSecret
            ? 100
            : (recoveredPassword.length / targetSecret.length) * 100;

        setAttackResult({
          recovered_password: recoveredPassword,
          total_attempts: totalAttempts,
          success_rate: successRate,
          measurements,
        });
      }
    } catch (error) {
      console.error('Attack simulation error:', error);
    } finally {
      setIsAttacking(false);
      setProgress(100);
    }
  }, [vulnerabilityType, targetSecret, isAttacking]);

  const stopAttack = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsAttacking(false);
  };

  const reset = () => {
    stopAttack();
    setAttackResult(null);
    setProgress(0);
    setTargetSecret('admin123');
  };

  const vulnerability = vulnerabilities[vulnerabilityType];

  // Prepare chart data
  const chartData =
    attackResult?.measurements.map((m, index) => ({
      attempt: index + 1,
      timing: m.time,
      correctChars: m.correct_chars,
      input: m.input.substring(0, 10) + (m.input.length > 10 ? '...' : ''),
    })) || [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Timing Attack Simulator
          </CardTitle>
          <CardDescription>
            Demonstrate how timing differences in cryptographic operations can leak sensitive
            information
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Educational Purpose:</strong> This simulation demonstrates timing attack
              principles. Real timing attacks require more sophisticated statistical analysis and
              may need thousands of measurements to be reliable.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Vulnerability Type</label>
              <Select
                value={vulnerabilityType}
                onValueChange={(value) => setVulnerabilityType(value as VulnerabilityType)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(vulnerabilities).map(([key, vuln]) => (
                    <SelectItem key={key} value={key}>
                      <div className="flex flex-col">
                        <span>{vuln.name}</span>
                        <span className="text-xs text-gray-500">{vuln.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Target Secret</label>
              <Input
                value={targetSecret}
                onChange={(e) => setTargetSecret(e.target.value)}
                placeholder="Enter secret to attack..."
                disabled={isAttacking}
                maxLength={20}
              />
            </div>
          </div>

          <div className="rounded-lg bg-gray-50 p-4 dark:bg-gray-800">
            <h4 className="mb-2 font-medium">{vulnerability.name}</h4>
            <p className="mb-2 text-sm text-gray-600">{vulnerability.description}</p>
            <div className="text-xs text-gray-500">
              <strong>Mitigation:</strong> {vulnerability.mitigation}
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={simulateTimingAttack} disabled={isAttacking || !targetSecret}>
              <Play className="mr-2 h-4 w-4" />
              {isAttacking ? 'Attacking...' : 'Start Timing Attack'}
            </Button>
            {isAttacking && (
              <Button onClick={stopAttack} variant="destructive">
                Stop Attack
              </Button>
            )}
            <Button onClick={reset} variant="outline">
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset
            </Button>
          </div>

          {isAttacking && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Attack Progress</span>
                <span>{progress.toFixed(1)}%</span>
              </div>
              <Progress value={progress} className="w-full" />
            </div>
          )}
        </CardContent>
      </Card>

      {attackResult && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Attack Results
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {attackResult.total_attempts}
                  </div>
                  <div className="text-sm text-gray-600">Total Attempts</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {attackResult.success_rate.toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600">Success Rate</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {attackResult.recovered_password.length}
                  </div>
                  <div className="text-sm text-gray-600">Chars Recovered</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {attackResult.measurements.length > 0
                      ? (
                          attackResult.measurements.reduce((sum, m) => sum + m.time, 0) /
                          attackResult.measurements.length
                        ).toFixed(2)
                      : '0'}
                    ms
                  </div>
                  <div className="text-sm text-gray-600">Avg Response Time</div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-sm font-medium">Target Secret:</div>
                  <div className="rounded border border-blue-200 bg-blue-50 p-2 font-mono text-sm dark:border-blue-800 dark:bg-blue-900/20">
                    {targetSecret}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-medium">Recovered Password:</div>
                  <div className="rounded border border-green-200 bg-green-50 p-2 font-mono text-sm dark:border-green-800 dark:bg-green-900/20">
                    {attackResult.recovered_password}
                    {attackResult.recovered_password !== targetSecret && (
                      <span className="text-red-500">
                        {targetSecret.substring(attackResult.recovered_password.length)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Timing Analysis</CardTitle>
              <CardDescription>
                Response times for different inputs - higher times often indicate more correct
                characters
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="correctChars"
                      label={{ value: 'Correct Characters', position: 'insideBottom', offset: -5 }}
                    />
                    <YAxis
                      dataKey="timing"
                      label={{ value: 'Response Time (ms)', angle: -90, position: 'insideLeft' }}
                    />
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        name === 'timing' ? `${value.toFixed(2)}ms` : value,
                        name === 'timing' ? 'Response Time' : 'Correct Chars',
                      ]}
                      labelFormatter={(label, payload) => {
                        const data = payload?.[0]?.payload;
                        return data ? `Input: ${data.input}` : '';
                      }}
                    />
                    <Scatter dataKey="timing" fill="#3b82f6" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Statistical Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 text-sm">
                {vulnerabilityType !== 'constant_time' ? (
                  <>
                    <div className="flex items-center gap-2">
                      <Badge variant="destructive">Vulnerable</Badge>
                      <span>Timing differences are observable and exploitable</span>
                    </div>
                    <div className="text-gray-600">
                      The timing measurements show a correlation between correct characters and
                      response time. An attacker can use this information to gradually recover the
                      secret by choosing inputs that produce the longest response times.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-100 text-green-800">Secure</Badge>
                      <span>Constant-time implementation prevents timing attacks</span>
                    </div>
                    <div className="text-gray-600">
                      The timing measurements show no significant correlation between input
                      correctness and response time. This constant-time implementation successfully
                      prevents timing-based information leakage.
                    </div>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Understanding Timing Attacks
            <Button variant="outline" size="sm" onClick={() => setShowMitigation(!showMitigation)}>
              {showMitigation ? 'Hide' : 'Show'} Countermeasures
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="mb-2 font-medium">How Timing Attacks Work</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Measure response times for different inputs</li>
              <li>• Look for correlations between input properties and timing</li>
              <li>• Use statistical analysis to extract information</li>
              <li>• Gradually recover secrets character by character</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 font-medium">Real-World Examples</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Password verification systems</li>
              <li>• RSA signature generation</li>
              <li>• AES key schedule operations</li>
              <li>• Hash-based authentication</li>
            </ul>
          </div>

          {showMitigation && (
            <div className="space-y-4 border-t pt-4">
              <div>
                <h4 className="mb-2 font-medium text-green-700">✓ Constant-Time Algorithms</h4>
                <p className="text-gray-600">
                  Implement algorithms that take the same amount of time regardless of input values.
                  This prevents timing-based information leakage.
                </p>
              </div>
              <div>
                <h4 className="mb-2 font-medium text-green-700">✓ Blinding Techniques</h4>
                <p className="text-gray-600">
                  Add random delays or use cryptographic blinding to mask timing patterns in
                  operations like RSA signatures.
                </p>
              </div>
              <div>
                <h4 className="mb-2 font-medium text-green-700">✓ Secure Comparison Functions</h4>
                <p className="text-gray-600">
                  Use dedicated constant-time comparison functions for sensitive operations like
                  password verification or MAC validation.
                </p>
              </div>
              <div>
                <h4 className="mb-2 font-medium text-green-700">✓ Statistical Countermeasures</h4>
                <p className="text-gray-600">
                  Add controlled random noise to response times to make statistical analysis more
                  difficult for attackers.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
