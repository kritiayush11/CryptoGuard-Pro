import { render, screen, fireEvent } from '@testing-library/react';
import SSLPage from '../ssl/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/network/ssl',
}));

describe('SSLPage', () => {
  it('renders SSL page with header', () => {
    render(<SSLPage />);

    expect(screen.getByText('SSL/TLS Certificate Analysis')).toBeInTheDocument();
    expect(
      screen.getByText('Validate and analyze SSL/TLS certificates for security compliance')
    ).toBeInTheDocument();
  });

  it('displays certificate checker section', () => {
    render(<SSLPage />);

    expect(screen.getByText('Certificate Checker')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter hostname (e.g., github.com)')).toBeInTheDocument();
  });

  it('shows demo status alert', () => {
    render(<SSLPage />);

    expect(
      screen.getByText(/Certificate validation is currently in demonstration mode/)
    ).toBeInTheDocument();
  });

  it('displays certificate overview with sample certificates', () => {
    render(<SSLPage />);

    expect(screen.getByText('Certificate Overview')).toBeInTheDocument();
    expect(screen.getByText('github.com')).toBeInTheDocument();
    expect(screen.getByText('expired.badssl.com')).toBeInTheDocument();
  });

  it('shows certificate status badges', () => {
    render(<SSLPage />);

    expect(screen.getByText('VALID')).toBeInTheDocument();
    expect(screen.getByText('EXPIRED')).toBeInTheDocument();
  });

  it('allows hostname input', () => {
    render(<SSLPage />);

    const input = screen.getByPlaceholderText('Enter hostname (e.g., github.com)');
    fireEvent.change(input, { target: { value: 'example.com' } });
    expect(input).toHaveValue('example.com');
  });

  it('enables check button with hostname input', () => {
    render(<SSLPage />);

    const input = screen.getByPlaceholderText('Enter hostname (e.g., github.com)');
    const button = screen.getByText('Check Certificate');

    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: 'example.com' } });
    expect(button).not.toBeDisabled();
  });

  it('displays certificate monitoring section', () => {
    render(<SSLPage />);

    expect(screen.getByText('Certificate Monitoring')).toBeInTheDocument();
    expect(
      screen.getByText('Set up automated monitoring for certificate expiration')
    ).toBeInTheDocument();
  });
});
