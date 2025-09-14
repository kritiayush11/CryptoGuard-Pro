import { render, screen } from '@testing-library/react';
import VisualizationsPage from '../visualizations/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/education/visualizations',
}));

describe('VisualizationsPage', () => {
  it('renders visualizations page with header', () => {
    render(<VisualizationsPage />);

    expect(screen.getByText('Algorithm Visualizations')).toBeInTheDocument();
    expect(
      screen.getByText('See cryptographic algorithms in action through interactive demonstrations')
    ).toBeInTheDocument();
  });

  it('displays visualization cards', () => {
    render(<VisualizationsPage />);

    expect(screen.getByText('AES Encryption Process')).toBeInTheDocument();
    expect(screen.getByText('RSA Key Generation')).toBeInTheDocument();
    expect(screen.getByText('Hash Function Avalanche Effect')).toBeInTheDocument();
    expect(screen.getByText('Diffie-Hellman Key Exchange')).toBeInTheDocument();
  });

  it('shows type and difficulty badges', () => {
    render(<VisualizationsPage />);

    expect(screen.getAllByText('Interactive')).toHaveLength(3);
    expect(screen.getByText('Animated')).toBeInTheDocument();
    expect(screen.getByText('Comparative')).toBeInTheDocument();
  });

  it('displays performance comparison section', () => {
    render(<VisualizationsPage />);

    expect(screen.getByText('Algorithm Performance Comparison')).toBeInTheDocument();
    expect(
      screen.getByText('Interactive charts comparing speed, security, and resource usage')
    ).toBeInTheDocument();
  });

  it('shows educational notes section', () => {
    render(<VisualizationsPage />);

    expect(screen.getByText('How to Use Visualizations')).toBeInTheDocument();
    expect(screen.getByText(/Interactive:/)).toBeInTheDocument();
    expect(screen.getByText(/Animated:/)).toBeInTheDocument();
    expect(screen.getByText(/Comparative:/)).toBeInTheDocument();
  });

  it('displays coming soon status on buttons', () => {
    render(<VisualizationsPage />);

    const buttons = screen.getAllByText(/Coming Soon/);
    expect(buttons.length).toBeGreaterThan(0);
  });
});
