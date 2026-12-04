import type { Metadata } from 'next';
import {
  Geist,
  Geist_Mono,
  Pixelify_Sans,
  Silkscreen,
  Chakra_Petch,
} from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const pixelify = Pixelify_Sans({
  variable: '--font-pixel',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const silkscreen = Silkscreen({
  variable: '--font-pixel-sm',
  subsets: ['latin'],
  weight: ['400', '700'],
});

const chakraPetch = Chakra_Petch({
  variable: '--font-cyber',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'ROBOFIESTA × Tech Auction | Bid. Build. Win.',
  description:
    'Live real-time technology auction and hackathon platform for ROBOFIESTA at RV Institute of Technology and Management, Bengaluru.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${pixelify.variable} ${silkscreen.variable} ${chakraPetch.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#09090B] text-zinc-100 selection:bg-[#48E5E2]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
