import { axe, toHaveNoViolations } from 'jest-axe';
import { render } from '@testing-library/react';
import { ReactElement } from 'react';

// Extend Jest matchers
expect.extend(toHaveNoViolations);

/**
 * Test component for accessibility violations using axe-core
 */
export async function testAccessibility(component: ReactElement, options?: any) {
  const { container } = render(component);
  const results = await axe(container, options);
  expect(results).toHaveNoViolations();
  return results;
}

/**
 * Test specific accessibility rules
 */
export async function testAccessibilityRules(
  component: ReactElement,
  rules: string[],
  options?: any
) {
  const { container } = render(component);
  const results = await axe(container, {
    rules: rules.reduce((acc, rule) => ({ ...acc, [rule]: { enabled: true } }), {}),
    ...options,
  });
  expect(results).toHaveNoViolations();
  return results;
}

/**
 * Common accessibility test configurations
 */
export const accessibilityTestConfigs = {
  // WCAG 2.1 AA compliance
  wcag21aa: {
    tags: ['wcag2a', 'wcag2aa', 'wcag21aa'],
  },

  // WCAG 2.1 AAA compliance
  wcag21aaa: {
    tags: ['wcag2a', 'wcag2aa', 'wcag2aaa', 'wcag21aa', 'wcag21aaa'],
  },

  // Keyboard navigation
  keyboard: {
    rules: {
      keyboard: { enabled: true },
      'focus-order-semantics': { enabled: true },
      tabindex: { enabled: true },
    },
  },

  // Color contrast
  colorContrast: {
    rules: {
      'color-contrast': { enabled: true },
      'color-contrast-enhanced': { enabled: true },
    },
  },

  // ARIA attributes
  aria: {
    rules: {
      'aria-allowed-attr': { enabled: true },
      'aria-required-attr': { enabled: true },
      'aria-required-children': { enabled: true },
      'aria-required-parent': { enabled: true },
      'aria-roles': { enabled: true },
      'aria-valid-attr': { enabled: true },
      'aria-valid-attr-value': { enabled: true },
    },
  },

  // Semantic HTML
  semantics: {
    rules: {
      'heading-order': { enabled: true },
      'landmark-one-main': { enabled: true },
      'landmark-complementary-is-top-level': { enabled: true },
      'page-has-heading-one': { enabled: true },
      region: { enabled: true },
    },
  },

  // Form accessibility
  forms: {
    rules: {
      label: { enabled: true },
      'form-field-multiple-labels': { enabled: true },
      'duplicate-id-aria': { enabled: true },
      'duplicate-id-active': { enabled: true },
    },
  },
};

/**
 * Test suite for comprehensive accessibility testing
 */
export class AccessibilityTestSuite {
  private component: ReactElement;

  constructor(component: ReactElement) {
    this.component = component;
  }

  async testWCAG21AA() {
    return testAccessibility(this.component, accessibilityTestConfigs.wcag21aa);
  }

  async testWCAG21AAA() {
    return testAccessibility(this.component, accessibilityTestConfigs.wcag21aaa);
  }

  async testKeyboardNavigation() {
    return testAccessibility(this.component, accessibilityTestConfigs.keyboard);
  }

  async testColorContrast() {
    return testAccessibility(this.component, accessibilityTestConfigs.colorContrast);
  }

  async testARIA() {
    return testAccessibility(this.component, accessibilityTestConfigs.aria);
  }

  async testSemantics() {
    return testAccessibility(this.component, accessibilityTestConfigs.semantics);
  }

  async testForms() {
    return testAccessibility(this.component, accessibilityTestConfigs.forms);
  }

  async runAllTests() {
    const results = await Promise.allSettled([
      this.testWCAG21AA(),
      this.testKeyboardNavigation(),
      this.testColorContrast(),
      this.testARIA(),
      this.testSemantics(),
      this.testForms(),
    ]);

    const failures = results.filter((result) => result.status === 'rejected');
    if (failures.length > 0) {
      console.error('Accessibility test failures:', failures);
      throw new Error(`${failures.length} accessibility tests failed`);
    }

    return results;
  }
}

/**
 * Helper function to create accessibility test suite
 */
export function createAccessibilityTestSuite(component: ReactElement) {
  return new AccessibilityTestSuite(component);
}
