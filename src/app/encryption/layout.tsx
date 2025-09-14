import { AppLayout } from '@/components/layout/app-layout';

export default function EncryptionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppLayout>{children}</AppLayout>;
}