/**
 * Tests for the Communication Demo page
 */

import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import CommunicationPage from '../page';

// Mock WebSocket
const mockWebSocket = {
  connect: jest.fn(),
  disconnect: jest.fn(),
  send: jest.fn(),
  onStateChange: jest.fn(),
  onMessage: jest.fn(),
  onError: jest.fn(),
};

jest.mock('@/lib/api/websocket', () => ({
  WebSocketClient: jest.fn(() => mockWebSocket),
  WebSocketState: {
    CONNECTING: 'connecting',
    CONNECTED: 'connected',
    DISCONNECTED: 'disconnected',
    ERROR: 'error',
  },
}));

// Mock scrollIntoView
Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
  value: jest.fn(),
  writable: true,
});

describe('CommunicationPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders communication demos', () => {
    render(<CommunicationPage />);

    expect(screen.getByText('Secure Communication Demos')).toBeInTheDocument();
    expect(screen.getByText('End-to-End Encrypted Chat')).toBeInTheDocument();
    expect(screen.getByText('Key Exchange Demonstration')).toBeInTheDocument();
    expect(screen.getByText('VPN Tunnel Simulation')).toBeInTheDocument();
    expect(screen.getByText('Secure Protocol Comparison')).toBeInTheDocument();
  });

  it('initializes WebSocket connection', () => {
    render(<CommunicationPage />);

    expect(mockWebSocket.connect).toHaveBeenCalledWith(
      expect.stringMatching(/\/communication\/demo_room_\d+\?user_id=user_\w+/)
    );
    expect(mockWebSocket.onStateChange).toHaveBeenCalled();
    expect(mockWebSocket.onMessage).toHaveBeenCalled();
    expect(mockWebSocket.onError).toHaveBeenCalled();
  });

  describe('Encrypted Chat Demo', () => {
    it('displays chat interface when encrypted-chat is selected', () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('End-to-End Encrypted Chat'));

      expect(screen.getByText('End-to-End Encrypted Chat Demo')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Type your encrypted message...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /send message/i })).toBeInTheDocument();
    });

    it('disables message input when not connected', () => {
      render(<CommunicationPage />);

      const messageInput = screen.getByPlaceholderText('Type your encrypted message...');
      const sendButton = screen.getByRole('button', { name: /send message/i });

      expect(messageInput).toBeDisabled();
      expect(sendButton).toBeDisabled();
    });

    it('sends message when connected and message is entered', async () => {
      render(<CommunicationPage />);

      // Simulate connection
      const stateChangeCallback = mockWebSocket.onStateChange.mock.calls[0][0];
      act(() => {
        stateChangeCallback('connected');
      });

      await waitFor(() => {
        const messageInput = screen.getByPlaceholderText('Type your encrypted message...');
        expect(messageInput).not.toBeDisabled();
      });

      const messageInput = screen.getByPlaceholderText('Type your encrypted message...');
      const sendButton = screen.getByRole('button', { name: /send message/i });

      fireEvent.change(messageInput, { target: { value: 'Test message' } });
      fireEvent.click(sendButton);

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"send_message"')
      );
    });

    it('displays received messages', async () => {
      render(<CommunicationPage />);

      // Simulate receiving a message
      const messageCallback = mockWebSocket.onMessage.mock.calls[0][0];
      act(() => {
        messageCallback({
          type: 'notification',
          data: {
            type: 'encrypted_message',
            sender_id: 'test_user',
            message: 'Hello from test user',
            encrypted_data: 'abc123',
            nonce: 'def456',
            algorithm: 'AES-256-GCM',
            timestamp: new Date().toISOString(),
          },
        });
      });

      await waitFor(() => {
        expect(screen.getByText('Hello from test user')).toBeInTheDocument();
      });
    });
  });

  describe('Key Exchange Demo', () => {
    it('displays key exchange interface when key-exchange is selected', () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Key Exchange Demonstration'));

      expect(
        screen.getByRole('heading', { name: 'Key Exchange Demonstration' })
      ).toBeInTheDocument();
      expect(screen.getByText('Diffie-Hellman')).toBeInTheDocument();
      expect(screen.getByText('ECDH')).toBeInTheDocument();
      expect(screen.getByText('X25519')).toBeInTheDocument();
    });

    it('starts key exchange demo when button is clicked', async () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Key Exchange Demonstration'));

      // Simulate connection
      const stateChangeCallback = mockWebSocket.onStateChange.mock.calls[0][0];
      stateChangeCallback('connected');

      await waitFor(() => {
        const startButton = screen.getByRole('button', { name: /start.*demo/i });
        expect(startButton).not.toBeDisabled();
      });

      const startButton = screen.getByRole('button', { name: /start.*demo/i });
      fireEvent.click(startButton);

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"key_exchange_demo"')
      );
    });

    it('displays key exchange steps when received', async () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Key Exchange Demonstration'));

      // Simulate receiving key exchange steps
      const messageCallback = mockWebSocket.onMessage.mock.calls[0][0];
      messageCallback({
        type: 'notification',
        data: {
          type: 'key_exchange_demo',
          steps: [
            {
              step: 1,
              title: 'Parameter Agreement',
              description: 'Alice and Bob agree on public parameters',
              status: 'completed',
            },
          ],
        },
      });

      await waitFor(() => {
        expect(screen.getByText('Parameter Agreement')).toBeInTheDocument();
        expect(screen.getByText('Alice and Bob agree on public parameters')).toBeInTheDocument();
      });
    });
  });

  describe('VPN Tunnel Simulation', () => {
    it('displays VPN simulation interface when vpn-tunnel is selected', () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('VPN Tunnel Simulation'));

      expect(screen.getByRole('heading', { name: 'VPN Tunnel Simulation' })).toBeInTheDocument();
      expect(screen.getByText('IPSec')).toBeInTheDocument();
      expect(screen.getByText('OpenVPN')).toBeInTheDocument();
    });

    it('starts VPN simulation when button is clicked', async () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('VPN Tunnel Simulation'));

      // Simulate connection
      const stateChangeCallback = mockWebSocket.onStateChange.mock.calls[0][0];
      stateChangeCallback('connected');

      await waitFor(() => {
        const startButton = screen.getByRole('button', { name: /start.*simulation/i });
        expect(startButton).not.toBeDisabled();
      });

      const startButton = screen.getByRole('button', { name: /start.*simulation/i });
      fireEvent.click(startButton);

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"vpn_simulation"')
      );
    });
  });

  describe('Protocol Comparison', () => {
    it('displays protocol comparison interface when secure-protocols is selected', () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Secure Protocol Comparison'));

      expect(
        screen.getByRole('heading', { name: 'Secure Protocol Comparison' })
      ).toBeInTheDocument();
      expect(screen.getByText('Select Protocols to Compare:')).toBeInTheDocument();
      expect(screen.getByText('Load Protocol Comparison')).toBeInTheDocument();
    });

    it('loads protocol comparison when button is clicked', async () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Secure Protocol Comparison'));

      // Simulate connection
      const stateChangeCallback = mockWebSocket.onStateChange.mock.calls[0][0];
      stateChangeCallback('connected');

      await waitFor(() => {
        const loadButton = screen.getByRole('button', { name: /load protocol comparison/i });
        expect(loadButton).not.toBeDisabled();
      });

      const loadButton = screen.getByRole('button', { name: /load protocol comparison/i });
      fireEvent.click(loadButton);

      expect(mockWebSocket.send).toHaveBeenCalledWith(
        expect.stringContaining('"type":"protocol_comparison"')
      );
    });

    it('displays protocol comparison table when data is received', async () => {
      render(<CommunicationPage />);

      fireEvent.click(screen.getByText('Secure Protocol Comparison'));

      // Simulate receiving protocol comparison data
      const messageCallback = mockWebSocket.onMessage.mock.calls[0][0];
      messageCallback({
        type: 'status',
        data: {
          type: 'protocol_comparison',
          protocols: {
            TLS: {
              name: 'Transport Layer Security',
              version: '1.3',
              key_exchange: ['ECDHE'],
              encryption: ['AES-256-GCM'],
              security_level: 'High',
              performance: 'Good',
              forward_secrecy: true,
              use_cases: ['HTTPS'],
            },
          },
        },
      });

      await waitFor(() => {
        expect(screen.getByText('Protocol Comparison')).toBeInTheDocument();
        expect(screen.getByText('Transport Layer Security')).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('handles WebSocket errors gracefully', () => {
      render(<CommunicationPage />);

      const errorCallback = mockWebSocket.onError.mock.calls[0][0];
      const mockError = new Event('error');

      expect(() => errorCallback(mockError)).not.toThrow();
    });

    it('handles malformed WebSocket messages', () => {
      render(<CommunicationPage />);

      const messageCallback = mockWebSocket.onMessage.mock.calls[0][0];

      expect(() => messageCallback({ invalid: 'message' })).not.toThrow();
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for interactive elements', () => {
      render(<CommunicationPage />);

      const messageInput = screen.getByPlaceholderText('Type your encrypted message...');
      expect(messageInput).toBeInTheDocument();

      const sendButton = screen.getByRole('button', { name: /send message/i });
      expect(sendButton).toBeInTheDocument();
    });

    it('supports keyboard navigation', () => {
      render(<CommunicationPage />);

      const demoButtons = screen.getAllByRole('button');
      demoButtons.forEach((button) => {
        expect(button).not.toHaveAttribute('tabindex', '-1');
      });
    });
  });

  describe('Cleanup', () => {
    it('disconnects WebSocket on unmount', () => {
      const { unmount } = render(<CommunicationPage />);

      unmount();

      expect(mockWebSocket.disconnect).toHaveBeenCalled();
    });
  });
});
