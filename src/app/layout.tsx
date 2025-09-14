import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { SecurityProvider } from '@/components/providers/security-provider';
import { AccessibilityProvider } from '@/components/providers/accessibility-provider';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'CryptoGuard Pro',
  description: 'Comprehensive cryptography and network security demonstration platform',
  keywords: ['cryptography', 'security', 'encryption', 'education', 'cybersecurity'],
  authors: [{ name: 'CryptoGuard Pro Team' }],
  robots: 'index, follow',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="theme-color" content="#2563eb" />
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className={inter.className}>
        <ThemeProvider
          defaultTheme="system"
          storageKey="cryptoguard-theme"
          enableHighContrast={true}
          enableColorBlindSupport={true}
        >
          {/* Skip navigation links */}
          <div className="skip-navigation">
            <a href="#main-content" className="skip-link">
              Skip to main content
            </a>
            <a href="#main-navigation" className="skip-link">
              Skip to navigation
            </a>
            <a href="#accessibility-settings" className="skip-link">
              Skip to accessibility settings
            </a>
          </div>

          <div id="root">
            <header id="main-header" role="banner">
              {/* Header content will be added by individual pages */}
            </header>
            <nav id="main-navigation" role="navigation" aria-label="Main navigation">
              {/* Navigation will be added by individual pages */}
            </nav>
            <main id="main-content" role="main" tabIndex={-1}>
              {children}
            </main>
            <footer id="main-footer" role="contentinfo">
              {/* Footer content will be added by individual pages */}
            </footer>
          </div>

          {/* Live region for screen reader announcements */}
          <div id="live-region" aria-live="polite" aria-atomic="true" className="sr-only" />

          {/* Accessibility settings quick access */}
          <div id="accessibility-settings" className="sr-only">
            <a href="/accessibility" className="skip-link">
              Accessibility Settings
            </a>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
