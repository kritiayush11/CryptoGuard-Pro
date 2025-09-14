import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Network Security - CryptoGuard Pro',
  description:
    'Monitor network security, validate certificates, and demonstrate secure communication',
};

const networkNavItems = [
  {
    href: '/network/monitoring',
    label: 'Monitoring',
    description: 'Real-time network security monitoring',
  },
  { href: '/network/ssl', label: 'SSL/TLS', description: 'Certificate validation and analysis' },
  {
    href: '/network/communication',
    label: 'Communication',
    description: 'Secure communication demos',
  },
];

export default function NetworkLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Network Security</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          Monitor, analyze, and secure network communications
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          {networkNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="border-b-2 border-transparent px-1 py-2 text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:text-gray-300"
            >
              <div>
                <div className="font-medium">{item.label}</div>
                <div className="text-xs text-gray-400">{item.description}</div>
              </div>
            </Link>
          ))}
        </nav>
      </div>

      {children}
    </div>
  );
}
