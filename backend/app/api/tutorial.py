"""
Tutorial API endpoints for CryptoGuard Pro
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse

from ..models.tutorial import (
    TutorialModule, TutorialModuleListResponse, UserProgress, TutorialProgressResponse,
    QuizSubmission, QuizResult, InteractiveElementCompletion, TutorialStepResponse
)
from ..services.tutorial_service import TutorialService

router = APIRouter()

# Global tutorial service instance
tutorial_service = TutorialService()


def get_tutorial_service() -> TutorialService:
    """Dependency to get tutorial service"""
    return tutorial_service


@router.get("/modules", response_model=TutorialModuleListResponse, tags=["Tutorials"])
async def get_tutorial_modules(
    published_only: bool = True,
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Get all available tutorial modules
    
    Returns a list of all tutorial modules with their metadata.
    By default, only published modules are returned.
    """
    try:
        modules = await service.get_all_modules(published_only=published_only)
        return TutorialModuleListResponse(
            modules=modules,
            total_count=len(modules)
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch modules: {str(e)}")


@router.get("/modules/{module_id}", response_model=TutorialModule, tags=["Tutorials"])
async def get_tutorial_module(
    module_id: str,
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Get a specific tutorial module by ID
    
    Returns the complete tutorial module including all steps, quizzes, and interactive elements.
    """
    try:
        module = await service.get_module(module_id)
        if not module:
            raise HTTPException(status_code=404, detail=f"Module {module_id} not found")
        return module
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch module: {str(e)}")


@router.post("/modules/{module_id}/start", response_model=UserProgress, tags=["Tutorials"])
async def start_tutorial_module(
    module_id: str,
    user_id: str = "default_user",  # In a real app, this would come from authentication
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Start a tutorial module for a user
    
    Initializes user progress tracking for the specified module.
    """
    try:
        progress = await service.start_module(user_id, module_id)
        return progress
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start module: {str(e)}")


@router.get("/modules/{module_id}/progress", response_model=TutorialProgressResponse, tags=["Tutorials"])
async def get_tutorial_progress(
    module_id: str,
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Get user progress for a specific tutorial module
    
    Returns the user's current progress including completed steps, scores, and next step.
    """
    try:
        progress = await service.get_user_progress(user_id, module_id)
        if not progress:
            # Auto-start the module if not started
            progress = await service.start_module(user_id, module_id)
        
        next_step = await service.get_next_step(user_id, module_id)
        
        return TutorialProgressResponse(
            user_id=user_id,
            module_id=module_id,
            progress=progress,
            next_step=next_step
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch progress: {str(e)}")


@router.post("/modules/{module_id}/steps/{step_id}/complete", response_model=UserProgress, tags=["Tutorials"])
async def complete_tutorial_step(
    module_id: str,
    step_id: str,
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Mark a tutorial step as completed
    
    Updates the user's progress and advances to the next step if available.
    """
    try:
        progress = await service.complete_step(user_id, module_id, step_id)
        return progress
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to complete step: {str(e)}")


@router.get("/modules/{module_id}/steps/{step_id}", response_model=TutorialStepResponse, tags=["Tutorials"])
async def get_tutorial_step(
    module_id: str,
    step_id: str,
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Get a specific tutorial step with user progress
    
    Returns the step content along with the user's progress information.
    """
    try:
        module = await service.get_module(module_id)
        if not module:
            raise HTTPException(status_code=404, detail=f"Module {module_id} not found")
        
        step = next((s for s in module.steps if s.id == step_id), None)
        if not step:
            raise HTTPException(status_code=404, detail=f"Step {step_id} not found")
        
        progress = await service.get_user_progress(user_id, module_id)
        if not progress:
            progress = await service.start_module(user_id, module_id)
        
        is_completed = step_id in progress.completed_steps
        
        return TutorialStepResponse(
            step=step,
            progress=progress,
            is_completed=is_completed
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch step: {str(e)}")


@router.post("/quiz/submit", response_model=QuizResult, tags=["Tutorials"])
async def submit_quiz_answer(
    submission: QuizSubmission,
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Submit a quiz answer
    
    Evaluates the user's answer and returns the result with explanation.
    """
    try:
        result = await service.submit_quiz(user_id, submission)
        return result
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to submit quiz: {str(e)}")


@router.post("/interactive/complete", response_model=UserProgress, tags=["Tutorials"])
async def complete_interactive_element(
    completion: InteractiveElementCompletion,
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Mark an interactive element as completed
    
    Records the completion of an interactive element and updates user progress.
    """
    try:
        progress = await service.complete_interactive_element(user_id, completion)
        return progress
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to complete interactive element: {str(e)}")


@router.get("/progress", tags=["Tutorials"])
async def get_user_progress(
    user_id: str = "default_user",
    service: TutorialService = Depends(get_tutorial_service)
):
    """
    Get all tutorial progress for a user
    
    Returns progress information for all modules the user has started.
    """
    try:
        progress = await service.get_user_module_progress(user_id)
        return {"user_id": user_id, "modules": progress}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch user progress: {str(e)}")


@router.get("/health", tags=["Tutorials"])
async def tutorial_health():
    """Tutorial service health check"""
    return {"status": "healthy", "service": "tutorial-service"}