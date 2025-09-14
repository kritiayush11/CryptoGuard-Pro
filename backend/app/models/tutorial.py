"""
Tutorial models for CryptoGuard Pro API
"""

from datetime import datetime
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field
from enum import Enum


class DifficultyLevel(str, Enum):
    """Tutorial difficulty levels"""
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class QuestionType(str, Enum):
    """Quiz question types"""
    MULTIPLE_CHOICE = "multiple_choice"
    TRUE_FALSE = "true_false"
    FILL_IN_BLANK = "fill_in_blank"
    CODE_COMPLETION = "code_completion"


class InteractiveElementType(str, Enum):
    """Interactive element types"""
    ENCRYPTION_DEMO = "encryption_demo"
    KEY_GENERATION = "key_generation"
    HASH_COMPARISON = "hash_comparison"
    SIGNATURE_VERIFICATION = "signature_verification"
    ALGORITHM_VISUALIZATION = "algorithm_visualization"


class QuizOption(BaseModel):
    """Quiz question option"""
    id: str = Field(description="Option identifier")
    text: str = Field(description="Option text")
    is_correct: bool = Field(description="Whether this option is correct")
    explanation: Optional[str] = Field(None, description="Explanation for this option")


class QuizQuestion(BaseModel):
    """Quiz question model"""
    id: str = Field(description="Question identifier")
    type: QuestionType = Field(description="Question type")
    question: str = Field(description="Question text")
    options: List[QuizOption] = Field(default_factory=list, description="Question options")
    correct_answer: Optional[str] = Field(None, description="Correct answer for fill-in-blank")
    explanation: str = Field(description="Explanation of the correct answer")
    points: int = Field(default=1, description="Points awarded for correct answer")


class InteractiveElement(BaseModel):
    """Interactive element model"""
    id: str = Field(description="Element identifier")
    type: InteractiveElementType = Field(description="Element type")
    title: str = Field(description="Element title")
    description: str = Field(description="Element description")
    config: Dict[str, Any] = Field(default_factory=dict, description="Element configuration")
    required: bool = Field(default=False, description="Whether completion is required")


class TutorialStep(BaseModel):
    """Tutorial step model"""
    id: str = Field(description="Step identifier")
    title: str = Field(description="Step title")
    content: str = Field(description="Step content (markdown)")
    order: int = Field(description="Step order in tutorial")
    interactive_element: Optional[InteractiveElement] = Field(None, description="Interactive element")
    quiz: Optional[QuizQuestion] = Field(None, description="Quiz question")
    estimated_time: int = Field(default=5, description="Estimated time in minutes")


class TutorialModule(BaseModel):
    """Tutorial module model"""
    id: str = Field(description="Module identifier")
    title: str = Field(description="Module title")
    description: str = Field(description="Module description")
    difficulty: DifficultyLevel = Field(description="Difficulty level")
    estimated_time: int = Field(description="Estimated completion time in minutes")
    prerequisites: List[str] = Field(default_factory=list, description="Required prerequisite modules")
    topics: List[str] = Field(default_factory=list, description="Topics covered")
    steps: List[TutorialStep] = Field(default_factory=list, description="Tutorial steps")
    created_at: datetime = Field(default_factory=datetime.utcnow, description="Creation timestamp")
    updated_at: datetime = Field(default_factory=datetime.utcnow, description="Last update timestamp")
    is_published: bool = Field(default=False, description="Whether module is published")


class UserProgress(BaseModel):
    """User progress model"""
    user_id: str = Field(description="User identifier")
    module_id: str = Field(description="Module identifier")
    completed_steps: List[str] = Field(default_factory=list, description="Completed step IDs")
    current_step: Optional[str] = Field(None, description="Current step ID")
    progress_percentage: float = Field(default=0.0, description="Progress percentage")
    quiz_scores: Dict[str, int] = Field(default_factory=dict, description="Quiz scores by question ID")
    total_score: int = Field(default=0, description="Total score")
    max_possible_score: int = Field(default=0, description="Maximum possible score")
    started_at: datetime = Field(default_factory=datetime.utcnow, description="Start timestamp")
    completed_at: Optional[datetime] = Field(None, description="Completion timestamp")
    last_accessed: datetime = Field(default_factory=datetime.utcnow, description="Last access timestamp")


class TutorialProgressResponse(BaseModel):
    """Tutorial progress response"""
    user_id: str = Field(description="User identifier")
    module_id: str = Field(description="Module identifier")
    progress: UserProgress = Field(description="User progress")
    next_step: Optional[TutorialStep] = Field(None, description="Next step to complete")


class QuizSubmission(BaseModel):
    """Quiz submission model"""
    question_id: str = Field(description="Question identifier")
    user_answer: str = Field(description="User's answer")
    module_id: str = Field(description="Module identifier")
    step_id: str = Field(description="Step identifier")


class QuizResult(BaseModel):
    """Quiz result model"""
    question_id: str = Field(description="Question identifier")
    is_correct: bool = Field(description="Whether answer is correct")
    points_earned: int = Field(description="Points earned")
    explanation: str = Field(description="Explanation of correct answer")
    user_answer: str = Field(description="User's answer")
    correct_answer: str = Field(description="Correct answer")


class InteractiveElementCompletion(BaseModel):
    """Interactive element completion model"""
    element_id: str = Field(description="Element identifier")
    module_id: str = Field(description="Module identifier")
    step_id: str = Field(description="Step identifier")
    completion_data: Dict[str, Any] = Field(default_factory=dict, description="Completion data")


class TutorialModuleListResponse(BaseModel):
    """Tutorial module list response"""
    modules: List[TutorialModule] = Field(description="List of tutorial modules")
    total_count: int = Field(description="Total number of modules")


class TutorialStepResponse(BaseModel):
    """Tutorial step response"""
    step: TutorialStep = Field(description="Tutorial step")
    progress: UserProgress = Field(description="User progress")
    is_completed: bool = Field(description="Whether step is completed")