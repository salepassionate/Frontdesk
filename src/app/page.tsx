import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect(process.env.DATABASE_URL ? '/dashboard' : '/demo');
}
