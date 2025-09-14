/**
 * Snapshot tests for MetricCard component
 */

import React from 'react';
import { render } from '@/lib/testing/test-utils';
import { MetricCard } from '../MetricCard';

describe('MetricCard Snapshots', () => {
  const mockMetric = {
    title: 'Active Connections',
    value: '42',
    change: '+12%',
    trend: 'up' as const,
    icon: '🔗',
  };

  it('renders basic metric card correctly', () => {
    const { container } = render(<MetricCard {...mockMetric} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with upward trend correctly', () => {
    const { container } = render(<MetricCard {...mockMetric} trend="up" change="+15%" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with downward trend correctly', () => {
    const { container } = render(<MetricCard {...mockMetric} trend="down" change="-8%" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with neutral trend correctly', () => {
    const { container } = render(<MetricCard {...mockMetric} trend="neutral" change="0%" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card without change correctly', () => {
    const { container } = render(<MetricCard title="CPU Usage" value="65%" icon="💻" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with large numbers correctly', () => {
    const { container } = render(
      <MetricCard title="Total Requests" value="1,234,567" change="+2.3%" trend="up" icon="📊" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with decimal values correctly', () => {
    const { container } = render(
      <MetricCard title="Response Time" value="123.45ms" change="-5.2%" trend="down" icon="⚡" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with long title correctly', () => {
    const { container } = render(
      <MetricCard
        title="Average Encryption Processing Time"
        value="45ms"
        change="+1.2%"
        trend="up"
        icon="🔐"
      />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with custom className correctly', () => {
    const { container } = render(<MetricCard {...mockMetric} className="custom-metric-card" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with loading state correctly', () => {
    const { container } = render(<MetricCard title="Loading Metric" value="..." icon="⏳" />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with error state correctly', () => {
    const { container } = render(
      <MetricCard title="Error Metric" value="N/A" change="Error" trend="neutral" icon="❌" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with zero values correctly', () => {
    const { container } = render(
      <MetricCard title="Failed Operations" value="0" change="0%" trend="neutral" icon="✅" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with negative values correctly', () => {
    const { container } = render(
      <MetricCard title="Temperature" value="-5°C" change="-10%" trend="down" icon="🌡️" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with special characters correctly', () => {
    const { container } = render(
      <MetricCard title="Data Transfer" value="1.2 GB/s" change="+25%" trend="up" icon="📡" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with emoji icons correctly', () => {
    const { container } = render(
      <MetricCard title="Security Level" value="High" change="Stable" trend="neutral" icon="🛡️" />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with clickable state correctly', () => {
    const mockClick = jest.fn();
    const { container } = render(<MetricCard {...mockMetric} onClick={mockClick} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders metric card with tooltip correctly', () => {
    const { container } = render(
      <MetricCard
        {...mockMetric}
        title="Active Connections"
        tooltip="Number of currently active network connections"
      />
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders all trend variations correctly', () => {
    const trends = ['up', 'down', 'neutral'] as const;
    const changes = ['+15%', '-8%', '0%'];

    trends.forEach((trend, index) => {
      const { container } = render(
        <MetricCard
          title={`Trend ${trend}`}
          value="100"
          change={changes[index]}
          trend={trend}
          icon="📈"
        />
      );
      expect(container.firstChild).toMatchSnapshot(`trend-${trend}`);
    });
  });

  it('renders metric card with accessibility attributes correctly', () => {
    const { container } = render(
      <MetricCard
        title="Accessible Metric"
        value="42"
        change="+12%"
        trend="up"
        icon="♿"
        aria-label="Active connections metric showing 42 with 12% increase"
      />
    );
    expect(container.firstChild).toMatchSnapshot();
  });
});
