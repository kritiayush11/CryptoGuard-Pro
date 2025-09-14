#!/usr/bin/env python3
"""
Production Readiness Verification Script
Comprehensive verification of all production readiness requirements
"""

import os
import sys
import subprocess
import json
import time
from pathlib import Path
from typing import Dict, List, Tuple, Optional

class ProductionReadinessVerifier:
    def __init__(self, project_root: str):
        self.project_root = Path(project_root)
        self.issues = []
        self.warnings = []
        self.passed_checks = []
        
    def run_all_verifications(self) -> bool:
        """Run all production readiness verifications"""
        print("🔍 Starting Production Readiness Verification...")
        print("=" * 60)
        
        # 1. API Documentation Verification
        self.verify_api_documentation()
        
        # 2. Error Handling Verification
        self.verify_error_handling()
        
        # 3. Accessibility Compliance Verification
        self.verify_accessibility_compliance()
        
        # 4. Deployment Process Verification
        self.verify_deployment_process()
        
        # 5. Security Configuration Verification
        self.verify_security_configuration()
        
        # 6. Performance Verification
        self.verify_performance_configuration()
        
        # 7. Monitoring and Logging Verification
        self.verify_monitoring_logging()
        
        # 8. Environment Configuration Verification
        self.verify_environment_configuration()
        
        return len(self.issues) == 0
    
    def verify_api_documentation(self):
        """Verify API documentation completeness"""
        print("\n📚 Verifying API Documentation...")
        
        try:
            # Run API documentation verification
            result = subprocess.run([
                sys.executable, 
                str(self.project_root / "scripts" / "verify-api-docs-simple.py"),
                str(self.project_root / "backend" / "app" / "api")
            ], capture_output=True, text=True)
            
            if result.returncode == 0:
                self.passed_checks.append("API documentation is complete")
            else:
                self.issues.append("API documentation has issues - see detailed report")
                
        except Exception as e:
            self.issues.append(f"Failed to verify API documentation: {e}")
    
    def verify_error_handling(self):
        """Verify error handling consistency"""
        print("\n🚨 Verifying Error Handling...")
        
        try:
            # Check for error handling middleware
            middleware_path = self.project_root / "backend" / "app" / "middleware" / "error_handling.py"
            if middleware_path.exists():
                self.passed_checks.append("Error handling middleware exists")
            else:
                self.issues.append("Error handling middleware not found")
            
            # Check for consistent error response format
            api_files = list((self.project_root / "backend" / "app" / "api").glob("*.py"))
            has_http_exception = False
            
            for api_file in api_files:
                with open(api_file, 'r') as f:
                    content = f.read()
                    if 'HTTPException' in content:
                        has_http_exception = True
                        break
            
            if has_http_exception:
                self.passed_checks.append("API endpoints use HTTPException for error responses")
            else:
                self.warnings.append("No HTTPException usage found in API endpoints")
                
        except Exception as e:
            self.issues.append(f"Failed to verify error handling: {e}")
    
    def verify_accessibility_compliance(self):
        """Verify accessibility compliance"""
        print("\n♿ Verifying Accessibility Compliance...")
        
        try:
            # Check for accessibility testing utilities
            accessibility_test_path = self.project_root / "src" / "lib" / "testing" / "accessibility.test.ts"
            if accessibility_test_path.exists():
                self.passed_checks.append("Accessibility testing utilities exist")
            else:
                self.issues.append("Accessibility testing utilities not found")
            
            # Check for accessibility provider
            accessibility_provider_path = self.project_root / "src" / "components" / "providers" / "accessibility-provider.tsx"
            if accessibility_provider_path.exists():
                self.passed_checks.append("Accessibility provider component exists")
            else:
                self.issues.append("Accessibility provider component not found")
            
            # Check for ARIA attributes in components
            component_files = list((self.project_root / "src" / "components").rglob("*.tsx"))
            aria_usage_count = 0
            
            for component_file in component_files[:10]:  # Sample check
                try:
                    with open(component_file, 'r') as f:
                        content = f.read()
                        if 'aria-' in content or 'role=' in content:
                            aria_usage_count += 1
                except:
                    continue
            
            if aria_usage_count > 5:
                self.passed_checks.append("Components use ARIA attributes")
            else:
                self.warnings.append("Limited ARIA attribute usage found in components")
                
        except Exception as e:
            self.issues.append(f"Failed to verify accessibility compliance: {e}")
    
    def verify_deployment_process(self):
        """Verify deployment process and rollback procedures"""
        print("\n🚀 Verifying Deployment Process...")
        
        try:
            # Check for deployment script
            deploy_script = self.project_root / "scripts" / "deploy-production.sh"
            if deploy_script.exists():
                self.passed_checks.append("Production deployment script exists")
            else:
                self.issues.append("Production deployment script not found")
            
            # Check for rollback script
            rollback_script = self.project_root / "scripts" / "rollback-procedures.sh"
            if rollback_script.exists():
                self.passed_checks.append("Rollback procedures script exists")
            else:
                self.issues.append("Rollback procedures script not found")
            
            # Check for Docker configuration
            docker_compose = self.project_root / "docker-compose.yml"
            if docker_compose.exists():
                self.passed_checks.append("Docker Compose configuration exists")
            else:
                self.issues.append("Docker Compose configuration not found")
            
            # Check for Dockerfiles
            frontend_dockerfile = self.project_root / "Dockerfile.frontend"
            backend_dockerfile = self.project_root / "Dockerfile.backend"
            
            if frontend_dockerfile.exists() and backend_dockerfile.exists():
                self.passed_checks.append("Docker build files exist")
            else:
                self.issues.append("Docker build files missing")
            
            # Check for smoke tests
            smoke_tests = self.project_root / "scripts" / "smoke-tests.sh"
            if smoke_tests.exists():
                self.passed_checks.append("Smoke tests script exists")
            else:
                self.warnings.append("Smoke tests script not found")
                
        except Exception as e:
            self.issues.append(f"Failed to verify deployment process: {e}")
    
    def verify_security_configuration(self):
        """Verify security configuration"""
        print("\n🔒 Verifying Security Configuration...")
        
        try:
            # Check for security middleware
            security_middleware = self.project_root / "backend" / "app" / "middleware" / "security.py"
            if security_middleware.exists():
                self.passed_checks.append("Security middleware exists")
            else:
                self.issues.append("Security middleware not found")
            
            # Check for rate limiting
            rate_limiting = self.project_root / "backend" / "app" / "middleware" / "rate_limiting.py"
            if rate_limiting.exists():
                self.passed_checks.append("Rate limiting middleware exists")
            else:
                self.issues.append("Rate limiting middleware not found")
            
            # Check for HTTPS configuration
            nginx_config = self.project_root / "nginx" / "nginx.conf"
            if nginx_config.exists():
                with open(nginx_config, 'r') as f:
                    content = f.read()
                    if 'ssl' in content.lower():
                        self.passed_checks.append("HTTPS/SSL configuration found")
                    else:
                        self.warnings.append("No SSL configuration found in nginx.conf")
            else:
                self.warnings.append("Nginx configuration not found")
            
            # Check for environment variable validation
            env_example = self.project_root / ".env.example"
            env_production = self.project_root / ".env.production.example"
            
            if env_example.exists() and env_production.exists():
                self.passed_checks.append("Environment configuration templates exist")
            else:
                self.issues.append("Environment configuration templates missing")
                
        except Exception as e:
            self.issues.append(f"Failed to verify security configuration: {e}")
    
    def verify_performance_configuration(self):
        """Verify performance configuration"""
        print("\n⚡ Verifying Performance Configuration...")
        
        try:
            # Check for Next.js configuration
            next_config = self.project_root / "next.config.js"
            if next_config.exists():
                self.passed_checks.append("Next.js configuration exists")
            else:
                self.issues.append("Next.js configuration not found")
            
            # Check for web workers
            workers_dir = self.project_root / "public" / "workers"
            if workers_dir.exists():
                self.passed_checks.append("Web workers directory exists")
            else:
                self.warnings.append("Web workers directory not found")
            
            # Check for performance monitoring
            performance_files = list((self.project_root / "src" / "lib").rglob("*performance*"))
            if performance_files:
                self.passed_checks.append("Performance monitoring utilities found")
            else:
                self.warnings.append("Performance monitoring utilities not found")
                
        except Exception as e:
            self.issues.append(f"Failed to verify performance configuration: {e}")
    
    def verify_monitoring_logging(self):
        """Verify monitoring and logging configuration"""
        print("\n📊 Verifying Monitoring and Logging...")
        
        try:
            # Check for monitoring configuration
            monitoring_dir = self.project_root / "monitoring"
            if monitoring_dir.exists():
                self.passed_checks.append("Monitoring configuration directory exists")
            else:
                self.warnings.append("Monitoring configuration directory not found")
            
            # Check for logging configuration
            logging_config = self.project_root / "backend" / "app" / "core" / "logging.py"
            if logging_config.exists():
                self.passed_checks.append("Logging configuration exists")
            else:
                self.issues.append("Logging configuration not found")
            
            # Check for health check endpoints
            health_endpoint = self.project_root / "backend" / "app" / "api" / "health.py"
            if health_endpoint.exists():
                self.passed_checks.append("Health check endpoint exists")
            else:
                self.issues.append("Health check endpoint not found")
                
        except Exception as e:
            self.issues.append(f"Failed to verify monitoring and logging: {e}")
    
    def verify_environment_configuration(self):
        """Verify environment configuration"""
        print("\n🌍 Verifying Environment Configuration...")
        
        try:
            # Check for required environment files
            required_env_files = [
                ".env.example",
                ".env.production.example"
            ]
            
            for env_file in required_env_files:
                if (self.project_root / env_file).exists():
                    self.passed_checks.append(f"Environment file {env_file} exists")
                else:
                    self.issues.append(f"Environment file {env_file} not found")
            
            # Check for package.json scripts
            package_json = self.project_root / "package.json"
            if package_json.exists():
                with open(package_json, 'r') as f:
                    data = json.load(f)
                    scripts = data.get('scripts', {})
                    
                    required_scripts = ['build', 'start', 'test']
                    for script in required_scripts:
                        if script in scripts:
                            self.passed_checks.append(f"Package.json has {script} script")
                        else:
                            self.warnings.append(f"Package.json missing {script} script")
            else:
                self.issues.append("Package.json not found")
                
        except Exception as e:
            self.issues.append(f"Failed to verify environment configuration: {e}")
    
    def print_summary(self):
        """Print verification summary"""
        print(f"\n{'='*60}")
        print("PRODUCTION READINESS VERIFICATION SUMMARY")
        print(f"{'='*60}")
        
        print(f"✅ Passed checks: {len(self.passed_checks)}")
        print(f"⚠️  Warnings: {len(self.warnings)}")
        print(f"❌ Issues: {len(self.issues)}")
        
        if self.passed_checks:
            print(f"\n✅ PASSED CHECKS:")
            for check in self.passed_checks:
                print(f"  • {check}")
        
        if self.warnings:
            print(f"\n⚠️  WARNINGS:")
            for warning in self.warnings:
                print(f"  • {warning}")
        
        if self.issues:
            print(f"\n❌ ISSUES THAT NEED ATTENTION:")
            for issue in self.issues:
                print(f"  • {issue}")
        
        print(f"\n{'='*60}")
        
        if len(self.issues) == 0:
            print("🎉 PRODUCTION READY! All critical checks passed.")
            if self.warnings:
                print("⚠️  Consider addressing warnings for optimal production deployment.")
        else:
            print("🚫 NOT PRODUCTION READY! Please address the issues above.")
        
        print(f"{'='*60}")


def main():
    if len(sys.argv) != 2:
        print("Usage: python verify-production-readiness.py <project_root>")
        sys.exit(1)
        
    project_root = sys.argv[1]
    if not os.path.exists(project_root):
        print(f"Error: Directory {project_root} does not exist")
        sys.exit(1)
        
    verifier = ProductionReadinessVerifier(project_root)
    success = verifier.run_all_verifications()
    verifier.print_summary()
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()