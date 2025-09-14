import { render, screen, fireEvent } from '@testing-library/react';
import { Header } from '../header';
import { ThemeProvider } from '../../providers/theme-provider';

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, whileHover, whileTap, animate, transition, ...props }: any) => (
      <div {...props}>{children}</div>
    ),
    button: ({ children, whileHover, whileTap, animate, transition, ...props }: any) => (
      <button {...props}>{children}</button>
    ),
  },
}));

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

const MockedHeader = ({ onMenuClick }: { onMenuClick: () => void }) => (
  <ThemeProvider>
    <Header onMenuClick={onMenuClick} />
  </ThemeProvider>
);

describe('Header', () => {
  const mockOnMenuClick = jest.fn();

  beforeEach(() => {
    mockOnMenuClick.mockClear();
  });

  it('renders header with logo and title', () => {
    render(<MockedHeader onMenuClick={mockOnMenuClick} />);

    expect(screen.getByText('CryptoGuard Pro')).toBeInTheDocument();
    expect(screen.getByText('Security Platform')).toBeInTheDocument();
  });

  it('calls onMenuClick when mobile menu button is clicked', () => {
    render(<MockedHeader onMenuClick={mockOnMenuClick} />);

    const menuButton = screen.getByLabelText('Open navigation menu');
    fireEvent.click(menuButton);

    expect(mockOnMenuClick).toHaveBeenCalledTimes(1);
  });

  it('renders theme toggle button', () => {
    render(<MockedHeader onMenuClick={mockOnMenuClick} />);

    const themeButton = screen.getByLabelText(/Switch to .* mode/);
    expect(themeButton).toBeInTheDocument();
  });

  it('renders settings and user profile buttons', () => {
    render(<MockedHeader onMenuClick={mockOnMenuClick} />);

    expect(screen.getByLabelText('Open settings')).toBeInTheDocument();
    expect(screen.getByLabelText('User profile')).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    render(<MockedHeader onMenuClick={mockOnMenuClick} />);

    const menuButton = screen.getByLabelText('Open navigation menu');
    expect(menuButton).toHaveAttribute('aria-label', 'Open navigation menu');

    const themeButton = screen.getByLabelText(/Switch to .* mode/);
    expect(themeButton).toHaveAttribute('aria-label');
  });
});
