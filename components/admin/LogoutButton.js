'use client';

import { useState } from 'react';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { LogoutIcon } from '@/components/icons';

export default function LogoutButton({ beforeLogout, className = 'btn-ghost btn-sm' }) {
  const [loading, setLoading] = useState(false);
  async function logout() {
    setLoading(true);
    try {
      if (beforeLogout) await beforeLogout();
      await getSupabaseBrowser().auth.signOut();
    } finally {
      window.location.href = '/admin/login';
    }
  }
  return (
    <button type="button" onClick={logout} disabled={loading} className={className}>
      <LogoutIcon /> {loading ? 'Keluar…' : 'Keluar'}
    </button>
  );
}
