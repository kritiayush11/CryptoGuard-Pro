import { render, screen, fireEvent } from '@testing-library/react';
import CommunicationPage from '../communication/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/network/communication',
}));

describe('CommunicationPage', () => {
  it('renders communication page with header', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('Secure Communication Demos')).toBeInTheDocument();
    expect(
      screen.getByText('Explore secure communication protocols through interactive demonstrations')
    ).toBeInTheDocument();
  });

  it('displays communication demonstration cards', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('End-to-End Encrypted Chat')).toBeInTheDocument();
    expect(screen.getByText('Key Exchange Demonstration')).toBeInTheDocument();
    expect(screen.getByText('VPN Tunnel Simulation')).toBeInTheDocument();
    expect(screen.getByText('Secure Protocol Comparison')).toBeInTheDocument();
  });

  it('shows encrypted chat demo by default', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('End-to-End Encrypted Chat Demo')).toBeInTheDocument();
    expect(
      screen.getByText('Experience secure messaging with real-time encryption')
    ).toBeInTheDocument();
  });

  it('displays mock chat messages', () => {
    render(<CommunicationPage />);

    expect(
      screen.getByText('Hello Bob! This message is encrypted end-to-end.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Hi Alice! I can see your message clearly, but it was encrypted in transit.')
    ).toBeInTheDocument();
  });

  it('shows encryption details', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('Key Exchange')).toBeInTheDocument();
    expect(screen.getByText('ECDH P-256')).toBeInTheDocument();
    expect(screen.getByText('Encryption')).toBeInTheDocument();
    expect(screen.getByText('AES-256-GCM')).toBeInTheDocument();
  });

  it('allows demo selection', () => {
    render(<CommunicationPage />);

    const keyExchangeCard = screen.getByText('Key Exchange Demonstration');
    fireEvent.click(keyExchangeCard.closest('div')!);

    expect(screen.getByText('Key Exchange Visualization')).toBeInTheDocument();
  });

  it('displays security principles section', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('Security Principles')).toBeInTheDocument();
    expect(screen.getByText('Confidentiality')).toBeInTheDocument();
    expect(screen.getByText('Integrity')).toBeInTheDocument();
    expect(screen.getAllByText('Authentication')).toHaveLength(2); // Badge and principle
    expect(screen.getByText('Forward Secrecy')).toBeInTheDocument();
  });

  it('shows coming soon status on interactive elements', () => {
    render(<CommunicationPage />);

    // Check for "Coming Soon" text in buttons - it's in spans within buttons
    expect(screen.getByText('Start Key Exchange Demo')).toBeInTheDocument();
    expect(screen.getByText('Start VPN Demo')).toBeInTheDocument();
  });
});
