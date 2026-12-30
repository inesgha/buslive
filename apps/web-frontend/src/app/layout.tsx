import type { Metadata, Viewport } from 'next';

import AppShell from '@/components/AppShell';
import { AuthProvider } from '@/lib/auth-context';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'BusLive — Où est mon bus ?',
    template: '%s · BusLive',
  },
  description:
    'Suivez les bus en temps réel à Mahdia et Ksour Essef grâce aux positions partagées par les passagers, et signalez les retards ou pannes.',
  applicationName: 'BusLive',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0e7490',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
