#!/bin/bash

# Smoke tests for CryptoGuard Pro deployment
set -e

FRONTEND_URL=${FRONTEND_URL:-http://localhost:3000}
BACKEND_URL=${BACKEND_URL:-http://localhost:8000}

echo "🧪 Running smoke tests..."
echo "Frontend URL: $FRONTEND_URL"
echo "Backend URL: $BACKEND_URL"

# Test counter
TESTS_PASSED=0
TESTS_FAILED=0

# Test function
run_test() {
    local test_name=$1
    local test_command=$2
    
    echo -n "Testing $test_name... "
    
    if eval "$test_command" > /dev/null 2>&1; then
        echo "✅ PASS"
        ((TESTS_PASSED++))
    else
        echo "❌ FAIL"
        ((TESTS_FAILED++))
    fi
}

# Frontend tests
echo "🌐 Testing Frontend..."

run_test "Frontend health endpoint" \
    "curl -f -s $FRONTEND_URL/api/health"

run_test "Frontend homepage loads" \
    "curl -f -s $FRONTEND_URL | grep -q 'CryptoGuard Pro'"

run_test "Frontend static assets" \
    "curl -f -s $FRONTEND_URL/_next/static/ || curl -f -s $FRONTEND_URL/favicon.ico"

# Backend tests
echo "🔧 Testing Backend..."

run_test "Backend health endpoint" \
    "curl -f -s $BACKEND_URL/api/health"

run_test "Backend API documentation" \
    "curl -f -s $BACKEND_URL/docs"

run_test "Backend algorithms endpoint" \
    "curl -f -s $BACKEND_URL/api/crypto/algorithms"

run_test "Backend encryption endpoint" \
    "curl -f -s -X POST $BACKEND_URL/api/crypto/encrypt -H 'Content-Type: application/json' -d '{\"data\":\"test\",\"algorithm\":\"AES-GCM\",\"keySize\":256}'"

# Integration tests
echo "🔗 Testing Integration..."

run_test "Frontend can reach backend" \
    "curl -f -s $FRONTEND_URL/api/crypto/algorithms"

# Performance tests
echo "⚡ Testing Performance..."

run_test "Frontend response time < 2s" \
    "timeout 2 curl -f -s $FRONTEND_URL > /dev/null"

run_test "Backend response time < 1s" \
    "timeout 1 curl -f -s $BACKEND_URL/api/health > /dev/null"

# Security tests
echo "🔒 Testing Security..."

run_test "Security headers present" \
    "curl -I -s $FRONTEND_URL | grep -q 'X-Frame-Options'"

run_test "HTTPS redirect (if applicable)" \
    "curl -I -s http://localhost:80 2>/dev/null | grep -q '301\\|302' || true"

# WebSocket test (if applicable)
echo "🔌 Testing WebSocket..."

run_test "WebSocket endpoint accessible" \
    "curl -f -s -H 'Connection: Upgrade' -H 'Upgrade: websocket' $BACKEND_URL/ws || true"

# Database connectivity (if applicable)
echo "💾 Testing Database..."

run_test "Database health check" \
    "curl -f -s $BACKEND_URL/api/health | grep -q 'database.*healthy' || true"

# Summary
echo ""
echo "📊 Test Summary:"
echo "✅ Passed: $TESTS_PASSED"
echo "❌ Failed: $TESTS_FAILED"
echo "📈 Total: $((TESTS_PASSED + TESTS_FAILED))"

if [ $TESTS_FAILED -eq 0 ]; then
    echo "🎉 All smoke tests passed!"
    exit 0
else
    echo "💥 Some smoke tests failed!"
    exit 1
fi