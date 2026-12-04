import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Jost } from 'next/font/google';
import './globals.css';

// The WeddingVale website's typefaces: Cormorant Garamond for display, Jost for text.
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], display: 'swap', variable: '--font-cormorant' });
const jost = Jost({ subsets: ['latin'], weight: ['300', '400', '500', '600'], display: 'swap', variable: '--font-jost' });

const title = process.env.LAUNCH_TITLE || 'WeddingVale brand launch';
const description = process.env.LAUNCH_DESCRIPTION || 'Watch the WeddingVale grand launch live.';

// The link-preview card (WhatsApp, LinkedIn, X…): 1200×630, with the logo kept in the centre
// square because some apps crop it to a square thumbnail.
const shareImage = { url: '/og-launch.jpg', width: 1200, height: 630, alt: 'WeddingVale grand launch — watch live' };

// Absolute base for the link-preview image: Vercel's production domain, or localhost in development.
const base = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3002';

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title,
  description,
  icons: { icon: '/favicon.ico', apple: '/logo.png' },
  openGraph: { title, description, images: [shareImage], type: 'website', siteName: 'WeddingVale' },
  twitter: { card: 'summary_large_image', title, description, images: [shareImage] },
};

export const viewport: Viewport = {
  themeColor: '#1d0a10',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${jost.variable}`}>
      <body>{children}</body>
    </html>
  );
}
