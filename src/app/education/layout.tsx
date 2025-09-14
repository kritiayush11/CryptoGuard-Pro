import { Metadata } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Education - CryptoGuard Pro',
  description: 'Learn cryptography through interactive tutorials and visualizations',
};

const educationNavItems = [
  {
    href: '/education/tutorials',
    label: 'Tutorials',
    description: 'Step-by-step learning modules',
  },
  {
    href: '/education/visualizations',
    label: 'Visualizations',
    description: 'Interactive algorithm demonstrations',
  },
  {
    href: '/education/cryptanalysis',
    label: 'Cryptanalysis',
    description: 'Security analysis tools',
  },
];

export default function EducationLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Cryptography Education</h1>
        <p className="mt-2 text-gray-600 dark:text-gray-300">
          Learn cryptography through hands-on experience and interactive content
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          {educationNavItems.map((item) => (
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
