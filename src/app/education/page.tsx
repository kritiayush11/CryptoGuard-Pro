import { redirect } from 'next/navigation';

// Redirect to tutorials by default
export default function EducationPage() {
  redirect('/education/tutorials');
}
