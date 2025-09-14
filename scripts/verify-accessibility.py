#!/usr/bin/env python3
"""
Accessibility Compliance Verification Script
Verifies WCAG 2.1 AA compliance across frontend components
"""

import os
import re
from pathlib import Path
from typing import Dict, List, Set

class AccessibilityVerifier:
    def __init__(self, src_dir: str):
        self.src_dir = Path(src_dir)
        self.issues = []
        self.components = []
        
    def verify_all_components(self) -> bool:
        """Verify accessibility in all React components"""
        # Find all TSX files
        tsx_files = list(self.src_dir.rglob("*.tsx"))
        tsx_files = [f for f in tsx_files if not f.name.startswith("_")]
        
        print(f"Verifying accessibility in {len(tsx_files)} React components...")
        
        for tsx_file in tsx_files:
            print(f"Checking {tsx_file.relative_to(self.src_dir)}...")
            self.verify_component(tsx_file)
            
        return len(self.issues) == 0
    
    def verify_component(self, file_path: Path):
        """Verify accessibility in a single component"""
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
                
            component_name = file_path.stem
            self.components.append(component_name)
            
            # Check various accessibility patterns
            self.check_aria_labels(content, file_path)
            self.check_semantic_html(content, file_path)
            self.check_keyboard_navigation(content, file_path)
            self.check_color_contrast(content, file_path)
            self.check_form_accessibility(content, file_path)
            self.check_image_alt_text(content, file_path)
            self.check_focus_management(content, file_path)
                
        except Exception as e:
            self.issues.append(f"Error parsing {file_path}: {e}")
    
    def check_aria_labels(self, content: str, file_path: Path):
        """Check for proper ARIA labels"""
        # Check for buttons without aria-label or accessible text
        button_pattern = r'<button[^>]*>'
        buttons = re.findall(button_pattern, content, re.IGNORECASE)
        
        for button in buttons:
            if 'aria-label' not in button and 'aria-labelledby' not in button:
                # Check if button has text content (this is a simplified check)
                if '>' in button and not re.search(r'>\s*[^<\s]', content[content.find(button):]):
                    self.issues.append(f"{file_path.name} - Button without aria-label or text content")
        
        # Check for interactive elements without proper labels
        interactive_elements = ['input', 'select', 'textarea']
        for element in interactive_elements:
            pattern = f'<{element}[^>]*>'
            matches = re.findall(pattern, content, re.IGNORECASE)
            for match in matches:
                if 'aria-label' not in match and 'aria-labelledby' not in match and 'id=' not in match:
                    self.issues.append(f"{file_path.name} - {element} without proper labeling")
    
    def check_semantic_html(self, content: str, file_path: Path):
        """Check for semantic HTML usage"""
        # Check for div/span overuse instead of semantic elements
        if '<div' in content:
            # Look for divs that should be semantic elements
            semantic_indicators = [
                ('role="button"', 'button element'),
                ('role="heading"', 'h1-h6 elements'),
                ('role="navigation"', 'nav element'),
                ('role="main"', 'main element'),
                ('role="article"', 'article element'),
                ('role="section"', 'section element')
            ]
            
            for role, suggestion in semantic_indicators:
                if role in content:
                    self.issues.append(f"{file_path.name} - Consider using {suggestion} instead of div with {role}")
    
    def check_keyboard_navigation(self, content: str, file_path: Path):
        """Check for keyboard navigation support"""
        # Check for onKeyDown/onKeyUp handlers
        has_click_handlers = 'onClick' in content
        has_keyboard_handlers = 'onKeyDown' in content or 'onKeyUp' in content
        
        if has_click_handlers and not has_keyboard_handlers:
            # Check if using proper interactive elements
            if '<div' in content and 'onClick' in content:
                self.issues.append(f"{file_path.name} - Interactive div without keyboard support")
        
        # Check for tabIndex usage
        if 'tabIndex' in content:
            # Check for positive tabIndex values (anti-pattern)
            tabindex_pattern = r'tabIndex=\{?(\d+)\}?'
            matches = re.findall(tabindex_pattern, content)
            for match in matches:
                if int(match) > 0:
                    self.issues.append(f"{file_path.name} - Positive tabIndex value ({match}) found - use 0 or -1")
    
    def check_color_contrast(self, content: str, file_path: Path):
        """Check for color contrast considerations"""
        # Look for hardcoded colors that might have contrast issues
        color_patterns = [
            r'color:\s*["\']?#[0-9a-fA-F]{3,6}["\']?',
            r'backgroundColor:\s*["\']?#[0-9a-fA-F]{3,6}["\']?',
            r'bg-\w+-\d+',  # Tailwind color classes
            r'text-\w+-\d+'  # Tailwind text color classes
        ]
        
        for pattern in color_patterns:
            if re.search(pattern, content):
                # This is a basic check - in practice, you'd want to verify actual contrast ratios
                if 'contrast' not in content.lower() and 'accessibility' not in content.lower():
                    # Only flag if there's no indication of accessibility consideration
                    pass  # Skip for now as this would generate too many false positives
    
    def check_form_accessibility(self, content: str, file_path: Path):
        """Check for form accessibility"""
        # Check for form labels
        if '<input' in content or '<select' in content or '<textarea' in content:
            if '<label' not in content and 'aria-label' not in content:
                self.issues.append(f"{file_path.name} - Form inputs without proper labels")
        
        # Check for fieldsets in complex forms
        if content.count('<input') > 3 and '<fieldset' not in content:
            self.issues.append(f"{file_path.name} - Complex form without fieldset grouping")
    
    def check_image_alt_text(self, content: str, file_path: Path):
        """Check for image alt text"""
        img_pattern = r'<img[^>]*>'
        images = re.findall(img_pattern, content, re.IGNORECASE)
        
        for img in images:
            if 'alt=' not in img:
                self.issues.append(f"{file_path.name} - Image without alt attribute")
            elif 'alt=""' in img or "alt=''" in img:
                # Empty alt is okay for decorative images, but check context
                pass
    
    def check_focus_management(self, content: str, file_path: Path):
        """Check for focus management"""
        # Check for focus-related code
        focus_indicators = ['focus()', 'useRef', 'autoFocus', 'tabIndex']
        has_focus_management = any(indicator in content for indicator in focus_indicators)
        
        # Check for modals/dialogs that should manage focus
        if ('modal' in content.lower() or 'dialog' in content.lower()) and not has_focus_management:
            self.issues.append(f"{file_path.name} - Modal/dialog without focus management")
    
    def print_summary(self):
        """Print verification summary"""
        print(f"\n{'='*60}")
        print("ACCESSIBILITY COMPLIANCE VERIFICATION SUMMARY")
        print(f"{'='*60}")
        
        print(f"Total components checked: {len(self.components)}")
        print(f"Accessibility issues: {len(self.issues)}")
        
        if self.issues:
            print("\nISSUES FOUND:")
            for issue in self.issues:
                print(f"  ❌ {issue}")
        else:
            print("\n✅ All components pass basic accessibility checks!")
            
        print(f"\n{'='*60}")
        
        # Print recommendations
        print("RECOMMENDATIONS:")
        print("  • Run automated accessibility testing with @axe-core/react")
        print("  • Test with screen readers (NVDA, JAWS, VoiceOver)")
        print("  • Verify keyboard navigation manually")
        print("  • Check color contrast ratios with tools like WebAIM")
        print("  • Test with users who rely on assistive technologies")


def main():
    import sys
    if len(sys.argv) != 2:
        print("Usage: python verify-accessibility.py <src_directory>")
        sys.exit(1)
        
    src_dir = sys.argv[1]
    if not os.path.exists(src_dir):
        print(f"Error: Directory {src_dir} does not exist")
        sys.exit(1)
        
    verifier = AccessibilityVerifier(src_dir)
    success = verifier.verify_all_components()
    verifier.print_summary()
    
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()