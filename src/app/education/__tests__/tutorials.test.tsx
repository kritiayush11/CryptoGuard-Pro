import { render, screen } from '@testing-library/react';
import TutorialsPage from '../tutorials/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/education/tutorials',
}));

describe('TutorialsPage', () => {
  it('renders tutorials page with header', () => {
    render(<TutorialsPage />);

    expect(screen.getByText('Interactive Cryptography Tutorials')).toBeInTheDocument();
    expect(
      screen.getByText('Master cryptography through hands-on learning experiences')
    ).toBeInTheDocument();
  });

  it('displays tutorial modules', () => {
    render(<TutorialsPage />);

    expect(screen.getByText('Encryption Fundamentals')).toBeInTheDocument();
    expect(screen.getByText('Hash Functions & Digital Signatures')).toBeInTheDocument();
    expect(screen.getByText('Key Exchange Protocols')).toBeInTheDocument();
    expect(screen.getByText('Advanced Cryptographic Concepts')).toBeInTheDocument();
  });

  it('shows difficulty badges', () => {
    render(<TutorialsPage />);

    expect(screen.getAllByText('Beginner')).toHaveLength(2);
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Advanced')).toBeInTheDocument();
  });

  it('displays module statistics', () => {
    render(<TutorialsPage />);

    // Check for time estimates
    expect(screen.getByText('30 min')).toBeInTheDocument();
    expect(screen.getByText('25 min')).toBeInTheDocument();

    // Check for student counts
    expect(screen.getByText('1,250')).toBeInTheDocument();
    expect(screen.getByText('980')).toBeInTheDocument();
  });

  it('shows learning path section', () => {
    render(<TutorialsPage />);

    expect(screen.getByText('Recommended Learning Path')).toBeInTheDocument();
    expect(
      screen.getByText('Follow this sequence for optimal learning experience')
    ).toBeInTheDocument();
  });

  it('displays coming soon status on buttons', () => {
    render(<TutorialsPage />);

    const buttons = screen.getAllByText(/Coming Soon/);
    expect(buttons.length).toBeGreaterThan(0);
  });
});
