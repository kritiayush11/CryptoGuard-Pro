import { render, screen, fireEvent } from '@testing-library/react';
import { AppLayout } from '../app-layout';
import { ThemeProvider } from '../../providers/theme-provider';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => children,
}));

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(() => '/dashboard'),
}));

const MockedAppLayout = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider>
    <AppLayout>{children}</AppLayout>
  </ThemeProvider>
);

// Mock window.innerWidth
Object.defineProperty(window, 'innerWidth', {
  writable: true,
  configurable: true,
  value: 1024,
});

describe('AppLayout', () => {
  beforeEach(() => {
    // Reset window size
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
  });

  it('renders children content', () => {
    render(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );
    
    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('renders header and sidebar on desktop', () => {
    render(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );
    
    expect(screen.getByText('CryptoGuard Pro')).toBeInTheDocument();
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
  });

  it('toggles mobile navigation on mobile devices', () => {
    // Mock mobile viewport
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 600,
    });

    render(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );

    const menuButton = screen.getByLabelText('Open navigation menu');
    fireEvent.click(menuButton);

    // Mobile nav should be rendered
    expect(screen.getAllByText('CryptoGuard Pro')).toHaveLength(2); // Header + Mobile nav
  });

  it('handles window resize events', () => {
    const { rerender } = render(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );

    // Simulate resize to mobile
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 600,
    });

    fireEvent(window, new Event('resize'));
    rerender(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );

    // Should adapt to mobile layout
    expect(screen.getByLabelText('Open navigation menu')).toBeInTheDocument();
  });

  it('applies theme classes correctly', () => {
    render(
      <MockedAppLayout>
        <div>Test Content</div>
      </MockedAppLayout>
    );

    const layoutContainer = screen.getByText('Test Content').closest('.min-h-screen');
    expect(layoutContainer).toHaveClass('bg-background');
  });
});