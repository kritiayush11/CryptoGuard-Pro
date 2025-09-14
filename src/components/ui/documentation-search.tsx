'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Search, Book, HelpCircle, FileText, AlertCircle, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface DocumentationItem {
  id: string;
  title: string;
  content: string;
  category: 'user-guide' | 'troubleshooting' | 'faq' | 'api' | 'tutorial';
  tags: string[];
  section?: string;
  url?: string;
}

interface DocumentationSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

// Mock documentation data - in a real app, this would come from an API or static files
const documentationData: DocumentationItem[] = [
  {
    id: 'getting-started',
    title: 'Getting Started with CryptoGuard Pro',
    content:
      'Learn how to use CryptoGuard Pro for the first time. This guide covers basic navigation, initial setup, and your first encryption operation.',
    category: 'user-guide',
    tags: ['beginner', 'setup', 'navigation'],
    section: 'Getting Started',
    url: '/docs/user-guide#getting-started',
  },
  {
    id: 'encryption-basics',
    title: 'Encryption and Decryption',
    content:
      'Complete guide to encrypting and decrypting data using various algorithms including AES, RSA, and ChaCha20-Poly1305.',
    category: 'user-guide',
    tags: ['encryption', 'algorithms', 'security'],
    section: 'Encryption & Decryption',
    url: '/docs/user-guide#encryption--decryption',
  },
  {
    id: 'key-management',
    title: 'Key Management System',
    content:
      'Learn how to generate, store, import, export, and manage cryptographic keys securely.',
    category: 'user-guide',
    tags: ['keys', 'security', 'storage'],
    section: 'Key Management',
    url: '/docs/user-guide#key-management',
  },
  {
    id: 'network-security',
    title: 'Network Security Monitoring',
    content: 'Monitor network traffic, detect port scans, and validate SSL/TLS certificates.',
    category: 'user-guide',
    tags: ['network', 'monitoring', 'ssl', 'certificates'],
    section: 'Network Security',
    url: '/docs/user-guide#network-security',
  },
  {
    id: 'accessibility-features',
    title: 'Accessibility Features',
    content:
      'Complete guide to accessibility features including keyboard navigation, screen reader support, and voice commands.',
    category: 'user-guide',
    tags: ['accessibility', 'keyboard', 'screen-reader', 'voice'],
    section: 'Accessibility',
    url: '/docs/user-guide#accessibility-features',
  },
  {
    id: 'encryption-failed',
    title: 'Encryption Failed Error',
    content:
      'Troubleshoot encryption failures including invalid parameters, memory issues, and browser compatibility problems.',
    category: 'troubleshooting',
    tags: ['error', 'encryption', 'debugging'],
    section: 'Common Issues',
    url: '/docs/troubleshooting-guide#encryptiondecryption-problems',
  },
  {
    id: 'keys-not-saving',
    title: 'Keys Not Saving',
    content:
      'Fix issues with keys disappearing or not being saved, including storage problems and browser settings.',
    category: 'troubleshooting',
    tags: ['keys', 'storage', 'browser'],
    section: 'Key Management Issues',
    url: '/docs/troubleshooting-guide#key-management-issues',
  },
  {
    id: 'performance-slow',
    title: 'Slow Performance',
    content:
      'Optimize performance for large files, improve browser settings, and troubleshoot memory issues.',
    category: 'troubleshooting',
    tags: ['performance', 'memory', 'optimization'],
    section: 'Performance Problems',
    url: '/docs/troubleshooting-guide#performance-problems',
  },
  {
    id: 'what-is-cryptoguard',
    title: 'What is CryptoGuard Pro?',
    content:
      'CryptoGuard Pro is a comprehensive cryptography and network security demonstration platform that combines educational value with practical functionality.',
    category: 'faq',
    tags: ['general', 'overview'],
    section: 'General Questions',
    url: '/docs/faq#general-questions',
  },
  {
    id: 'supported-browsers',
    title: 'What browsers are supported?',
    content:
      'Chrome 90+, Firefox 88+, Safari 14+, and Edge 90+ are fully supported with varying feature availability.',
    category: 'faq',
    tags: ['browser', 'compatibility'],
    section: 'General Questions',
    url: '/docs/faq#general-questions',
  },
  {
    id: 'data-safety',
    title: 'Is my data safe?',
    content:
      'Yes, all data is processed locally in your browser. No sensitive information is sent to external servers.',
    category: 'faq',
    tags: ['security', 'privacy', 'data'],
    section: 'General Questions',
    url: '/docs/faq#general-questions',
  },
  {
    id: 'which-algorithm',
    title: 'Which encryption algorithm should I use?',
    content:
      'For most use cases, AES-256-GCM provides the best balance of security and performance. ChaCha20-Poly1305 is excellent for mobile devices.',
    category: 'faq',
    tags: ['algorithms', 'encryption', 'recommendations'],
    section: 'Encryption & Security',
    url: '/docs/faq#encryption--security',
  },
  {
    id: 'keyboard-shortcuts',
    title: 'Keyboard Shortcuts',
    content: 'Complete list of keyboard shortcuts for navigation and accessibility features.',
    category: 'user-guide',
    tags: ['keyboard', 'shortcuts', 'accessibility'],
    section: 'Accessibility Features',
    url: '/docs/user-guide#keyboard-navigation',
  },
];

const categoryIcons = {
  'user-guide': Book,
  troubleshooting: AlertCircle,
  faq: HelpCircle,
  api: FileText,
  tutorial: Book,
};

const categoryColors = {
  'user-guide': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  troubleshooting: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  faq: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  api: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  tutorial: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
};

export function DocumentationSearch({ isOpen, onClose }: DocumentationSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedItem, setSelectedItem] = useState<DocumentationItem | null>(null);

  // Filter and search documentation items
  const filteredItems = useMemo(() => {
    let items = documentationData;

    // Filter by category
    if (selectedCategory !== 'all') {
      items = items.filter((item) => item.category === selectedCategory);
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(query) ||
          item.content.toLowerCase().includes(query) ||
          item.tags.some((tag) => tag.toLowerCase().includes(query)) ||
          item.section?.toLowerCase().includes(query)
      );
    }

    return items;
  }, [searchQuery, selectedCategory]);

  // Clear search when dialog closes
  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSelectedCategory('all');
      setSelectedItem(null);
    }
  }, [isOpen]);

  const handleItemClick = (item: DocumentationItem) => {
    setSelectedItem(item);
  };

  const handleBackToSearch = () => {
    setSelectedItem(null);
  };

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'user-guide', label: 'User Guide' },
    { value: 'troubleshooting', label: 'Troubleshooting' },
    { value: 'faq', label: 'FAQ' },
    { value: 'tutorial', label: 'Tutorials' },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-h-[80vh] max-w-4xl overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Search className="h-5 w-5" />
            <span>Documentation Search</span>
          </DialogTitle>
        </DialogHeader>

        {selectedItem ? (
          // Detail view
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={handleBackToSearch}
                className="flex items-center space-x-2"
              >
                <span>← Back to search</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close documentation">
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                {React.createElement(categoryIcons[selectedItem.category], {
                  className: 'h-5 w-5',
                })}
                <h2 className="text-2xl font-bold">{selectedItem.title}</h2>
              </div>

              <div className="flex items-center space-x-2">
                <Badge className={categoryColors[selectedItem.category]}>
                  {selectedItem.category.replace('-', ' ')}
                </Badge>
                {selectedItem.section && <Badge variant="outline">{selectedItem.section}</Badge>}
              </div>

              <div className="prose dark:prose-invert max-w-none">
                <p>{selectedItem.content}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                {selectedItem.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>

              {selectedItem.url && (
                <div className="border-t pt-4">
                  <Button
                    onClick={() => {
                      window.open(selectedItem.url, '_blank');
                    }}
                    className="flex items-center space-x-2"
                  >
                    <FileText className="h-4 w-4" />
                    <span>View Full Documentation</span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : (
          // Search view
          <div className="space-y-4">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
              <Input
                placeholder="Search documentation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                autoFocus
              />
            </div>

            {/* Category Filter */}
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category.value}
                  variant={selectedCategory === category.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedCategory(category.value)}
                >
                  {category.label}
                </Button>
              ))}
            </div>

            {/* Results */}
            <div className="max-h-96 space-y-3 overflow-y-auto">
              {filteredItems.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Search className="mx-auto mb-4 h-12 w-12 opacity-50" />
                  <p>No documentation found matching your search.</p>
                  <p className="text-sm">Try different keywords or browse all categories.</p>
                </div>
              ) : (
                filteredItems.map((item) => {
                  const IconComponent = categoryIcons[item.category];
                  return (
                    <Card
                      key={item.id}
                      className="cursor-pointer transition-shadow hover:shadow-md"
                      onClick={() => handleItemClick(item)}
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-2">
                            <IconComponent className="h-4 w-4 text-muted-foreground" />
                            <CardTitle className="text-base">{item.title}</CardTitle>
                          </div>
                          <Badge className={`${categoryColors[item.category]} text-xs`}>
                            {item.category.replace('-', ' ')}
                          </Badge>
                        </div>
                        {item.section && (
                          <CardDescription className="text-xs">{item.section}</CardDescription>
                        )}
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="line-clamp-2 text-sm text-muted-foreground">{item.content}</p>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {item.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="secondary" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {item.tags.length > 3 && (
                            <Badge variant="secondary" className="text-xs">
                              +{item.tags.length - 3} more
                            </Badge>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>

            {/* Quick Actions */}
            <div className="border-t pt-4">
              <p className="mb-2 text-sm text-muted-foreground">Quick Actions:</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery('getting started')}
                >
                  Getting Started
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery('keyboard shortcuts')}
                >
                  Keyboard Shortcuts
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery('encryption failed')}
                >
                  Troubleshooting
                </Button>
                <Button variant="outline" size="sm" onClick={() => setSearchQuery('algorithms')}>
                  Algorithms
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default DocumentationSearch;
