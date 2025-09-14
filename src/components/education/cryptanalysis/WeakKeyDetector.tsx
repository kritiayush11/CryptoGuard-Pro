'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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
import { Shield, AlertTriangle, CheckCircle, XCircle, Eye, RotateCcw } from 'lucide-react';

interface WeakKeyTest {
  name: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  test: (key: string, keyType: KeyType) => { passed: boolean; details: string; score: number };
}

type KeyType = 'rsa_private' | 'rsa_public' | 'ecc_private' | 'symmetric' | 'password';

interface KeyAnalysis {
  keyType: KeyType;
  overallScore: number;
  securityLevel: 'weak' | 'moderate' | 'strong' | 'excellent';
  testResults: Array<{
    test: string;
    passed: boolean;
    severity: string;
    details: string;
    score: number;
  }>;
  recommendations: string[];
}

export default function WeakKeyDetector() {
  const [keyInput, setKeyInput] = useState('');
  const [keyType, setKeyType] = useState<KeyType>('password');
  const [analysis, setAnalysis] = useState<KeyAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const weakKeyTests: Record<KeyType, WeakKeyTest[]> = {
    password: [
      {
        name: 'Length Check',
        description: 'Password should be at least 12 characters long',
        severity: 'high',
        test: (key: string) => {
          const passed = key.length >= 12;
          return {
            passed,
            details: `Password length: ${key.length} characters. ${passed ? 'Good length.' : 'Too short - use at least 12 characters.'}`,
            score: Math.min(100, (key.length / 12) * 40),
          };
        },
      },
      {
        name: 'Character Diversity',
        description: 'Should contain uppercase, lowercase, numbers, and symbols',
        severity: 'medium',
        test: (key: string) => {
          const hasLower = /[a-z]/.test(key);
          const hasUpper = /[A-Z]/.test(key);
          const hasNumber = /[0-9]/.test(key);
          const hasSymbol = /[^a-zA-Z0-9]/.test(key);
          const diversity = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
          const passed = diversity >= 3;
          return {
            passed,
            details: `Character types used: ${diversity}/4 (${hasLower ? 'lowercase ' : ''}${hasUpper ? 'uppercase ' : ''}${hasNumber ? 'numbers ' : ''}${hasSymbol ? 'symbols' : ''})`,
            score: (diversity / 4) * 25,
          };
        },
      },
      {
        name: 'Common Password Check',
        description: 'Should not be a commonly used password',
        severity: 'critical',
        test: (key: string) => {
          const commonPasswords = [
            'password',
            '123456',
            '123456789',
            'qwerty',
            'abc123',
            'password123',
            'admin',
            'letmein',
            'welcome',
            'monkey',
            '1234567890',
            'password1',
            'admin123',
            'root',
            'toor',
            'pass',
            'test',
            'guest',
            'user',
          ];
          const isCommon = commonPasswords.some(
            (common) => key.toLowerCase().includes(common) || common.includes(key.toLowerCase())
          );
          return {
            passed: !isCommon,
            details: isCommon
              ? 'Contains common password patterns'
              : 'No common password patterns detected',
            score: isCommon ? 0 : 20,
          };
        },
      },
      {
        name: 'Entropy Analysis',
        description: 'Password should have sufficient randomness',
        severity: 'medium',
        test: (key: string) => {
          // Calculate Shannon entropy
          const charFreq: { [key: string]: number } = {};
          for (const char of key) {
            charFreq[char] = (charFreq[char] || 0) + 1;
          }

          let entropy = 0;
          for (const freq of Object.values(charFreq)) {
            const p = freq / key.length;
            entropy -= p * Math.log2(p);
          }

          const maxEntropy = Math.log2(key.length);
          const entropyRatio = entropy / maxEntropy;
          const passed = entropyRatio > 0.7;

          return {
            passed,
            details: `Shannon entropy: ${entropy.toFixed(2)} bits (${(entropyRatio * 100).toFixed(1)}% of maximum)`,
            score: entropyRatio * 15,
          };
        },
      },
    ],
    rsa_private: [
      {
        name: 'Key Size Check',
        description: 'RSA keys should be at least 2048 bits',
        severity: 'critical',
        test: (key: string) => {
          // Estimate key size from PEM length (rough approximation)
          const keyData = key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
          const estimatedBits = Math.floor((keyData.length * 6) / 8) * 8; // Base64 to bits approximation
          const passed = estimatedBits >= 2048;
          return {
            passed,
            details: `Estimated key size: ~${estimatedBits} bits. ${passed ? 'Adequate size.' : 'Too small - use at least 2048 bits.'}`,
            score: estimatedBits >= 4096 ? 30 : estimatedBits >= 2048 ? 20 : 0,
          };
        },
      },
      {
        name: 'PEM Format Validation',
        description: 'Key should be in valid PEM format',
        severity: 'low',
        test: (key: string) => {
          const hasPemHeaders = key.includes('-----BEGIN') && key.includes('-----END');
          const hasValidStructure = /-----BEGIN [A-Z ]+-----[\s\S]*-----END [A-Z ]+-----/.test(key);
          const passed = hasPemHeaders && hasValidStructure;
          return {
            passed,
            details: passed ? 'Valid PEM format detected' : 'Invalid or missing PEM format',
            score: passed ? 10 : 0,
          };
        },
      },
      {
        name: 'Weak Prime Detection',
        description: 'Check for known weak prime patterns',
        severity: 'high',
        test: (key: string) => {
          // Simplified check - look for patterns that might indicate weak primes
          const keyData = key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
          const hasRepeatingPatterns = /(.{4,})\1{2,}/.test(keyData);
          const hasLowEntropy =
            keyData.split('').filter((c) => c === 'A' || c === '0').length > keyData.length * 0.3;
          const passed = !hasRepeatingPatterns && !hasLowEntropy;
          return {
            passed,
            details: passed
              ? 'No obvious weak patterns detected'
              : 'Potential weak patterns found in key data',
            score: passed ? 20 : 0,
          };
        },
      },
    ],
    rsa_public: [
      {
        name: 'Key Size Check',
        description: 'RSA public keys should be at least 2048 bits',
        severity: 'high',
        test: (key: string) => {
          const keyData = key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
          const estimatedBits = Math.floor((keyData.length * 6) / 8) * 8;
          const passed = estimatedBits >= 2048;
          return {
            passed,
            details: `Estimated key size: ~${estimatedBits} bits`,
            score: estimatedBits >= 4096 ? 25 : estimatedBits >= 2048 ? 15 : 0,
          };
        },
      },
      {
        name: 'Exponent Check',
        description: 'Should use secure public exponent (typically 65537)',
        severity: 'medium',
        test: (key: string) => {
          // This is a simplified check - real implementation would parse ASN.1
          const hasStandardExponent = key.includes('AQAB'); // Base64 for 65537
          return {
            passed: hasStandardExponent,
            details: hasStandardExponent
              ? 'Standard exponent (65537) detected'
              : 'Non-standard or undetectable exponent',
            score: hasStandardExponent ? 15 : 5,
          };
        },
      },
    ],
    ecc_private: [
      {
        name: 'Curve Validation',
        description: 'Should use secure elliptic curves',
        severity: 'high',
        test: (key: string) => {
          const secureCurves = ['P-256', 'P-384', 'P-521', 'secp256r1', 'secp384r1', 'secp521r1'];
          const hasSecureCurve = secureCurves.some((curve) => key.includes(curve));
          return {
            passed: hasSecureCurve,
            details: hasSecureCurve
              ? 'Secure curve detected'
              : 'Curve not identified or potentially insecure',
            score: hasSecureCurve ? 25 : 0,
          };
        },
      },
      {
        name: 'Key Length Check',
        description: 'ECC keys should be appropriate length for the curve',
        severity: 'medium',
        test: (key: string) => {
          const keyData = key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
          const isAdequateLength = keyData.length >= 100; // Rough check
          return {
            passed: isAdequateLength,
            details: `Key data length: ${keyData.length} characters`,
            score: isAdequateLength ? 20 : 10,
          };
        },
      },
    ],
    symmetric: [
      {
        name: 'Key Length Check',
        description: 'Symmetric keys should be at least 128 bits (32 hex chars)',
        severity: 'critical',
        test: (key: string) => {
          const hexKey = key.replace(/[^0-9a-fA-F]/g, '');
          const bits = hexKey.length * 4;
          const passed = bits >= 128;
          return {
            passed,
            details: `Key length: ${bits} bits (${hexKey.length} hex characters)`,
            score: bits >= 256 ? 30 : bits >= 128 ? 20 : 0,
          };
        },
      },
      {
        name: 'Randomness Check',
        description: 'Key should appear random with good entropy',
        severity: 'high',
        test: (key: string) => {
          const hexKey = key.replace(/[^0-9a-fA-F]/g, '');
          if (hexKey.length === 0) {
            return { passed: false, details: 'No valid hex data found', score: 0 };
          }

          // Check for patterns
          const hasRepeatingPattern = /(.{2,})\1{3,}/.test(hexKey);
          const hasAllSame = /^(.)\1*$/.test(hexKey);
          const hasSequential = /0123456789abcdef|fedcba9876543210/i.test(hexKey);

          const passed = !hasRepeatingPattern && !hasAllSame && !hasSequential;
          return {
            passed,
            details: passed
              ? 'Good randomness detected'
              : 'Patterns detected - key may not be random',
            score: passed ? 25 : 0,
          };
        },
      },
      {
        name: 'Character Distribution',
        description: 'Hex characters should be evenly distributed',
        severity: 'medium',
        test: (key: string) => {
          const hexKey = key.replace(/[^0-9a-fA-F]/g, '').toLowerCase();
          if (hexKey.length < 16) {
            return { passed: false, details: 'Key too short for distribution analysis', score: 0 };
          }

          const charCounts: { [key: string]: number } = {};
          for (const char of hexKey) {
            charCounts[char] = (charCounts[char] || 0) + 1;
          }

          const expectedFreq = hexKey.length / 16;
          const maxDeviation = Math.max(
            ...Object.values(charCounts).map(
              (count) => Math.abs(count - expectedFreq) / expectedFreq
            )
          );

          const passed = maxDeviation < 0.5; // Allow 50% deviation
          return {
            passed,
            details: `Max frequency deviation: ${(maxDeviation * 100).toFixed(1)}%`,
            score: passed ? 15 : 5,
          };
        },
      },
    ],
  };

  const analyzeKey = async () => {
    if (!keyInput.trim()) return;

    setIsAnalyzing(true);

    // Simulate analysis delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const tests = weakKeyTests[keyType];
    const testResults = tests.map((test) => {
      const result = test.test(keyInput, keyType);
      return {
        test: test.name,
        passed: result.passed,
        severity: test.severity,
        details: result.details,
        score: result.score,
      };
    });

    const totalScore = testResults.reduce((sum, result) => sum + result.score, 0);
    const maxScore = tests.reduce((sum, test) => {
      // Estimate max score based on test type
      return (
        sum +
        (test.severity === 'critical'
          ? 30
          : test.severity === 'high'
            ? 25
            : test.severity === 'medium'
              ? 20
              : 15)
      );
    }, 0);

    const overallScore = Math.min(100, (totalScore / maxScore) * 100);

    let securityLevel: 'weak' | 'moderate' | 'strong' | 'excellent';
    if (overallScore < 30) securityLevel = 'weak';
    else if (overallScore < 60) securityLevel = 'moderate';
    else if (overallScore < 85) securityLevel = 'strong';
    else securityLevel = 'excellent';

    const recommendations = generateRecommendations(testResults, keyType);

    setAnalysis({
      keyType,
      overallScore,
      securityLevel,
      testResults,
      recommendations,
    });

    setIsAnalyzing(false);
  };

  const generateRecommendations = (results: any[], keyType: KeyType): string[] => {
    const recommendations: string[] = [];

    const failedTests = results.filter((r) => !r.passed);

    if (keyType === 'password') {
      if (failedTests.some((t) => t.test === 'Length Check')) {
        recommendations.push('Use a longer password (at least 12 characters, preferably 16+)');
      }
      if (failedTests.some((t) => t.test === 'Character Diversity')) {
        recommendations.push('Include uppercase letters, lowercase letters, numbers, and symbols');
      }
      if (failedTests.some((t) => t.test === 'Common Password Check')) {
        recommendations.push('Avoid common passwords and dictionary words');
      }
      if (failedTests.some((t) => t.test === 'Entropy Analysis')) {
        recommendations.push('Use more random characters to increase entropy');
      }
    } else if (keyType.includes('rsa')) {
      if (failedTests.some((t) => t.test === 'Key Size Check')) {
        recommendations.push(
          'Use at least 2048-bit RSA keys (4096-bit recommended for long-term security)'
        );
      }
      if (failedTests.some((t) => t.test === 'Weak Prime Detection')) {
        recommendations.push(
          'Generate new keys using cryptographically secure random number generators'
        );
      }
    } else if (keyType === 'ecc_private') {
      if (failedTests.some((t) => t.test === 'Curve Validation')) {
        recommendations.push('Use NIST-approved curves like P-256, P-384, or P-521');
      }
    } else if (keyType === 'symmetric') {
      if (failedTests.some((t) => t.test === 'Key Length Check')) {
        recommendations.push('Use at least 128-bit keys (256-bit recommended for AES)');
      }
      if (failedTests.some((t) => t.test === 'Randomness Check')) {
        recommendations.push(
          'Generate keys using cryptographically secure random number generators'
        );
      }
    }

    if (recommendations.length === 0) {
      recommendations.push('Key appears to follow security best practices');
    }

    return recommendations;
  };

  const getSecurityLevelColor = (level: string) => {
    switch (level) {
      case 'excellent':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'strong':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'moderate':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'weak':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const reset = () => {
    setKeyInput('');
    setAnalysis(null);
    setKeyType('password');
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Weak Key Detection Tool
          </CardTitle>
          <CardDescription>
            Analyze cryptographic keys and passwords for common weaknesses and security issues
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Key Type</label>
            <Select value={keyType} onValueChange={(value) => setKeyType(value as KeyType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="password">Password</SelectItem>
                <SelectItem value="rsa_private">RSA Private Key</SelectItem>
                <SelectItem value="rsa_public">RSA Public Key</SelectItem>
                <SelectItem value="ecc_private">ECC Private Key</SelectItem>
                <SelectItem value="symmetric">Symmetric Key (Hex)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">
              {keyType === 'password'
                ? 'Password'
                : keyType === 'symmetric'
                  ? 'Key (Hex format)'
                  : 'Key (PEM format)'}
            </label>
            <Textarea
              placeholder={
                keyType === 'password'
                  ? 'Enter password to analyze...'
                  : keyType === 'symmetric'
                    ? 'Enter hex key (e.g., 0123456789abcdef...)'
                    : 'Paste PEM-formatted key here...'
              }
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              className="min-h-[120px] font-mono text-sm"
            />
          </div>

          <div className="flex gap-2">
            <Button onClick={analyzeKey} disabled={!keyInput.trim() || isAnalyzing}>
              <Eye className="mr-2 h-4 w-4" />
              {isAnalyzing ? 'Analyzing...' : 'Analyze Key'}
            </Button>
            <Button onClick={reset} variant="outline">
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset
            </Button>
          </div>

          {isAnalyzing && (
            <div className="space-y-2">
              <div className="text-sm">Analyzing key security...</div>
              <Progress value={undefined} className="w-full" />
            </div>
          )}
        </CardContent>
      </Card>

      {analysis && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Security Analysis Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-medium">Overall Security Score</span>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold">
                      {analysis.overallScore.toFixed(0)}/100
                    </span>
                    <Badge className={getSecurityLevelColor(analysis.securityLevel)}>
                      {analysis.securityLevel.toUpperCase()}
                    </Badge>
                  </div>
                </div>

                <Progress value={analysis.overallScore} className="w-full" />

                <div className="grid grid-cols-2 gap-4 text-center md:grid-cols-4">
                  <div>
                    <div className="text-lg font-bold text-green-600">
                      {analysis.testResults.filter((r) => r.passed).length}
                    </div>
                    <div className="text-sm text-gray-600">Tests Passed</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-red-600">
                      {analysis.testResults.filter((r) => !r.passed).length}
                    </div>
                    <div className="text-sm text-gray-600">Tests Failed</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-orange-600">
                      {
                        analysis.testResults.filter((r) => r.severity === 'critical' && !r.passed)
                          .length
                      }
                    </div>
                    <div className="text-sm text-gray-600">Critical Issues</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold text-blue-600">
                      {analysis.testResults.reduce((sum, r) => sum + r.score, 0).toFixed(0)}
                    </div>
                    <div className="text-sm text-gray-600">Total Score</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Detailed Test Results</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {analysis.testResults.map((result, index) => (
                  <div key={index} className="rounded-lg border p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {result.passed ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600" />
                        )}
                        <span className="font-medium">{result.test}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={getSeverityColor(result.severity)} variant="secondary">
                          {result.severity}
                        </Badge>
                        <span className="font-mono text-sm">{result.score}/30</span>
                      </div>
                    </div>
                    <p className="text-sm text-gray-600">{result.details}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Security Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {analysis.recommendations.map((recommendation, index) => (
                  <div key={index} className="flex items-start gap-2">
                    <div className="mt-2 h-2 w-2 flex-shrink-0 rounded-full bg-blue-500" />
                    <p className="text-sm">{recommendation}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Understanding Key Security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <h4 className="mb-2 font-medium">Common Weaknesses</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Short key lengths that can be brute-forced</li>
              <li>• Predictable patterns or low entropy</li>
              <li>• Use of deprecated algorithms or parameters</li>
              <li>• Keys generated with weak random number generators</li>
            </ul>
          </div>
          <div>
            <h4 className="mb-2 font-medium">Best Practices</h4>
            <ul className="ml-4 space-y-1 text-gray-600">
              <li>• Use cryptographically secure random number generators</li>
              <li>• Follow current key length recommendations</li>
              <li>• Regularly rotate keys and passwords</li>
              <li>• Use established cryptographic libraries</li>
            </ul>
          </div>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Security Note:</strong> This tool provides basic analysis for educational
              purposes. For production systems, use professional security auditing tools and consult
              with cryptographic experts.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
