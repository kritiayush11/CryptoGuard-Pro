#!/usr/bin/env python3
"""
Simple API Documentation Verification Script
Uses regex to find API endpoints and verify documentation
"""

import os
import re
from pathlib import Path
from typing import List, Dict

class SimpleAPIVerifier:
    def __init__(self, api_dir: str):
        self.api_dir = Path(api_dir)
        self.issues = []
        self.endpoints = []
        
    def verify_all_files(self) -> bool:
        """Verify all API files"""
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
                
            # Find all router decorators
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
                    'line': line_num,
                    'match_pos': match.start()
                }
                
                self.endpoints.append(endpoint)
                print(f"  Found: {method} {path} (line {line_num})")
                
                # Find the function definition after this decorator
                self.verify_endpoint_documentation(content, endpoint)
                
        except Exception as e:
            self.issues.append(f"Error parsing {file_path}: {e}")
    
    def verify_endpoint_documentation(self, content: str, endpoint: Dict):
        """Verify documentation for a specific endpoint"""
        # Find the function definition after the decorator
        lines = content.split('\n')
        start_line = endpoint['line'] - 1
        
        # Look for the function definition (usually within next few lines)
        func_line = None
        for i in range(start_line, min(start_line + 10, len(lines))):
            if lines[i].strip().startswith('async def ') or lines[i].strip().startswith('def '):
                func_line = i
                break
        
        if not func_line:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - Could not find function definition for {endpoint['method']} {endpoint['path']}")
            return
        
        func_name = lines[func_line].strip().split('(')[0].replace('async def ', '').replace('def ', '')
        endpoint['function'] = func_name
        
        # Check for docstring (should be within next few lines after function def)
        has_docstring = False
        docstring_content = ""
        
        for i in range(func_line + 1, min(func_line + 20, len(lines))):
            line = lines[i].strip()
            if line.startswith('"""') or line.startswith("'''"):
                has_docstring = True
                # Collect docstring content
                quote_type = '"""' if line.startswith('"""') else "'''"
                if line.count(quote_type) >= 2:  # Single line docstring
                    docstring_content = line.strip(quote_type).strip()
                else:  # Multi-line docstring
                    docstring_lines = [line.strip(quote_type)]
                    for j in range(i + 1, min(i + 50, len(lines))):
                        if quote_type in lines[j]:
                            docstring_lines.append(lines[j].split(quote_type)[0])
                            break
                        docstring_lines.append(lines[j])
                    docstring_content = '\n'.join(docstring_lines).strip()
                break
            elif line and not line.startswith('#') and 'def ' not in line:
                # Hit non-comment, non-function code before docstring
                break
        
        if not has_docstring:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} missing docstring")
        elif len(docstring_content.strip()) < 20:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} has insufficient docstring")
        
        # Check for response_model in decorator
        decorator_line = lines[endpoint['line'] - 1]
        if 'response_model' not in decorator_line and endpoint['method'] == 'GET':
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - GET {endpoint['path']} missing response_model")
        
        # Check for tags
        if 'tags=' not in decorator_line:
            self.issues.append(f"{endpoint['file']}:{endpoint['line']} - {endpoint['method']} {endpoint['path']} missing tags")
    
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
    import sys
    if len(sys.argv) != 2:
        print("Usage: python verify-api-docs-simple.py <api_directory>")
        sys.exit(1)
        
    api_dir = sys.argv[1]
    if not os.path.exists(api_dir):
        print(f"Error: Directory {api_dir} does not exist")
        sys.exit(1)
        
    verifier = SimpleAPIVerifier(api_dir)
    success = verifier.verify_all_files()
    verifier.print_summary()
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()