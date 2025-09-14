'use client';

import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();

  const handleGetStarted = () => {
    router.push('/dashboard');
  };

  const handleLearnMore = () => {
    router.push('/education');
  };

  return (
    <>
      {/* Hero Section */}
      <section
        className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800"
        aria-labelledby="hero-heading"
      >
        <div className="container mx-auto px-4 py-16">
          <div className="text-center">
            <h1
              id="hero-heading"
              className="mb-6 text-4xl font-bold text-gray-900 dark:text-white md:text-6xl"
            >
              CryptoGuard Pro
            </h1>
            <p
              className="mx-auto mb-8 max-w-3xl text-xl text-gray-600 dark:text-gray-300 md:text-2xl"
              id="hero-description"
            >
              Comprehensive cryptography and network security demonstration platform
            </p>
            <div
              className="flex flex-col justify-center gap-4 sm:flex-row"
              role="group"
              aria-labelledby="hero-actions"
            >
              <h2 id="hero-actions" className="sr-only">
                Get started with CryptoGuard Pro
              </h2>
              <Button onClick={handleGetStarted} size="lg">
                Get Started
              </Button>
              <Button variant="outline" onClick={handleLearnMore} size="lg">
                Learn More
              </Button>
            </div>
          </div>

          {/* Features Section */}
          <section className="mt-16" aria-labelledby="features-heading">
            <h2 id="features-heading" className="sr-only">
              Key Features
            </h2>
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <article className="crypto-card" role="article" aria-labelledby="encryption-heading">
                <h3 id="encryption-heading" className="mb-4 text-xl font-semibold">
                  <span role="img" aria-label="Lock icon">
                    🔐
                  </span>{' '}
                  Encryption Suite
                </h3>
                <p className="text-muted-foreground">
                  Advanced encryption and decryption tools with support for AES, RSA, ECC, and more.
                </p>
                <Button
                  variant="ghost"
                  className="mt-4 w-full"
                  onClick={() => router.push('/encryption')}
                >
                  Explore Encryption Tools
                </Button>
              </article>

              <article className="crypto-card" role="article" aria-labelledby="education-heading">
                <h3 id="education-heading" className="mb-4 text-xl font-semibold">
                  <span role="img" aria-label="Books icon">
                    📚
                  </span>{' '}
                  Educational Platform
                </h3>
                <p className="text-muted-foreground">
                  Interactive tutorials and visualizations to learn cryptography concepts.
                </p>
                <Button
                  variant="ghost"
                  className="mt-4 w-full"
                  onClick={() => router.push('/education')}
                >
                  Start Learning
                </Button>
              </article>

              <article className="crypto-card" role="article" aria-labelledby="security-heading">
                <h3 id="security-heading" className="mb-4 text-xl font-semibold">
                  <span role="img" aria-label="Shield icon">
                    🛡️
                  </span>{' '}
                  Network Security
                </h3>
                <p className="text-muted-foreground">
                  Real-time monitoring and security analysis tools for network protection.
                </p>
                <Button
                  variant="ghost"
                  className="mt-4 w-full"
                  onClick={() => router.push('/network')}
                >
                  Monitor Network
                </Button>
              </article>
            </div>
          </section>

          {/* Accessibility Features Notice */}
          <section className="mt-16 text-center" aria-labelledby="accessibility-heading">
            <h2
              id="accessibility-heading"
              className="mb-4 text-2xl font-bold text-gray-900 dark:text-white"
            >
              Accessible by Design
            </h2>
            <p className="mx-auto mb-6 max-w-2xl text-lg text-gray-600 dark:text-gray-300">
              CryptoGuard Pro is built with accessibility in mind, featuring full keyboard
              navigation, screen reader support, high contrast themes, and color-blind friendly
              options.
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-500 dark:text-gray-400">
              <span className="flex items-center gap-2">
                <span role="img" aria-label="Keyboard">
                  ⌨️
                </span>
                Keyboard Navigation
              </span>
              <span className="flex items-center gap-2">
                <span role="img" aria-label="Eye">
                  👁️
                </span>
                Screen Reader Support
              </span>
              <span className="flex items-center gap-2">
                <span role="img" aria-label="Contrast">
                  🔆
                </span>
                High Contrast Mode
              </span>
              <span className="flex items-center gap-2">
                <span role="img" aria-label="Color palette">
                  🎨
                </span>
                Color-Blind Friendly
              </span>
            </div>
          </section>
        </div>
      </section>
    </>
  );
}
