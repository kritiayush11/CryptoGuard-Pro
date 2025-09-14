'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, HelpCircle, Trophy, Target } from 'lucide-react';
import { QuizQuestion, tutorialService } from '@/lib/services';

interface QuizRendererProps {
  quiz: QuizQuestion;
  moduleId: string;
  stepId: string;
  onComplete: (isCorrect: boolean, points: number) => void;
}

export function QuizRenderer({ quiz, moduleId, stepId, onComplete }: QuizRendererProps) {
  const [selectedAnswer, setSelectedAnswer] = useState<string>('');
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState<{
    is_correct: boolean;
    points_earned: number;
    explanation: string;
    correct_answer: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!selectedAnswer.trim()) return;

    try {
      setLoading(true);

      const submission = {
        question_id: quiz.id,
        user_answer: selectedAnswer,
        module_id: moduleId,
        step_id: stepId,
      };

      const quizResult = await tutorialService.submitQuiz(submission);

      setResult(quizResult);
      setSubmitted(true);

      onComplete(quizResult.is_correct, quizResult.points_earned);
    } catch (err) {
      console.error('Failed to submit quiz:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    setSelectedAnswer('');
    setSubmitted(false);
    setResult(null);
  };

  const renderMultipleChoice = () => (
    <div className="space-y-3">
      {quiz.options.map((option) => (
        <div key={option.id} className="flex items-center space-x-3">
          <input
            type="radio"
            id={`option-${option.id}`}
            name="quiz-answer"
            value={option.id}
            checked={selectedAnswer === option.id}
            onChange={(e) => setSelectedAnswer(e.target.value)}
            disabled={submitted}
            className="h-4 w-4 text-blue-600"
          />
          <label
            htmlFor={`option-${option.id}`}
            className={`flex-1 cursor-pointer rounded-lg border p-3 transition-colors ${
              submitted
                ? option.is_correct
                  ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
                  : selectedAnswer === option.id && !option.is_correct
                    ? 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
                    : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800'
                : selectedAnswer === option.id
                  ? 'border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-900/20'
                  : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800'
            }`}
          >
            <div className="flex items-center justify-between">
              <span>{option.text}</span>
              {submitted && (
                <div className="flex items-center space-x-2">
                  {option.is_correct && <CheckCircle className="h-4 w-4 text-green-600" />}
                  {selectedAnswer === option.id && !option.is_correct && (
                    <XCircle className="h-4 w-4 text-red-600" />
                  )}
                </div>
              )}
            </div>
            {submitted &&
              option.explanation &&
              (selectedAnswer === option.id || option.is_correct) && (
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-300">
                  {option.explanation}
                </div>
              )}
          </label>
        </div>
      ))}
    </div>
  );

  const renderTrueFalse = () => (
    <div className="space-y-3">
      {quiz.options.map((option) => (
        <div key={option.id} className="flex items-center space-x-3">
          <input
            type="radio"
            id={`option-${option.id}`}
            name="quiz-answer"
            value={option.id}
            checked={selectedAnswer === option.id}
            onChange={(e) => setSelectedAnswer(e.target.value)}
            disabled={submitted}
            className="h-4 w-4 text-blue-600"
          />
          <label
            htmlFor={`option-${option.id}`}
            className={`flex-1 cursor-pointer rounded-lg border p-4 text-center font-medium transition-colors ${
              submitted
                ? option.is_correct
                  ? 'border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-900/20 dark:text-green-200'
                  : selectedAnswer === option.id && !option.is_correct
                    ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-200'
                    : 'border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800'
                : selectedAnswer === option.id
                  ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-900/20 dark:text-blue-200'
                  : 'border-gray-200 bg-white hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:hover:bg-gray-800'
            }`}
          >
            <div className="flex items-center justify-center space-x-2">
              <span className="text-lg">{option.text}</span>
              {submitted && option.is_correct && <CheckCircle className="h-5 w-5" />}
              {submitted && selectedAnswer === option.id && !option.is_correct && (
                <XCircle className="h-5 w-5" />
              )}
            </div>
          </label>
        </div>
      ))}
    </div>
  );

  const renderFillInBlank = () => (
    <div className="space-y-4">
      <div>
        <Input
          type="text"
          value={selectedAnswer}
          onChange={(e) => setSelectedAnswer(e.target.value)}
          placeholder="Enter your answer..."
          disabled={submitted}
          className={`text-center text-lg ${
            submitted
              ? result?.is_correct
                ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20'
                : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
              : ''
          }`}
        />
      </div>
      {submitted && (
        <div className="text-center">
          <div
            className={`inline-flex items-center space-x-2 rounded-full px-3 py-1 text-sm ${
              result?.is_correct
                ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-200'
                : 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-200'
            }`}
          >
            {result?.is_correct ? (
              <>
                <CheckCircle className="h-4 w-4" />
                <span>Correct!</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4" />
                <span>Incorrect. The correct answer is: {result?.correct_answer}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderQuestionContent = () => {
    switch (quiz.type) {
      case 'multiple_choice':
        return renderMultipleChoice();
      case 'true_false':
        return renderTrueFalse();
      case 'fill_in_blank':
        return renderFillInBlank();
      default:
        return <div>Question type not supported</div>;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <HelpCircle className="h-5 w-5 text-blue-600" />
          <span>Quiz Question</span>
          <Badge variant="outline" className="ml-auto">
            <Trophy className="mr-1 h-3 w-3" />
            {quiz.points} {quiz.points === 1 ? 'point' : 'points'}
          </Badge>
        </CardTitle>
        <CardDescription className="text-base font-medium">{quiz.question}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {renderQuestionContent()}

        {/* Submit/Retry Button */}
        <div className="flex justify-center">
          {!submitted ? (
            <Button onClick={handleSubmit} disabled={!selectedAnswer.trim() || loading} size="lg">
              <Target className="mr-2 h-4 w-4" />
              {loading ? 'Submitting...' : 'Submit Answer'}
            </Button>
          ) : (
            <div className="space-y-4 text-center">
              {result && (
                <Alert className={result.is_correct ? 'border-green-200' : 'border-red-200'}>
                  <AlertDescription className="text-center">
                    <div className="mb-2 font-medium">
                      {result.is_correct ? 'Correct!' : 'Incorrect'}
                    </div>
                    <div className="text-sm">{result.explanation}</div>
                    {result.points_earned > 0 && (
                      <div className="mt-2">
                        <Badge variant="secondary">+{result.points_earned} points earned</Badge>
                      </div>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {!result?.is_correct && (
                <Button onClick={handleRetry} variant="outline">
                  Try Again
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
