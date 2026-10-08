import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/instrument-serif/400.css';
import '@/styles/globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { APP_NAME } from '@/constants';

export const metadata: Metadata = {
  title: `${APP_NAME} — AI Voice Receptionist`,
  description: 'AI voice agents that answer every call, book appointments and capture leads.',
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
