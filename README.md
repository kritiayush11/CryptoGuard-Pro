# 🔐 CryptoGuard Pro

A comprehensive cryptography and network security demonstration platform with advanced batch processing capabilities.

## ✨ Features

### 🚀 Core Functionality

- **Multi-Algorithm Support**: AES-GCM, AES-EAX, ChaCha20-Poly1305, RSA, ECC
- **Batch Processing**: Process multiple files simultaneously with progress tracking
- **Web Workers**: CPU-intensive operations run in background threads
- **Real-time Updates**: WebSocket-based progress monitoring
- **Streaming Support**: Handle large files efficiently with memory optimization

### 🔧 Advanced Batch Decryption

- **Concurrent Processing**: Configurable concurrency limits (1-10 files)
- **Multiple File Formats**: Support for JSON, Base64, and raw encrypted data
- **Error Resilience**: Individual file failures don't stop batch operations
- **Progress Tracking**: Real-time progress for each file and overall batch
- **Metadata Extraction**: Automatic detection and parsing of encrypted file formats

### 🎯 User Interface

- **Drag & Drop**: Intuitive file upload interface
- **Progress Visualization**: Real-time progress bars and status updates
- **Batch Controls**: Easy algorithm selection and batch configuration
- **Download Management**: Bulk download of processed files
- **Error Handling**: Clear error messages and recovery options

## 🏗️ Architecture

### Frontend (Next.js 15)

- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Web Workers** for crypto operations
- **WebSocket** client for real-time updates
- **Progressive Enhancement** with fallbacks

### Backend (FastAPI)

- **Python 3.11+** with async/await
- **Pydantic** for data validation
- **WebSocket** support for real-time communication
- **Comprehensive API** with OpenAPI documentation
- **Security middleware** and rate limiting

### Infrastructure

- **Docker** containerization
- **Nginx** reverse proxy
- **Monitoring** with Prometheus/Grafana
- **CI/CD** with GitHub Actions
- **SSL/TLS** encryption

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Python 3.11+
- Docker (optional)

### Development Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/cryptoguard-pro.git
   cd cryptoguard-pro
   ```

2. **Install frontend dependencies**

   ```bash
   npm install
   ```

3. **Install backend dependencies**

   ```bash
   cd backend
   pip install -r requirements.txt
   ```

4. **Start the development servers**

   Frontend (Terminal 1):

   ```bash
   npm run dev
   ```

   Backend (Terminal 2):

   ```bash
   cd backend
   python main.py
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8001
   - API Documentation: http://localhost:8001/docs

### Docker Setup

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## 📖 Usage Examples

### Batch File Encryption

```javascript
import { cryptoWorkerService } from './lib/services/crypto-worker.service';

// Process multiple files with progress tracking
const results = await cryptoWorkerService.processFilesBatch(
  files,
  'encrypt',
  'AES-GCM',
  'encryption-key',
  {
    maxConcurrentChunks: 3,
    onProgress: (progress, status) => {
      console.log(`${progress}% - ${status}`);
    },
  }
);
```

### Batch File Decryption

```javascript
// Decrypt multiple files with structured metadata
const encryptedFiles = [
  {
    file: file1,
    encryptedData: 'base64-encrypted-data',
    metadata: { nonce: 'nonce1', algorithm: 'AES-GCM' },
  },
  // ... more files
];

const results = await cryptoWorkerService.processFilesBatchDecrypt(
  encryptedFiles,
  'AES-GCM',
  'decryption-key',
  { maxConcurrentChunks: 2 }
);
```

### API Usage

```bash
# Upload file for processing
curl -X POST "http://localhost:8001/api/files/upload" \
  -F "file=@document.txt" \
  -F "operation=encrypt" \
  -F "algorithm=aes-gcm"

# Batch upload
curl -X POST "http://localhost:8001/api/files/batch" \
  -F "files=@file1.txt" \
  -F "files=@file2.txt" \
  -F "operation=decrypt" \
  -F "algorithm=aes-gcm"
```

## 🧪 Testing

### Run All Tests

```bash
# Frontend tests
npm test

# Backend tests
cd backend
pytest

# End-to-end tests
npm run test:e2e

# Performance tests
npm run test:performance
```

### Test Coverage

- **Frontend**: 95%+ coverage with Jest and React Testing Library
- **Backend**: 90%+ coverage with pytest
- **Integration**: Comprehensive E2E tests with Playwright

## 📊 Performance

### Benchmarks

- **Single File Encryption**: ~100MB/s (AES-GCM)
- **Batch Processing**: 3-5x faster than sequential
- **Memory Usage**: <50MB for 1GB file processing
- **Concurrent Files**: Up to 10 files simultaneously

### Optimizations

- **Web Workers**: Prevent UI blocking
- **Streaming**: Handle large files efficiently
- **Chunked Processing**: Configurable chunk sizes
- **Progress Batching**: Reduce UI update frequency

## 🔒 Security

### Implemented Measures

- **Input Validation**: Comprehensive file and data validation
- **Rate Limiting**: API endpoint protection
- **CORS Configuration**: Secure cross-origin requests
- **Content Security Policy**: XSS protection
- **Secure Headers**: HSTS, X-Frame-Options, etc.

### Algorithms Supported

- **Symmetric**: AES-GCM, AES-EAX, ChaCha20-Poly1305
- **Asymmetric**: RSA (1024-4096 bit), ECC (P-256, P-384, P-521)
- **Hashing**: SHA-256, SHA-512, BLAKE2b, Argon2

## 📚 Documentation

- [API Documentation](./docs/api.md)
- [Deployment Guide](./DEPLOYMENT.md)
- [Security Audit](./SECURITY_PERFORMANCE_AUDIT_SUMMARY.md)
- [Architecture Overview](./docs/architecture.md)
- [Contributing Guidelines](./docs/contributing.md)

## 🚀 Deployment

### Production Deployment

```bash
# Build production images
docker-compose -f docker-compose.yml build

# Deploy with monitoring
docker-compose --profile production up -d

# Health check
curl -f http://localhost:3000/api/health
```

### Environment Configuration

- **Development**: `.env.development`
- **Staging**: `.env.staging`
- **Production**: `.env.production`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow TypeScript/Python best practices
- Write comprehensive tests
- Update documentation
- Follow semantic versioning

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Web Crypto API** for browser-native cryptography
- **FastAPI** for the excellent Python web framework
- **Next.js** for the React framework
- **Tailwind CSS** for utility-first styling
- **Playwright** for reliable E2E testing

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/cryptoguard-pro/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/cryptoguard-pro/discussions)
- **Security**: Report security issues privately

---

**Built with ❤️ for the cryptography and security community**
