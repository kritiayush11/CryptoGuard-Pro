"""
Tests for tutorial service
"""

import pytest
from datetime import datetime

from app.services.tutorial_service import TutorialService
from app.models.tutorial import (
    QuizSubmission, InteractiveElementCompletion, DifficultyLevel
)


class TestTutorialService:
    """Tests for TutorialService"""
    
    @pytest.fixture
    def service(self):
        """Create tutorial service instance"""
        return TutorialService()
    
    @pytest.mark.asyncio
    async def test_get_all_modules(self, service):
        """Test getting all tutorial modules"""
        modules = await service.get_all_modules()
        
        assert len(modules) >= 2  # We have at least 2 default modules
        assert all(module.is_published for module in modules)
        
        # Check that modules are sorted by difficulty
        difficulties = [module.difficulty for module in modules]
        expected_order = [DifficultyLevel.BEGINNER, DifficultyLevel.BEGINNER]
        assert difficulties[:2] == expected_order
    
    @pytest.mark.asyncio
    async def test_get_module(self, service):
        """Test getting a specific module"""
        module = await service.get_module("encryption-basics")
        
        assert module is not None
        assert module.id == "encryption-basics"
        assert module.title == "Encryption Fundamentals"
        assert module.difficulty == DifficultyLevel.BEGINNER
        assert len(module.steps) > 0
    
    @pytest.mark.asyncio
    async def test_get_nonexistent_module(self, service):
        """Test getting a non-existent module"""
        module = await service.get_module("nonexistent-module")
        assert module is None
    
    @pytest.mark.asyncio
    async def test_start_module(self, service):
        """Test starting a tutorial module"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        progress = await service.start_module(user_id, module_id)
        
        assert progress.user_id == user_id
        assert progress.module_id == module_id
        assert progress.progress_percentage == 0.0
        assert progress.total_score == 0
        assert progress.max_possible_score > 0  # Should have quiz points
        assert len(progress.completed_steps) == 0
        assert progress.current_step is not None  # Should be first step
    
    @pytest.mark.asyncio
    async def test_start_nonexistent_module(self, service):
        """Test starting a non-existent module"""
        with pytest.raises(ValueError, match="Module nonexistent not found"):
            await service.start_module("test_user", "nonexistent")
    
    @pytest.mark.asyncio
    async def test_complete_step(self, service):
        """Test completing a tutorial step"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module first
        progress = await service.start_module(user_id, module_id)
        initial_step = progress.current_step
        
        # Complete first step
        updated_progress = await service.complete_step(user_id, module_id, initial_step)
        
        assert initial_step in updated_progress.completed_steps
        assert updated_progress.progress_percentage > 0
        assert updated_progress.current_step != initial_step  # Should advance
    
    @pytest.mark.asyncio
    async def test_submit_quiz_correct_answer(self, service):
        """Test submitting a correct quiz answer"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module
        await service.start_module(user_id, module_id)
        
        # Find a step with a quiz
        module = await service.get_module(module_id)
        quiz_step = next((step for step in module.steps if step.quiz), None)
        assert quiz_step is not None
        
        # Submit correct answer
        correct_option = next((opt for opt in quiz_step.quiz.options if opt.is_correct), None)
        submission = QuizSubmission(
            question_id=quiz_step.quiz.id,
            user_answer=correct_option.id,
            module_id=module_id,
            step_id=quiz_step.id
        )
        
        result = await service.submit_quiz(user_id, submission)
        
        assert result.is_correct is True
        assert result.points_earned == quiz_step.quiz.points
        assert result.correct_answer == correct_option.text
    
    @pytest.mark.asyncio
    async def test_submit_quiz_incorrect_answer(self, service):
        """Test submitting an incorrect quiz answer"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module
        await service.start_module(user_id, module_id)
        
        # Find a step with a quiz
        module = await service.get_module(module_id)
        quiz_step = next((step for step in module.steps if step.quiz), None)
        assert quiz_step is not None
        
        # Submit incorrect answer
        incorrect_option = next((opt for opt in quiz_step.quiz.options if not opt.is_correct), None)
        submission = QuizSubmission(
            question_id=quiz_step.quiz.id,
            user_answer=incorrect_option.id,
            module_id=module_id,
            step_id=quiz_step.id
        )
        
        result = await service.submit_quiz(user_id, submission)
        
        assert result.is_correct is False
        assert result.points_earned == 0
    
    @pytest.mark.asyncio
    async def test_complete_interactive_element(self, service):
        """Test completing an interactive element"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module
        await service.start_module(user_id, module_id)
        
        # Find a step with an interactive element
        module = await service.get_module(module_id)
        interactive_step = next((step for step in module.steps if step.interactive_element), None)
        assert interactive_step is not None
        
        completion = InteractiveElementCompletion(
            element_id=interactive_step.interactive_element.id,
            module_id=module_id,
            step_id=interactive_step.id,
            completion_data={"action": "encrypt", "algorithm": "aes-gcm"}
        )
        
        progress = await service.complete_interactive_element(user_id, completion)
        
        assert interactive_step.id in progress.completed_steps
        assert progress.progress_percentage > 0
    
    @pytest.mark.asyncio
    async def test_get_user_progress(self, service):
        """Test getting user progress"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Initially no progress
        progress = await service.get_user_progress(user_id, module_id)
        assert progress is None
        
        # Start module
        await service.start_module(user_id, module_id)
        
        # Now should have progress
        progress = await service.get_user_progress(user_id, module_id)
        assert progress is not None
        assert progress.user_id == user_id
        assert progress.module_id == module_id
    
    @pytest.mark.asyncio
    async def test_get_next_step(self, service):
        """Test getting next step"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module
        progress = await service.start_module(user_id, module_id)
        
        # Get next step
        next_step = await service.get_next_step(user_id, module_id)
        
        assert next_step is not None
        assert next_step.id == progress.current_step
    
    @pytest.mark.asyncio
    async def test_complete_module(self, service):
        """Test completing an entire module"""
        user_id = "test_user"
        module_id = "encryption-basics"
        
        # Start module
        await service.start_module(user_id, module_id)
        
        # Get module to know all steps
        module = await service.get_module(module_id)
        
        # Complete all steps
        for step in module.steps:
            await service.complete_step(user_id, module_id, step.id)
        
        # Check final progress
        progress = await service.get_user_progress(user_id, module_id)
        
        assert progress.progress_percentage >= 100
        assert progress.completed_at is not None
        assert progress.current_step is None  # No next step
        assert len(progress.completed_steps) == len(module.steps)
    
    @pytest.mark.asyncio
    async def test_get_user_module_progress(self, service):
        """Test getting all module progress for a user"""
        user_id = "test_user"
        
        # Start multiple modules
        await service.start_module(user_id, "encryption-basics")
        await service.start_module(user_id, "hash-functions")
        
        # Get all progress
        all_progress = await service.get_user_module_progress(user_id)
        
        assert len(all_progress) == 2
        assert "encryption-basics" in all_progress
        assert "hash-functions" in all_progress