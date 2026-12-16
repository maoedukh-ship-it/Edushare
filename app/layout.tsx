import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/components/providers/AuthProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'EduShare — Knowledge for Everyone',
  description:
    'Cambodia’s bilingual (Khmer & English) digital document library for educational materials, Cambodian laws, government publications, and professional resources.',
  openGraph: {
    title: 'EduShare — Knowledge for Everyone',
    description:
      'Cambodia’s bilingual (Khmer & English) digital document library for educational materials, Cambodian laws, government publications, and professional resources.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'EduShare — Knowledge for Everyone',
    description:
      'Cambodia’s bilingual (Khmer & English) digital document library for educational materials, Cambodian laws, government publications, and professional resources.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Kantumruy+Pro:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen bg-[#F4F7FB] text-[#102746] antialiased">
        <AuthProvider>
          {children}
          <Toaster position="bottom-right" richColors />
        </AuthProvider>
      </body>
    </html>
  );
}
