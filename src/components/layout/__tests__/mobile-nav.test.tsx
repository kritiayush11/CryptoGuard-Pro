import { render, screen, fireEvent } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { MobileNav } from '../mobile-nav';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
}));

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: any) => children,
}));

const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

describe('MobileNav', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    mockUsePathname.mockReturnValue('/dashboard');
    mockOnClose.mockClear();
  });

  it('renders when open', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    expect(screen.getByText('CryptoGuard Pro')).toBeInTheDocument();
    expect(screen.getByText('Security Platform')).toBeInTheDocument();
  });

  it('calls onClose when close button is clicked', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    const closeButton = screen.getByLabelText('Close navigation menu');
    fireEvent.click(closeButton);
    
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('renders navigation items', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Encryption')).toBeInTheDocument();
    expect(screen.getByText('Key Management')).toBeInTheDocument();
  });

  it('expands navigation sections on click', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    const encryptionItem = screen.getByText('Encryption');
    fireEvent.click(encryptionItem);
    
    expect(screen.getByText('Playground')).toBeInTheDocument();
    expect(screen.getByText('File Encryption')).toBeInTheDocument();
  });

  it('closes navigation when link is clicked', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    const dashboardLink = screen.getByText('Dashboard');
    fireEvent.click(dashboardLink);
    
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('has proper accessibility attributes', () => {
    render(<MobileNav isOpen={true} onClose={mockOnClose} />);
    
    const closeButton = screen.getByLabelText('Close navigation menu');
    expect(closeButton).toHaveAttribute('aria-label', 'Close navigation menu');
  });
});