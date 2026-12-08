export const BUSINESS = {
  name: 'Bakso Ayam Hijrah',
  tagline: 'Bakso ayam keliling Kota Medan',
  city: 'Kota Medan',
  whatsapp: '6281362290913',
  whatsappDisplay: '0813-6229-0913',
};

export const WA_DEFAULT_MESSAGE =
  'Halo Bakso Ayam Hijrah, saya mau pesan bakso. Abang sekarang posisinya di mana ya?';

export function waLink(text = WA_DEFAULT_MESSAGE) {
  return `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(text)}`;
}

// Pusat Kota Medan (dipakai hanya sebagai posisi awal kamera peta)
export const MEDAN_CENTER = [3.5952, 98.6722];

export const SALES_STATUS_ORDER = ['berjualan', 'habis', 'libur'];

export const SALES_STATUS = {
  berjualan: {
    label: 'Sedang Berjualan',
    short: 'Berjualan',
    emoji: '🛵',
    desc: 'Abang sedang keliling. Cek posisinya di peta dan cegat di jalur rute!',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    ring: 'ring-emerald-400',
    band: 'from-emerald-500 to-emerald-400',
  },
  habis: {
    label: 'Dagangan Habis',
    short: 'Habis',
    emoji: '🥣',
    desc: 'Terima kasih! Bakso hari ini sudah habis terjual. Sampai jumpa besok.',
    dot: 'bg-red-500',
    badge: 'bg-red-50 text-red-700 ring-red-200',
    ring: 'ring-red-400',
    band: 'from-red-500 to-orange-400',
  },
  libur: {
    label: 'Sedang Libur',
    short: 'Libur',
    emoji: '🏠',
    desc: 'Hari ini abang sedang tidak berjualan. Pantau terus website ini ya.',
    dot: 'bg-gray-400',
    badge: 'bg-gray-100 text-gray-600 ring-gray-200',
    ring: 'ring-gray-300',
    band: 'from-gray-500 to-gray-400',
  },
};

export const LIVE_STATUS = {
  live: { label: 'LIVE', text: 'Lokasi aktif', badge: 'bg-emerald-500 text-white', dot: 'bg-white' },
  stale: { label: 'Sinyal lemah', text: 'Sinyal terputus sementara', badge: 'bg-amber-500 text-white', dot: 'bg-white' },
  off: { label: 'Tidak dibagikan', text: 'Lokasi tidak dibagikan', badge: 'bg-gray-500 text-white', dot: 'bg-gray-200' },
  none: { label: 'Belum ada lokasi', text: 'Belum ada lokasi', badge: 'bg-gray-400 text-white', dot: 'bg-gray-100' },
};
