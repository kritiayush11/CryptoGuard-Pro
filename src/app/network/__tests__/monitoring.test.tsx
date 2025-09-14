import { render, screen } from '@testing-library/react';
import NetworkMonitoringPage from '../monitoring/page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
  usePathname: () => '/network/monitoring',
}));

describe('NetworkMonitoringPage', () => {
  it('renders network monitoring page with header', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getByText('Network Monitoring')).toBeInTheDocument();
    expect(
      screen.getByText('Real-time network security monitoring and threat detection')
    ).toBeInTheDocument();
  });

  it('displays demo status alert', () => {
    render(<NetworkMonitoringPage />);

    expect(
      screen.getByText(/Network monitoring is currently in demonstration mode/)
    ).toBeInTheDocument();
  });

  it('shows network statistics cards', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getByText('Data Received')).toBeInTheDocument();
    expect(screen.getByText('Data Sent')).toBeInTheDocument();
    expect(screen.getByText('Active Connections')).toBeInTheDocument();
    expect(screen.getAllByText('Security Events')).toHaveLength(2); // Card title and section title
  });

  it('displays security events section', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getAllByText('Security Events')).toHaveLength(2);
    expect(screen.getByText('Recent security events and potential threats')).toBeInTheDocument();
  });

  it('shows mock security events', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getByText('Port scan detected from internal network')).toBeInTheDocument();
    expect(screen.getByText('Multiple RDP connection attempts')).toBeInTheDocument();
    expect(screen.getByText('SSL certificate expires in 7 days')).toBeInTheDocument();
  });

  it('displays network topology placeholder', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getByText('Network Topology')).toBeInTheDocument();
    expect(
      screen.getByText('Interactive network topology diagram will be available soon')
    ).toBeInTheDocument();
  });

  it('shows monitoring configuration section', () => {
    render(<NetworkMonitoringPage />);

    expect(screen.getByText('Monitoring Configuration')).toBeInTheDocument();
    expect(
      screen.getByText('Configure monitoring parameters and alert thresholds')
    ).toBeInTheDocument();
  });

  it('displays demo status on buttons', () => {
    render(<NetworkMonitoringPage />);

    const buttons = screen.getAllByText(/Demo|Coming Soon/);
    expect(buttons.length).toBeGreaterThan(0);
  });
});
