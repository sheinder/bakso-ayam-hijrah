'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseBrowser, isSupabaseConfigured } from '@/lib/supabase/client';

function mergeState(prev, next) {
  if (!next) return prev;
  if (!prev) return next;
  const a = Date.parse(prev.updated_at || 0);
  const b = Date.parse(next.updated_at || 0);
  return b >= a ? next : prev;
}

/**
 * Mengambil status penjual + rute, lalu berlangganan perubahan via Supabase Realtime.
 * Ada polling cadangan (20 detik) & refresh saat tab kembali aktif / online,
 * karena koneksi websocket di HP sering terputus saat layar mati.
 */
export function useVendorData() {
  const [state, setState] = useState(null);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [realtime, setRealtime] = useState('connecting');
  const mounted = useRef(true);

  const fetchStops = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    const { data, error } = await supabase
      .from('route_stops')
      .select('*')
      .order('position', { ascending: true })
      .order('id', { ascending: true });
    if (!error && mounted.current) setStops(data || []);
    return error;
  }, []);

  const fetchState = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    const { data, error } = await supabase.from('vendor_state').select('*').eq('id', 1).maybeSingle();
    if (!error && data && mounted.current) setState((prev) => mergeState(prev, data));
    return error;
  }, []);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setError('NOT_CONFIGURED');
      setLoading(false);
      return;
    }
    try {
      const [e1, e2] = await Promise.all([fetchState(), fetchStops()]);
      const err = e1 || e2;
      if (mounted.current) setError(err ? err.message : '');
    } catch (e) {
      if (mounted.current) setError(e?.message || 'Gagal memuat data');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [fetchState, fetchStops]);

  const applyState = useCallback((row) => setState((prev) => mergeState(prev, row)), []);

  useEffect(() => {
    mounted.current = true;
    if (!isSupabaseConfigured) {
      setError('NOT_CONFIGURED');
      setLoading(false);
      return undefined;
    }

    refresh();

    const supabase = getSupabaseBrowser();
    const channel = supabase
      .channel(`bah-live-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vendor_state' }, (payload) => {
        if (payload.new && payload.new.id) setState((prev) => mergeState(prev, payload.new));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'route_stops' }, () => {
        fetchStops();
      })
      .subscribe((status) => {
        if (!mounted.current) return;
        if (status === 'SUBSCRIBED') {
          setRealtime('connected');
          refresh(); // sinkronkan ulang setelah (re)connect
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtime('disconnected');
        }
      });

    const poll = setInterval(refresh, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', refresh);
    window.addEventListener('focus', refresh);

    return () => {
      mounted.current = false;
      supabase.removeChannel(channel);
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, fetchStops]);

  return { state, stops, setStops, loading, error, realtime, refresh, fetchStops, applyState };
}
