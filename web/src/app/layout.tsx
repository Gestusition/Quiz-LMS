import './app.css';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { Providers } from './providers';

export const metadata: Metadata = {
  // The server writes it, because it carries the name of the school.
  manifest: '/manifest.webmanifest',
  icons: {
    icon: { url: '/icon.svg', type: 'image/svg+xml' },
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' }
  }
};
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f5f6' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0c' }
  ]
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page gets a word of its own for the security policy, so none of them can be made ahead of time.
  await connection();
  const known = (await cookies()).has('quiz_session');
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets the theme before the first paint. */}
        <script src="/theme.js" />
      </head>
      <body className="print:bg-white">
        <div id="root">
          <Providers known={known}>{children}</Providers>
        </div>
      </body>
    </html>
  );
}
