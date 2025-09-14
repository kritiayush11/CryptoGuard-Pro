import { render, screen, fireEvent } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import { Sidebar } from '../sidebar';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  usePathname: jest.fn(),
}));

// Mock framer-motion
jest.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  },
}));

const mockUsePathname = usePathname as jest.MockedFunction<typeof usePathname>;

describe('Sidebar', () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue('/dashboard');
  });

  it('renders navigation items', () => {
    render(<Sidebar />);
    
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Encryption')).toBeInTheDocument();
    expect(screen.getByText('Key Management')).toBeInTheDocument();
    expect(screen.getByText('Hash Functions')).toBeInTheDocument();
    expect(screen.getByText('Network Security')).toBeInTheDocument();
    expect(screen.getByText('Education')).toBeInTheDocument();
  });

  it('expands and collapses navigation sections', () => {
    render(<Sidebar />);
    
    const encryptionItem = screen.getByText('Encryption');
    fireEvent.click(encryptionItem);
    
    expect(screen.getByText('Playground')).toBeInTheDocument();
    expect(screen.getByText('File Encryption')).toBeInTheDocument();
    expect(screen.getByText('Batch Processing')).toBeInTheDocument();
  });

  it('highlights active navigation item', () => {
    mockUsePathname.mockReturnValue('/dashboard');
    render(<Sidebar />);
    
    const dashboardItem = screen.getByText('Dashboard').closest('div');
    expect(dashboardItem).toHaveClass('bg-primary', 'text-primary-foreground');
  });

  it('renders footer information', () => {
    render(<Sidebar />);
    
    expect(screen.getByText('CryptoGuard Pro v1.0')).toBeInTheDocument();
    expect(screen.getByText('Educational Platform')).toBeInTheDocument();
  });

  it('handles keyboard navigation', () => {
    render(<Sidebar />);
    
    const encryptionItem = screen.getByText('Encryption');
    fireEvent.keyDown(encryptionItem, { key: 'Enter' });
    
    expect(screen.getByText('Playground')).toBeInTheDocument();
  });
});