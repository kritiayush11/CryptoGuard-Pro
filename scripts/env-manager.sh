#!/bin/bash

# Environment configuration manager for CryptoGuard Pro
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Available environments
ENVIRONMENTS=("development" "staging" "production")

# Usage function
usage() {
    echo "Usage: $0 <command> [environment] [options]"
    echo ""
    echo "Commands:"
    echo "  validate <env>     - Validate environment configuration"
    echo "  switch <env>       - Switch to environment configuration"
    echo "  compare <env1> <env2> - Compare two environment configurations"
    echo "  backup <env>       - Backup environment configuration"
    echo "  restore <env>      - Restore environment configuration"
    echo "  list               - List all environments"
    echo "  create <env>       - Create new environment configuration"
    echo ""
    echo "Environments: ${ENVIRONMENTS[*]}"
    echo ""
    echo "Examples:"
    echo "  $0 validate production"
    echo "  $0 switch staging"
    echo "  $0 compare staging production"
}

# Validate environment configuration
validate_env() {
    local env=$1
    local env_file="$PROJECT_ROOT/.env.$env"
    
    echo "🔍 Validating $env environment configuration..."
    
    if [ ! -f "$env_file" ]; then
        echo "❌ Environment file .env.$env not found"
        return 1
    fi
    
    # Required variables for each environment
    local required_vars=(
        "NODE_ENV"
        "NEXT_PUBLIC_API_URL"
        "NEXT_PUBLIC_APP_URL"
    )
    
    local missing_vars=()
    
    # Source the environment file
    set -a
    source "$env_file"
    set +a
    
    # Check required variables
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        echo "❌ Missing required variables:"
        printf "   - %s\n" "${missing_vars[@]}"
        return 1
    fi
    
    # Validate URL formats
    if [[ ! "$NEXT_PUBLIC_API_URL" =~ ^https?:// ]]; then
        echo "❌ NEXT_PUBLIC_API_URL must be a valid URL"
        return 1
    fi
    
    if [[ ! "$NEXT_PUBLIC_APP_URL" =~ ^https?:// ]]; then
        echo "❌ NEXT_PUBLIC_APP_URL must be a valid URL"
        return 1
    fi
    
    # Environment-specific validations
    case $env in
        "production")
            if [[ "$NEXT_PUBLIC_API_URL" != https://* ]]; then
                echo "⚠️ Warning: Production should use HTTPS"
            fi
            if [[ "$NEXT_PUBLIC_DEBUG_MODE" == "true" ]]; then
                echo "⚠️ Warning: Debug mode enabled in production"
            fi
            ;;
        "development")
            if [[ "$NODE_ENV" != "development" ]]; then
                echo "⚠️ Warning: NODE_ENV should be 'development' for dev environment"
            fi
            ;;
    esac
    
    echo "✅ Environment configuration is valid"
    return 0
}

# Switch environment
switch_env() {
    local env=$1
    local env_file="$PROJECT_ROOT/.env.$env"
    local current_env="$PROJECT_ROOT/.env.local"
    
    if [ ! -f "$env_file" ]; then
        echo "❌ Environment file .env.$env not found"
        return 1
    fi
    
    echo "🔄 Switching to $env environment..."
    
    # Backup current environment
    if [ -f "$current_env" ]; then
        cp "$current_env" "$current_env.backup.$(date +%Y%m%d-%H%M%S)"
        echo "📦 Current environment backed up"
    fi
    
    # Copy environment file
    cp "$env_file" "$current_env"
    
    echo "✅ Switched to $env environment"
    echo "📋 Current configuration:"
    echo "   NODE_ENV: $(grep NODE_ENV "$current_env" | cut -d'=' -f2)"
    echo "   API_URL: $(grep NEXT_PUBLIC_API_URL "$current_env" | cut -d'=' -f2)"
    echo "   APP_URL: $(grep NEXT_PUBLIC_APP_URL "$current_env" | cut -d'=' -f2)"
}

# Compare environments
compare_env() {
    local env1=$1
    local env2=$2
    local env1_file="$PROJECT_ROOT/.env.$env1"
    local env2_file="$PROJECT_ROOT/.env.$env2"
    
    if [ ! -f "$env1_file" ]; then
        echo "❌ Environment file .env.$env1 not found"
        return 1
    fi
    
    if [ ! -f "$env2_file" ]; then
        echo "❌ Environment file .env.$env2 not found"
        return 1
    fi
    
    echo "🔍 Comparing $env1 vs $env2 environments..."
    echo ""
    
    # Use diff to compare files
    if diff -u "$env1_file" "$env2_file"; then
        echo "✅ Environments are identical"
    else
        echo ""
        echo "📊 Differences found above"
    fi
}

# Backup environment
backup_env() {
    local env=$1
    local env_file="$PROJECT_ROOT/.env.$env"
    local backup_dir="$PROJECT_ROOT/backups/env"
    local timestamp=$(date +%Y%m%d-%H%M%S)
    
    if [ ! -f "$env_file" ]; then
        echo "❌ Environment file .env.$env not found"
        return 1
    fi
    
    mkdir -p "$backup_dir"
    cp "$env_file" "$backup_dir/.env.$env.$timestamp"
    
    echo "✅ Environment $env backed up to backups/env/.env.$env.$timestamp"
}

# List environments
list_env() {
    echo "📋 Available environments:"
    echo ""
    
    for env in "${ENVIRONMENTS[@]}"; do
        local env_file="$PROJECT_ROOT/.env.$env"
        if [ -f "$env_file" ]; then
            local node_env=$(grep NODE_ENV "$env_file" | cut -d'=' -f2 2>/dev/null || echo "unknown")
            local api_url=$(grep NEXT_PUBLIC_API_URL "$env_file" | cut -d'=' -f2 2>/dev/null || echo "unknown")
            echo "✅ $env (NODE_ENV=$node_env, API=$api_url)"
        else
            echo "❌ $env (not configured)"
        fi
    done
    
    echo ""
    local current_env="$PROJECT_ROOT/.env.local"
    if [ -f "$current_env" ]; then
        local current_node_env=$(grep NODE_ENV "$current_env" | cut -d'=' -f2 2>/dev/null || echo "unknown")
        echo "🎯 Current: NODE_ENV=$current_node_env"
    else
        echo "🎯 Current: No environment active"
    fi
}

# Create new environment
create_env() {
    local env=$1
    local env_file="$PROJECT_ROOT/.env.$env"
    
    if [ -f "$env_file" ]; then
        echo "❌ Environment $env already exists"
        return 1
    fi
    
    echo "🆕 Creating new environment: $env"
    
    # Create template based on development environment
    local template_file="$PROJECT_ROOT/.env.example"
    if [ -f "$template_file" ]; then
        cp "$template_file" "$env_file"
    else
        # Create basic template
        cat > "$env_file" << EOF
# $env Environment Configuration
NODE_ENV=$env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_CDN_URL=

# Security
NEXT_PUBLIC_ENABLE_ANALYTICS=false
NEXT_PUBLIC_SENTRY_DSN=

# Performance
NEXT_PUBLIC_ENABLE_SW=true
NEXT_PUBLIC_CACHE_STRATEGY=moderate

# Features
NEXT_PUBLIC_ENABLE_EXPERIMENTAL_FEATURES=false
NEXT_PUBLIC_DEBUG_MODE=false

# Build optimization
NEXT_TELEMETRY_DISABLED=1
EOF
    fi
    
    echo "✅ Environment $env created"
    echo "📝 Please edit .env.$env to configure your environment"
}

# Main script logic
case "${1:-}" in
    "validate")
        if [ -z "${2:-}" ]; then
            echo "❌ Please specify an environment"
            usage
            exit 1
        fi
        validate_env "$2"
        ;;
    "switch")
        if [ -z "${2:-}" ]; then
            echo "❌ Please specify an environment"
            usage
            exit 1
        fi
        validate_env "$2" && switch_env "$2"
        ;;
    "compare")
        if [ -z "${2:-}" ] || [ -z "${3:-}" ]; then
            echo "❌ Please specify two environments to compare"
            usage
            exit 1
        fi
        compare_env "$2" "$3"
        ;;
    "backup")
        if [ -z "${2:-}" ]; then
            echo "❌ Please specify an environment"
            usage
            exit 1
        fi
        backup_env "$2"
        ;;
    "list")
        list_env
        ;;
    "create")
        if [ -z "${2:-}" ]; then
            echo "❌ Please specify an environment name"
            usage
            exit 1
        fi
        create_env "$2"
        ;;
    *)
        usage
        exit 1
        ;;
esac