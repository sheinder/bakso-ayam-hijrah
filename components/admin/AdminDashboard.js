'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import LiveMap from '@/components/LiveMap';
import { LiveBadge } from '@/components/Badges';
import LogoutButton from '@/components/admin/LogoutButton';
import RouteManager from '@/components/admin/RouteManager';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { useVendorData } from '@/lib/hooks/useVendorData';
import { useLocationSharing } from '@/lib/hooks/useLocationSharing';
import { useNow } from '@/lib/hooks/useNow';
import { friendlyError, updateStop, updateVendorState } from '@/lib/vendorApi';
import { SALES_STATUS, SALES_STATUS_ORDER } from '@/lib/constants';
import { computeLiveStatus, formatClock, hasCoords, timeAgo } from '@/lib/geo';
import { CrosshairIcon, ExternalIcon, RouteIcon } from '@/components/icons';

function Stat({ label, value, tone = '' }) {
  return (
    <div className="rounded-2xl bg-cream-100 px-3 py-2.5">
      <p className="text-[11px] font-medium text-ink/55">{label}</p>
      <p className={`mt-0.5 text-sm font-bold ${tone}`}>{value}</p>
    </div>
  );
}

const PHASE_LABEL = {
  idle: 'Tidak aktif',
  waiting: 'Menunggu sinyal GPS…',
  active: 'GPS aktif',
  error: 'Error',
};

export default function AdminDashboard({ email }) {
  const supabase = useMemo(() => getSupabaseBrowser(), []);
  const { state, stops, setStops, loading, realtime, applyState, fetchStops } = useVendorData();
  const sharing = useLocationSharing({ onUpdated: applyState });
  const now = useNow(1000);
  const mapRef = useRef(null);

  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [noteDirty, setNoteDirty] = useState(false);
  const [pickingId, setPickingId] = useState(null);

  const notify = useCallback((message, type = 'success') => setToast({ message, type, id: Date.now() }), []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (state && !noteDirty) setNote(state.status_note || '');
  }, [state, noteDirty]);

  const live = computeLiveStatus(state, now);
  const salesKey = state?.sales_status || 'libur';
  const pickingStop = stops.find((s) => s.id === pickingId);
  const vendor = hasCoords(state) ? { lat: state.latitude, lng: state.longitude, accuracy: state.accuracy } : null;

  async function changeStatus(next) {
    if (next === salesKey || busy) return;
    setBusy(`status-${next}`);
    try {
      const row = await updateVendorState(supabase, { sales_status: next, status_updated_at: new Date().toISOString() });
      applyState(row);
      notify(`Status diubah menjadi "${SALES_STATUS[next].label}"`);
      if (next === 'libur' && sharing.sharing) {
        await sharing.stop();
        notify('Status libur — berbagi lokasi otomatis dihentikan.');
      }
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      setBusy('');
    }
  }

  async function saveNote(value = note) {
    setBusy('note');
    try {
      const row = await updateVendorState(supabase, { status_note: value.trim() ? value.trim().slice(0, 200) : null });
      applyState(row);
      setNoteDirty(false);
      notify(value.trim() ? 'Pesan untuk pelanggan disimpan' : 'Pesan dihapus');
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      setBusy('');
    }
  }

  async function setCurrentStop(id) {
    setBusy(`current-${id ?? 'none'}`);
    try {
      const row = await updateVendorState(supabase, { current_stop_id: id });
      applyState(row);
      const s = stops.find((x) => x.id === id);
      notify(s ? `Posisi rute: ${s.name}` : 'Penanda posisi rute dihapus');
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      setBusy('');
    }
  }

  async function toggleSharing() {
    if (sharing.sharing) {
      setBusy('sharing');
      await sharing.stop();
      setBusy('');
      notify('Berbagi lokasi dihentikan');
      return;
    }
    setBusy('sharing');
    const extra = salesKey !== 'berjualan' && salesKey !== 'habis'
      ? { sales_status: 'berjualan', status_updated_at: new Date().toISOString() }
      : {};
    const ok = await sharing.start(extra);
    setBusy('');
    if (ok) notify(extra.sales_status ? 'Live location aktif & status diubah ke "Sedang Berjualan"' : 'Live location aktif');
  }

  async function handleMapClick(lat, lng) {
    if (!pickingId) return;
    const id = pickingId;
    setPickingId(null);
    try {
      await updateStop(supabase, id, { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)) });
      await fetchStops();
      notify('Titik rute disimpan di peta');
    } catch (e) {
      notify(friendlyError(e), 'error');
    }
  }

  function startPicking(id) {
    setPickingId(id);
    document.getElementById('admin-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const gpsTone =
    sharing.phase === 'active' ? 'text-emerald-600' : sharing.phase === 'error' ? 'text-red-600' : sharing.phase === 'waiting' ? 'text-amber-600' : '';

  return (
    <>
      <header className="sticky top-0 z-[1100] border-b border-cream-300/60 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Image src="/logo.svg" alt="" width={36} height={36} />
            <div className="min-w-0 leading-tight">
              <p className="text-[15px] font-extrabold">Panel Penjual</p>
              <p className="truncate text-[11px] text-ink/55">{email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a href="/" target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm hidden sm:inline-flex">
              Lihat website <ExternalIcon className="h-3.5 w-3.5" />
            </a>
            <LogoutButton beforeLogout={sharing.sharing ? sharing.stop : undefined} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {/* ========== KOLOM KIRI: KONTROL ========== */}
          <div className="space-y-6">
            {/* LIVE LOCATION */}
            <section className="card p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="eyebrow">Live Location</p>
                  <h2 className="mt-1 text-xl font-extrabold">Bagikan lokasi GPS</h2>
                </div>
                <LiveBadge live={live} />
              </div>

              {sharing.resumeAvailable && !sharing.sharing && (
                <div className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">
                  Berbagi lokasi sebelumnya terputus karena halaman dimuat ulang.
                  <button type="button" onClick={toggleSharing} className="btn-primary btn-sm mt-2 w-full">
                    Lanjutkan berbagi lokasi
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={toggleSharing}
                disabled={busy === 'sharing' || loading}
                className={`mt-4 flex w-full items-center justify-center gap-3 rounded-2xl px-5 py-5 text-lg font-extrabold text-white transition active:scale-[.98] disabled:opacity-60 ${
                  sharing.sharing ? 'bg-red-500 hover:bg-red-600' : 'bg-brand-500 shadow-glow hover:bg-brand-600'
                }`}
              >
                <span className="relative flex h-3.5 w-3.5">
                  {sharing.sharing && <span className="live-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />}
                  <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-white" />
                </span>
                {busy === 'sharing' ? 'Memproses…' : sharing.sharing ? 'Hentikan Berbagi Lokasi' : 'Mulai Bagikan Lokasi'}
              </button>

              {sharing.error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{sharing.error}</p>}
              {sharing.sendError && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{sharing.sendError}</p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat label="Sinyal GPS HP ini" value={PHASE_LABEL[sharing.phase]} tone={gpsTone} />
                <Stat
                  label="Akurasi"
                  value={sharing.gps?.accuracy != null ? `± ${Math.round(sharing.gps.accuracy)} m` : '—'}
                  tone={sharing.gps?.accuracy > 100 ? 'text-amber-600' : ''}
                />
                <Stat label="Terakhir terkirim" value={sharing.lastSentAt ? timeAgo(sharing.lastSentAt, now) : '—'} />
                <Stat label="Jumlah terkirim" value={sharing.sharing ? `${sharing.sendCount}×` : '—'} />
                <Stat
                  label="Layar tetap menyala"
                  value={!sharing.sharing ? '—' : sharing.wakeLockActive ? 'Ya' : sharing.wakeLockSupported ? 'Tidak' : 'Tidak didukung'}
                  tone={sharing.sharing && !sharing.wakeLockActive ? 'text-amber-600' : ''}
                />
                <Stat label="Data di server" value={state?.location_updated_at ? formatClock(state.location_updated_at) : '—'} />
              </div>

              {sharing.gps && (
                <p className="mt-3 text-xs text-ink/50">
                  Koordinat: {sharing.gps.latitude.toFixed(6)}, {sharing.gps.longitude.toFixed(6)}
                  {sharing.gps.speed != null && ` · ${(sharing.gps.speed * 3.6).toFixed(1)} km/jam`}
                </p>
              )}

              <div className="mt-4 rounded-2xl bg-cream-100 p-4 text-xs leading-relaxed text-ink/70">
                <p className="mb-1 font-bold text-ink">Agar lokasi terus terkirim:</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>Biarkan halaman ini <b>tetap terbuka di layar</b>. Jangan pindah aplikasi atau mengunci layar.</li>
                  <li>Aktifkan GPS/Lokasi HP dengan mode <b>akurasi tinggi</b> dan pastikan ada paket data.</li>
                  <li>Gunakan power bank — GPS + layar menyala cukup menguras baterai.</li>
                  <li>Selesai jualan, tekan <b>Hentikan Berbagi Lokasi</b>.</li>
                </ul>
              </div>
            </section>

            {/* STATUS PENJUALAN */}
            <section className="card p-5">
              <p className="eyebrow">Status Penjualan</p>
              <h2 className="mt-1 text-xl font-extrabold">Status hari ini</h2>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {SALES_STATUS_ORDER.map((key) => {
                  const s = SALES_STATUS[key];
                  const active = key === salesKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => changeStatus(key)}
                      disabled={!!busy || loading}
                      className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-2 py-4 text-center transition active:scale-[.97] disabled:opacity-60 ${
                        active ? 'border-brand-500 bg-brand-50' : 'border-cream-300 bg-white hover:border-brand-200'
                      }`}
                    >
                      <span className="text-2xl">{s.emoji}</span>
                      <span className={`text-sm font-bold ${active ? 'text-brand-700' : ''}`}>{s.short}</span>
                      {busy === `status-${key}` ? (
                        <span className="text-[10px] text-ink/50">menyimpan…</span>
                      ) : active ? (
                        <span className="text-[10px] font-semibold text-brand-600">aktif</span>
                      ) : (
                        <span className="text-[10px] text-transparent">.</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-ink/50">Diubah {timeAgo(state?.status_updated_at, now)}</p>

              <div className="mt-4">
                <label htmlFor="note" className="label">Pesan singkat untuk pelanggan (opsional)</label>
                <textarea
                  id="note"
                  rows={2}
                  maxLength={200}
                  className="input resize-none"
                  placeholder="Contoh: Hari ini mulai keliling jam 3 sore"
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setNoteDirty(true);
                  }}
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-ink/45">{note.length}/200</span>
                  <div className="flex gap-2">
                    {state?.status_note && (
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        disabled={busy === 'note'}
                        onClick={() => {
                          setNote('');
                          saveNote('');
                        }}
                      >
                        Hapus
                      </button>
                    )}
                    <button type="button" className="btn-primary btn-sm" disabled={!noteDirty || busy === 'note'} onClick={() => saveNote()}>
                      {busy === 'note' ? 'Menyimpan…' : 'Simpan pesan'}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* POSISI DI RUTE */}
            <section className="card p-5">
              <p className="eyebrow">Posisi di Rute</p>
              <h2 className="mt-1 text-xl font-extrabold">Sedang di mana?</h2>
              <p className="mt-1 text-xs text-ink/55">Ketuk titik yang sedang Anda singgahi. Pelanggan akan melihat penanda “Sedang di sini”.</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {stops.map((s, i) => {
                  const active = s.id === state?.current_stop_id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!!busy}
                      onClick={() => setCurrentStop(active ? null : s.id)}
                      className={`flex items-center gap-3 rounded-2xl border-2 px-3 py-3 text-left text-sm transition active:scale-[.98] disabled:opacity-60 ${
                        active ? 'border-brand-500 bg-brand-500 text-white' : 'border-cream-300 bg-white hover:border-brand-200'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                          active ? 'bg-white text-brand-600' : 'bg-brand-50 text-brand-700'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className="font-semibold leading-tight">{s.name}</span>
                    </button>
                  );
                })}
              </div>
              {state?.current_stop_id && (
                <button type="button" className="btn-ghost btn-sm mt-3" disabled={!!busy} onClick={() => setCurrentStop(null)}>
                  Hapus penanda posisi
                </button>
              )}
            </section>
          </div>

          {/* ========== KOLOM KANAN: PETA & RUTE ========== */}
          <div className="space-y-6">
            <section id="admin-map" className="card overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <div>
                  <p className="eyebrow">Pratinjau</p>
                  <h2 className="mt-1 text-xl font-extrabold">Tampilan peta pelanggan</h2>
                </div>
                <span className={`text-xs font-semibold ${realtime === 'connected' ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {realtime === 'connected' ? '● Realtime tersambung' : '● Menyambungkan…'}
                </span>
              </div>
              {pickingStop && (
                <div className="mx-5 mt-3 flex items-center justify-between gap-3 rounded-2xl bg-brand-500 px-4 py-3 text-sm text-white">
                  <span>
                    Ketuk peta untuk menentukan lokasi <b>{pickingStop.name}</b>
                  </span>
                  <button type="button" onClick={() => setPickingId(null)} className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                    Batal
                  </button>
                </div>
              )}
              <div className="relative mt-4">
                <LiveMap
                  ref={mapRef}
                  className="h-[380px]"
                  vendor={vendor}
                  liveStatus={live}
                  stops={stops}
                  currentStopId={state?.current_stop_id}
                  follow={sharing.sharing && !pickingId}
                  onMapClick={handleMapClick}
                  picking={!!pickingId}
                />
                <div className="absolute bottom-3 left-3 z-10 flex gap-2">
                  <button type="button" className="map-btn" onClick={() => mapRef.current?.focusVendor()}>
                    <CrosshairIcon className="h-4 w-4 text-brand-600" /> Posisi saya
                  </button>
                  <button type="button" className="map-btn" onClick={() => mapRef.current?.fitRoute()}>
                    <RouteIcon className="h-4 w-4 text-brand-600" /> Semua titik
                  </button>
                </div>
              </div>
            </section>

            <RouteManager
              supabase={supabase}
              stops={stops}
              setStops={setStops}
              fetchStops={fetchStops}
              pickingId={pickingId}
              onPick={startPicking}
              notify={notify}
            />
          </div>
        </div>
      </main>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[1200] flex justify-center px-4">
          <div
            key={toast.id}
            className={`pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${
              toast.type === 'error' ? 'bg-red-600' : 'bg-ink'
            }`}
            role="status"
          >
            {toast.message}
          </div>
        </div>
      )}
    </>
  );
}
