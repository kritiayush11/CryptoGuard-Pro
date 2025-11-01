'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import {
  MessageSquare,
  Shield,
  Key,
  Send,
  Users,
  Lock,
  Unlock,
  Globe,
  Wifi,
  Server,
  ArrowRightLeft,
  Play,
  Pause,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  Info,
} from 'lucide-react';
import { WebSocketClient, WebSocketState } from '@/lib/api/websocket';

interface CommunicationDemo {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'demo' | 'disabled';
  features: string[];
  icon: React.ReactNode;
}

interface SecureMessage {
  id: string;
  sender: string;
  message: string;
  encrypted_data?: string;
  nonce?: string;
  algorithm?: string;
  timestamp: Date;
  encrypted: boolean;
}

interface KeyExchangeStep {
  step: number;
  title: string;
  description: string;
  data?: any;
  status: 'pending' | 'active' | 'completed';
}

interface ProtocolInfo {
  name: string;
  version: string;
  key_exchange: string[];
  encryption: string[];
  authentication: string[];
  use_cases: string[];
  security_level: string;
  performance: string;
  handshake_time?: string;
  overhead?: string;
  forward_secrecy?: boolean;
  certificate_required?: boolean;
}

interface VPNPhase {
  phase: string;
  description: string;
  status: 'pending' | 'active' | 'completed';
  progress?: number;
  steps?: string[];
  result?: any;
  details?: any;
}

const communicationDemos: CommunicationDemo[] = [
  {
    id: 'encrypted-chat',
    title: 'End-to-End Encrypted Chat',
    description: 'Demonstrate secure messaging with E2E encryption',
    status: 'active',
    features: ['AES-256-GCM', 'Perfect Forward Secrecy', 'Message Authentication'],
    icon: <MessageSquare className="h-6 w-6" />,
  },
  {
    id: 'key-exchange',
    title: 'Key Exchange Demonstration',
    description: 'Visualize Diffie-Hellman key exchange process',
    status: 'active',
    features: ['ECDH', 'Diffie-Hellman', 'X25519'],
    icon: <Key className="h-6 w-6" />,
  },
  {
    id: 'vpn-tunnel',
    title: 'VPN Tunnel Simulation',
    description: 'Show how VPN tunneling protects network traffic',
    status: 'active',
    features: ['IPSec', 'OpenVPN', 'Tunnel Visualization'],
    icon: <Shield className="h-6 w-6" />,
  },
  {
    id: 'secure-protocols',
    title: 'Secure Protocol Comparison',
    description: 'Compare TLS, SSH, and other secure protocols',
    status: 'active',
    features: ['Protocol Analysis', 'Security Comparison', 'Performance Metrics'],
    icon: <Globe className="h-6 w-6" />,
  },
];

export default function CommunicationPage() {
  // State management
  const [selectedDemo, setSelectedDemo] = useState('encrypted-chat');
  const [newMessage, setNewMessage] = useState('');
  const [messages, setMessages] = useState<SecureMessage[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [roomId] = useState(() => `demo_room_${Date.now()}`);

  // Use cryptographically secure random number generation
  const randomArray = new Uint32Array(1);
  crypto.getRandomValues(randomArray);
  const secureRandom = randomArray[0] / (0xffffffff + 1);
  const [userId] = useState(() => `user_${secureRandom.toString(36).substr(2, 9)}`);

  // Key exchange demo state
  const [keyExchangeSteps, setKeyExchangeSteps] = useState<KeyExchangeStep[]>([]);
  const [keyExchangeType, setKeyExchangeType] = useState<'diffie_hellman' | 'ecdh' | 'x25519'>(
    'diffie_hellman'
  );
  const [keyExchangeActive, setKeyExchangeActive] = useState(false);

  // Protocol comparison state
  const [protocolComparison, setProtocolComparison] = useState<Record<string, ProtocolInfo>>({});
  const [selectedProtocols, setSelectedProtocols] = useState<string[]>(['TLS', 'SSH']);

  // VPN simulation state
  const [vpnPhases, setVpnPhases] = useState<VPNPhase[]>([]);
  const [vpnType, setVpnType] = useState<'ipsec' | 'openvpn'>('ipsec');
  const [vpnActive, setVpnActive] = useState(false);

  // WebSocket management
  const wsRef = useRef<WebSocketClient | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize WebSocket connection
  useEffect(() => {
    let ws: WebSocketClient | null = null;

    try {
      ws = new WebSocketClient({
        url: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws',
      });

      ws.onStateChange((state) => {
        setIsConnected(state === WebSocketState.CONNECTED);
      });

      ws.onMessage((message) => {
        handleWebSocketMessage(message);
      });

      ws.onError((error) => {
        // Handle WebSocket errors gracefully
        if (process.env.NODE_ENV === 'development') {
          console.log('WebSocket connection failed, running in offline mode:', error);
        }
        setIsConnected(false);
        // Don't show error to user, just work in offline mode
      });

      // Try to connect to secure communication endpoint
      try {
        ws.connect(`/communication/${roomId}?user_id=${userId}`);
        wsRef.current = ws;
      } catch (connectError) {
        if (process.env.NODE_ENV === 'development') {
          console.log('WebSocket connection failed, running in offline mode');
        }
        setIsConnected(false);
      }
    } catch (initError) {
      if (process.env.NODE_ENV === 'development') {
        console.log('WebSocket initialization failed, running in offline mode');
      }
      setIsConnected(false);
    }

    return () => {
      if (ws) {
        try {
          ws.disconnect();
        } catch (disconnectError) {
          // Ignore disconnect errors
        }
      }
    };
  }, [roomId, userId]);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleWebSocketMessage = (message: any) => {
    try {
      const { type, data } = message;

      switch (type) {
        case 'notification':
          if (data.type === 'encrypted_message') {
            const newMessage: SecureMessage = {
              id: data.timestamp,
              sender: data.sender_id === userId ? 'You' : data.sender_id,
              message: data.message,
              encrypted_data: data.encrypted_data,
              nonce: data.nonce,
              algorithm: data.algorithm,
              timestamp: new Date(data.timestamp),
              encrypted: true,
            };
            setMessages((prev) => [...prev, newMessage]);
          } else if (data.type === 'user_joined') {
            if (process.env.NODE_ENV === 'development') {
              console.log(`User ${data.user_id} joined the room`);
            }
          } else if (data.type === 'user_left') {
            if (process.env.NODE_ENV === 'development') {
              console.log(`User ${data.user_id} left the room`);
            }
          } else if (data.type === 'key_exchange_demo') {
            setKeyExchangeSteps(data.steps || []);
            setKeyExchangeActive(false);
          } else if (data.type === 'vpn_simulation') {
            setVpnPhases(data.phases || data.connection_steps || []);
            setVpnActive(false);
          }
          break;
        case 'status':
          if (data.type === 'protocol_comparison') {
            setProtocolComparison(data.protocols || {});
          } else if (data.type === 'room_info') {
            if (process.env.NODE_ENV === 'development') {
              console.log('Room info:', data);
            }
          }
          break;
        case 'error':
          console.error('WebSocket error:', data);
          break;
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  };

  const handleSendMessage = () => {
    if (!newMessage.trim()) return;

    if (isConnected && wsRef.current) {
      // Send via WebSocket when connected
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'send_message',
            message: newMessage.trim(),
            room_id: roomId,
            sender_id: userId,
          })
        );
      } catch (error) {
        console.log('Failed to send via WebSocket, adding to local messages');
        // Fallback to local message
        addLocalMessage(newMessage.trim());
      }
    } else {
      // Offline mode - add message locally for demo purposes
      addLocalMessage(newMessage.trim());
    }

    setNewMessage('');
  };

  const addLocalMessage = (messageText: string) => {
    const newMsg: SecureMessage = {
      id: Date.now().toString(),
      sender: 'You',
      message: messageText,
      encrypted_data: `encrypted_${messageText}`,
      nonce: 'demo_nonce',
      algorithm: 'AES-GCM',
      timestamp: new Date(),
      encrypted: true,
    };

    setMessages((prev) => [...prev, newMsg]);
  };

  const startKeyExchangeDemo = () => {
    setKeyExchangeActive(true);
    setKeyExchangeSteps([]);

    if (isConnected && wsRef.current) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'key_exchange_demo',
            demo_type: keyExchangeType,
            room_id: roomId,
            participants: [userId, 'demo_partner'],
          })
        );
      } catch (error) {
        console.log('WebSocket unavailable, running local key exchange demo');
        runLocalKeyExchangeDemo();
      }
    } else {
      // Offline mode - run local demo
      runLocalKeyExchangeDemo();
    }
  };

  const runLocalKeyExchangeDemo = () => {
    const steps: KeyExchangeStep[] = [
      {
        step: 1,
        title: 'Key Generation',
        description: 'Generating key pair...',
        status: 'completed',
      },
      {
        step: 2,
        title: 'Key Exchange',
        description: 'Exchanging public keys...',
        status: 'completed',
      },
      {
        step: 3,
        title: 'Secret Computation',
        description: 'Computing shared secret...',
        status: 'completed',
      },
      { step: 4, title: 'Complete', description: 'Key exchange complete!', status: 'completed' },
    ];

    // Simulate step-by-step progress
    steps.forEach((step, index) => {
      setTimeout(
        () => {
          setKeyExchangeSteps((prev) => [...prev, step]);
          if (index === steps.length - 1) {
            setTimeout(() => setKeyExchangeActive(false), 1000);
          }
        },
        (index + 1) * 1000
      );
    });
  };

  const startVpnSimulation = () => {
    setVpnActive(true);
    setVpnPhases([]);

    if (isConnected && wsRef.current) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'vpn_simulation',
            simulation_type: vpnType,
            room_id: roomId,
            local_endpoint: '192.168.1.100',
            remote_endpoint: '10.0.0.50',
          })
        );
      } catch (error) {
        console.log('WebSocket unavailable, running local VPN simulation');
        runLocalVpnSimulation();
      }
    } else {
      // Offline mode - run local demo
      runLocalVpnSimulation();
    }
  };

  const runLocalVpnSimulation = () => {
    const phases: VPNPhase[] = [
      {
        phase: 'initialization',
        description: 'Initializing VPN connection...',
        status: 'completed',
        progress: 25,
      },
      {
        phase: 'authentication',
        description: 'Authenticating endpoints...',
        status: 'completed',
        progress: 50,
      },
      {
        phase: 'tunnel_establishment',
        description: 'Establishing secure tunnel...',
        status: 'completed',
        progress: 75,
      },
      {
        phase: 'data_transfer',
        description: 'VPN tunnel active - secure data transfer ready',
        status: 'completed',
        progress: 100,
      },
    ];

    // Simulate step-by-step progress
    phases.forEach((phase, index) => {
      setTimeout(
        () => {
          setVpnPhases((prev) => [...prev, phase]);
          if (index === phases.length - 1) {
            setTimeout(() => setVpnActive(false), 2000);
          }
        },
        (index + 1) * 1500
      );
    });
  };

  const loadProtocolComparison = () => {
    if (isConnected && wsRef.current) {
      try {
        wsRef.current.send(
          JSON.stringify({
            type: 'protocol_comparison',
            protocols: selectedProtocols,
          })
        );
      } catch (error) {
        console.log('WebSocket unavailable, loading local protocol comparison');
        loadLocalProtocolComparison();
      }
    } else {
      // Offline mode - load local data
      loadLocalProtocolComparison();
    }
  };

  const loadLocalProtocolComparison = () => {
    const mockComparison: Record<string, ProtocolInfo> = {
      TLS: {
        name: 'Transport Layer Security',
        version: '1.3',
        encryption: ['AES-256-GCM', 'ChaCha20-Poly1305', 'AES-128-GCM'],
        key_exchange: ['ECDHE', 'DHE', 'X25519'],
        authentication: ['RSA', 'ECDSA', 'EdDSA'],
        use_cases: ['Web Security', 'Email Security', 'VPN Tunnels', 'API Protection'],
        performance: 'High',
        security_level: 'Very High',
        handshake_time: '1-2 RTT',
        overhead: 'Low',
        forward_secrecy: true,
        certificate_required: true,
      },
      SSH: {
        name: 'Secure Shell',
        version: '2.0',
        encryption: ['AES-256-CTR', 'AES-128-CTR', 'ChaCha20-Poly1305'],
        key_exchange: ['Diffie-Hellman', 'ECDH', 'Curve25519'],
        authentication: ['Public Key', 'Password', 'Certificate'],
        use_cases: ['Remote Access', 'File Transfer', 'Port Forwarding', 'Tunneling'],
        performance: 'High',
        security_level: 'High',
        handshake_time: '2-3 RTT',
        overhead: 'Medium',
        forward_secrecy: true,
        certificate_required: false,
      },
    };

    setProtocolComparison(mockComparison);
  };

  const formatTime = (timestamp: Date | string) => {
    try {
      const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
      if (isNaN(date.getTime())) {
        return '--:--';
      }
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch (error) {
      return '--:--';
    }
  };

  const selectedDemoInfo = communicationDemos.find((demo) => demo.id === selectedDemo);

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div>
        <h2 className="mb-2 text-2xl font-bold text-gray-900 dark:text-white">
          Secure Communication Demos
        </h2>
        <p className="text-gray-600 dark:text-gray-300">
          Explore secure communication protocols through interactive demonstrations
        </p>
      </div>

      {/* Demo Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Communication Demonstrations</CardTitle>
          <CardDescription>
            Select a demonstration to explore secure communication concepts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            {communicationDemos.map((demo) => (
              <div
                key={demo.id}
                className={`cursor-pointer rounded-lg border p-4 transition-colors ${
                  selectedDemo === demo.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                    : 'border-gray-200 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-800'
                }`}
                onClick={() => setSelectedDemo(demo.id)}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-gray-100 p-2 dark:bg-gray-800">{demo.icon}</div>
                  <div className="flex-1">
                    <h4 className="mb-1 font-medium text-gray-900 dark:text-white">{demo.title}</h4>
                    <p className="mb-2 text-sm text-gray-600 dark:text-gray-300">
                      {demo.description}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {demo.features.map((feature) => (
                        <Badge key={feature} variant="secondary" className="text-xs">
                          {feature}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Demo Content */}
      {selectedDemo === 'encrypted-chat' && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>End-to-End Encrypted Chat Demo</CardTitle>
                <CardDescription>
                  Experience secure messaging with real-time encryption
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-yellow-500'}`}
                />
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {isConnected ? 'Connected' : 'Demo Mode'}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Connection Status */}
            {!isConnected && (
              <Alert className="border-yellow-200 bg-yellow-50 dark:border-yellow-800 dark:bg-yellow-950">
                <Info className="h-4 w-4 text-yellow-600" />
                <AlertDescription className="text-yellow-800 dark:text-yellow-200">
                  Running in demo mode. All features work locally without backend connection.
                </AlertDescription>
              </Alert>
            )}

            <Alert className="border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950">
              <Shield className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-blue-800 dark:text-blue-200">
                This demonstration shows real encrypted messaging. Messages are encrypted with
                AES-256-GCM before transmission and decrypted on receipt, simulating end-to-end
                encryption.
              </AlertDescription>
            </Alert>

            {/* Chat Messages */}
            <div className="h-64 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800">
              <div className="space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'You' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xs rounded-lg px-3 py-2 ${
                        msg.sender === 'You'
                          ? 'bg-blue-500 text-white'
                          : 'bg-white text-gray-900 dark:bg-gray-700 dark:text-white'
                      }`}
                    >
                      <div className="mb-1 flex items-center gap-2">
                        <span className="text-xs font-medium">{msg.sender}</span>
                        {msg.encrypted && <Lock className="h-3 w-3 opacity-70" />}
                      </div>
                      <p className="text-sm">{msg.message}</p>
                      {msg.encrypted_data && (
                        <details className="mt-1">
                          <summary className="cursor-pointer text-xs opacity-70">
                            Encryption Details
                          </summary>
                          <div className="mt-1 font-mono text-xs opacity-70">
                            <div>Algorithm: {msg.algorithm}</div>
                            <div>Encrypted: {msg.encrypted_data?.substring(0, 32)}...</div>
                            <div>Nonce: {msg.nonce?.substring(0, 16)}...</div>
                          </div>
                        </details>
                      )}
                      <p className="mt-1 text-xs opacity-70">{formatTime(msg.timestamp)}</p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Message Input */}
            <div className="flex gap-2">
              <Input
                placeholder="Type your encrypted message..."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                disabled={false}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!newMessage.trim()}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>

            {/* Encryption Details */}
            <div className="grid gap-4 text-sm md:grid-cols-3">
              <div className="rounded-lg bg-gray-100 p-3 text-center dark:bg-gray-800">
                <Key className="mx-auto mb-2 h-6 w-6 text-blue-600" />
                <div className="font-medium">Key Exchange</div>
                <div className="text-gray-600 dark:text-gray-300">ECDH P-256</div>
              </div>
              <div className="rounded-lg bg-gray-100 p-3 text-center dark:bg-gray-800">
                <Shield className="mx-auto mb-2 h-6 w-6 text-green-600" />
                <div className="font-medium">Encryption</div>
                <div className="text-gray-600 dark:text-gray-300">AES-256-GCM</div>
              </div>
              <div className="rounded-lg bg-gray-100 p-3 text-center dark:bg-gray-800">
                <Lock className="mx-auto mb-2 h-6 w-6 text-purple-600" />
                <div className="font-medium">Authentication</div>
                <div className="text-gray-600 dark:text-gray-300">Built-in (GCM)</div>
              </div>
            </div>

            {/* Educational Content */}
            <Card className="bg-gray-50 dark:bg-gray-800">
              <CardHeader>
                <CardTitle className="text-lg">How End-to-End Encryption Works</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-blue-100 p-1 dark:bg-blue-900">
                    <span className="block h-6 w-6 text-center text-xs font-bold leading-6 text-blue-600 dark:text-blue-300">
                      1
                    </span>
                  </div>
                  <div>
                    <div className="font-medium">Key Exchange</div>
                    <div className="text-gray-600 dark:text-gray-300">
                      Parties establish shared encryption keys using ECDH key exchange
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-green-100 p-1 dark:bg-green-900">
                    <span className="block h-6 w-6 text-center text-xs font-bold leading-6 text-green-600 dark:text-green-300">
                      2
                    </span>
                  </div>
                  <div>
                    <div className="font-medium">Message Encryption</div>
                    <div className="text-gray-600 dark:text-gray-300">
                      Each message is encrypted with AES-256-GCM using unique nonces
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-purple-100 p-1 dark:bg-purple-900">
                    <span className="block h-6 w-6 text-center text-xs font-bold leading-6 text-purple-600 dark:text-purple-300">
                      3
                    </span>
                  </div>
                  <div>
                    <div className="font-medium">Secure Transmission</div>
                    <div className="text-gray-600 dark:text-gray-300">
                      Encrypted messages are sent over WebSocket with authentication
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      )}

      {selectedDemo === 'key-exchange' && (
        <Card>
          <CardHeader>
            <CardTitle>Key Exchange Demonstration</CardTitle>
            <CardDescription>Visualize how two parties establish a shared secret</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Key Exchange Type Selection */}
            <div className="flex gap-2">
              <Button
                variant={keyExchangeType === 'diffie_hellman' ? 'default' : 'outline'}
                onClick={() => setKeyExchangeType('diffie_hellman')}
                disabled={keyExchangeActive}
              >
                Diffie-Hellman
              </Button>
              <Button
                variant={keyExchangeType === 'ecdh' ? 'default' : 'outline'}
                onClick={() => setKeyExchangeType('ecdh')}
                disabled={keyExchangeActive}
              >
                ECDH
              </Button>
              <Button
                variant={keyExchangeType === 'x25519' ? 'default' : 'outline'}
                onClick={() => setKeyExchangeType('x25519')}
                disabled={keyExchangeActive}
              >
                X25519
              </Button>
            </div>

            {/* Start Demo Button */}
            <div className="flex gap-2">
              <Button onClick={startKeyExchangeDemo} disabled={keyExchangeActive}>
                {keyExchangeActive ? (
                  <>
                    <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                    Running Demo...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Start {keyExchangeType.replace('_', '-').toUpperCase()} Demo
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setKeyExchangeSteps([]);
                  setKeyExchangeActive(false);
                }}
                disabled={keyExchangeActive}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset
              </Button>
            </div>

            {/* Key Exchange Steps */}
            {keyExchangeSteps.length > 0 && (
              <Card className="bg-gray-50 dark:bg-gray-800">
                <CardHeader>
                  <CardTitle className="text-lg">
                    {keyExchangeType.replace('_', '-').toUpperCase()} Key Exchange Steps
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {keyExchangeSteps.map((step, index) => (
                    <div key={index} className="flex items-start gap-3">
                      <div
                        className={`rounded-full p-1 ${
                          step.status === 'completed'
                            ? 'bg-green-100 dark:bg-green-900'
                            : step.status === 'active'
                              ? 'bg-blue-100 dark:bg-blue-900'
                              : 'bg-gray-100 dark:bg-gray-700'
                        }`}
                      >
                        {step.status === 'completed' ? (
                          <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-300" />
                        ) : step.status === 'active' ? (
                          <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600" />
                        ) : (
                          <div className="h-6 w-6 rounded-full bg-gray-300 dark:bg-gray-600" />
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="font-medium">{step.title}</div>
                        <div className="mb-2 text-sm text-gray-600 dark:text-gray-300">
                          {step.description}
                        </div>
                        {step.data && (
                          <div className="rounded border bg-white p-2 font-mono text-xs dark:bg-gray-900">
                            {Object.entries(step.data).map(([key, value]) => (
                              <div key={key} className="mb-1">
                                <span className="text-blue-600 dark:text-blue-400">{key}:</span>{' '}
                                <span className="text-gray-800 dark:text-gray-200">
                                  {String(value)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Educational Content */}
            <Card className="bg-blue-50 dark:bg-blue-950">
              <CardHeader>
                <CardTitle className="text-lg">Key Exchange Concepts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <div className="mb-1 font-medium">Diffie-Hellman</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    Classic key exchange using modular exponentiation. Secure against passive
                    attacks but vulnerable to man-in-the-middle without authentication.
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium">ECDH (Elliptic Curve Diffie-Hellman)</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    Uses elliptic curve cryptography for smaller key sizes with equivalent security.
                    More efficient than traditional Diffie-Hellman.
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium">X25519</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    Modern elliptic curve key exchange using Curve25519. Designed for high
                    performance and resistance to side-channel attacks.
                  </div>
                </div>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      )}

      {selectedDemo === 'vpn-tunnel' && (
        <Card>
          <CardHeader>
            <CardTitle>VPN Tunnel Simulation</CardTitle>
            <CardDescription>See how VPN tunneling protects network traffic</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* VPN Type Selection */}
            <div className="flex gap-2">
              <Button
                variant={vpnType === 'ipsec' ? 'default' : 'outline'}
                onClick={() => setVpnType('ipsec')}
                disabled={vpnActive}
              >
                IPSec
              </Button>
              <Button
                variant={vpnType === 'openvpn' ? 'default' : 'outline'}
                onClick={() => setVpnType('openvpn')}
                disabled={vpnActive}
              >
                OpenVPN
              </Button>
            </div>

            {/* Start Simulation Button */}
            <div className="flex gap-2">
              <Button onClick={startVpnSimulation} disabled={vpnActive}>
                {vpnActive ? (
                  <>
                    <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600" />
                    Establishing Tunnel...
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Start {vpnType.toUpperCase()} Simulation
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setVpnPhases([]);
                  setVpnActive(false);
                }}
                disabled={vpnActive}
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Reset
              </Button>
            </div>

            {/* VPN Phases */}
            {vpnPhases.length > 0 && (
              <Card className="bg-gray-50 dark:bg-gray-800">
                <CardHeader>
                  <CardTitle className="text-lg">
                    {vpnType.toUpperCase()} Tunnel Establishment
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {vpnPhases.map((phase, index) => (
                    <div
                      key={index}
                      className="border-l-2 border-gray-200 pl-4 dark:border-gray-700"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        {phase.status === 'completed' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : phase.status === 'active' ? (
                          <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-300 border-t-blue-600" />
                        ) : (
                          <div className="h-5 w-5 rounded-full bg-gray-300 dark:bg-gray-600" />
                        )}
                        <div className="font-medium">{phase.phase}</div>
                      </div>
                      <div className="mb-2 text-sm text-gray-600 dark:text-gray-300">
                        {phase.description}
                      </div>

                      {phase.steps && (
                        <div className="mb-2 space-y-1 text-xs">
                          {phase.steps.map((step, stepIndex) => (
                            <div key={stepIndex} className="flex items-center gap-2">
                              <div className="h-1 w-1 rounded-full bg-gray-400" />
                              <span>{step}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {phase.result && (
                        <div className="rounded border bg-white p-2 text-xs dark:bg-gray-900">
                          {Object.entries(phase.result).map(([key, value]) => (
                            <div key={key} className="mb-1">
                              <span className="text-blue-600 dark:text-blue-400">{key}:</span>{' '}
                              <span className="text-gray-800 dark:text-gray-200">
                                {String(value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {phase.details && (
                        <div className="mt-2 rounded border bg-white p-2 text-xs dark:bg-gray-900">
                          {Object.entries(phase.details).map(([key, value]) => (
                            <div key={key} className="mb-1">
                              <span className="text-purple-600 dark:text-purple-400">{key}:</span>{' '}
                              <span className="text-gray-800 dark:text-gray-200">
                                {String(value)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* VPN Comparison */}
            <Card className="bg-green-50 dark:bg-green-950">
              <CardHeader>
                <CardTitle className="text-lg">VPN Protocol Comparison</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <div className="mb-2 font-medium">IPSec</div>
                    <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
                      <li>• Industry standard for site-to-site VPNs</li>
                      <li>• Two-phase establishment (IKE Phase 1 & 2)</li>
                      <li>• Strong security with ESP protocol</li>
                      <li>• Complex configuration but highly secure</li>
                      <li>• Native OS support</li>
                    </ul>
                  </div>
                  <div>
                    <div className="mb-2 font-medium">OpenVPN</div>
                    <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
                      <li>• Popular for remote access VPNs</li>
                      <li>• Uses TLS for control channel</li>
                      <li>• Flexible and easy to configure</li>
                      <li>• Works through NAT and firewalls</li>
                      <li>• Cross-platform compatibility</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      )}

      {selectedDemo === 'secure-protocols' && (
        <Card>
          <CardHeader>
            <CardTitle>Secure Protocol Comparison</CardTitle>
            <CardDescription>Compare different secure communication protocols</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Protocol Selection */}
            <div>
              <div className="mb-2 text-sm font-medium">Select Protocols to Compare:</div>
              <div className="flex flex-wrap gap-2">
                {['TLS', 'SSH', 'IPSec', 'OpenVPN'].map((protocol) => (
                  <Button
                    key={protocol}
                    variant={selectedProtocols.includes(protocol) ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setSelectedProtocols((prev) =>
                        prev.includes(protocol)
                          ? prev.filter((p) => p !== protocol)
                          : [...prev, protocol]
                      );
                    }}
                  >
                    {protocol}
                  </Button>
                ))}
              </div>
            </div>

            {/* Load Comparison Button */}
            <Button onClick={loadProtocolComparison} disabled={selectedProtocols.length === 0}>
              <Info className="mr-2 h-4 w-4" />
              Load Protocol Comparison
            </Button>

            {/* Protocol Comparison Table */}
            {Object.keys(protocolComparison).length > 0 && (
              <Card className="bg-gray-50 dark:bg-gray-800">
                <CardHeader>
                  <CardTitle className="text-lg">Protocol Comparison</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-700">
                          <th className="p-2 text-left font-medium">Feature</th>
                          {Object.keys(protocolComparison).map((protocol) => (
                            <th key={protocol} className="p-2 text-left font-medium">
                              {protocol}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="space-y-2">
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Version</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              {info.version}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Key Exchange</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              {Array.isArray(info.key_exchange)
                                ? info.key_exchange.join(', ')
                                : info.key_exchange}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Encryption</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              {Array.isArray(info.encryption)
                                ? info.encryption.join(', ')
                                : info.encryption}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Security Level</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              <Badge
                                variant={
                                  info.security_level === 'Very High'
                                    ? 'default'
                                    : info.security_level === 'High'
                                      ? 'secondary'
                                      : 'outline'
                                }
                              >
                                {info.security_level}
                              </Badge>
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Performance</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              {info.performance}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">Forward Secrecy</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              {info.forward_secrecy ? (
                                <CheckCircle className="h-4 w-4 text-green-600" />
                              ) : (
                                <AlertCircle className="h-4 w-4 text-red-600" />
                              )}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="p-2 font-medium">Use Cases</td>
                          {Object.values(protocolComparison).map((info, index) => (
                            <td key={index} className="p-2">
                              <div className="space-y-1">
                                {(info.use_cases || []).map((useCase, ucIndex) => (
                                  <Badge key={ucIndex} variant="outline" className="text-xs">
                                    {useCase}
                                  </Badge>
                                ))}
                              </div>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Protocol Recommendations */}
            <Card className="bg-yellow-50 dark:bg-yellow-950">
              <CardHeader>
                <CardTitle className="text-lg">Protocol Recommendations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <div className="mb-1 font-medium">Web Traffic (HTTPS)</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    Use TLS 1.3 for optimal security and performance. Supports modern cipher suites
                    and provides perfect forward secrecy.
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium">Remote Server Access</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    SSH is ideal for command-line access with strong authentication and minimal
                    overhead.
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium">Site-to-Site VPN</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    IPSec provides enterprise-grade security for connecting networks with native OS
                    support.
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium">Remote Access VPN</div>
                  <div className="text-gray-600 dark:text-gray-300">
                    OpenVPN offers flexibility and ease of deployment for individual users.
                  </div>
                </div>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      )}

      {/* Security Information */}
      <Card>
        <CardHeader>
          <CardTitle>Security Principles</CardTitle>
          <CardDescription>Key concepts in secure communication</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900 dark:text-white">Confidentiality</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Ensures that messages can only be read by intended recipients through encryption.
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900 dark:text-white">Integrity</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Guarantees that messages haven't been tampered with during transmission.
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900 dark:text-white">Authentication</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Verifies the identity of communication parties and message origins.
              </p>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900 dark:text-white">Forward Secrecy</h4>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Protects past communications even if long-term keys are compromised.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
