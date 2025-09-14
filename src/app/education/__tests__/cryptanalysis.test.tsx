import { render, screen } from '@testing-library/react';
import CryptanalysisPage from '../cryptanalysis/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/education/cryptanalysis',
}));

describe('CryptanalysisPage', () => {
  it('renders cryptanalysis page with header', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Cryptanalysis Tools')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Understand cryptographic vulnerabilities through educational demonstrations'
      )
    ).toBeInTheDocument();
  });

  it('displays educational warning', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Educational Purpose Only:')).toBeInTheDocument();
    expect(screen.getByText(/These tools are designed for learning/)).toBeInTheDocument();
  });

  it('shows analysis tool cards', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Frequency Analysis')).toBeInTheDocument();
    expect(screen.getByText('Brute Force Time Calculator')).toBeInTheDocument();
    expect(screen.getByText('Padding Oracle Attack Demo')).toBeInTheDocument();
    expect(screen.getByText('Timing Attack Simulation')).toBeInTheDocument();
  });

  it('displays category and risk level badges', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Classical Cryptanalysis')).toBeInTheDocument();
    expect(screen.getByText('Modern Attacks')).toBeInTheDocument();
    expect(screen.getAllByText('Educational')).toHaveLength(4);
    expect(screen.getByText('Demonstration')).toBeInTheDocument();
  });

  it('shows security best practices section', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Understanding Cryptographic Security')).toBeInTheDocument();
    expect(screen.getByText('Why Study Attacks?')).toBeInTheDocument();
    expect(screen.getByText('Modern Defenses')).toBeInTheDocument();
  });

  it('displays ethical guidelines', () => {
    render(<CryptanalysisPage />);

    expect(screen.getByText('Ethical Guidelines')).toBeInTheDocument();
    expect(screen.getAllByText(/✓ Do:/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/✗ Don't:/).length).toBeGreaterThan(0);
  });

  it('shows coming soon status on buttons', () => {
    render(<CryptanalysisPage />);

    const buttons = screen.getAllByText(/Coming Soon/);
    expect(buttons.length).toBeGreaterThan(0);
  });
});
