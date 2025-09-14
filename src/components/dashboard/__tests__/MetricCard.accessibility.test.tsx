import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MetricCard } from '../MetricCard';
import { testAccessibility, createAccessibilityTestSuite } from '@/lib/testing/accessibility.test';

// Mock the accessibility hooks
jest.mock('@/lib/hooks/useAccessibility', () => ({
  useAriaAttributes: () => ({
    generateId: (prefix: string) => `${prefix}-test-id`,
  }),
}));

describe('MetricCard Accessibility', () => {
  const defaultProps = {
    title: 'Active Users',
    value: 1234,
    subtitle: 'Currently online',
  };

  it('should have no accessibility violations', async () => {
    await testAccessibility(<MetricCard {...defaultProps} />);
  });

  it('should have proper article structure', () => {
    render(<MetricCard {...defaultProps} />);

    const article = screen.getByRole('article');
    expect(article).toBeInTheDocument();
    expect(article).toHaveAttribute('aria-labelledby');
  });

  it('should have accessible heading and content', () => {
    render(<MetricCard {...defaultProps} />);

    const heading = screen.getByRole('heading', { level: 3 });
    expect(heading).toHaveTextContent('Active Users');

    const value = screen.getByText('1,234');
    expect(value).toHaveAttribute('aria-label', 'Current value: 1,234');
  });

  it('should handle trend information accessibly', () => {
    const trendProps = {
      ...defaultProps,
      trend: {
        value: 15,
        isPositive: true,
      },
    };

    render(<MetricCard {...trendProps} />);

    const trendElement = screen.getByRole('status');
    expect(trendElement).toHaveAttribute('aria-label', 'increased by 15 percent');

    // Check for screen reader text
    const srText = screen.getByText('increased by 15 percent');
    expect(srText).toHaveClass('sr-only');
  });

  it('should handle negative trend accessibly', () => {
    const trendProps = {
      ...defaultProps,
      trend: {
        value: -8,
        isPositive: false,
      },
    };

    render(<MetricCard {...trendProps} />);

    const trendElement = screen.getByRole('status');
    expect(trendElement).toHaveAttribute('aria-label', 'decreased by 8 percent');
  });

  it('should handle loading state accessibly', () => {
    render(<MetricCard {...defaultProps} loading />);

    const loadingElement = screen.getByRole('status');
    expect(loadingElement).toHaveAttribute('aria-label', 'Loading Active Users metric');

    const srText = screen.getByText('Loading Active Users data...');
    expect(srText).toHaveClass('sr-only');
  });

  it('should be keyboard focusable', async () => {
    const user = userEvent.setup();
    render(<MetricCard {...defaultProps} />);

    const article = screen.getByRole('article');

    await user.tab();
    expect(article).toHaveFocus();
  });

  it('should have proper ARIA labels', () => {
    const customAriaLabel = 'Custom metric description';
    render(<MetricCard {...defaultProps} ariaLabel={customAriaLabel} />);

    const article = screen.getByRole('article');
    expect(article).toHaveAttribute('aria-label', customAriaLabel);
  });

  it('should generate default ARIA label', () => {
    render(<MetricCard {...defaultProps} />);

    const article = screen.getByRole('article');
    const ariaLabel = article.getAttribute('aria-label');

    expect(ariaLabel).toContain('Active Users');
    expect(ariaLabel).toContain('1,234');
    expect(ariaLabel).toContain('Currently online');
  });

  it('should handle icon accessibility', () => {
    render(<MetricCard {...defaultProps} icon="👥" />);

    const icon = screen.getByLabelText('Active Users icon');
    expect(icon).toHaveAttribute('role', 'img');
    expect(icon).toHaveAttribute('aria-hidden', 'false');
  });

  it('should have proper describedby relationships', () => {
    const propsWithTrendAndSubtitle = {
      ...defaultProps,
      trend: { value: 10, isPositive: true },
    };

    render(<MetricCard {...propsWithTrendAndSubtitle} />);

    const article = screen.getByRole('article');
    const describedBy = article.getAttribute('aria-describedby');

    expect(describedBy).toContain('metric-trend-test-id');
    expect(describedBy).toContain('metric-subtitle-test-id');
  });

  it('should pass comprehensive accessibility test suite', async () => {
    const suite = createAccessibilityTestSuite(
      <div>
        <MetricCard
          title="Revenue"
          value="$45,231"
          color="success"
          trend={{ value: 12, isPositive: true }}
          icon="💰"
        />
        <MetricCard
          title="Errors"
          value={23}
          color="error"
          trend={{ value: -5, isPositive: false }}
          subtitle="Last 24 hours"
        />
        <MetricCard title="Loading Metric" value={0} loading />
        <MetricCard title="Simple Metric" value="Active" />
      </div>
    );

    await suite.runAllTests();
  });

  it('should handle different color variants accessibly', async () => {
    const colors = ['primary', 'success', 'warning', 'error'] as const;

    for (const color of colors) {
      const { unmount } = render(
        <MetricCard title={`${color} metric`} value={100} color={color} />
      );

      await testAccessibility(<MetricCard title={`${color} metric`} value={100} color={color} />);

      unmount();
    }
  });

  it('should have proper focus indicators', () => {
    render(<MetricCard {...defaultProps} />);

    const article = screen.getByRole('article');
    expect(article).toHaveClass('focus-within:shadow-md');
  });

  it('should handle string and number values correctly', () => {
    // Test with number
    const { rerender } = render(<MetricCard title="Number Value" value={1234} />);

    expect(screen.getByText('1,234')).toBeInTheDocument();

    // Test with string
    rerender(<MetricCard title="String Value" value="Active" />);

    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('should announce loading state changes', () => {
    const { rerender } = render(<MetricCard {...defaultProps} loading />);

    expect(screen.getByRole('status')).toBeInTheDocument();

    rerender(<MetricCard {...defaultProps} />);

    expect(screen.getByRole('article')).toBeInTheDocument();
  });

  it('should work with screen readers', () => {
    render(
      <MetricCard
        title="CPU Usage"
        value={85}
        subtitle="Percentage"
        trend={{ value: 5, isPositive: false }}
        icon="🖥️"
      />
    );

    // Check that all important information is accessible
    expect(screen.getByRole('heading', { name: 'CPU Usage' })).toBeInTheDocument();
    expect(screen.getByLabelText('Current value: 85')).toBeInTheDocument();
    expect(screen.getByLabelText('decreased by 5 percent')).toBeInTheDocument();
    expect(screen.getByText('Percentage')).toBeInTheDocument();
    expect(screen.getByLabelText('CPU Usage icon')).toBeInTheDocument();
  });
});
