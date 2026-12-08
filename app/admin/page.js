import { redirect } from 'next/navigation';
import { getSupabaseServer } from '@/lib/supabase/server';
import AdminDashboard from '@/components/admin/AdminDashboard';
import LogoutButton from '@/components/admin/LogoutButton';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return (
      <main className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-xl font-extrabold">Supabase belum dikonfigurasi</h1>
        <p className="mt-2 text-sm text-ink/60">Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY, lalu deploy ulang.</p>
      </main>
    );
  }

  const supabase = getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/admin/login');

  const { data: isAdmin, error } = await supabase.rpc('is_admin');

  if (error || !isAdmin) {
    return (
      <main className="mx-auto max-w-md px-4 py-20">
        <div className="card p-6 text-center">
          <h1 className="text-xl font-extrabold">Akun belum terdaftar sebagai admin</h1>
          <p className="mt-2 text-sm text-ink/60">
            Anda masuk sebagai <b>{user.email}</b>, tetapi akun ini belum ada di tabel <code>admins</code>.
            {error ? ` (${error.message})` : ''}
          </p>
          <p className="mt-3 rounded-xl bg-cream-200 p-3 text-left text-xs">
            Jalankan di Supabase SQL Editor:
            <br />
            <code className="break-all">
              insert into public.admins (user_id) select id from auth.users where email = &apos;{user.email}&apos;;
            </code>
          </p>
          <div className="mt-5 flex justify-center">
            <LogoutButton />
          </div>
        </div>
      </main>
    );
  }

  return <AdminDashboard email={user.email} />;
}
