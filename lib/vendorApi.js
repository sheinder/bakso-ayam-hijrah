// Operasi tulis (hanya berhasil untuk akun admin karena Row Level Security).

function withTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

export async function updateVendorState(supabase, patch, { timeoutMs = 12000 } = {}) {
  const t = withTimeout(timeoutMs);
  try {
    const { data, error } = await supabase
      .from('vendor_state')
      .update(patch)
      .eq('id', 1)
      .select()
      .abortSignal(t.signal);
    if (error) throw error;
    // RLS menolak update secara "diam" (0 baris) -> tandai sebagai tidak berizin
    if (!data || data.length === 0) throw new Error('NO_PERMISSION');
    return data[0];
  } finally {
    t.done();
  }
}

export async function updateStop(supabase, id, patch) {
  const { data, error } = await supabase.from('route_stops').update(patch).eq('id', id).select();
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('NO_PERMISSION');
  return data[0];
}

export async function insertStop(supabase, row) {
  const { data, error } = await supabase.from('route_stops').insert(row).select();
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('NO_PERMISSION');
  return data[0];
}

export async function deleteStop(supabase, id) {
  const { data, error } = await supabase.from('route_stops').delete().eq('id', id).select();
  if (error) throw error;
  if (!data || data.length === 0) throw new Error('NO_PERMISSION');
}

export function friendlyError(e) {
  if (!e) return 'Terjadi kesalahan.';
  const msg = e.message || String(e);
  if (msg === 'NO_PERMISSION') return 'Akun ini tidak memiliki izin admin. Daftarkan akun di tabel admins (lihat README).';
  if (e.name === 'AbortError' || /abort/i.test(msg)) return 'Koneksi lambat, pengiriman gagal. Akan dicoba lagi otomatis.';
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Tidak ada koneksi internet. Akan dikirim ulang saat online.';
  if (/jwt|expired|refresh token/i.test(msg)) return 'Sesi login berakhir. Silakan keluar lalu masuk lagi.';
  return msg;
}
