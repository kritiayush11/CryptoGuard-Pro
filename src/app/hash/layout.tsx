import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hash Functions - CryptoGuard Pro',
  description: 'Generate and verify cryptographic hashes using various algorithms',
};

export default function HashLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Hash Functions</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          Generate and verify cryptographic hashes using secure algorithms
        </p>
      </div>
      {children}
    </div>
  );
}
