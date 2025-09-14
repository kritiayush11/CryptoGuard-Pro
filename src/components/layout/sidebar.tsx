'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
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
  ChevronRight,
  Settings,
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
  {
    title: 'Accessibility',
    href: '/accessibility',
    icon: Settings,
  },
];

interface SidebarItemProps {
  item: NavItem;
  level?: number;
}

function SidebarItem({ item, level = 0 }: SidebarItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pathname = usePathname();
  const hasChildren = item.children && item.children.length > 0;
  const isActive = item.href === pathname;
  const isChildActive = item.children?.some((child) => child.href === pathname);

  const handleClick = () => {
    if (hasChildren) {
      setIsOpen(!isOpen);
    }
  };

  const itemContent = (
    <div
      className={cn(
        'flex cursor-pointer items-center space-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
        level > 0 && 'ml-4',
        isActive || isChildActive
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
      )}
      onClick={handleClick}
    >
      <item.icon className="h-4 w-4 flex-shrink-0" />
      <span className="flex-1">{item.title}</span>
      {hasChildren && (
        <motion.div animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronRight className="h-4 w-4" />
        </motion.div>
      )}
    </div>
  );

  return (
    <div>
      {item.href && !hasChildren ? <Link href={item.href}>{itemContent}</Link> : itemContent}

      {hasChildren && (
        <motion.div
          initial={false}
          animate={{
            height: isOpen ? 'auto' : 0,
            opacity: isOpen ? 1 : 0,
          }}
          transition={{ duration: 0.2 }}
          className="overflow-hidden"
        >
          <div className="mt-1 space-y-1">
            {item.children?.map((child, index) => (
              <SidebarItem key={index} item={child} level={level + 1} />
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

export function Sidebar() {
  return (
    <div className="fixed left-0 top-16 z-30 h-[calc(100vh-4rem)] w-64 border-r border-border bg-background">
      <div className="flex h-full flex-col">
        <div className="flex-1 overflow-y-auto p-4">
          <nav className="space-y-2">
            {navigationItems.map((item, index) => (
              <SidebarItem key={index} item={item} />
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
      </div>
    </div>
  );
}
