'use client';

import React, { useState, useEffect } from 'react';
import { HelpCircle, X, ChevronRight, Book, Lightbulb, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

interface HelpTip {
  id: string;
  title: string;
  content: string;
  type: 'tip' | 'warning' | 'info';
  category: string;
  relatedLinks?: Array<{
    title: string;
    url: string;
  }>;
}

interface ContextualHelpProps {
  context: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  position?: 'top' | 'bottom' | 'left' | 'right';
}

// Context-specific help content
const helpContent: Record<string, HelpTip[]> = {
  'encryption-playground': [
    {
      id: 'algorithm-selection',
      title: 'Choosing the Right Algorithm',
      content:
        'AES-256-GCM is recommended for most use cases as it provides authenticated encryption. ChaCha20-Poly1305 offers better performance on mobile devices.',
      type: 'tip',
      category: 'Algorithm Selection',
      relatedLinks: [
        { title: 'Algorithm Comparison Guide', url: '/docs/user-guide#supported-algorithms' },
        { title: 'Security Best Practices', url: '/docs/user-guide#best-practices' },
      ],
    },
    {
      id: 'key-security',
      title: 'Key Security',
      content:
        'Never share your private keys. Use the key manager to generate cryptographically secure keys. Consider setting expiration dates for better security.',
      type: 'warning',
      category: 'Security',
      relatedLinks: [{ title: 'Key Management Guide', url: '/docs/user-guide#key-management' }],
    },
    {
      id: 'file-size-limits',
      title: 'File Size Limitations',
      content:
        'Maximum file size is 100MB per file. For larger files, the system automatically uses streaming encryption to manage memory usage efficiently.',
      type: 'info',
      category: 'Performance',
      relatedLinks: [
        {
          title: 'Performance Optimization',
          url: '/docs/troubleshooting-guide#performance-problems',
        },
      ],
    },
  ],
  'key-management': [
    {
      id: 'key-storage',
      title: 'Local Key Storage',
      content:
        'Keys are stored securely in your browser using the Web Crypto API. They are encrypted and never sent to external servers.',
      type: 'info',
      category: 'Storage',
      relatedLinks: [{ title: 'Data Privacy', url: '/docs/faq#privacy--data' }],
    },
    {
      id: 'key-backup',
      title: 'Backup Your Keys',
      content:
        'Always export and backup important keys. Clearing browser data will delete all stored keys permanently.',
      type: 'warning',
      category: 'Backup',
      relatedLinks: [{ title: 'Key Import/Export', url: '/docs/user-guide#key-importexport' }],
    },
    {
      id: 'key-formats',
      title: 'Supported Key Formats',
      content:
        'You can import keys in PEM, JWK, PKCS#12, and raw binary formats. PEM is the most widely compatible format.',
      type: 'tip',
      category: 'Formats',
      relatedLinks: [{ title: 'Key Format Guide', url: '/docs/user-guide#import-formats' }],
    },
  ],
  'network-security': [
    {
      id: 'monitoring-permissions',
      title: 'Browser Permissions',
      content:
        'Network monitoring requires browser permissions and works best in Chrome or Edge. Some features may be limited in other browsers.',
      type: 'info',
      category: 'Compatibility',
      relatedLinks: [
        { title: 'Browser Compatibility', url: '/docs/faq#performance--compatibility' },
      ],
    },
    {
      id: 'certificate-validation',
      title: 'Certificate Validation',
      content:
        'SSL certificate validation checks the entire certificate chain and expiration dates. Invalid certificates may indicate security risks.',
      type: 'warning',
      category: 'Security',
      relatedLinks: [
        { title: 'Certificate Guide', url: '/docs/user-guide#ssltls-certificate-validation' },
      ],
    },
  ],
  dashboard: [
    {
      id: 'real-time-updates',
      title: 'Real-time Data',
      content:
        'Dashboard metrics update in real-time using WebSocket connections. If data seems stale, check your network connection.',
      type: 'info',
      category: 'Features',
      relatedLinks: [{ title: 'Dashboard Overview', url: '/docs/user-guide#dashboard-overview' }],
    },
    {
      id: 'quick-actions',
      title: 'Quick Actions',
      content:
        'Use quick action buttons for common tasks like encrypting text or generating keys. These provide shortcuts to main features.',
      type: 'tip',
      category: 'Navigation',
      relatedLinks: [{ title: 'Getting Started', url: '/docs/user-guide#getting-started' }],
    },
  ],
  tutorials: [
    {
      id: 'learning-path',
      title: 'Structured Learning',
      content:
        'Follow the recommended learning path starting with cryptography basics. Each tutorial builds on previous concepts.',
      type: 'tip',
      category: 'Learning',
      relatedLinks: [
        { title: 'Educational Features', url: '/docs/user-guide#educational-features' },
      ],
    },
    {
      id: 'interactive-exercises',
      title: 'Hands-on Practice',
      content:
        'Complete interactive exercises using the actual encryption tools. This provides practical experience with real cryptographic operations.',
      type: 'info',
      category: 'Practice',
      relatedLinks: [{ title: 'Tutorial System', url: '/docs/faq#educational-features' }],
    },
  ],
  accessibility: [
    {
      id: 'keyboard-navigation',
      title: 'Keyboard Shortcuts',
      content:
        'Press Shift+? to see all available keyboard shortcuts. All features are accessible via keyboard navigation.',
      type: 'tip',
      category: 'Navigation',
      relatedLinks: [{ title: 'Accessibility Guide', url: '/docs/accessibility-guide' }],
    },
    {
      id: 'screen-reader',
      title: 'Screen Reader Support',
      content:
        'The application is fully compatible with NVDA, JAWS, VoiceOver, and TalkBack screen readers.',
      type: 'info',
      category: 'Assistive Technology',
      relatedLinks: [
        { title: 'Screen Reader Guide', url: '/docs/accessibility-guide#screen-reader-support' },
      ],
    },
    {
      id: 'voice-navigation',
      title: 'Voice Commands',
      content:
        'Voice navigation is available in Chrome and Edge browsers. Say "show help" to see available voice commands.',
      type: 'tip',
      category: 'Voice Control',
      relatedLinks: [
        { title: 'Voice Navigation', url: '/docs/accessibility-guide#voice-navigation' },
      ],
    },
  ],
};

const typeIcons = {
  tip: Lightbulb,
  warning: AlertTriangle,
  info: HelpCircle,
};

const typeColors = {
  tip: 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-200',
  warning:
    'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-200',
  info: 'bg-gray-50 border-gray-200 text-gray-800 dark:bg-gray-950 dark:border-gray-800 dark:text-gray-200',
};

export function ContextualHelp({
  context,
  className = '',
  size = 'md',
  position = 'bottom',
}: ContextualHelpProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedTip, setSelectedTip] = useState<HelpTip | null>(null);

  const tips = helpContent[context] || [];

  if (tips.length === 0) {
    return null;
  }

  const iconSize = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5',
  }[size];

  const handleTipClick = (tip: HelpTip) => {
    setSelectedTip(tip);
  };

  const handleBackToList = () => {
    setSelectedTip(null);
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size={size}
          className={`${className} text-muted-foreground hover:text-foreground`}
          aria-label="Show contextual help"
        >
          <HelpCircle className={iconSize} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" side={position} align="start">
        {selectedTip ? (
          // Detail view
          <div className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBackToList}
                className="h-auto p-0 font-normal text-muted-foreground hover:text-foreground"
              >
                ← Back to tips
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="h-auto p-0"
                aria-label="Close help"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-3">
              <div className="flex items-start space-x-2">
                {React.createElement(typeIcons[selectedTip.type], {
                  className: `h-5 w-5 mt-0.5 ${
                    selectedTip.type === 'tip'
                      ? 'text-blue-600'
                      : selectedTip.type === 'warning'
                        ? 'text-amber-600'
                        : 'text-gray-600'
                  }`,
                })}
                <div className="flex-1">
                  <h4 className="text-sm font-semibold">{selectedTip.title}</h4>
                  <Badge variant="outline" className="mt-1 text-xs">
                    {selectedTip.category}
                  </Badge>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground">{selectedTip.content}</p>

              {selectedTip.relatedLinks && selectedTip.relatedLinks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Related Documentation:
                  </p>
                  <div className="space-y-1">
                    {selectedTip.relatedLinks.map((link, index) => (
                      <Button
                        key={index}
                        variant="ghost"
                        size="sm"
                        className="h-auto w-full justify-start p-2 text-xs"
                        onClick={() => {
                          window.open(link.url, '_blank');
                          setIsOpen(false);
                        }}
                      >
                        <Book className="mr-2 h-3 w-3" />
                        {link.title}
                        <ChevronRight className="ml-auto h-3 w-3" />
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          // List view
          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Help & Tips</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="h-auto p-0"
                aria-label="Close help"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              {tips.map((tip) => {
                const IconComponent = typeIcons[tip.type];
                return (
                  <Card
                    key={tip.id}
                    className={`cursor-pointer border transition-shadow hover:shadow-sm ${typeColors[tip.type]}`}
                    onClick={() => handleTipClick(tip)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start space-x-2">
                        <IconComponent className="mt-0.5 h-4 w-4 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-sm font-medium">{tip.title}</h4>
                          <p className="mt-1 line-clamp-2 text-xs opacity-80">{tip.content}</p>
                          <Badge variant="secondary" className="mt-2 text-xs">
                            {tip.category}
                          </Badge>
                        </div>
                        <ChevronRight className="mt-1 h-3 w-3 flex-shrink-0" />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="border-t pt-3">
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => {
                  // Open full documentation search
                  const event = new CustomEvent('openDocumentationSearch');
                  window.dispatchEvent(event);
                  setIsOpen(false);
                }}
              >
                <Book className="mr-2 h-3 w-3" />
                Search All Documentation
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default ContextualHelp;
