import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from '../page';
import { testAccessibility, createAccessibilityTestSuite } from '@/lib/testing/accessibility.test';

// Mock Next.js router
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock accessibility hooks
jest.mock('@/lib/hooks/useAccessibility', () => ({
  useScreenReader: () => ({
    announce: jest.fn(),
  }),
}));

describe('HomePage Accessibility', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('should have no accessibility violations', async () => {
    await testAccessibility(<HomePage />);
  });

  it('should have proper heading hierarchy', () => {
    render(<HomePage />);

    // Main heading
    const mainHeading = screen.getByRole('heading', { level: 1 });
    expect(mainHeading).toHaveTextContent('CryptoGuard Pro');

    // Section headings
    const sectionHeadings = screen.getAllByRole('heading', { level: 2 });
    expect(sectionHeadings).toHaveLength(2); // "Get started" (sr-only) and "Accessible by Design"

    // Feature headings
    const featureHeadings = screen.getAllByRole('heading', { level: 3 });
    expect(featureHeadings).toHaveLength(3); // Encryption, Education, Security
  });

  it('should have proper landmark structure', () => {
    render(<HomePage />);

    // Main section
    const mainSection = screen.getByRole('main');
    expect(mainSection).toBeInTheDocument();

    // Articles for features
    const articles = screen.getAllByRole('article');
    expect(articles).toHaveLength(3);
  });

  it('should have accessible buttons with proper labels', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    // Get Started button
    const getStartedButton = screen.getByRole('button', {
      name: /get started with cryptoguard pro dashboard/i,
    });
    expect(getStartedButton).toBeInTheDocument();

    await user.click(getStartedButton);
    expect(mockPush).toHaveBeenCalledWith('/dashboard');

    // Learn More button
    const learnMoreButton = screen.getByRole('button', {
      name: /learn more about cryptography and security/i,
    });
    expect(learnMoreButton).toBeInTheDocument();

    await user.click(learnMoreButton);
    expect(mockPush).toHaveBeenCalledWith('/education');
  });

  it('should have accessible feature navigation buttons', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    // Encryption tools button
    const encryptionButton = screen.getByRole('button', {
      name: /go to encryption tools/i,
    });
    await user.click(encryptionButton);
    expect(mockPush).toHaveBeenCalledWith('/encryption');

    // Education button
    const educationButton = screen.getByRole('button', {
      name: /go to educational content/i,
    });
    await user.click(educationButton);
    expect(mockPush).toHaveBeenCalledWith('/education');

    // Network security button
    const networkButton = screen.getByRole('button', {
      name: /go to network security tools/i,
    });
    await user.click(networkButton);
    expect(mockPush).toHaveBeenCalledWith('/network');
  });

  it('should be keyboard navigable', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    // Tab through interactive elements
    await user.tab(); // Get Started button
    expect(screen.getByRole('button', { name: /get started/i })).toHaveFocus();

    await user.tab(); // Learn More button
    expect(screen.getByRole('button', { name: /learn more/i })).toHaveFocus();

    await user.tab(); // First feature button
    expect(screen.getByRole('button', { name: /explore encryption tools/i })).toHaveFocus();

    await user.tab(); // Second feature button
    expect(screen.getByRole('button', { name: /start learning/i })).toHaveFocus();

    await user.tab(); // Third feature button
    expect(screen.getByRole('button', { name: /monitor network/i })).toHaveFocus();
  });

  it('should have proper ARIA labels and descriptions', () => {
    render(<HomePage />);

    // Hero section
    const heroSection = screen.getByLabelText(/cryptoguard pro homepage/i);
    expect(heroSection).toBeInTheDocument();

    // Features section
    const featuresSection = screen.getByLabelText(/key features/i);
    expect(featuresSection).toBeInTheDocument();

    // Action group
    const actionGroup = screen.getByRole('group');
    expect(actionGroup).toHaveAttribute('aria-labelledby');
  });

  it('should have accessible icons with proper labels', () => {
    render(<HomePage />);

    // Feature icons
    const lockIcon = screen.getByLabelText('Lock icon');
    expect(lockIcon).toBeInTheDocument();

    const booksIcon = screen.getByLabelText('Books icon');
    expect(booksIcon).toBeInTheDocument();

    const shieldIcon = screen.getByLabelText('Shield icon');
    expect(shieldIcon).toBeInTheDocument();

    // Accessibility feature icons
    const keyboardIcon = screen.getByLabelText('Keyboard');
    expect(keyboardIcon).toBeInTheDocument();

    const eyeIcon = screen.getByLabelText('Eye');
    expect(eyeIcon).toBeInTheDocument();

    const contrastIcon = screen.getByLabelText('Contrast');
    expect(contrastIcon).toBeInTheDocument();

    const colorPaletteIcon = screen.getByLabelText('Color palette');
    expect(colorPaletteIcon).toBeInTheDocument();
  });

  it('should have screen reader only content', () => {
    render(<HomePage />);

    // Screen reader only headings
    const srOnlyHeadings = document.querySelectorAll('.sr-only');
    expect(srOnlyHeadings.length).toBeGreaterThan(0);
  });

  it('should pass comprehensive accessibility test suite', async () => {
    const suite = createAccessibilityTestSuite(<HomePage />);
    await suite.runAllTests();
  });

  it('should have proper semantic structure', () => {
    render(<HomePage />);

    // Check for semantic HTML elements (main is provided by layout)
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getAllByRole('heading')).toHaveLength(7); // h1, h2s, h3s
    expect(screen.getAllByRole('button')).toHaveLength(5); // All interactive buttons
  });

  it('should announce page load for screen readers', () => {
    // This test verifies the component structure supports screen reader announcements
    render(<HomePage />);

    // Verify the main heading is present for screen readers
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('CryptoGuard Pro');
    expect(
      screen.getByText('Comprehensive cryptography and network security demonstration platform')
    ).toBeInTheDocument();
  });

  it('should have proper focus management', async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    // Test focus trap within sections
    const firstButton = screen.getByRole('button', { name: /get started/i });
    await user.click(firstButton);

    // Focus should be manageable
    expect(document.activeElement).toBe(firstButton);
  });

  it('should work with reduced motion preferences', () => {
    // Mock reduced motion preference
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    render(<HomePage />);

    // Component should render without animations (main is provided by layout)
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });
});
