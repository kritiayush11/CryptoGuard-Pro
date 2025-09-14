#!/bin/bash

# Production deployment script for CryptoGuard Pro
set -e

# Configuration
ENVIRONMENT=${1:-production}
BUILD_ID=${2:-$(date +%Y%m%d-%H%M%S)}
REGISTRY=${REGISTRY:-ghcr.io}
REPO_NAME=${REPO_NAME:-cryptoguard-pro}

echo "🚀 Starting deployment for environment: $ENVIRONMENT"
echo "📦 Build ID: $BUILD_ID"

# Load environment-specific configuration
if [ -f ".env.$ENVIRONMENT" ]; then
    echo "📋 Loading environment configuration..."
    export $(cat .env.$ENVIRONMENT | grep -v '^#' | xargs)
fi

# Pre-deployment checks
echo "🔍 Running pre-deployment checks..."

# Check if required environment variables are set
required_vars=("NEXT_PUBLIC_API_URL" "NEXT_PUBLIC_APP_URL")
for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Error: Required environment variable $var is not set"
        exit 1
    fi
done

# Health check function
health_check() {
    local service_url=$1
    local max_attempts=30
    local attempt=1
    
    echo "🏥 Checking health of $service_url..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$service_url/api/health" > /dev/null; then
            echo "✅ Service is healthy"
            return 0
        fi
        
        echo "⏳ Attempt $attempt/$max_attempts failed, retrying in 10s..."
        sleep 10
        ((attempt++))
    done
    
    echo "❌ Service health check failed after $max_attempts attempts"
    return 1
}

# Build and tag images
echo "🏗️ Building Docker images..."

docker build \
    --file Dockerfile.frontend \
    --target runner \
    --build-arg NODE_ENV=production \
    --build-arg NEXT_PUBLIC_API_URL="$NEXT_PUBLIC_API_URL" \
    --build-arg NEXT_PUBLIC_APP_URL="$NEXT_PUBLIC_APP_URL" \
    --build-arg NEXT_PUBLIC_CDN_URL="$NEXT_PUBLIC_CDN_URL" \
    --build-arg BUILD_ID="$BUILD_ID" \
    --tag "$REGISTRY/$REPO_NAME-frontend:$BUILD_ID" \
    --tag "$REGISTRY/$REPO_NAME-frontend:latest" \
    .

docker build \
    --file Dockerfile.backend \
    --target production \
    --tag "$REGISTRY/$REPO_NAME-backend:$BUILD_ID" \
    --tag "$REGISTRY/$REPO_NAME-backend:latest" \
    .

echo "✅ Docker images built successfully"

# Run security scan
echo "🔒 Running security scan..."
if command -v trivy &> /dev/null; then
    trivy image --exit-code 1 --severity HIGH,CRITICAL "$REGISTRY/$REPO_NAME-frontend:$BUILD_ID"
    trivy image --exit-code 1 --severity HIGH,CRITICAL "$REGISTRY/$REPO_NAME-backend:$BUILD_ID"
    echo "✅ Security scan passed"
else
    echo "⚠️ Trivy not found, skipping security scan"
fi

# Stop existing services
echo "🛑 Stopping existing services..."
docker-compose down --remove-orphans || true

# Start new services
echo "🚀 Starting new services..."
export BUILD_ID
export NEXT_PUBLIC_API_URL
export NEXT_PUBLIC_APP_URL
export NEXT_PUBLIC_CDN_URL

if [ "$ENVIRONMENT" = "production" ]; then
    docker-compose --profile production up -d
else
    docker-compose up -d
fi

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 30

# Health checks
if ! health_check "http://localhost:${FRONTEND_PORT:-3000}"; then
    echo "❌ Frontend health check failed"
    docker-compose logs frontend
    exit 1
fi

if ! health_check "http://localhost:${BACKEND_PORT:-8000}"; then
    echo "❌ Backend health check failed"
    docker-compose logs backend
    exit 1
fi

# Run smoke tests
echo "🧪 Running smoke tests..."
if [ -f "scripts/smoke-tests.sh" ]; then
    bash scripts/smoke-tests.sh
else
    echo "⚠️ No smoke tests found, skipping"
fi

# Push images to registry (if configured)
if [ "$PUSH_IMAGES" = "true" ]; then
    echo "📤 Pushing images to registry..."
    docker push "$REGISTRY/$REPO_NAME-frontend:$BUILD_ID"
    docker push "$REGISTRY/$REPO_NAME-frontend:latest"
    docker push "$REGISTRY/$REPO_NAME-backend:$BUILD_ID"
    docker push "$REGISTRY/$REPO_NAME-backend:latest"
    echo "✅ Images pushed successfully"
fi

# Cleanup old images
echo "🧹 Cleaning up old images..."
docker image prune -f

echo "🎉 Deployment completed successfully!"
echo "📊 Frontend: ${NEXT_PUBLIC_APP_URL}"
echo "🔧 Backend API: ${NEXT_PUBLIC_API_URL}"

# Display service status
echo "📋 Service Status:"
docker-compose ps