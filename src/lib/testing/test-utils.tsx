/**
 * Custom testing utilities and providers for React Testing Library
 */

import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { AccessibilityProvider } from '@/components/providers/accessibility-provider';
import { SecurityProvider } from '@/components/providers/security-provider';

// Mock Next.js router
const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  prefetch: jest.fn(),
  back: jest.fn(),
  forward: jest.fn(),
  refresh: jest.fn(),
  pathname: '/',
  route: '/',
  query: {},
  asPath: '/',
  events: {
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
  },
};

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

// All the providers wrapper
const AllTheProviders = ({ children }: { children: React.ReactNode }) => {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      <AccessibilityProvider>
        <SecurityProvider>{children}</SecurityProvider>
      </AccessibilityProvider>
    </ThemeProvider>
  );
};

// Custom render function
const customRender = (ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) =>
  render(ui, { wrapper: AllTheProviders, ...options });

// Performance testing utilities
export const measureRenderTime = async (renderFn: () => void): Promise<number> => {
  const start = performance.now();
  renderFn();
  const end = performance.now();
  return end - start;
};

export const measureAsyncOperation = async (operation: () => Promise<any>): Promise<number> => {
  const start = performance.now();
  await operation();
  const end = performance.now();
  return end - start;
};

// Mock data generators
export const generateMockAlgorithm = (overrides = {}) => ({
  id: 'test-algorithm',
  name: 'Test Algorithm',
  type: 'symmetric' as const,
  key_sizes: [128, 256],
  description: 'Test algorithm description',
  security_level: 'high' as const,
  deprecated: false,
  ...overrides,
});

export const generateMockEncryptionResult = (overrides = {}) => ({
  encrypted_data: btoa('encrypted_test_data'),
  nonce: btoa('test_nonce'),
  tag: btoa('test_tag'),
  algorithm: 'AES-GCM',
  key_id: 'test_key_id',
  timestamp: new Date().toISOString(),
  ...overrides,
});

export const generateMockKeyPair = (overrides = {}) => ({
  public_key: btoa('test_public_key'),
  private_key: btoa('test_private_key'),
  algorithm: 'RSA',
  key_size: 2048,
  key_id: 'test_key_id',
  created_at: new Date().toISOString(),
  ...overrides,
});

// Accessibility testing helpers
export const axeMatchers = {
  toHaveNoViolations: expect.extend(require('jest-axe').toHaveNoViolations),
};

// Wait for async operations
export const waitForLoadingToFinish = () => {
  return new Promise((resolve) => setTimeout(resolve, 0));
};

// Mock localStorage
export const mockLocalStorage = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
    get length() {
      return Object.keys(store).length;
    },
    key: (index: number) => {
      const keys = Object.keys(store);
      return keys[index] || null;
    },
  };
})();

// Mock Web Crypto API for testing
export const mockWebCrypto = {
  getRandomValues: jest.fn().mockImplementation((array: Uint8Array) => {
    for (let i = 0; i < array.length; i++) {
      array[i] = Math.floor(Math.random() // OK for educational/demo purposes // OK for educational/demo purposes * 256);
    }
    return array;
  }),
  subtle: {
    generateKey: jest.fn().mockResolvedValue({
      algorithm: { name: 'AES-GCM', length: 256 },
      extractable: false,
      type: 'secret',
      usages: ['encrypt', 'decrypt'],
    }),
    encrypt: jest.fn().mockResolvedValue(new ArrayBuffer(32)),
    decrypt: jest.fn().mockResolvedValue(new ArrayBuffer(16)),
    sign: jest.fn().mockResolvedValue(new ArrayBuffer(64)),
    verify: jest.fn().mockResolvedValue(true),
    digest: jest.fn().mockResolvedValue(new ArrayBuffer(32)),
    importKey: jest.fn().mockResolvedValue({}),
    exportKey: jest.fn().mockResolvedValue(new ArrayBuffer(32)),
  },
};

// Setup global mocks
beforeEach(() => {
  // Mock localStorage
  Object.defineProperty(window, 'localStorage', {
    value: mockLocalStorage,
    writable: true,
  });

  // Mock Web Crypto API
  Object.defineProperty(window, 'crypto', {
    value: mockWebCrypto,
    writable: true,
  });

  // Clear all mocks
  jest.clearAllMocks();
  mockLocalStorage.clear();
});

// Re-export everything
export * from '@testing-library/react';
export { customRender as render };
export { mockRouter };
