import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

// Endpoint publik (read-only) untuk cek data terkini: /api/state
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return NextResponse.json({ ok: false, error: 'Supabase belum dikonfigurasi' }, { status: 500 });
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const [stateRes, stopsRes] = await Promise.all([
    supabase.from('vendor_state').select('*').eq('id', 1).maybeSingle(),
    supabase.from('route_stops').select('*').order('position', { ascending: true }),
  ]);

  const error = stateRes.error || stopsRes.error;
  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, server_time: new Date().toISOString(), state: stateRes.data, route: stopsRes.data },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
