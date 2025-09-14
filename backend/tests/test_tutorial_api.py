"""
Tests for tutorial API endpoints
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.models.tutorial import (
    TutorialModule, UserProgress, QuizSubmission, InteractiveElementCompletion,
    DifficultyLevel
)


class TestTutorialAPI:
    """Tests for tutorial API endpoints"""
    
    @pytest.fixture
    def client(self):
        """Create test client"""
        return TestClient(app)
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_get_tutorial_modules(self, mock_get_service, client):
        """Test getting tutorial modules"""
        # Mock service
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        # Mock modules
        mock_modules = [
            TutorialModule(
                id="test-module",
                title="Test Module",
                description="Test description",
                difficulty=DifficultyLevel.BEGINNER,
                estimated_time=30,
                topics=["Test Topic"],
                steps=[],
                is_published=True
            )
        ]
        mock_service.get_all_modules = AsyncMock(return_value=mock_modules)
        
        # Make request
        response = client.get("/api/tutorials/modules")
        
        # Verify response
        assert response.status_code == 200
        data = response.json()
        assert data["total_count"] == 1
        assert len(data["modules"]) == 1
        assert data["modules"][0]["id"] == "test-module"
        
        # Verify service was called
        mock_service.get_all_modules.assert_called_once_with(published_only=True)
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_get_tutorial_module(self, mock_get_service, client):
        """Test getting a specific tutorial module"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_module = TutorialModule(
            id="test-module",
            title="Test Module",
            description="Test description",
            difficulty=DifficultyLevel.BEGINNER,
            estimated_time=30,
            topics=["Test Topic"],
            steps=[],
            is_published=True
        )
        mock_service.get_module = AsyncMock(return_value=mock_module)
        
        response = client.get("/api/tutorials/modules/test-module")
        
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == "test-module"
        assert data["title"] == "Test Module"
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_get_nonexistent_module(self, mock_get_service, client):
        """Test getting a non-existent module"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        mock_service.get_module = AsyncMock(return_value=None)
        
        response = client.get("/api/tutorials/modules/nonexistent")
        
        assert response.status_code == 404
        assert "not found" in response.json()["detail"]
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_start_tutorial_module(self, mock_get_service, client):
        """Test starting a tutorial module"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_progress = UserProgress(
            user_id="default_user",
            module_id="test-module",
            completed_steps=[],
            progress_percentage=0.0,
            quiz_scores={},
            total_score=0,
            max_possible_score=100
        )
        mock_service.start_module = AsyncMock(return_value=mock_progress)
        
        response = client.post("/api/tutorials/modules/test-module/start")
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "default_user"
        assert data["module_id"] == "test-module"
        assert data["progress_percentage"] == 0.0
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_get_tutorial_progress(self, mock_get_service, client):
        """Test getting tutorial progress"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_progress = UserProgress(
            user_id="default_user",
            module_id="test-module",
            completed_steps=["step1"],
            progress_percentage=50.0,
            quiz_scores={},
            total_score=10,
            max_possible_score=20
        )
        mock_service.get_user_progress = AsyncMock(return_value=mock_progress)
        mock_service.get_next_step = AsyncMock(return_value=None)
        
        response = client.get("/api/tutorials/modules/test-module/progress")
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "default_user"
        assert data["module_id"] == "test-module"
        assert data["progress"]["progress_percentage"] == 50.0
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_complete_tutorial_step(self, mock_get_service, client):
        """Test completing a tutorial step"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_progress = UserProgress(
            user_id="default_user",
            module_id="test-module",
            completed_steps=["step1"],
            progress_percentage=25.0,
            quiz_scores={},
            total_score=0,
            max_possible_score=100
        )
        mock_service.complete_step = AsyncMock(return_value=mock_progress)
        
        response = client.post("/api/tutorials/modules/test-module/steps/step1/complete")
        
        assert response.status_code == 200
        data = response.json()
        assert "step1" in data["completed_steps"]
        assert data["progress_percentage"] == 25.0
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_submit_quiz_answer(self, mock_get_service, client):
        """Test submitting a quiz answer"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_result = MagicMock()
        mock_result.question_id = "quiz1"
        mock_result.is_correct = True
        mock_result.points_earned = 10
        mock_result.explanation = "Correct!"
        mock_result.user_answer = "a"
        mock_result.correct_answer = "Option A"
        mock_service.submit_quiz = AsyncMock(return_value=mock_result)
        
        submission_data = {
            "question_id": "quiz1",
            "user_answer": "a",
            "module_id": "test-module",
            "step_id": "step1"
        }
        
        response = client.post("/api/tutorials/quiz/submit", json=submission_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["is_correct"] is True
        assert data["points_earned"] == 10
        assert data["explanation"] == "Correct!"
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_complete_interactive_element(self, mock_get_service, client):
        """Test completing an interactive element"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_progress = UserProgress(
            user_id="default_user",
            module_id="test-module",
            completed_steps=["step1"],
            progress_percentage=25.0,
            quiz_scores={},
            total_score=0,
            max_possible_score=100
        )
        mock_service.complete_interactive_element = AsyncMock(return_value=mock_progress)
        
        completion_data = {
            "element_id": "element1",
            "module_id": "test-module",
            "step_id": "step1",
            "completion_data": {"action": "encrypt"}
        }
        
        response = client.post("/api/tutorials/interactive/complete", json=completion_data)
        
        assert response.status_code == 200
        data = response.json()
        assert data["progress_percentage"] == 25.0
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_get_user_progress(self, mock_get_service, client):
        """Test getting all user progress"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        mock_progress_data = {
            "module1": UserProgress(
                user_id="default_user",
                module_id="module1",
                completed_steps=[],
                progress_percentage=0.0,
                quiz_scores={},
                total_score=0,
                max_possible_score=100
            )
        }
        mock_service.get_user_module_progress = AsyncMock(return_value=mock_progress_data)
        
        response = client.get("/api/tutorials/progress")
        
        assert response.status_code == 200
        data = response.json()
        assert data["user_id"] == "default_user"
        assert "modules" in data
    
    def test_tutorial_health(self, client):
        """Test tutorial service health check"""
        response = client.get("/api/tutorials/health")
        
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["service"] == "tutorial-service"
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_api_error_handling(self, mock_get_service, client):
        """Test API error handling"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        
        # Test service exception
        mock_service.get_all_modules = AsyncMock(side_effect=Exception("Service error"))
        
        response = client.get("/api/tutorials/modules")
        
        assert response.status_code == 500
        assert "Service error" in response.json()["detail"]
    
    @patch('app.api.tutorial.get_tutorial_service')
    def test_start_module_not_found(self, mock_get_service, client):
        """Test starting a non-existent module"""
        mock_service = MagicMock()
        mock_get_service.return_value = mock_service
        mock_service.start_module = AsyncMock(side_effect=ValueError("Module not found"))
        
        response = client.post("/api/tutorials/modules/nonexistent/start")
        
        assert response.status_code == 404
        assert "Module not found" in response.json()["detail"]