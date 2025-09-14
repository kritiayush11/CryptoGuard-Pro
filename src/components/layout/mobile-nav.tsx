'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  Lock,
  Key,
  Hash,
  FileText,
  Network,
  GraduationCap,
  BarChart3,
  Shield,
  ChevronDown,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  title: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: NavItem[];
}

const navigationItems: NavItem[] = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: Home,
  },
  {
    title: 'Encryption',
    icon: Lock,
    href: '/encryption',
    children: [
      { title: 'Overview', href: '/encryption', icon: Lock },
      { title: 'Playground', href: '/encryption/playground', icon: Lock },
      { title: 'File Encryption', href: '/encryption/files', icon: FileText },
      { title: 'Batch Processing', href: '/encryption/batch', icon: BarChart3 },
    ],
  },
  {
    title: 'Key Management',
    icon: Key,
    children: [
      { title: 'Key Generator', href: '/keys/generate', icon: Key },
      { title: 'Key Storage', href: '/keys/storage', icon: Shield },
      { title: 'Key Exchange', href: '/keys/exchange', icon: Network },
    ],
  },
  {
    title: 'Hash Functions',
    href: '/hash',
    icon: Hash,
  },
  {
    title: 'Network Security',
    icon: Network,
    children: [
      { title: 'Monitoring', href: '/network/monitoring', icon: BarChart3 },
      { title: 'SSL/TLS', href: '/network/ssl', icon: Shield },
      { title: 'Communication', href: '/network/communication', icon: Network },
    ],
  },
  {
    title: 'Education',
    icon: GraduationCap,
    children: [
      { title: 'Tutorials', href: '/education/tutorials', icon: GraduationCap },
      { title: 'Visualizations', href: '/education/visualizations', icon: BarChart3 },
      { title: 'Cryptanalysis', href: '/education/cryptanalysis', icon: Lock },
    ],
  },
];

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MobileNavItemProps {
  item: NavItem;
  onClose: () => void;
}

function MobileNavItem({ item, onClose }: MobileNavItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const hasChildren = item.children && item.children.length > 0;
  const isActive = item.href === pathname;

  const handleClick = () => {
    if (hasChildren) {
      setIsOpen(!isOpen);
    } else if (item.href) {
      onClose();
    }
  };

  const itemContent = (
    <div
      className={cn(
        'flex cursor-pointer items-center justify-between border-b border-border/50 px-4 py-3 text-base font-medium transition-colors',
        isActive
          ? 'bg-primary text-primary-foreground'
          : 'text-foreground hover:bg-accent hover:text-accent-foreground'
      )}
      onClick={handleClick}
    >
      <div className="flex items-center space-x-3">
        <item.icon className="h-5 w-5" />
        <span>{item.title}</span>
      </div>
      {hasChildren && (
        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="h-4 w-4" />
        </motion.div>
      )}
    </div>
  );

  return (
    <div>
      {item.href && !hasChildren ? <Link href={item.href}>{itemContent}</Link> : itemContent}

      <AnimatePresence>
        {hasChildren && isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden bg-muted/30"
          >
            {item.children?.map((child, index) => (
              <Link
                key={index}
                href={child.href || '#'}
                onClick={onClose}
                className={cn(
                  'flex items-center space-x-3 border-b border-border/30 px-8 py-3 text-sm font-medium transition-colors',
                  child.href === pathname
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                )}
              >
                <child.icon className="h-4 w-4" />
                <span>{child.title}</span>
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function MobileNav({ isOpen, onClose }: MobileNavProps) {
  return (
    <motion.div
      initial={{ x: '-100%' }}
      animate={{ x: 0 }}
      exit={{ x: '-100%' }}
      transition={{ type: 'spring', damping: 20, stiffness: 300 }}
      className="fixed left-0 top-0 z-50 h-full w-80 max-w-[85vw] border-r border-border bg-background shadow-lg md:hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center space-x-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
            <Shield className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">CryptoGuard Pro</h2>
            <p className="text-xs text-muted-foreground">Security Platform</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          aria-label="Close navigation menu"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto">
        <nav>
          {navigationItems.map((item, index) => (
            <MobileNavItem key={index} item={item} onClose={onClose} />
          ))}
        </nav>
      </div>

      {/* Footer */}
      <div className="border-t border-border p-4">
        <div className="text-xs text-muted-foreground">
          <p>CryptoGuard Pro v1.0</p>
          <p>Educational Platform</p>
        </div>
      </div>
    </motion.div>
  );
}
