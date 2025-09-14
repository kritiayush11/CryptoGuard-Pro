#!/usr/bin/env python3
"""
Error Handling Verification Script
Verifies consistent error handling patterns across API endpoints
"""

import os
import re
from pathlib import Path
from typing import Dict, List, Set

class ErrorHandlingVerifier:
    def __init__(self, api_dir: str):
        self.api_dir = Path(api_dir)
        self.issues = []
        self.endpoints = []
        self.error_patterns = []
        
    def verify_all_files(self) -> bool:
        """Verify error handling in all API files"""
        api_files = list(self.api_dir.glob("*.py"))
        api_files = [f for f in api_files if f.name not in ["__init__.py"]]
        
        print(f"Verifying error handling in {len(api_files)} API files...")
        
        for api_file in api_files:
            print(f"\nChecking {api_file.name}...")
            self.verify_file(api_file)
            
        return len(self.issues) == 0
    
    def verify_file(self, file_path: Path):
        """Verify error handling in a single API file"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Find all endpoints
            router_pattern = r'@(?:router|api_router)\.(get|post|put|delete|patch)\s*\(\s*["\']([^"\']+)["\']'
            matches = re.finditer(router_pattern, content, re.MULTILINE)
            
            for match in matches:
                method = match.group(1).upper()
                path = match.group(2)
                line_num = content[:match.start()].count('\n') + 1
                
                endpoint = {
                    'file': file_path.name,
                    'method': method,
                    'path': path,
                    'line': line_num
                }
                
                self.endpoints.append(endpoint)
                self.verify_endpoint_error_handling(content, endpoint)
                
        except Exception as e:
            self.issues.append(f"Error parsing {file_path}: {e}")
    
    def verify_endpoint_error_handling(self, content: str, endpoint: Dict):
        """Verify error handling for a specific endpoint"""
        lines = content.split('\n')
        start_line = endpoint['line'] - 1
        
        # Find the function definition
        func_start = None
        func_end = None
        indent_level = None
        
        for i in range(start_line, min(start_line + 10, len(lines))):
            if lines[i].strip().startswith('async def ') or lines[i].strip().startswith('def '):
                func_start = i
                indent_level = len(lines[i]) - len(lines[i].lstrip())
                break
        
        if not func_start:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - Could not find function for {endpoint['method']} {endpoint['path']}")
            return
        
        # Find function end
        for i in range(func_start + 1, len(lines)):
            line = lines[i]
            if line.strip() and len(line) - len(line.lstrip()) <= indent_level and not line.strip().startswith('@'):
                func_end = i
                break
        
        if not func_end:
            func_end = len(lines)
        
        func_content = '\n'.join(lines[func_start:func_end])
        
        # Check for error handling patterns
        self.check_try_except_blocks(func_content, endpoint)
        self.check_http_exceptions(func_content, endpoint)
        self.check_error_response_format(func_content, endpoint)
    
    def check_try_except_blocks(self, func_content: str, endpoint: Dict):
        """Check if endpoint has proper try-except blocks"""
        has_try_except = 'try:' in func_content and 'except' in func_content
        
        if not has_try_except:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} missing try-except error handling")
            return
        
        # Check for generic exception handling
        if 'except Exception as e:' not in func_content:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} missing generic exception handler")
    
    def check_http_exceptions(self, func_content: str, endpoint: Dict):
        """Check if HTTPExceptions are properly used"""
        if 'HTTPException' not in func_content and 'try:' in func_content:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} not using HTTPException for error responses")
    
    def check_error_response_format(self, func_content: str, endpoint: Dict):
        """Check if error responses follow consistent format"""
        http_exception_pattern = r'HTTPException\s*\(\s*status_code=(\d+)'
        matches = re.findall(http_exception_pattern, func_content)
        
        if matches:
            # Check for consistent error response structure
            if 'detail=' not in func_content:
                self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} HTTPException missing detail field")
            
            # Check for proper status codes
            for status_code in matches:
                if status_code not in ['400', '401', '403', '404', '422', '429', '500', '503']:
                    self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} using non-standard HTTP status code: {status_code}")
    
    def print_summary(self):
        """Print verification summary"""
        print(f"\n{'='*60}")
        print("ERROR HANDLING VERIFICATION SUMMARY")
        print(f"{'='*60}")
        
        print(f"Total endpoints checked: {len(self.endpoints)}")
        print(f"Error handling issues: {len(self.issues)}")
        
        if self.issues:
            print("\nISSUES FOUND:")
            for issue in self.issues:
                print(f"  ❌ {issue}")
        else:
            print("\n✅ All endpoints have consistent error handling!")
            
        print(f"\n{'='*60}")


def main():
    import sys
    if len(sys.argv) != 2:
        print("Usage: python verify-error-handling.py <api_directory>")
        sys.exit(1)
        
    api_dir = sys.argv[1]
    if not os.path.exists(api_dir):
        print(f"Error: Directory {api_dir} does not exist")
        sys.exit(1)
        
    verifier = ErrorHandlingVerifier(api_dir)
    success = verifier.verify_all_files()
    verifier.print_summary()
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()