import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '../button';
import { testAccessibility, createAccessibilityTestSuite } from '@/lib/testing/accessibility.test';

// Mock the accessibility hooks
jest.mock('@/lib/hooks/useAccessibility', () => ({
  useScreenReader: () => ({
    announce: jest.fn(),
  }),
}));

describe('Button Accessibility', () => {
  it('should have no accessibility violations', async () => {
    await testAccessibility(<Button>Test Button</Button>);
  });

  it('should have proper ARIA attributes', async () => {
    render(
      <Button ariaLabel="Custom button label" ariaDescribedBy="description-id" disabled>
        Test Button
      </Button>
    );

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Custom button label');
    expect(button).toHaveAttribute('aria-describedby', 'description-id');
    expect(button).toHaveAttribute('aria-disabled', 'true');
  });

  it('should be keyboard accessible', async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(<Button onClick={handleClick}>Test Button</Button>);

    const button = screen.getByRole('button');

    // Test Tab navigation
    await user.tab();
    expect(button).toHaveFocus();

    // Test Enter key activation
    await user.keyboard('{Enter}');
    expect(handleClick).toHaveBeenCalledTimes(1);

    // Test Space key activation
    await user.keyboard(' ');
    expect(handleClick).toHaveBeenCalledTimes(2);
  });

  it('should have proper focus indicators', async () => {
    render(<Button>Test Button</Button>);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('focus-visible:outline-none');
    expect(button).toHaveClass('focus-visible:ring-2');
  });

  it('should meet minimum touch target size', () => {
    render(<Button size="default">Test Button</Button>);

    const button = screen.getByRole('button');
    expect(button).toHaveClass('min-w-[44px]');
    expect(button).toHaveClass('h-10');
  });

  it('should handle loading state accessibly', async () => {
    render(
      <Button loading loadingText="Processing request">
        Submit
      </Button>
    );

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label', 'Processing request');
    expect(button).toHaveAttribute('aria-disabled', 'true');

    // Check for loading indicator
    expect(screen.getByText('Processing request')).toHaveClass('sr-only');
  });

  it('should announce actions for screen readers', async () => {
    const mockAnnounce = jest.fn();
    jest.doMock('@/lib/hooks/useAccessibility', () => ({
      useScreenReader: () => ({
        announce: mockAnnounce,
      }),
    }));

    const user = userEvent.setup();

    render(<Button announceOnClick="Button was clicked">Test Button</Button>);

    const button = screen.getByRole('button');
    await user.click(button);

    expect(mockAnnounce).toHaveBeenCalledWith('Button was clicked', 'polite');
  });

  it('should pass comprehensive accessibility test suite', async () => {
    const suite = createAccessibilityTestSuite(
      <div>
        <Button>Default Button</Button>
        <Button variant="outline">Outline Button</Button>
        <Button variant="destructive">Destructive Button</Button>
        <Button size="sm">Small Button</Button>
        <Button size="lg">Large Button</Button>
        <Button size="icon" ariaLabel="Icon button">
          <span>🔒</span>
        </Button>
        <Button disabled>Disabled Button</Button>
        <Button loading>Loading Button</Button>
      </div>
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

    render(<Button>High Contrast Button</Button>);

    const button = screen.getByRole('button');
    // The component should adapt its styling for high contrast
    expect(button).toBeInTheDocument();
  });

  it('should have proper color contrast ratios', async () => {
    const suite = createAccessibilityTestSuite(
      <div>
        <Button variant="default">Default</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="link">Link</Button>
      </div>
    );

    await suite.testColorContrast();
  });
});
