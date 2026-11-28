import type { Metadata } from 'next';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Filum – Somewhere out there is your other half',
  description: 'Real dates with fellow students in Munich. No swiping, no chatting – one match every Thursday, picked for you.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://findfilum.com'),
  openGraph: {
    title: 'Filum',
    description: 'From students for students. One match every Thursday – and a real date.',
    url: '/',
    siteName: 'Filum',
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Unbounded:wght@300;400;600&family=Instrument+Serif:ital@0;1&family=Instrument+Sans:wght@400;500;600&family=GFS+Didot&display=swap"
        />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
