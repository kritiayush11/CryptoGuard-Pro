# CryptoGuard Pro - Production Deployment Guide

This guide covers the complete production deployment setup for CryptoGuard Pro, including optimization, monitoring, and CI/CD pipeline configuration.

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)
- Python 3.11+ (for backend development)
- Git

### Environment Setup

1. **Configure Environment Variables**

   ```bash
   # Copy and customize environment files
   cp .env.example .env.production
   cp .env.example .env.staging

   # Use the environment manager
   ./scripts/env-manager.sh list
   ./scripts/env-manager.sh validate production
   ./scripts/env-manager.sh switch production
   ```

2. **Build and Deploy**

   ```bash
   # Quick deployment
   ./scripts/deploy-production.sh production

   # Or manual deployment
   docker-compose --profile production up -d
   ```

## 📋 Environment Configuration

### Environment Files

- `.env.production` - Production environment
- `.env.staging` - Staging environment
- `.env.development` - Development environment (use .env.example as template)

### Required Environment Variables

| Variable              | Description        | Example                           |
| --------------------- | ------------------ | --------------------------------- |
| `NODE_ENV`            | Environment mode   | `production`                      |
| `NEXT_PUBLIC_API_URL` | Backend API URL    | `https://api.cryptoguard-pro.com` |
| `NEXT_PUBLIC_APP_URL` | Frontend URL       | `https://cryptoguard-pro.com`     |
| `NEXT_PUBLIC_CDN_URL` | CDN URL (optional) | `https://cdn.cryptoguard-pro.com` |

### Environment Management

Use the environment manager script for easy configuration:

```bash
# List all environments
./scripts/env-manager.sh list

# Validate configuration
./scripts/env-manager.sh validate production

# Switch environments
./scripts/env-manager.sh switch staging

# Compare environments
./scripts/env-manager.sh compare staging production

# Create new environment
./scripts/env-manager.sh create testing
```

## 🏗️ Build Optimization

### Next.js Optimizations

The production build includes:

- **Bundle Splitting**: Optimized chunk splitting for better caching
- **Static Asset Optimization**: Compressed images and assets
- **Tree Shaking**: Unused code elimination
- **Compression**: Gzip compression enabled
- **Security Headers**: CSP, HSTS, and other security headers

### Docker Multi-Stage Builds

Both frontend and backend use optimized multi-stage Docker builds:

- **Dependencies Stage**: Install and cache dependencies
- **Build Stage**: Build the application with optimizations
- **Production Stage**: Minimal runtime image with security hardening

### Bundle Analysis

Analyze bundle size and composition:

```bash
# Generate bundle analysis report
npm run build:analyze

# View the report
open bundle-analyzer-report.html
```

## 🐳 Docker Deployment

### Production Deployment

```bash
# Build and start all services
docker-compose --profile production up -d

# View logs
docker-compose logs -f

# Check service health
docker-compose ps
```

### Service Configuration

| Service  | Port   | Description                        |
| -------- | ------ | ---------------------------------- |
| Frontend | 3000   | Next.js application                |
| Backend  | 8000   | FastAPI backend                    |
| Nginx    | 80/443 | Reverse proxy (production profile) |

### Resource Limits

Production containers include resource limits:

- **Frontend**: 512MB RAM, 0.5 CPU
- **Backend**: 1GB RAM, 1.0 CPU

## 📊 Monitoring and Observability

### Health Checks

All services include comprehensive health checks:

- **Frontend**: `/api/health` - Application and backend connectivity
- **Backend**: `/api/health` - Service status and dependencies
- **Docker**: Built-in health check commands

### Metrics Collection

Prometheus-compatible metrics available at:

- **Frontend**: `http://localhost:3000/api/metrics`
- **Backend**: `http://localhost:8000/api/metrics`

### Monitoring Stack

Set up complete monitoring with Prometheus, Grafana, and Alertmanager:

```bash
# Setup monitoring infrastructure
./scripts/monitoring-setup.sh

# Start monitoring stack
docker-compose -f docker-compose.monitoring.yml up -d
```

Access monitoring services:

- **Prometheus**: http://localhost:9090
- **Grafana**: http://localhost:3001 (admin/admin)
- **Alertmanager**: http://localhost:9093

### Key Metrics

- HTTP request rate and response times
- Memory and CPU usage
- Error rates and status codes
- Application uptime
- Custom business metrics

## 🔒 Security

### Security Headers

Production deployment includes comprehensive security headers:

- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security` (HTTPS)
- `Content-Security-Policy`
- `Referrer-Policy`

### SSL/TLS Configuration

For production with HTTPS:

1. **Obtain SSL Certificates**

   ```bash
   # Using Let's Encrypt (example)
   certbot certonly --webroot -w /var/www/html -d cryptoguard-pro.com
   ```

2. **Configure Nginx**
   ```bash
   # Copy certificates to nginx/ssl/
   cp /etc/letsencrypt/live/cryptoguard-pro.com/fullchain.pem nginx/ssl/cert.pem
   cp /etc/letsencrypt/live/cryptoguard-pro.com/privkey.pem nginx/ssl/key.pem
   ```

### Container Security

- Non-root user execution
- Minimal base images (Alpine Linux)
- Security scanning with Trivy
- Resource limits and constraints

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow

The CI/CD pipeline includes:

1. **Code Quality**: ESLint, TypeScript, Prettier
2. **Security**: Dependency audit, container scanning
3. **Testing**: Unit, integration, E2E, performance tests
4. **Building**: Multi-platform Docker images
5. **Deployment**: Automated staging and production deployment

### Pipeline Stages

```mermaid
graph LR
    A[Code Push] --> B[Quality Checks]
    B --> C[Tests]
    C --> D[Build Images]
    D --> E[Security Scan]
    E --> F[Deploy Staging]
    F --> G[E2E Tests]
    G --> H[Deploy Production]
```

### Deployment Environments

- **Staging**: Automatic deployment from `develop` branch
- **Production**: Automatic deployment from `main` branch
- **Feature**: Manual deployment for feature branches

## 🧪 Testing

### Test Types

1. **Unit Tests**: Component and service testing
2. **Integration Tests**: API and database integration
3. **E2E Tests**: Full user workflow testing
4. **Performance Tests**: Load and response time testing
5. **Security Tests**: Vulnerability and penetration testing

### Running Tests

```bash
# All tests
npm run test:all

# Specific test types
npm run test:unit
npm run test:integration
npm run test:e2e
npm run test:performance

# Cross-browser testing
npm run test:cross-browser
```

### Smoke Tests

Quick deployment verification:

```bash
# Run smoke tests after deployment
./scripts/smoke-tests.sh
```

## 🚨 Troubleshooting

### Common Issues

1. **Service Won't Start**

   ```bash
   # Check logs
   docker-compose logs [service-name]

   # Check health status
   docker-compose ps

   # Restart service
   docker-compose restart [service-name]
   ```

2. **High Memory Usage**

   ```bash
   # Check resource usage
   docker stats

   # Adjust resource limits in docker-compose.yml
   ```

3. **SSL Certificate Issues**

   ```bash
   # Verify certificate
   openssl x509 -in nginx/ssl/cert.pem -text -noout

   # Check certificate expiration
   openssl x509 -in nginx/ssl/cert.pem -noout -dates
   ```

### Health Check Commands

```bash
# Frontend health
curl -f http://localhost:3000/api/health

# Backend health
curl -f http://localhost:8000/api/health

# Full system health
./scripts/smoke-tests.sh
```

### Log Analysis

```bash
# View all logs
docker-compose logs -f

# Service-specific logs
docker-compose logs -f frontend
docker-compose logs -f backend

# Follow logs with timestamps
docker-compose logs -f -t
```

## 📈 Performance Optimization

### Frontend Optimizations

- Code splitting and lazy loading
- Image optimization with Next.js
- Static asset caching
- Service worker for offline support
- Web Workers for CPU-intensive tasks

### Backend Optimizations

- Async/await for non-blocking operations
- Connection pooling
- Response caching
- Background task processing
- Memory management for cryptographic operations

### Database Optimization

- Connection pooling
- Query optimization
- Indexing strategy
- Caching layer

## 🔧 Maintenance

### Regular Tasks

1. **Update Dependencies**

   ```bash
   # Check for updates
   npm audit
   npm outdated

   # Update packages
   npm update
   ```

2. **Clean Up Resources**

   ```bash
   # Remove unused Docker images
   docker image prune -f

   # Clean up build cache
   docker builder prune -f
   ```

3. **Backup Configuration**
   ```bash
   # Backup environment configurations
   ./scripts/env-manager.sh backup production
   ./scripts/env-manager.sh backup staging
   ```

### Monitoring Alerts

Set up alerts for:

- High error rates (>5%)
- High response times (>2s)
- Memory usage (>90%)
- Disk space (>85%)
- Certificate expiration (<30 days)

## 📚 Additional Resources

- [Next.js Production Deployment](https://nextjs.org/docs/deployment)
- [FastAPI Deployment](https://fastapi.tiangolo.com/deployment/)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
- [Prometheus Monitoring](https://prometheus.io/docs/guides/getting-started/)
- [Nginx Configuration](https://nginx.org/en/docs/)

## 🆘 Support

For deployment issues:

1. Check the troubleshooting section above
2. Review service logs: `docker-compose logs -f`
3. Run health checks: `./scripts/smoke-tests.sh`
4. Validate configuration: `./scripts/env-manager.sh validate production`

---

**Note**: This deployment guide assumes a containerized deployment. For cloud-specific deployments (AWS, GCP, Azure), additional configuration may be required.
