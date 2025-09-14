/**
 * Snapshot tests for Button component
 */

import React from 'react';
import { render } from '@/lib/testing/test-utils';
import { Button } from '../button';

describe('Button Snapshots', () => {
  it('renders default button correctly', () => {
    const { container } = render(<Button>Default Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders primary variant correctly', () => {
    const { container } = render(<Button variant="default">Primary Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders secondary variant correctly', () => {
    const { container } = render(<Button variant="secondary">Secondary Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders destructive variant correctly', () => {
    const { container } = render(<Button variant="destructive">Destructive Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders outline variant correctly', () => {
    const { container } = render(<Button variant="outline">Outline Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders ghost variant correctly', () => {
    const { container } = render(<Button variant="ghost">Ghost Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders link variant correctly', () => {
    const { container } = render(<Button variant="link">Link Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders small size correctly', () => {
    const { container } = render(<Button size="sm">Small Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders default size correctly', () => {
    const { container } = render(<Button size="default">Default Size Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders large size correctly', () => {
    const { container } = render(<Button size="lg">Large Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders icon size correctly', () => {
    const { container } = render(<Button size="icon">🔒</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders disabled state correctly', () => {
    const { container } = render(<Button disabled>Disabled Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders loading state correctly', () => {
    const { container } = render(<Button disabled>Loading...</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders with custom className correctly', () => {
    const { container } = render(<Button className="custom-class">Custom Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders with onClick handler correctly', () => {
    const mockClick = jest.fn();
    const { container } = render(<Button onClick={mockClick}>Clickable Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders with type attribute correctly', () => {
    const { container } = render(<Button type="submit">Submit Button</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders with aria-label correctly', () => {
    const { container } = render(<Button aria-label="Close dialog">×</Button>);
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders with complex content correctly', () => {
    const { container } = render(
      <Button>
        <span>🔒</span>
        <span>Encrypt Data</span>
      </Button>
    );
    expect(container.firstChild).toMatchSnapshot();
  });

  it('renders all variant and size combinations correctly', () => {
    const variants = ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link'] as const;
    const sizes = ['default', 'sm', 'lg', 'icon'] as const;

    variants.forEach((variant) => {
      sizes.forEach((size) => {
        const { container } = render(
          <Button variant={variant} size={size}>
            {variant} {size}
          </Button>
        );
        expect(container.firstChild).toMatchSnapshot(`${variant}-${size}`);
      });
    });
  });
});
