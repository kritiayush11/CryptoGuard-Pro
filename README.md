# CryptoGuard Pro

A comprehensive cryptography and network security demonstration platform that combines educational value with practical functionality. Built with Next.js 15 and Python FastAPI.

## Features

- 🔐 **Encryption Suite**: Advanced encryption/decryption with AES, RSA, ECC, and more
- 📚 **Educational Platform**: Interactive tutorials and cryptography visualizations
- 🛡️ **Network Security**: Real-time monitoring and security analysis tools
- 🔑 **Key Management**: Secure key generation, storage, and lifecycle management
- 📱 **Responsive Design**: Mobile-friendly interface with dark/light themes
- ♿ **Accessibility**: WCAG 2.1 compliant with full keyboard navigation

## Tech Stack

### Frontend
- Next.js 15 with App Router
- TypeScript
- Tailwind CSS
- Framer Motion
- React Hook Form

### Backend
- Python 3.11+
- FastAPI
- Pycryptodome
- Psutil
- WebSockets

## Quick Start

### Prerequisites
- Node.js 18+
- Python 3.11+
- Docker (optional)

### Development Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd cryptoguard-pro
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Install frontend dependencies**
   ```bash
   npm install
   ```

4. **Install backend dependencies**
   ```bash
   cd backend
   pip install -r requirements.txt
   cd ..
   ```

5. **Start development servers**
   
   **Frontend** (in one terminal):
   ```bash
   npm run dev
   ```
   
   **Backend** (in another terminal):
   ```bash
   cd backend
   python main.py
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000
   - API Documentation: http://localhost:8000/docs

### Docker Setup

1. **Development environment**
   ```bash
   docker-compose -f docker-compose.dev.yml up --build
   ```

2. **Production environment**
   ```bash
   docker-compose up --build
   ```

## Project Structure

```
cryptoguard-pro/
├── src/                    # Frontend source code
│   ├── app/               # Next.js App Router pages
│   ├── components/        # React components
│   ├── lib/              # Utility libraries
│   ├── types/            # TypeScript type definitions
│   └── hooks/            # Custom React hooks
├── backend/               # Backend source code
│   ├── app/              # FastAPI application
│   │   ├── api/          # API routes
│   │   ├── core/         # Core functionality
│   │   ├── services/     # Business logic services
│   │   └── models/       # Data models
│   └── tests/            # Backend tests
├── docs/                 # Documentation
└── docker/              # Docker configuration
```

## Development

### Frontend Development
```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript checks
npm test             # Run tests
```

### Backend Development
```bash
cd backend
python main.py       # Start development server
pytest              # Run tests
black .             # Format code
mypy .              # Type checking
```

## API Documentation

The API documentation is automatically generated and available at:
- Development: http://localhost:8000/docs
- Production: Disabled for security

### Key Endpoints

- `POST /api/encrypt` - Encrypt data
- `POST /api/decrypt` - Decrypt data
- `POST /api/keygen` - Generate cryptographic keys
- `GET /api/algorithms` - List available algorithms
- `POST /api/hash` - Generate hashes
- `WebSocket /ws` - Real-time operations

## Security

CryptoGuard Pro implements multiple security layers:

- **Input Validation**: All inputs are validated and sanitized
- **Rate Limiting**: API endpoints are rate-limited
- **CORS Protection**: Configured for specific origins
- **Security Headers**: Comprehensive security headers
- **Audit Logging**: All operations are logged securely
- **Key Security**: Keys are handled securely in memory

## Testing

### Frontend Tests
```bash
npm test                    # Run all tests
npm run test:watch         # Watch mode
npm run test:coverage      # Coverage report
```

### Backend Tests
```bash
cd backend
pytest                     # Run all tests
pytest --cov              # Coverage report
pytest -v                 # Verbose output
```

## Deployment

### Production Deployment

1. **Build the application**
   ```bash
   docker-compose build
   ```

2. **Deploy with Docker**
   ```bash
   docker-compose up -d
   ```

3. **Environment Configuration**
   - Set production environment variables
   - Configure SSL/TLS certificates
   - Set up monitoring and logging

### Environment Variables

See `.env.example` for all available configuration options.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Create an issue on GitHub
- Check the documentation in `/docs`
- Review the API documentation at `/docs`

## Roadmap

- [ ] Advanced cryptanalysis tools
- [ ] Mobile application
- [ ] Plugin system for custom algorithms
- [ ] Multi-language support
- [ ] Advanced network monitoring
- [ ] Integration with hardware security modules