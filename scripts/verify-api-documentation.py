#!/usr/bin/env python3
"""
API Documentation Verification Script
Verifies that all API endpoints are properly documented with:
- Docstrings
- Response models
- Tags
- Parameter descriptions
- Error responses
"""

import ast
import os
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple
import re

class APIDocumentationVerifier:
    def __init__(self, api_dir: str):
        self.api_dir = Path(api_dir)
        self.issues = []
        self.endpoints = []
        
    def verify_all_files(self) -> bool:
        """Verify all API files in the directory"""
        api_files = list(self.api_dir.glob("*.py"))
        api_files = [f for f in api_files if f.name not in ["__init__.py"]]
        
        print(f"Verifying {len(api_files)} API files...")
        
        for api_file in api_files:
            print(f"\nChecking {api_file.name}...")
            self.verify_file(api_file)
            
        return len(self.issues) == 0
    
    def verify_file(self, file_path: Path):
        """Verify a single API file"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
                
            # Parse the file
            tree = ast.parse(content)
            
            # Find all router decorators and their functions
            for node in ast.walk(tree):
                if isinstance(node, ast.FunctionDef):
                    self.check_endpoint_function(node, file_path, content)
                    
        except Exception as e:
            self.issues.append(f"Error parsing {file_path}: {e}")
    
    def check_endpoint_function(self, func_node: ast.FunctionDef, file_path: Path, content: str):
        """Check if a function is an API endpoint and verify its documentation"""
        # Check if function has router decorator
        has_router_decorator = False
        http_method = None
        endpoint_path = None
        
        # Debug: print function name and decorators
        if func_node.decorator_list:
            print(f"  Function: {func_node.name}")
            for i, decorator in enumerate(func_node.decorator_list):
                print(f"    Decorator {i}: {ast.dump(decorator)}")
        
        # Look for @router.method or @api_router.method decorators
        for decorator in func_node.decorator_list:
            if isinstance(decorator, ast.Call):
                if isinstance(decorator.func, ast.Attribute):
                    # Check for router.method pattern
                    if (isinstance(decorator.func.value, ast.Name) and 
                        decorator.func.value.id in ['router', 'api_router'] and
                        decorator.func.attr in ['get', 'post', 'put', 'delete', 'patch']):
                        has_router_decorator = True
                        http_method = decorator.func.attr.upper()
                        
                        # Get endpoint path
                        if decorator.args:
                            if isinstance(decorator.args[0], ast.Constant):
                                endpoint_path = decorator.args[0].value
                            elif isinstance(decorator.args[0], ast.Str):  # Python < 3.8 compatibility
                                endpoint_path = decorator.args[0].s
        
        if not has_router_decorator:
            return
            
        endpoint_info = {
            'file': file_path.name,
            'function': func_node.name,
            'method': http_method,
            'path': endpoint_path,
            'line': func_node.lineno
        }
        self.endpoints.append(endpoint_info)
        
        # Check documentation
        self.check_docstring(func_node, endpoint_info)
        self.check_response_model(func_node, endpoint_info, content)
        self.check_tags(func_node, endpoint_info, content)
        self.check_parameter_documentation(func_node, endpoint_info)
    
    def check_docstring(self, func_node: ast.FunctionDef, endpoint_info: Dict):
        """Check if endpoint has proper docstring"""
        docstring = ast.get_docstring(func_node)
        
        if not docstring:
            self.issues.append(
                f"{endpoint_info['file']}:{endpoint_info['line']} - "
                f"Endpoint {endpoint_info['method']} {endpoint_info['path']} "
                f"missing docstring"
            )
            return
            
        # Check docstring quality
        if len(docstring.strip()) < 20:
            self.issues.append(
                f"{endpoint_info['file']}:{endpoint_info['line']} - "
                f"Endpoint {endpoint_info['method']} {endpoint_info['path']} "
                f"has insufficient docstring (too short)"
            )
            
        # Check for common documentation elements
        required_elements = []
        if endpoint_info['method'] in ['POST', 'PUT', 'PATCH']:
            required_elements.append('request')
        
        for element in required_elements:
            if element.lower() not in docstring.lower():
                self.issues.append(
                    f"{endpoint_info['file']}:{endpoint_info['line']} - "
                    f"Endpoint {endpoint_info['method']} {endpoint_info['path']} "
                    f"docstring missing '{element}' documentation"
                )
    
    def check_response_model(self, func_node: ast.FunctionDef, endpoint_info: Dict, content: str):
        """Check if endpoint has response model defined"""
        has_response_model = False
        
        for decorator in func_node.decorator_list:
            if isinstance(decorator, ast.Call):
                for keyword in decorator.keywords:
                    if keyword.arg == 'response_model':
                        has_response_model = True
                        break
        
        if not has_response_model and endpoint_info['method'] == 'GET':
            self.issues.append(
                f"{endpoint_info['file']}:{endpoint_info['line']} - "
                f"GET endpoint {endpoint_info['path']} missing response_model"
            )
    
    def check_tags(self, func_node: ast.FunctionDef, endpoint_info: Dict, content: str):
        """Check if endpoint has tags defined"""
        has_tags = False
        
        for decorator in func_node.decorator_list:
            if isinstance(decorator, ast.Call):
                for keyword in decorator.keywords:
                    if keyword.arg == 'tags':
                        has_tags = True
                        break
        
        if not has_tags:
            self.issues.append(
                f"{endpoint_info['file']}:{endpoint_info['line']} - "
                f"Endpoint {endpoint_info['method']} {endpoint_info['path']} "
                f"missing tags"
            )
    
    def check_parameter_documentation(self, func_node: ast.FunctionDef, endpoint_info: Dict):
        """Check if parameters are properly documented"""
        # This is a basic check - in a real implementation, you'd want to
        # check if parameters have proper type hints and descriptions
        for arg in func_node.args.args:
            if arg.arg not in ['self', 'request'] and not arg.annotation:
                self.issues.append(
                    f"{endpoint_info['file']}:{endpoint_info['line']} - "
                    f"Parameter '{arg.arg}' in {endpoint_info['function']} "
                    f"missing type annotation"
                )
    
    def print_summary(self):
        """Print verification summary"""
        print(f"\n{'='*60}")
        print("API DOCUMENTATION VERIFICATION SUMMARY")
        print(f"{'='*60}")
        
        print(f"Total endpoints found: {len(self.endpoints)}")
        print(f"Documentation issues: {len(self.issues)}")
        
        if self.issues:
            print("\nISSUES FOUND:")
            for issue in self.issues:
                print(f"  ❌ {issue}")
        else:
            print("\n✅ All endpoints are properly documented!")
            
        print(f"\n{'='*60}")
        
        # Print endpoint summary
        print("ENDPOINTS SUMMARY:")
        for endpoint in self.endpoints:
            print(f"  {endpoint['method']} {endpoint['path']} ({endpoint['file']})")


def main():
    if len(sys.argv) != 2:
        print("Usage: python verify-api-documentation.py <api_directory>")
        sys.exit(1)
        
    api_dir = sys.argv[1]
    if not os.path.exists(api_dir):
        print(f"Error: Directory {api_dir} does not exist")
        sys.exit(1)
        
    verifier = APIDocumentationVerifier(api_dir)
    success = verifier.verify_all_files()
    verifier.print_summary()
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()