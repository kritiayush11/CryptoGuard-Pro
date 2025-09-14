# CryptoGuard Pro Developer Guide

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Development Environment Setup](#development-environment-setup)
3. [Project Structure](#project-structure)
4. [Frontend Development](#frontend-development)
5. [Backend Development](#backend-development)
6. [API Documentation](#api-documentation)
7. [Testing Strategy](#testing-strategy)
8. [Security Considerations](#security-considerations)
9. [Performance Optimization](#performance-optimization)
10. [Deployment Guide](#deployment-guide)
11. [Contributing Guidelines](#contributing-guidelines)
12. [Maintenance Procedures](#maintenance-procedures)

## Architecture Overview

### System Architecture

CryptoGuard Pro follows a modern microservices architecture with clear separation between frontend and backend concerns:

```mermaid
graph TB
    subgraph "Client Layer"
        A[Next.js 15 Frontend]
        B[Web Workers]
        C[Service Workers]
    end

    subgraph "API Layer"
        D[FastAPI Backend]
        E[WebSocket Handler]
        F[Middleware Stack]
    end

    subgraph "Service Layer"
        G[Crypto Service]
        H[Network Monitor]
        I[Key Manager]
        J[File Processor]
        K[Tutorial Service]
    end

    subgraph "Storage Layer"
        L[Browser Storage]
        M[Audit Logs]
        N[Session Storage]
    end

    A --> D
    A --> E
    B --> G
    D --> G
    D --> H
    D --> I
    D --> J
    D --> K
    G --> L
    H --> M
    I --> L
```

### Technology Stack

#### Frontend Technologies

- **Next.js 15**: React framework with App Router
- **TypeScript**: Type-safe JavaScript development
- **Tailwind CSS**: Utility-first CSS framework
- **Framer Motion**: Animation library
- **React Hook Form**: Form handling and validation
- **Zod**: Schema validation
- **Web Crypto API**: Browser cryptographic operations
- **Web Workers**: Background processing

#### Backend Technologies

- **Python 3.11+**: Core language
- **FastAPI**: Modern web framework
- **Pycryptodome**: Cryptographic library
- **Psutil**: System monitoring
- **Uvicorn**: ASGI server
- **WebSockets**: Real-time communication
- **Pydantic**: Data validation

#### Development Tools

- **ESLint**: JavaScript/TypeScript linting
- **Prettier**: Code formatting
- **Jest**: JavaScript testing framework
- **Playwright**: End-to-end testing
- **pytest**: Python testing framework
- **Docker**: Containerization
- **GitHub Actions**: CI/CD pipeline

## Development Environment Setup

### Prerequisites

Ensure you have the following installed:

- **Node.js 18+**: JavaScript runtime
- **Python 3.11+**: Backend language
- **Git**: Version control
- **Docker** (optional): Containerization
- **VS Code** (recommended): IDE with extensions

### Initial Setup

1. **Clone the Repository**

   ```bash
   git clone https://github.com/your-org/cryptoguard-pro.git
   cd cryptoguard-pro
   ```

2. **Environment Configuration**

   ```bash
   # Copy environment templates
   cp .env.example .env
   cp backend/.env.example backend/.env

   # Edit configuration files
   nano .env
   nano backend/.env
   ```

3. **Frontend Setup**

   ```bash
   # Install dependencies
   npm install

   # Install development tools
   npm install -g @next/codemod
   ```

4. **Backend Setup**

   ```bash
   cd backend

   # Create virtual environment
   python -m venv venv
   source venv/bin/activate  # Linux/Mac
   # or
   venv\Scripts\activate     # Windows

   # Install dependencies
   pip install -r requirements.txt
   pip install -r requirements-dev.txt
   ```

5. **Development Servers**

   ```bash
   # Terminal 1: Frontend
   npm run dev

   # Terminal 2: Backend
   cd backend
   python main.py
   ```

### VS Code Configuration

Recommended extensions:

- ES7+ React/Redux/React-Native snippets
- TypeScript Importer
- Tailwind CSS IntelliSense
- Python
- Pylance
- Python Docstring Generator
- GitLens
- Thunder Client (API testing)

Workspace settings (`.vscode/settings.json`):

```json
{
  "typescript.preferences.importModuleSpecifier": "relative",
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "python.defaultInterpreterPath": "./backend/venv/bin/python",
  "python.linting.enabled": true,
  "python.linting.pylintEnabled": true,
  "python.formatting.provider": "black"
}
```

## Project Structure

### Frontend Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/            # Authentication routes
│   ├── dashboard/         # Dashboard pages
│   ├── encryption/        # Encryption tools
│   ├── keys/             # Key management
│   ├── network/          # Network security
│   ├── education/        # Educational content
│   ├── accessibility/    # Accessibility features
│   ├── api/              # API routes (if any)
│   ├── globals.css       # Global styles
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Home page
├── components/            # React components
│   ├── ui/               # Base UI components
│   ├── dashboard/        # Dashboard components
│   ├── encryption/       # Encryption components
│   ├── keys/             # Key management components
│   ├── education/        # Educational components
│   ├── layout/           # Layout components
│   └── providers/        # Context providers
├── lib/                  # Utility libraries
│   ├── api/              # API client
│   ├── hooks/            # Custom React hooks
│   ├── services/         # Business logic services
│   ├── utils/            # Utility functions
│   ├── types/            # TypeScript types
│   ├── validation/       # Schema validation
│   ├── workers/          # Web Workers
│   └── testing/          # Test utilities
└── public/               # Static assets
    ├── workers/          # Web Worker scripts
    └── icons/            # Icon files
```

### Backend Structure

```
backend/
├── app/                  # Application code
│   ├── api/              # API routes
│   │   ├── crypto.py     # Cryptographic endpoints
│   │   ├── files.py      # File processing
│   │   ├── hash.py       # Hash functions
│   │   ├── network.py    # Network security
│   │   ├── signature.py  # Digital signatures
│   │   ├── tutorial.py   # Educational content
│   │   └── websocket.py  # WebSocket handlers
│   ├── core/             # Core functionality
│   │   ├── config.py     # Configuration
│   │   └── logging.py    # Logging setup
│   ├── middleware/       # Middleware components
│   │   ├── error_handling.py
│   │   ├── rate_limiting.py
│   │   └── security.py
│   ├── models/           # Data models
│   │   ├── base.py       # Base models
│   │   ├── crypto.py     # Crypto models
│   │   ├── files.py      # File models
│   │   └── network.py    # Network models
│   └── services/         # Business logic
│       ├── crypto_service.py
│       ├── file_service.py
│       ├── hash_service.py
│       ├── network_service.py
│       └── tutorial_service.py
├── tests/                # Test files
├── requirements.txt      # Dependencies
├── requirements-dev.txt  # Development dependencies
├── pytest.ini          # Test configuration
└── main.py              # Application entry point
```

## Frontend Development

### Component Development Guidelines

#### Component Structure

Follow this structure for new components:

```typescript
'use client';

import React, { useState, useEffect } from 'react';
import { ComponentProps } from '@/lib/types';
import { Button } from '@/components/ui/button';

interface MyComponentProps {
  title: string;
  onAction?: () => void;
  className?: string;
}

export function MyComponent({
  title,
  onAction,
  className = ''
}: MyComponentProps) {
  const [state, setState] = useState<string>('');

  useEffect(() => {
    // Component logic
  }, []);

  const handleAction = () => {
    onAction?.();
  };

  return (
    <div className={`component-base ${className}`}>
      <h2>{title}</h2>
      <Button onClick={handleAction}>
        Action
      </Button>
    </div>
  );
}

export default MyComponent;
```

#### Styling Guidelines

Use Tailwind CSS with consistent patterns:

```typescript
// Good: Consistent spacing and responsive design
<div className="p-4 md:p-6 lg:p-8 space-y-4">
  <h1 className="text-2xl md:text-3xl font-bold">Title</h1>
  <p className="text-muted-foreground">Description</p>
</div>

// Good: Component variants
const buttonVariants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80"
};
```

#### State Management

Use React hooks and context for state management:

```typescript
// Custom hook for complex state
export function useEncryption() {
  const [algorithm, setAlgorithm] = useState<string>('AES-GCM');
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const encrypt = useCallback(async (data: string) => {
    setIsLoading(true);
    try {
      // Encryption logic
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [algorithm, key]);

  return { algorithm, setAlgorithm, key, setKey, encrypt, isLoading };
}

// Context for global state
const CryptoContext = createContext<CryptoContextType | null>(null);

export function CryptoProvider({ children }: { children: ReactNode }) {
  const value = useEncryption();
  return (
    <CryptoContext.Provider value={value}>
      {children}
    </CryptoContext.Provider>
  );
}
```

### API Integration

#### Service Layer Pattern

Create service classes for API interactions:

```typescript
// lib/services/crypto.service.ts
export class CryptoService {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

  async encrypt(data: EncryptionRequest): Promise<EncryptionResult> {
    const response = await fetch(`${this.baseUrl}/api/crypto/encrypt`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new CryptoError(`Encryption failed: ${response.statusText}`);
    }

    return response.json();
  }

  async generateKey(algorithm: string, keySize: number): Promise<KeyPair> {
    // Implementation
  }
}

// Usage in components
const cryptoService = new CryptoService();

export function EncryptionComponent() {
  const [result, setResult] = useState<EncryptionResult | null>(null);

  const handleEncrypt = async (data: string) => {
    try {
      const result = await cryptoService.encrypt({
        data,
        algorithm: 'AES-GCM',
        keySize: 256
      });
      setResult(result);
    } catch (error) {
      console.error('Encryption failed:', error);
    }
  };

  return (
    // Component JSX
  );
}
```

#### Error Handling

Implement consistent error handling:

```typescript
// lib/errors/crypto-error.ts
export class CryptoError extends Error {
  constructor(
    message: string,
    public code: string = 'CRYPTO_ERROR',
    public statusCode: number = 400
  ) {
    super(message);
    this.name = 'CryptoError';
  }
}

// Error boundary component
export class CryptoErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; error?: Error }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Crypto error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} />;
    }

    return this.props.children;
  }
}
```

### Testing Frontend Components

#### Unit Testing with Jest

```typescript
// __tests__/components/encryption/EncryptionPlayground.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { EncryptionPlayground } from '@/components/encryption/EncryptionPlayground';

describe('EncryptionPlayground', () => {
  it('should encrypt text when form is submitted', async () => {
    render(<EncryptionPlayground />);

    const textInput = screen.getByLabelText(/text to encrypt/i);
    const encryptButton = screen.getByRole('button', { name: /encrypt/i });

    fireEvent.change(textInput, { target: { value: 'test data' } });
    fireEvent.click(encryptButton);

    await waitFor(() => {
      expect(screen.getByText(/encrypted successfully/i)).toBeInTheDocument();
    });
  });

  it('should handle encryption errors gracefully', async () => {
    // Mock API error
    jest.spyOn(cryptoService, 'encrypt').mockRejectedValue(
      new CryptoError('Invalid algorithm')
    );

    render(<EncryptionPlayground />);

    const encryptButton = screen.getByRole('button', { name: /encrypt/i });
    fireEvent.click(encryptButton);

    await waitFor(() => {
      expect(screen.getByText(/invalid algorithm/i)).toBeInTheDocument();
    });
  });
});
```

#### Integration Testing

```typescript
// __tests__/integration/encryption-workflow.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EncryptionWorkflow } from '@/components/encryption/EncryptionWorkflow';

describe('Encryption Workflow Integration', () => {
  it('should complete full encryption workflow', async () => {
    const user = userEvent.setup();
    render(<EncryptionWorkflow />);

    // Select algorithm
    await user.selectOptions(
      screen.getByLabelText(/algorithm/i),
      'AES-GCM'
    );

    // Enter text
    await user.type(
      screen.getByLabelText(/text to encrypt/i),
      'Hello, World!'
    );

    // Generate key
    await user.click(screen.getByRole('button', { name: /generate key/i }));

    // Encrypt
    await user.click(screen.getByRole('button', { name: /encrypt/i }));

    // Verify result
    expect(await screen.findByText(/encryption successful/i)).toBeInTheDocument();
    expect(screen.getByText(/encrypted data/i)).toBeInTheDocument();
  });
});
```

## Backend Development

### FastAPI Application Structure

#### Main Application Setup

```python
# main.py
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from app.core.config import settings
from app.core.logging import setup_logging
from app.middleware.rate_limiting import RateLimitMiddleware
from app.middleware.security import SecurityMiddleware
from app.api import crypto, files, hash, network, signature, tutorial, websocket

# Setup logging
setup_logging()

# Create FastAPI app
app = FastAPI(
    title="CryptoGuard Pro API",
    description="Cryptography and Network Security API",
    version="1.0.0",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

# Add middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.ALLOWED_HOSTS)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(SecurityMiddleware)

# Include routers
app.include_router(crypto.router, prefix="/api/crypto", tags=["crypto"])
app.include_router(files.router, prefix="/api/files", tags=["files"])
app.include_router(hash.router, prefix="/api/hash", tags=["hash"])
app.include_router(network.router, prefix="/api/network", tags=["network"])
app.include_router(signature.router, prefix="/api/signature", tags=["signature"])
app.include_router(tutorial.router, prefix="/api/tutorial", tags=["tutorial"])
app.include_router(websocket.router, prefix="/ws", tags=["websocket"])

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG,
        log_level="info"
    )
```

#### Service Layer Implementation

```python
# app/services/crypto_service.py
from typing import Optional, Dict, Any
from Crypto.Cipher import AES, ChaCha20_Poly1305
from Crypto.Random import get_random_bytes
from Crypto.PublicKey import RSA, ECC
from app.models.crypto import EncryptionRequest, EncryptionResult, KeyPair
from app.core.logging import get_logger

logger = get_logger(__name__)

class CryptoService:
    """Service for cryptographic operations."""

    SUPPORTED_ALGORITHMS = {
        'AES-GCM': {'key_sizes': [128, 192, 256], 'type': 'symmetric'},
        'AES-EAX': {'key_sizes': [128, 192, 256], 'type': 'symmetric'},
        'ChaCha20-Poly1305': {'key_sizes': [256], 'type': 'symmetric'},
        'RSA': {'key_sizes': [1024, 2048, 4096], 'type': 'asymmetric'},
        'ECC': {'curves': ['P-256', 'P-384', 'P-521'], 'type': 'asymmetric'},
    }

    async def encrypt_data(
        self,
        data: bytes,
        algorithm: str,
        key: bytes,
        **kwargs
    ) -> EncryptionResult:
        """Encrypt data using specified algorithm."""
        try:
            if algorithm not in self.SUPPORTED_ALGORITHMS:
                raise ValueError(f"Unsupported algorithm: {algorithm}")

            if algorithm == 'AES-GCM':
                return await self._encrypt_aes_gcm(data, key)
            elif algorithm == 'AES-EAX':
                return await self._encrypt_aes_eax(data, key)
            elif algorithm == 'ChaCha20-Poly1305':
                return await self._encrypt_chacha20_poly1305(data, key)
            else:
                raise ValueError(f"Encryption not implemented for {algorithm}")

        except Exception as e:
            logger.error(f"Encryption failed: {str(e)}")
            raise

    async def _encrypt_aes_gcm(self, data: bytes, key: bytes) -> EncryptionResult:
        """Encrypt using AES-GCM."""
        cipher = AES.new(key, AES.MODE_GCM)
        ciphertext, tag = cipher.encrypt_and_digest(data)

        return EncryptionResult(
            encrypted_data=ciphertext.hex(),
            nonce=cipher.nonce.hex(),
            tag=tag.hex(),
            algorithm='AES-GCM',
            key_size=len(key) * 8
        )

    async def generate_key(
        self,
        algorithm: str,
        key_size: int,
        **kwargs
    ) -> KeyPair:
        """Generate cryptographic key pair."""
        try:
            if algorithm not in self.SUPPORTED_ALGORITHMS:
                raise ValueError(f"Unsupported algorithm: {algorithm}")

            if algorithm in ['AES-GCM', 'AES-EAX', 'ChaCha20-Poly1305']:
                return await self._generate_symmetric_key(algorithm, key_size)
            elif algorithm == 'RSA':
                return await self._generate_rsa_key(key_size)
            elif algorithm == 'ECC':
                return await self._generate_ecc_key(kwargs.get('curve', 'P-256'))
            else:
                raise ValueError(f"Key generation not implemented for {algorithm}")

        except Exception as e:
            logger.error(f"Key generation failed: {str(e)}")
            raise

    async def _generate_symmetric_key(self, algorithm: str, key_size: int) -> KeyPair:
        """Generate symmetric key."""
        key_bytes = get_random_bytes(key_size // 8)

        return KeyPair(
            algorithm=algorithm,
            key_size=key_size,
            private_key=key_bytes.hex(),
            key_type='symmetric'
        )

    async def _generate_rsa_key(self, key_size: int) -> KeyPair:
        """Generate RSA key pair."""
        key = RSA.generate(key_size)

        return KeyPair(
            algorithm='RSA',
            key_size=key_size,
            public_key=key.publickey().export_key().decode(),
            private_key=key.export_key().decode(),
            key_type='asymmetric'
        )
```

#### API Route Implementation

```python
# app/api/crypto.py
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import JSONResponse
from app.models.crypto import EncryptionRequest, EncryptionResult, KeyGenerationRequest
from app.services.crypto_service import CryptoService
from app.core.logging import get_logger

logger = get_logger(__name__)
router = APIRouter()

def get_crypto_service() -> CryptoService:
    return CryptoService()

@router.post("/encrypt", response_model=EncryptionResult)
async def encrypt_data(
    request: EncryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
):
    """Encrypt data using specified algorithm."""
    try:
        # Validate request
        if not request.data:
            raise HTTPException(status_code=400, detail="Data is required")

        if not request.key:
            raise HTTPException(status_code=400, detail="Key is required")

        # Convert hex key to bytes
        key_bytes = bytes.fromhex(request.key)
        data_bytes = request.data.encode('utf-8')

        # Perform encryption
        result = await crypto_service.encrypt_data(
            data=data_bytes,
            algorithm=request.algorithm,
            key=key_bytes
        )

        logger.info(f"Encryption successful: {request.algorithm}")
        return result

    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Encryption error: {str(e)}")
        raise HTTPException(status_code=500, detail="Encryption failed")

@router.post("/decrypt", response_model=dict)
async def decrypt_data(
    request: EncryptionRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
):
    """Decrypt data using specified algorithm."""
    # Implementation similar to encrypt_data
    pass

@router.post("/keygen", response_model=KeyPair)
async def generate_key(
    request: KeyGenerationRequest,
    crypto_service: CryptoService = Depends(get_crypto_service)
):
    """Generate cryptographic key pair."""
    try:
        result = await crypto_service.generate_key(
            algorithm=request.algorithm,
            key_size=request.key_size,
            curve=getattr(request, 'curve', None)
        )

        logger.info(f"Key generation successful: {request.algorithm}-{request.key_size}")
        return result

    except Exception as e:
        logger.error(f"Key generation error: {str(e)}")
        raise HTTPException(status_code=500, detail="Key generation failed")

@router.get("/algorithms")
async def get_supported_algorithms():
    """Get list of supported algorithms."""
    return {"algorithms": CryptoService.SUPPORTED_ALGORITHMS}
```

### Testing Backend Services

#### Unit Testing with pytest

```python
# tests/test_crypto_service.py
import pytest
from app.services.crypto_service import CryptoService
from app.models.crypto import EncryptionRequest

@pytest.fixture
def crypto_service():
    return CryptoService()

@pytest.mark.asyncio
async def test_aes_gcm_encryption(crypto_service):
    """Test AES-GCM encryption."""
    # Generate key
    key_pair = await crypto_service.generate_key('AES-GCM', 256)
    key_bytes = bytes.fromhex(key_pair.private_key)

    # Test data
    test_data = b"Hello, World!"

    # Encrypt
    result = await crypto_service.encrypt_data(
        data=test_data,
        algorithm='AES-GCM',
        key=key_bytes
    )

    # Verify result
    assert result.algorithm == 'AES-GCM'
    assert result.key_size == 256
    assert result.encrypted_data
    assert result.nonce
    assert result.tag

@pytest.mark.asyncio
async def test_key_generation_rsa(crypto_service):
    """Test RSA key generation."""
    result = await crypto_service.generate_key('RSA', 2048)

    assert result.algorithm == 'RSA'
    assert result.key_size == 2048
    assert result.public_key
    assert result.private_key
    assert result.key_type == 'asymmetric'

@pytest.mark.asyncio
async def test_invalid_algorithm(crypto_service):
    """Test error handling for invalid algorithm."""
    with pytest.raises(ValueError, match="Unsupported algorithm"):
        await crypto_service.encrypt_data(
            data=b"test",
            algorithm='INVALID',
            key=b"key"
        )
```

#### API Testing

```python
# tests/test_crypto_api.py
import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_encrypt_endpoint():
    """Test encryption endpoint."""
    # First generate a key
    key_response = client.post("/api/crypto/keygen", json={
        "algorithm": "AES-GCM",
        "key_size": 256
    })
    assert key_response.status_code == 200
    key_data = key_response.json()

    # Then encrypt data
    encrypt_response = client.post("/api/crypto/encrypt", json={
        "data": "Hello, World!",
        "algorithm": "AES-GCM",
        "key": key_data["private_key"]
    })

    assert encrypt_response.status_code == 200
    result = encrypt_response.json()
    assert "encrypted_data" in result
    assert "nonce" in result
    assert "tag" in result

def test_encrypt_invalid_data():
    """Test encryption with invalid data."""
    response = client.post("/api/crypto/encrypt", json={
        "data": "",
        "algorithm": "AES-GCM",
        "key": "invalid"
    })

    assert response.status_code == 400
    assert "Data is required" in response.json()["detail"]

def test_get_algorithms():
    """Test algorithms endpoint."""
    response = client.get("/api/crypto/algorithms")

    assert response.status_code == 200
    data = response.json()
    assert "algorithms" in data
    assert "AES-GCM" in data["algorithms"]
```

## API Documentation

### OpenAPI Specification

FastAPI automatically generates OpenAPI documentation. Access it at:

- Development: `http://localhost:8000/docs`
- Interactive docs with Swagger UI

### API Endpoints Reference

#### Cryptographic Operations

**POST /api/crypto/encrypt**

```json
{
  "data": "string",
  "algorithm": "AES-GCM|AES-EAX|ChaCha20-Poly1305",
  "key": "hex_string",
  "key_size": 128|192|256
}
```

Response:

```json
{
  "encrypted_data": "hex_string",
  "nonce": "hex_string",
  "tag": "hex_string",
  "algorithm": "string",
  "key_size": 256,
  "timestamp": "2024-01-01T00:00:00Z"
}
```

**POST /api/crypto/decrypt**

```json
{
  "encrypted_data": "hex_string",
  "nonce": "hex_string",
  "tag": "hex_string",
  "algorithm": "string",
  "key": "hex_string"
}
```

**POST /api/crypto/keygen**

```json
{
  "algorithm": "AES-GCM|RSA|ECC",
  "key_size": 256|2048|4096,
  "curve": "P-256|P-384|P-521"
}
```

#### File Operations

**POST /api/files/encrypt**

- Multipart form data with file upload
- Supports streaming for large files
- Returns encrypted file or download link

**POST /api/files/decrypt**

- Multipart form data with encrypted file
- Requires decryption key
- Returns original file

#### Hash Functions

**POST /api/hash/hash**

```json
{
  "data": "string",
  "algorithm": "SHA-256|SHA-512|BLAKE2b|MD5|Argon2"
}
```

#### Network Security

**GET /api/network/stats**

- Returns real-time network statistics
- Requires appropriate permissions

**POST /api/network/scan**

- Initiates port scan detection
- Returns scan results

**POST /api/network/certificate**

```json
{
  "hostname": "example.com",
  "port": 443
}
```

### WebSocket API

**Connection: /ws**

Message format:

```json
{
  "type": "subscribe|unsubscribe|data",
  "channel": "network|crypto|files",
  "data": {}
}
```

Supported channels:

- `network`: Real-time network statistics
- `crypto`: Encryption operation progress
- `files`: File processing status

## Security Considerations

### Input Validation

All API inputs must be validated using Pydantic models:

```python
from pydantic import BaseModel, validator
from typing import Literal

class EncryptionRequest(BaseModel):
    data: str
    algorithm: Literal['AES-GCM', 'AES-EAX', 'ChaCha20-Poly1305']
    key: str
    key_size: Literal[128, 192, 256] = 256

    @validator('data')
    def validate_data_length(cls, v):
        if len(v.encode()) > 10 * 1024 * 1024:  # 10MB limit
            raise ValueError('Data too large')
        return v

    @validator('key')
    def validate_key_format(cls, v):
        try:
            bytes.fromhex(v)
        except ValueError:
            raise ValueError('Invalid key format')
        return v
```

### Rate Limiting

Implement rate limiting middleware:

```python
from fastapi import Request, HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
import time
from collections import defaultdict

class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, calls: int = 100, period: int = 60):
        super().__init__(app)
        self.calls = calls
        self.period = period
        self.clients = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host
        now = time.time()

        # Clean old requests
        self.clients[client_ip] = [
            req_time for req_time in self.clients[client_ip]
            if now - req_time < self.period
        ]

        # Check rate limit
        if len(self.clients[client_ip]) >= self.calls:
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded"
            )

        # Record request
        self.clients[client_ip].append(now)

        response = await call_next(request)
        return response
```

### Secure Key Handling

Never log or expose cryptographic keys:

```python
import logging
from typing import Any, Dict

class SecureFormatter(logging.Formatter):
    """Custom formatter that redacts sensitive information."""

    SENSITIVE_KEYS = {'key', 'private_key', 'secret', 'password', 'token'}

    def format(self, record: logging.LogRecord) -> str:
        # Redact sensitive data from log messages
        if hasattr(record, 'args') and record.args:
            record.args = self._redact_sensitive_data(record.args)

        return super().format(record)

    def _redact_sensitive_data(self, data: Any) -> Any:
        if isinstance(data, dict):
            return {
                k: '[REDACTED]' if k.lower() in self.SENSITIVE_KEYS else v
                for k, v in data.items()
            }
        elif isinstance(data, (list, tuple)):
            return [self._redact_sensitive_data(item) for item in data]
        return data
```

### CORS Configuration

Configure CORS properly for production:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://cryptoguard.example.com",  # Production domain
        "http://localhost:3000",           # Development
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)
```

## Performance Optimization

### Async Operations

Use async/await for I/O operations:

```python
import asyncio
from concurrent.futures import ThreadPoolExecutor

class CryptoService:
    def __init__(self):
        self.executor = ThreadPoolExecutor(max_workers=4)

    async def encrypt_large_data(self, data: bytes, key: bytes) -> bytes:
        """Encrypt large data using thread pool."""
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            self.executor,
            self._encrypt_sync,
            data,
            key
        )

    def _encrypt_sync(self, data: bytes, key: bytes) -> bytes:
        """Synchronous encryption for CPU-intensive operations."""
        # Actual encryption logic
        pass
```

### Caching

Implement caching for expensive operations:

```python
from functools import lru_cache
import hashlib

class CryptoService:
    @lru_cache(maxsize=128)
    def get_algorithm_info(self, algorithm: str) -> Dict[str, Any]:
        """Cache algorithm information."""
        return self.SUPPORTED_ALGORITHMS.get(algorithm, {})

    async def hash_with_cache(self, data: str, algorithm: str) -> str:
        """Hash with result caching."""
        cache_key = hashlib.sha256(f"{data}:{algorithm}".encode()).hexdigest()

        # Check cache first
        cached_result = await self.get_from_cache(cache_key)
        if cached_result:
            return cached_result

        # Compute hash
        result = await self.compute_hash(data, algorithm)

        # Cache result
        await self.set_cache(cache_key, result, ttl=3600)

        return result
```

### Memory Management

Handle large files efficiently:

```python
import asyncio
from typing import AsyncIterator

async def process_file_stream(
    file_stream: AsyncIterator[bytes],
    chunk_size: int = 8192
) -> AsyncIterator[bytes]:
    """Process file in chunks to manage memory."""
    async for chunk in file_stream:
        if len(chunk) > chunk_size:
            # Split large chunks
            for i in range(0, len(chunk), chunk_size):
                yield chunk[i:i + chunk_size]
        else:
            yield chunk

async def encrypt_file_stream(
    file_stream: AsyncIterator[bytes],
    key: bytes
) -> AsyncIterator[bytes]:
    """Encrypt file stream chunk by chunk."""
    cipher = AES.new(key, AES.MODE_GCM)

    async for chunk in process_file_stream(file_stream):
        encrypted_chunk = cipher.encrypt(chunk)
        yield encrypted_chunk
```

## Deployment Guide

### Docker Configuration

#### Frontend Dockerfile

```dockerfile
# Dockerfile.frontend
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --only=production

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED 1
RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000
ENV PORT 3000

CMD ["node", "server.js"]
```

#### Backend Dockerfile

```dockerfile
# Dockerfile.backend
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create non-root user
RUN useradd --create-home --shell /bin/bash app
USER app

EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

#### Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  frontend:
    build:
      context: .
      dockerfile: Dockerfile.frontend
    ports:
      - '3000:3000'
    environment:
      - NEXT_PUBLIC_API_URL=http://backend:8000
    depends_on:
      - backend
    networks:
      - app-network

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.backend
    ports:
      - '8000:8000'
    environment:
      - DEBUG=false
      - ALLOWED_ORIGINS=http://localhost:3000,https://cryptoguard.example.com
    networks:
      - app-network

  nginx:
    image: nginx:alpine
    ports:
      - '80:80'
      - '443:443'
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
    depends_on:
      - frontend
      - backend
    networks:
      - app-network

networks:
  app-network:
    driver: bridge
```

### Production Deployment

#### Environment Configuration

```bash
# .env.production
NODE_ENV=production
NEXT_PUBLIC_API_URL=https://api.cryptoguard.example.com
NEXT_TELEMETRY_DISABLED=1

# backend/.env.production
DEBUG=false
ALLOWED_ORIGINS=https://cryptoguard.example.com
ALLOWED_HOSTS=api.cryptoguard.example.com
LOG_LEVEL=info
```

#### Nginx Configuration

```nginx
# nginx/nginx.conf
events {
    worker_connections 1024;
}

http {
    upstream frontend {
        server frontend:3000;
    }

    upstream backend {
        server backend:8000;
    }

    server {
        listen 80;
        server_name cryptoguard.example.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name cryptoguard.example.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        # Security headers
        add_header X-Frame-Options DENY;
        add_header X-Content-Type-Options nosniff;
        add_header X-XSS-Protection "1; mode=block";
        add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

        location / {
            proxy_pass http://frontend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /api/ {
            proxy_pass http://backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        location /ws/ {
            proxy_pass http://backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            proxy_set_header Host $host;
        }
    }
}
```

### CI/CD Pipeline

#### GitHub Actions Workflow

```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Setup Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.11'

      - name: Install Python dependencies
        run: |
          cd backend
          pip install -r requirements.txt
          pip install -r requirements-dev.txt

      - name: Run Python tests
        run: |
          cd backend
          pytest

  build-and-deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Build and push Docker images
        run: |
          docker build -t cryptoguard-frontend .
          docker build -t cryptoguard-backend ./backend

          # Push to registry
          docker tag cryptoguard-frontend ${{ secrets.REGISTRY_URL }}/cryptoguard-frontend:latest
          docker tag cryptoguard-backend ${{ secrets.REGISTRY_URL }}/cryptoguard-backend:latest

          docker push ${{ secrets.REGISTRY_URL }}/cryptoguard-frontend:latest
          docker push ${{ secrets.REGISTRY_URL }}/cryptoguard-backend:latest

      - name: Deploy to production
        run: |
          # Deploy using your preferred method
          # (e.g., kubectl, docker-compose, etc.)
```

## Contributing Guidelines

### Code Style

#### TypeScript/JavaScript

Use ESLint and Prettier with these configurations:

```json
// .eslintrc.json
{
  "extends": ["next/core-web-vitals", "@typescript-eslint/recommended", "prettier"],
  "rules": {
    "@typescript-eslint/no-unused-vars": "error",
    "@typescript-eslint/explicit-function-return-type": "warn",
    "prefer-const": "error",
    "no-var": "error"
  }
}
```

```json
// .prettierrc
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 80,
  "tabWidth": 2
}
```

#### Python

Use Black, isort, and pylint:

```ini
# backend/pyproject.toml
[tool.black]
line-length = 88
target-version = ['py311']

[tool.isort]
profile = "black"
multi_line_output = 3

[tool.pylint.messages_control]
disable = "C0330, C0326"

[tool.pylint.format]
max-line-length = "88"
```

### Git Workflow

1. **Branch Naming**
   - `feature/description` - New features
   - `fix/description` - Bug fixes
   - `docs/description` - Documentation updates
   - `refactor/description` - Code refactoring

2. **Commit Messages**

   ```
   type(scope): description

   - feat: new feature
   - fix: bug fix
   - docs: documentation
   - style: formatting
   - refactor: code restructuring
   - test: adding tests
   - chore: maintenance
   ```

3. **Pull Request Process**
   - Create feature branch from `main`
   - Make changes with tests
   - Update documentation
   - Submit PR with description
   - Address review feedback
   - Merge after approval

### Testing Requirements

All contributions must include appropriate tests:

- **Frontend**: Jest unit tests, integration tests
- **Backend**: pytest unit tests, API tests
- **E2E**: Playwright tests for critical paths
- **Coverage**: Minimum 80% code coverage

## Maintenance Procedures

### Regular Maintenance Tasks

#### Weekly Tasks

- Review and update dependencies
- Check security vulnerabilities
- Monitor performance metrics
- Review error logs

#### Monthly Tasks

- Update documentation
- Review and optimize database queries
- Check SSL certificate expiration
- Backup configuration and keys

#### Quarterly Tasks

- Security audit and penetration testing
- Performance benchmarking
- Dependency major version updates
- Infrastructure review

### Monitoring and Logging

#### Application Monitoring

```python
# app/core/monitoring.py
import time
import psutil
from typing import Dict, Any

class SystemMonitor:
    @staticmethod
    def get_system_metrics() -> Dict[str, Any]:
        """Get current system metrics."""
        return {
            'cpu_percent': psutil.cpu_percent(interval=1),
            'memory_percent': psutil.virtual_memory().percent,
            'disk_usage': psutil.disk_usage('/').percent,
            'network_io': psutil.net_io_counters()._asdict(),
            'timestamp': time.time()
        }

    @staticmethod
    def get_process_metrics() -> Dict[str, Any]:
        """Get current process metrics."""
        process = psutil.Process()
        return {
            'cpu_percent': process.cpu_percent(),
            'memory_percent': process.memory_percent(),
            'memory_info': process.memory_info()._asdict(),
            'num_threads': process.num_threads(),
            'connections': len(process.connections()),
            'timestamp': time.time()
        }
```

#### Log Analysis

```bash
# Log analysis scripts
#!/bin/bash

# Analyze error patterns
grep -E "ERROR|CRITICAL" /var/log/cryptoguard/*.log | \
  awk '{print $1, $2, $5}' | \
  sort | uniq -c | sort -nr

# Monitor API response times
grep "api/" /var/log/nginx/access.log | \
  awk '{print $7, $10}' | \
  sort | uniq -c | sort -nr

# Check for security events
grep -E "401|403|429" /var/log/nginx/access.log | \
  awk '{print $1}' | sort | uniq -c | sort -nr
```

### Backup and Recovery

#### Database Backup

```bash
#!/bin/bash
# backup-database.sh

BACKUP_DIR="/backups/database"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup application data
docker exec cryptoguard-backend python -c "
import json
from app.services.backup_service import BackupService

backup_service = BackupService()
data = backup_service.export_all_data()

with open('/backups/app_data_$DATE.json', 'w') as f:
    json.dump(data, f, indent=2)
"

# Compress backup
gzip $BACKUP_DIR/app_data_$DATE.json

# Clean old backups (keep 30 days)
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete
```

#### Configuration Backup

```bash
#!/bin/bash
# backup-config.sh

BACKUP_DIR="/backups/config"
DATE=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p $BACKUP_DIR

# Backup configuration files
tar -czf $BACKUP_DIR/config_$DATE.tar.gz \
  .env* \
  docker-compose*.yml \
  nginx/ \
  backend/.env* \
  backend/requirements*.txt

# Clean old backups
find $BACKUP_DIR -name "*.tar.gz" -mtime +30 -delete
```

This developer guide provides comprehensive information for maintaining and extending CryptoGuard Pro. Regular updates to this documentation ensure it remains current with the evolving codebase and best practices.
