import { redirect } from 'next/navigation';

// Redirect to monitoring by default
export default function NetworkPage() {
  redirect('/network/monitoring');
}
