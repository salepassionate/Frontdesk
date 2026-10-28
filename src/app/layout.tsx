import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/instrument-serif/400.css';
import '@/styles/globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { BRAND, getBrandThemeCss } from '@/config/brand';

export const metadata: Metadata = {
  title: `${BRAND.name} (${BRAND.amharicName}) — ${BRAND.tagline}`,
  description: BRAND.description,
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <style id="brand-theme-vars" dangerouslySetInnerHTML={{ __html: getBrandThemeCss() }} />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
