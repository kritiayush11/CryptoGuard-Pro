'use client';

import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Info, Download, RotateCcw } from 'lucide-react';

// English letter frequencies (approximate percentages)
const ENGLISH_FREQUENCIES = {
  A: 8.12,
  B: 1.49,
  C: 2.78,
  D: 4.25,
  E: 12.02,
  F: 2.23,
  G: 2.02,
  H: 6.09,
  I: 6.97,
  J: 0.15,
  K: 0.77,
  L: 4.03,
  M: 2.41,
  N: 6.75,
  O: 7.51,
  P: 1.93,
  Q: 0.1,
  R: 5.99,
  S: 6.33,
  T: 9.06,
  U: 2.76,
  V: 0.98,
  W: 2.36,
  X: 0.15,
  Y: 1.97,
  Z: 0.07,
};

interface FrequencyData {
  letter: string;
  frequency: number;
  expected: number;
  difference: number;
}

interface CipherSuggestion {
  type: string;
  confidence: number;
  reason: string;
  nextSteps: string[];
}

export default function FrequencyAnalyzer() {
  const [inputText, setInputText] = useState('');
  const [showComparison, setShowComparison] = useState(false);

  const generateCipherSuggestions = (
    data: FrequencyData[],
    chiSquared: number,
    totalLetters: number
  ): CipherSuggestion[] => {
    const suggestions: CipherSuggestion[] = [];

    // Check for Caesar cipher patterns
    const mostFrequent = data[0];
    if (mostFrequent && mostFrequent.frequency > 8 && totalLetters > 50) {
      const possibleShift = (mostFrequent.letter.charCodeAt(0) - 'E'.charCodeAt(0) + 26) % 26;
      suggestions.push({
        type: 'Caesar Cipher',
        confidence: Math.min(90, mostFrequent.frequency * 7),
        reason: `Most frequent letter '${mostFrequent.letter}' (${mostFrequent.frequency}%) might be 'E'`,
        nextSteps: [
          `Try Caesar shift of ${possibleShift}`,
          'Test other common letters (T, A, O, I, N)',
          'Look for common word patterns',
        ],
      });
    }

    return suggestions.sort((a, b) => b.confidence - a.confidence);
  };

  const analysis = useMemo(() => {
    if (!inputText.trim()) return null;

    // Count letter frequencies
    const letterCounts: { [key: string]: number } = {};
    const cleanText = inputText.toUpperCase().replace(/[^A-Z]/g, '');
    const totalLetters = cleanText.length;

    // Initialize counts
    for (let i = 65; i <= 90; i++) {
      letterCounts[String.fromCharCode(i)] = 0;
    }

    // Count occurrences
    for (const char of cleanText) {
      if (char >= 'A' && char <= 'Z') {
        letterCounts[char]++;
      }
    }

    // Calculate frequencies and differences
    const frequencyData: FrequencyData[] = Object.entries(letterCounts).map(([letter, count]) => {
      const frequency = totalLetters > 0 ? (count / totalLetters) * 100 : 0;
      const expected = ENGLISH_FREQUENCIES[letter as keyof typeof ENGLISH_FREQUENCIES] || 0;
      return {
        letter,
        frequency: parseFloat(frequency.toFixed(2)),
        expected,
        difference: parseFloat((frequency - expected).toFixed(2)),
      };
    });

    // Sort by frequency (descending)
    frequencyData.sort((a, b) => b.frequency - a.frequency);

    // Calculate chi-squared statistic
    const chiSquared = frequencyData.reduce((sum, data) => {
      const expected = (data.expected / 100) * totalLetters;
      const observed = (data.frequency / 100) * totalLetters;
      return sum + (expected > 0 ? Math.pow(observed - expected, 2) / expected : 0);
    }, 0);

    // Generate cipher suggestions
    const suggestions = generateCipherSuggestions(frequencyData, chiSquared, totalLetters);

    return {
      frequencyData,
      totalLetters,
      chiSquared: parseFloat(chiSquared.toFixed(2)),
      suggestions,
    };
  }, [inputText]);

  const handleReset = () => {
    setInputText('');
    setShowComparison(false);
  };

  const handleExport = () => {
    if (!analysis) return;

    const csvContent = [
      'Letter,Frequency,Expected,Difference',
      ...analysis.frequencyData.map(
        (d) => `${d.letter},${d.frequency},${d.expected},${d.difference}`
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'frequency_analysis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-5 w-5" />
            Frequency Analysis Tool
          </CardTitle>
          <CardDescription>
            Analyze character frequency patterns to identify cipher types and potential weaknesses
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">Encrypted Text</label>
            <Textarea
              placeholder="Enter the encrypted text you want to analyze..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="min-h-[120px] font-mono"
            />
          </div>

          <div className="flex gap-2">
            <Button onClick={() => setShowComparison(!showComparison)} disabled={!analysis}>
              {showComparison ? 'Hide' : 'Show'} English Comparison
            </Button>
            <Button variant="outline" onClick={handleExport} disabled={!analysis}>
              <Download className="mr-2 h-4 w-4" />
              Export CSV
            </Button>
            <Button variant="outline" onClick={handleReset}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>

      {analysis && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Letter Frequency Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.frequencyData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="letter" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="frequency" fill="#3b82f6" />
                    {showComparison && <Bar dataKey="expected" fill="#ef4444" fillOpacity={0.6} />}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <strong>How to interpret results:</strong> Chi-squared values below 30 suggest the
              text follows English patterns closely. Values above 100 indicate significant
              deviation.
            </AlertDescription>
          </Alert>
        </>
      )}
    </div>
  );
}
