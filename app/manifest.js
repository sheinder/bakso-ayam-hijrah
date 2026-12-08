export default function manifest() {
  return {
    name: 'Bakso Ayam Hijrah',
    short_name: 'Bakso Hijrah',
    description: 'Live location bakso keliling Kota Medan',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFF8EE',
    theme_color: '#E06A00',
    icons: [{ src: '/logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  };
}
