import type { Metadata, Viewport } from 'next';
import { Archivo, IBM_Plex_Mono } from 'next/font/google';
import './globals.css';

/**
 * Archivo for everything a person reads, IBM Plex Mono for everything an
 * instrument reports. Archivo has the squared-off, signage build of a fleet
 * number stencilled on a tank; Plex Mono keeps gallons, coordinates and ticket
 * numbers in tabular columns that a driver can scan down without re-reading.
 */
const archivo = Archivo({
  subsets: ['latin'],
  variable: '--font-archivo',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const plexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  variable: '--font-plex-mono',
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Waste Ops',
  description: 'Liquid waste hauling operations — dispatch and field service.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // A driver with wet gloves should not be able to pinch the route out of
  // alignment, but blocking zoom entirely fails anyone who needs to enlarge
  // text, so the ceiling is raised rather than removed.
  maximumScale: 3,
  themeColor: '#16323f',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${plexMono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
