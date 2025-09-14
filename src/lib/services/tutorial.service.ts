/**
 * Tutorial service for CryptoGuard Pro frontend
 */

import { apiClient } from '../api/client';

export interface TutorialModule {
  id: string;
  title: string;
  description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_time: number;
  prerequisites: string[];
  topics: string[];
  steps: TutorialStep[];
  created_at: string;
  updated_at: string;
  is_published: boolean;
}

export interface TutorialStep {
  id: string;
  title: string;
  content: string;
  order: number;
  interactive_element?: InteractiveElement;
  quiz?: QuizQuestion;
  estimated_time: number;
}

export interface InteractiveElement {
  id: string;
  type:
    | 'encryption_demo'
    | 'key_generation'
    | 'hash_comparison'
    | 'signature_verification'
    | 'algorithm_visualization';
  title: string;
  description: string;
  config: Record<string, any>;
  required: boolean;
}

export interface QuizQuestion {
  id: string;
  type: 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'code_completion';
  question: string;
  options: QuizOption[];
  correct_answer?: string;
  explanation: string;
  points: number;
}

export interface QuizOption {
  id: string;
  text: string;
  is_correct: boolean;
  explanation?: string;
}

export interface UserProgress {
  user_id: string;
  module_id: string;
  completed_steps: string[];
  current_step?: string;
  progress_percentage: number;
  quiz_scores: Record<string, number>;
  total_score: number;
  max_possible_score: number;
  started_at: string;
  completed_at?: string;
  last_accessed: string;
}

export interface TutorialProgressResponse {
  user_id: string;
  module_id: string;
  progress: UserProgress;
  next_step?: TutorialStep;
}

export interface QuizSubmission {
  question_id: string;
  user_answer: string;
  module_id: string;
  step_id: string;
}

export interface QuizResult {
  question_id: string;
  is_correct: boolean;
  points_earned: number;
  explanation: string;
  user_answer: string;
  correct_answer: string;
}

export interface InteractiveElementCompletion {
  element_id: string;
  module_id: string;
  step_id: string;
  completion_data?: Record<string, any>;
}

export interface TutorialStepResponse {
  step: TutorialStep;
  progress: UserProgress;
  is_completed: boolean;
}

export class TutorialService {
  private baseUrl = '/api/tutorials';

  /**
   * Get all available tutorial modules
   */
  async getModules(
    publishedOnly: boolean = true
  ): Promise<{ modules: TutorialModule[]; total_count: number }> {
    const response = await apiClient.get(`${this.baseUrl}/modules`, {
      params: { published_only: publishedOnly },
    });
    return response.data;
  }

  /**
   * Get a specific tutorial module
   */
  async getModule(moduleId: string): Promise<TutorialModule> {
    const response = await apiClient.get(`${this.baseUrl}/modules/${moduleId}`);
    return response.data;
  }

  /**
   * Start a tutorial module
   */
  async startModule(moduleId: string, userId: string = 'default_user'): Promise<UserProgress> {
    const response = await apiClient.post(`${this.baseUrl}/modules/${moduleId}/start`, null, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Get user progress for a module
   */
  async getProgress(
    moduleId: string,
    userId: string = 'default_user'
  ): Promise<TutorialProgressResponse> {
    const response = await apiClient.get(`${this.baseUrl}/modules/${moduleId}/progress`, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Complete a tutorial step
   */
  async completeStep(
    moduleId: string,
    stepId: string,
    userId: string = 'default_user'
  ): Promise<UserProgress> {
    const response = await apiClient.post(
      `${this.baseUrl}/modules/${moduleId}/steps/${stepId}/complete`,
      null,
      {
        params: { user_id: userId },
      }
    );
    return response.data;
  }

  /**
   * Get a specific tutorial step
   */
  async getStep(
    moduleId: string,
    stepId: string,
    userId: string = 'default_user'
  ): Promise<TutorialStepResponse> {
    const response = await apiClient.get(`${this.baseUrl}/modules/${moduleId}/steps/${stepId}`, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Submit a quiz answer
   */
  async submitQuiz(
    submission: QuizSubmission,
    userId: string = 'default_user'
  ): Promise<QuizResult> {
    const response = await apiClient.post(`${this.baseUrl}/quiz/submit`, submission, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Complete an interactive element
   */
  async completeInteractiveElement(
    completion: InteractiveElementCompletion,
    userId: string = 'default_user'
  ): Promise<UserProgress> {
    const response = await apiClient.post(`${this.baseUrl}/interactive/complete`, completion, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Get all user progress
   */
  async getUserProgress(
    userId: string = 'default_user'
  ): Promise<{ user_id: string; modules: Record<string, UserProgress> }> {
    const response = await apiClient.get(`${this.baseUrl}/progress`, {
      params: { user_id: userId },
    });
    return response.data;
  }

  /**
   * Get difficulty color for UI
   */
  getDifficultyColor(difficulty: string): string {
    switch (difficulty) {
      case 'beginner':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'intermediate':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
      case 'advanced':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  }

  /**
   * Format estimated time for display
   */
  formatEstimatedTime(minutes: number): string {
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (remainingMinutes === 0) {
      return `${hours}h`;
    }
    return `${hours}h ${remainingMinutes}m`;
  }

  /**
   * Calculate progress percentage
   */
  calculateProgress(completedSteps: number, totalSteps: number): number {
    if (totalSteps === 0) return 0;
    return Math.round((completedSteps / totalSteps) * 100);
  }
}

export const tutorialService = new TutorialService();
