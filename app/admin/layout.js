export const metadata = {
  title: 'Panel Penjual',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }) {
  return <div className="min-h-screen bg-cream-100">{children}</div>;
}
