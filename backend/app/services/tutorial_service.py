"""
Tutorial service for CryptoGuard Pro
"""

import json
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from pathlib import Path

from ..models.tutorial import (
    TutorialModule, TutorialStep, UserProgress, QuizSubmission, QuizResult,
    InteractiveElementCompletion, DifficultyLevel, QuestionType, InteractiveElementType,
    QuizQuestion, QuizOption, InteractiveElement
)


class TutorialService:
    """Service for managing tutorials and user progress"""
    
    def __init__(self):
        self.modules: Dict[str, TutorialModule] = {}
        self.user_progress: Dict[str, Dict[str, UserProgress]] = {}  # user_id -> module_id -> progress
        self._initialize_default_modules()
    
    def _initialize_default_modules(self):
        """Initialize default tutorial modules"""
        
        # Encryption Fundamentals Module
        encryption_module = TutorialModule(
            id="encryption-basics",
            title="Encryption Fundamentals",
            description="Learn the basics of symmetric and asymmetric encryption",
            difficulty=DifficultyLevel.BEGINNER,
            estimated_time=30,
            topics=["Symmetric Encryption", "Asymmetric Encryption", "Key Management"],
            steps=[
                TutorialStep(
                    id="intro-encryption",
                    title="Introduction to Encryption",
                    content="""# Introduction to Encryption

Encryption is the process of converting plaintext into ciphertext to protect information from unauthorized access. 

## Key Concepts:
- **Plaintext**: The original, readable data
- **Ciphertext**: The encrypted, unreadable data
- **Key**: The secret used to encrypt and decrypt data
- **Algorithm**: The mathematical process used for encryption

Let's explore the two main types of encryption: symmetric and asymmetric.""",
                    order=1,
                    estimated_time=5
                ),
                TutorialStep(
                    id="symmetric-encryption",
                    title="Symmetric Encryption",
                    content="""# Symmetric Encryption

In symmetric encryption, the same key is used for both encryption and decryption.

## Characteristics:
- **Fast**: Symmetric algorithms are computationally efficient
- **Shared Secret**: Both parties must have the same key
- **Key Distribution Problem**: How to securely share the key?

## Common Algorithms:
- **AES (Advanced Encryption Standard)**: Most widely used
- **ChaCha20**: Modern stream cipher
- **DES/3DES**: Legacy algorithms (not recommended)

Try encrypting some text using AES in the interactive demo below!""",
                    order=2,
                    estimated_time=8,
                    interactive_element=InteractiveElement(
                        id="aes-demo",
                        type=InteractiveElementType.ENCRYPTION_DEMO,
                        title="AES Encryption Demo",
                        description="Try encrypting and decrypting text with AES",
                        config={
                            "algorithm": "aes-gcm",
                            "key_size": 256,
                            "sample_text": "Hello, World!"
                        },
                        required=True
                    )
                ),
                TutorialStep(
                    id="asymmetric-encryption",
                    title="Asymmetric Encryption",
                    content="""# Asymmetric Encryption

Asymmetric encryption uses a pair of keys: a public key and a private key.

## Key Concepts:
- **Public Key**: Can be shared openly, used for encryption
- **Private Key**: Must be kept secret, used for decryption
- **Digital Signatures**: Private key signs, public key verifies

## Advantages:
- **No Key Distribution Problem**: Public keys can be shared openly
- **Digital Signatures**: Provides authentication and non-repudiation

## Disadvantages:
- **Slower**: More computationally intensive than symmetric encryption
- **Key Size**: Requires larger keys for equivalent security

## Common Algorithms:
- **RSA**: Most widely used asymmetric algorithm
- **ECC**: Elliptic Curve Cryptography, smaller keys
- **Diffie-Hellman**: Key exchange protocol""",
                    order=3,
                    estimated_time=10,
                    interactive_element=InteractiveElement(
                        id="rsa-demo",
                        type=InteractiveElementType.KEY_GENERATION,
                        title="RSA Key Generation",
                        description="Generate an RSA key pair and see the public/private keys",
                        config={
                            "algorithm": "rsa",
                            "key_size": 2048
                        },
                        required=True
                    )
                ),
                TutorialStep(
                    id="encryption-quiz",
                    title="Test Your Knowledge",
                    content="""# Test Your Knowledge

Let's see how well you understand encryption fundamentals!""",
                    order=4,
                    estimated_time=7,
                    quiz=QuizQuestion(
                        id="encryption-basics-quiz",
                        type=QuestionType.MULTIPLE_CHOICE,
                        question="Which type of encryption uses the same key for both encryption and decryption?",
                        options=[
                            QuizOption(
                                id="a",
                                text="Asymmetric encryption",
                                is_correct=False,
                                explanation="Asymmetric encryption uses different keys for encryption and decryption."
                            ),
                            QuizOption(
                                id="b",
                                text="Symmetric encryption",
                                is_correct=True,
                                explanation="Correct! Symmetric encryption uses the same key for both operations."
                            ),
                            QuizOption(
                                id="c",
                                text="Hash functions",
                                is_correct=False,
                                explanation="Hash functions are one-way operations, not encryption."
                            ),
                            QuizOption(
                                id="d",
                                text="Digital signatures",
                                is_correct=False,
                                explanation="Digital signatures use asymmetric cryptography."
                            )
                        ],
                        explanation="Symmetric encryption is characterized by using the same key for both encryption and decryption operations.",
                        points=10
                    )
                )
            ],
            is_published=True
        )
        
        # Hash Functions Module
        hash_module = TutorialModule(
            id="hash-functions",
            title="Hash Functions & Digital Signatures",
            description="Understanding cryptographic hashing and digital signatures",
            difficulty=DifficultyLevel.BEGINNER,
            estimated_time=25,
            topics=["SHA Family", "Digital Signatures", "Message Authentication"],
            steps=[
                TutorialStep(
                    id="intro-hashing",
                    title="Introduction to Hash Functions",
                    content="""# Hash Functions

A cryptographic hash function takes an input of any size and produces a fixed-size output called a hash or digest.

## Properties of Cryptographic Hash Functions:
1. **Deterministic**: Same input always produces same output
2. **Fixed Output Size**: Always produces same length hash
3. **Fast Computation**: Efficient to compute
4. **Avalanche Effect**: Small input change causes large output change
5. **One-Way**: Computationally infeasible to reverse
6. **Collision Resistant**: Hard to find two inputs with same hash

## Common Uses:
- Data integrity verification
- Password storage
- Digital signatures
- Blockchain and cryptocurrencies""",
                    order=1,
                    estimated_time=6
                ),
                TutorialStep(
                    id="hash-algorithms",
                    title="Hash Algorithms",
                    content="""# Popular Hash Algorithms

## SHA Family (Secure Hash Algorithm)
- **SHA-256**: Part of SHA-2, produces 256-bit hash
- **SHA-512**: Part of SHA-2, produces 512-bit hash
- **SHA-3**: Latest standard, different construction than SHA-2

## Other Algorithms
- **MD5**: Legacy, cryptographically broken, avoid for security
- **BLAKE2**: Fast alternative to SHA-2
- **Argon2**: Designed for password hashing

Let's try hashing some data!""",
                    order=2,
                    estimated_time=8,
                    interactive_element=InteractiveElement(
                        id="hash-demo",
                        type=InteractiveElementType.HASH_COMPARISON,
                        title="Hash Function Demo",
                        description="Compare different hash algorithms",
                        config={
                            "algorithms": ["sha256", "sha512", "blake2b"],
                            "sample_text": "The quick brown fox jumps over the lazy dog"
                        },
                        required=True
                    )
                ),
                TutorialStep(
                    id="digital-signatures",
                    title="Digital Signatures",
                    content="""# Digital Signatures

Digital signatures provide authentication, integrity, and non-repudiation.

## How Digital Signatures Work:
1. **Signing**: Hash the message, encrypt hash with private key
2. **Verification**: Decrypt signature with public key, compare with message hash

## Benefits:
- **Authentication**: Proves who sent the message
- **Integrity**: Ensures message wasn't modified
- **Non-repudiation**: Sender can't deny sending the message

## Common Signature Algorithms:
- **RSA with SHA-256**: Traditional approach
- **ECDSA**: Elliptic Curve Digital Signature Algorithm
- **EdDSA**: Edwards-curve Digital Signature Algorithm""",
                    order=3,
                    estimated_time=8,
                    interactive_element=InteractiveElement(
                        id="signature-demo",
                        type=InteractiveElementType.SIGNATURE_VERIFICATION,
                        title="Digital Signature Demo",
                        description="Create and verify digital signatures",
                        config={
                            "algorithm": "rsa",
                            "hash_algorithm": "sha256"
                        },
                        required=True
                    )
                ),
                TutorialStep(
                    id="hash-quiz",
                    title="Hash Functions Quiz",
                    content="""# Test Your Knowledge

Let's test your understanding of hash functions and digital signatures!""",
                    order=4,
                    estimated_time=3,
                    quiz=QuizQuestion(
                        id="hash-quiz-1",
                        type=QuestionType.TRUE_FALSE,
                        question="A small change in input to a hash function should produce a dramatically different output.",
                        options=[
                            QuizOption(
                                id="true",
                                text="True",
                                is_correct=True,
                                explanation="This is called the avalanche effect and is a crucial property of cryptographic hash functions."
                            ),
                            QuizOption(
                                id="false",
                                text="False",
                                is_correct=False,
                                explanation="This property is essential for security - it's called the avalanche effect."
                            )
                        ],
                        explanation="The avalanche effect ensures that similar inputs produce very different outputs, making it hard to find patterns.",
                        points=5
                    )
                )
            ],
            is_published=True
        )
        
        self.modules[encryption_module.id] = encryption_module
        self.modules[hash_module.id] = hash_module
    
    async def get_all_modules(self, published_only: bool = True) -> List[TutorialModule]:
        """Get all tutorial modules"""
        modules = list(self.modules.values())
        if published_only:
            modules = [m for m in modules if m.is_published]
        return sorted(modules, key=lambda x: x.difficulty.value)
    
    async def get_module(self, module_id: str) -> Optional[TutorialModule]:
        """Get a specific tutorial module"""
        return self.modules.get(module_id)
    
    async def get_user_progress(self, user_id: str, module_id: str) -> Optional[UserProgress]:
        """Get user progress for a specific module"""
        if user_id not in self.user_progress:
            return None
        return self.user_progress[user_id].get(module_id)
    
    async def start_module(self, user_id: str, module_id: str) -> UserProgress:
        """Start a tutorial module for a user"""
        module = await self.get_module(module_id)
        if not module:
            raise ValueError(f"Module {module_id} not found")
        
        if user_id not in self.user_progress:
            self.user_progress[user_id] = {}
        
        # Calculate max possible score
        max_score = sum(step.quiz.points for step in module.steps if step.quiz)
        
        progress = UserProgress(
            user_id=user_id,
            module_id=module_id,
            current_step=module.steps[0].id if module.steps else None,
            max_possible_score=max_score
        )
        
        self.user_progress[user_id][module_id] = progress
        return progress
    
    async def complete_step(self, user_id: str, module_id: str, step_id: str) -> UserProgress:
        """Mark a step as completed"""
        progress = await self.get_user_progress(user_id, module_id)
        if not progress:
            progress = await self.start_module(user_id, module_id)
        
        module = await self.get_module(module_id)
        if not module:
            raise ValueError(f"Module {module_id} not found")
        
        if step_id not in progress.completed_steps:
            progress.completed_steps.append(step_id)
        
        # Update progress percentage
        progress.progress_percentage = (len(progress.completed_steps) / len(module.steps)) * 100
        
        # Find next step
        current_step_index = next(
            (i for i, step in enumerate(module.steps) if step.id == step_id), -1
        )
        if current_step_index >= 0 and current_step_index < len(module.steps) - 1:
            progress.current_step = module.steps[current_step_index + 1].id
        else:
            progress.current_step = None
            if progress.progress_percentage >= 100:
                progress.completed_at = datetime.utcnow()
        
        progress.last_accessed = datetime.utcnow()
        return progress
    
    async def submit_quiz(self, user_id: str, submission: QuizSubmission) -> QuizResult:
        """Submit a quiz answer"""
        module = await self.get_module(submission.module_id)
        if not module:
            raise ValueError(f"Module {submission.module_id} not found")
        
        # Find the step and quiz
        step = next((s for s in module.steps if s.id == submission.step_id), None)
        if not step or not step.quiz:
            raise ValueError(f"Quiz not found for step {submission.step_id}")
        
        quiz = step.quiz
        if quiz.id != submission.question_id:
            raise ValueError(f"Question {submission.question_id} not found")
        
        # Check answer
        is_correct = False
        correct_answer = ""
        
        if quiz.type == QuestionType.MULTIPLE_CHOICE:
            correct_option = next((opt for opt in quiz.options if opt.is_correct), None)
            if correct_option:
                is_correct = submission.user_answer == correct_option.id
                correct_answer = correct_option.text
        elif quiz.type == QuestionType.TRUE_FALSE:
            correct_option = next((opt for opt in quiz.options if opt.is_correct), None)
            if correct_option:
                is_correct = submission.user_answer == correct_option.id
                correct_answer = correct_option.text
        elif quiz.type == QuestionType.FILL_IN_BLANK:
            is_correct = submission.user_answer.lower().strip() == quiz.correct_answer.lower().strip()
            correct_answer = quiz.correct_answer
        
        # Update user progress
        progress = await self.get_user_progress(user_id, submission.module_id)
        if not progress:
            progress = await self.start_module(user_id, submission.module_id)
        
        points_earned = quiz.points if is_correct else 0
        progress.quiz_scores[submission.question_id] = points_earned
        progress.total_score = sum(progress.quiz_scores.values())
        
        return QuizResult(
            question_id=submission.question_id,
            is_correct=is_correct,
            points_earned=points_earned,
            explanation=quiz.explanation,
            user_answer=submission.user_answer,
            correct_answer=correct_answer
        )
    
    async def complete_interactive_element(
        self, user_id: str, completion: InteractiveElementCompletion
    ) -> UserProgress:
        """Mark an interactive element as completed"""
        progress = await self.get_user_progress(user_id, completion.module_id)
        if not progress:
            progress = await self.start_module(user_id, completion.module_id)
        
        # Store completion data (could be used for analytics)
        # For now, just mark the step as completed
        await self.complete_step(user_id, completion.module_id, completion.step_id)
        
        return progress
    
    async def get_user_module_progress(self, user_id: str) -> Dict[str, UserProgress]:
        """Get all module progress for a user"""
        return self.user_progress.get(user_id, {})
    
    async def get_next_step(self, user_id: str, module_id: str) -> Optional[TutorialStep]:
        """Get the next step for a user in a module"""
        progress = await self.get_user_progress(user_id, module_id)
        if not progress or not progress.current_step:
            return None
        
        module = await self.get_module(module_id)
        if not module:
            return None
        
        return next((step for step in module.steps if step.id == progress.current_step), None)