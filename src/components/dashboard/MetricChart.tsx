'use client';

import React from 'react';

export interface ChartDataPoint {
  timestamp: Date;
  value: number;
  label?: string;
}

interface MetricChartProps {
  data: ChartDataPoint[];
  title: string;
  color?: string;
  height?: number;
  showGrid?: boolean;
  formatValue?: (value: number) => string;
}

export function MetricChart({
  data,
  title,
  color = '#3b82f6',
  height = 120,
  showGrid = true,
  formatValue = (value) => value.toString(),
}: MetricChartProps) {
  if (data.length === 0) {
    return (
      <div className="crypto-card">
        <h3 className="mb-2 text-sm font-medium text-muted-foreground">{title}</h3>
        <div className="flex items-center justify-center text-muted-foreground" style={{ height }}>
          No data available
        </div>
      </div>
    );
  }

  // Calculate dimensions and scales
  const padding = 20;
  const width = 300;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  // Find min/max values for scaling
  const values = data.map((d) => d.value);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const valueRange = maxValue - minValue || 1;

  // Create SVG path for the line
  const pathData = data
    .map((point, index) => {
      const x = padding + (index / (data.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((point.value - minValue) / valueRange) * chartHeight;
      return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
    })
    .join(' ');

  // Create area path (filled area under the line)
  const areaData = `${pathData} L ${padding + chartWidth} ${padding + chartHeight} L ${padding} ${padding + chartHeight} Z`;

  // Grid lines
  const gridLines = [];
  if (showGrid) {
    // Horizontal grid lines
    for (let i = 0; i <= 4; i++) {
      const y = padding + (i / 4) * chartHeight;
      gridLines.push(
        <line
          key={`h-${i}`}
          x1={padding}
          y1={y}
          x2={padding + chartWidth}
          y2={y}
          stroke="currentColor"
          strokeOpacity={0.1}
          strokeWidth={1}
        />
      );
    }

    // Vertical grid lines
    const verticalLines = Math.min(data.length, 6);
    for (let i = 0; i <= verticalLines; i++) {
      const x = padding + (i / verticalLines) * chartWidth;
      gridLines.push(
        <line
          key={`v-${i}`}
          x1={x}
          y1={padding}
          x2={x}
          y2={padding + chartHeight}
          stroke="currentColor"
          strokeOpacity={0.1}
          strokeWidth={1}
        />
      );
    }
  }

  // Get latest value for display
  const latestValue = data[data.length - 1]?.value || 0;

  return (
    <div className="crypto-card">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <span className="text-lg font-semibold" style={{ color }}>
          {formatValue(latestValue)}
        </span>
      </div>

      <div className="relative">
        <svg
          width={width}
          height={height}
          className="text-muted-foreground"
          style={{ maxWidth: '100%' }}
        >
          {/* Grid lines */}
          {gridLines}

          {/* Area fill */}
          <path d={areaData} fill={color} fillOpacity={0.1} />

          {/* Line */}
          <path
            d={pathData}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data points */}
          {data.map((point, index) => {
            const x = padding + (index / (data.length - 1)) * chartWidth;
            const y = padding + chartHeight - ((point.value - minValue) / valueRange) * chartHeight;

            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r={2}
                fill={color}
                className="opacity-60 transition-opacity hover:opacity-100"
              />
            );
          })}
        </svg>

        {/* Tooltip area - simplified for now */}
        <div className="pointer-events-none absolute inset-0">
          {/* Could add interactive tooltips here */}
        </div>
      </div>

      {/* Value range indicator */}
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{formatValue(minValue)}</span>
        <span>{formatValue(maxValue)}</span>
      </div>
    </div>
  );
}
