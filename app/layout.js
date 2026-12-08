import { Plus_Jakarta_Sans } from 'next/font/google';
import 'leaflet/dist/leaflet.css';
import './globals.css';

const font = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata = {
  title: {
    default: 'Bakso Ayam Hijrah — Bakso Keliling Kota Medan | Live Location',
    template: '%s | Bakso Ayam Hijrah',
  },
  description:
    'Pantau posisi gerobak Bakso Ayam Hijrah secara real-time di Kota Medan. Lihat rute penjualan harian, status jualan, dan pesan langsung via WhatsApp.',
  applicationName: 'Bakso Ayam Hijrah',
  icons: { icon: '/logo.svg', apple: '/logo.svg' },
  openGraph: {
    title: 'Bakso Ayam Hijrah — Live Location Bakso Keliling Medan',
    description: 'Lihat posisi abang bakso secara langsung di peta. Nggak perlu nanya, nggak perlu nunggu.',
    type: 'website',
    locale: 'id_ID',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#E06A00',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={font.variable}>
      <body className="min-h-screen bg-cream-100 font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
