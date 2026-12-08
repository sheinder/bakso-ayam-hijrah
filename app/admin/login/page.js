'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getSupabaseBrowser, isSupabaseConfigured } from '@/lib/supabase/client';

function translateAuthError(msg = '') {
  if (/invalid login credentials/i.test(msg)) return 'Email atau password salah.';
  if (/email not confirmed/i.test(msg)) return 'Email belum dikonfirmasi. Konfirmasi akun di Supabase (Auto Confirm User).';
  if (/failed to fetch|network/i.test(msg)) return 'Tidak ada koneksi internet.';
  if (/rate limit|too many/i.test(msg)) return 'Terlalu banyak percobaan. Tunggu beberapa menit.';
  return msg || 'Gagal masuk.';
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!isSupabaseConfigured) {
      setError('Website belum terhubung ke Supabase (environment variable kosong).');
      return;
    }
    setLoading(true);
    try {
      const { error } = await getSupabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      window.location.href = '/admin';
    } catch (err) {
      setError(translateAuthError(err.message));
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/logo.svg" alt="Logo Bakso Ayam Hijrah" width={64} height={64} priority />
          <h1 className="mt-4 text-2xl font-extrabold">Panel Penjual</h1>
          <p className="mt-1 text-sm text-ink/60">Masuk untuk mengatur live location & status jualan.</p>
        </div>
        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@contoh.com"
            />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <input
                id="password"
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                required
                className="input pr-16"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-50"
              >
                {show ? 'Sembunyi' : 'Lihat'}
              </button>
            </div>
          </div>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 text-base">
            {loading ? 'Memproses…' : 'Masuk'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link href="/" className="font-semibold text-brand-700 hover:underline">
            ← Kembali ke website
          </Link>
        </p>
      </div>
    </main>
  );
}
