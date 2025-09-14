import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Input } from '../input';
import { testAccessibility, createAccessibilityTestSuite } from '@/lib/testing/accessibility.test';

// Mock the accessibility hooks
jest.mock('@/lib/hooks/useAccessibility', () => ({
  useAriaAttributes: () => ({
    generateId: (prefix: string) => `${prefix}-test-id`,
  }),
}));

describe('Input Accessibility', () => {
  it('should have no accessibility violations', async () => {
    await testAccessibility(<Input label="Test Input" placeholder="Enter text here" />);
  });

  it('should have proper label association', () => {
    render(<Input label="Email Address" type="email" id="email-input" />);

    const input = screen.getByRole('textbox');
    const label = screen.getByText('Email Address');

    expect(label).toHaveAttribute('for', 'email-input');
    expect(input).toHaveAttribute('id', 'email-input');
  });

  it('should handle required fields properly', () => {
    render(<Input label="Required Field" required />);

    const input = screen.getByRole('textbox');
    const requiredIndicator = screen.getByLabelText('required');

    expect(input).toHaveAttribute('required');
    expect(requiredIndicator).toBeInTheDocument();
  });

  it('should display error messages accessibly', () => {
    render(<Input label="Username" error="Username is required" />);

    const input = screen.getByRole('textbox');
    const errorMessage = screen.getByRole('alert');

    expect(errorMessage).toHaveTextContent('Username is required');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby');
  });

  it('should display helper text accessibly', () => {
    render(
      <Input label="Password" type="password" helperText="Must be at least 8 characters long" />
    );

    const input = screen.getByLabelText('Password');
    const helperText = screen.getByText('Must be at least 8 characters long');

    expect(input).toHaveAttribute('aria-describedby');
    expect(helperText).toBeInTheDocument();
  });

  it('should be keyboard accessible', async () => {
    const user = userEvent.setup();
    const handleChange = jest.fn();

    render(<Input label="Test Input" onChange={handleChange} />);

    const input = screen.getByRole('textbox');

    // Test Tab navigation
    await user.tab();
    expect(input).toHaveFocus();

    // Test typing
    await user.type(input, 'test value');
    expect(handleChange).toHaveBeenCalled();
    expect(input).toHaveValue('test value');
  });

  it('should have proper focus indicators', () => {
    render(<Input label="Test Input" />);

    const input = screen.getByRole('textbox');
    expect(input).toHaveClass('focus-visible:outline-none');
    expect(input).toHaveClass('focus-visible:ring-2');
  });

  it('should handle disabled state accessibly', () => {
    render(<Input label="Disabled Input" disabled />);

    const input = screen.getByRole('textbox');
    const label = screen.getByText('Disabled Input');

    expect(input).toBeDisabled();
    expect(label).toHaveClass('peer-disabled:cursor-not-allowed');
    expect(label).toHaveClass('peer-disabled:opacity-70');
  });

  it('should work without label for simple cases', async () => {
    await testAccessibility(<Input placeholder="Search..." aria-label="Search input" />);

    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('aria-label', 'Search input');
  });

  it('should handle multiple describedby IDs', () => {
    render(
      <Input
        label="Complex Input"
        helperText="Helper text"
        error="Error message"
        aria-describedby="external-description"
      />
    );

    const input = screen.getByRole('textbox');
    const describedBy = input.getAttribute('aria-describedby');

    expect(describedBy).toContain('external-description');
    expect(describedBy).toContain('error-test-id');
    expect(describedBy).toContain('helper-test-id');
  });

  it('should pass comprehensive accessibility test suite', async () => {
    const suite = createAccessibilityTestSuite(
      <form>
        <Input label="Text Input" type="text" placeholder="Enter text" />
        <Input
          label="Email Input"
          type="email"
          required
          helperText="We'll never share your email"
        />
        <Input label="Password Input" type="password" error="Password is too weak" />
        <Input label="Disabled Input" disabled value="Cannot edit this" />
        <Input placeholder="Search without label" aria-label="Search products" />
      </form>
    );

    await suite.runAllTests();
  });

  it('should work with high contrast mode', () => {
    // Mock high contrast detection
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: query === '(prefers-contrast: high)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    render(<Input label="High Contrast Input" />);

    const input = screen.getByRole('textbox');
    expect(input).toBeInTheDocument();
  });

  it('should have proper color contrast ratios', async () => {
    const suite = createAccessibilityTestSuite(
      <div>
        <Input label="Normal Input" />
        <Input label="Error Input" error="Error message" />
        <Input label="Disabled Input" disabled />
      </div>
    );

    await suite.testColorContrast();
  });

  it('should announce errors to screen readers', () => {
    render(<Input label="Username" error="Username is required" />);

    const errorMessage = screen.getByRole('alert');
    expect(errorMessage).toHaveAttribute('aria-live', 'polite');
  });
});
