'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import LiveMap from '@/components/LiveMap';
import RouteTimeline from '@/components/RouteTimeline';
import { LiveBadge, StatusBadge } from '@/components/Badges';
import { useVendorData } from '@/lib/hooks/useVendorData';
import { useNow } from '@/lib/hooks/useNow';
import { BUSINESS, SALES_STATUS, SALES_STATUS_ORDER, waLink } from '@/lib/constants';
import { computeLiveStatus, directionsLink, findNearestStop, formatDistance, hasCoords, haversine, timeAgo } from '@/lib/geo';
import { ClockIcon, CrosshairIcon, MapPinIcon, NavigationIcon, RouteIcon, SignalIcon, UserLocIcon, WhatsAppIcon } from '@/components/icons';

function SectionHeading({ eyebrow, title, desc }) {
  return (
    <div className="mb-8 max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h2>
      {desc && <p className="mt-3 text-ink/65">{desc}</p>}
    </div>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-[1100] border-b border-cream-300/60 bg-cream-100/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <a href="#" className="flex items-center gap-2.5">
          <Image src="/logo.svg" alt="Logo Bakso Ayam Hijrah" width={38} height={38} priority />
          <span className="leading-tight">
            <span className="block text-[15px] font-extrabold">Bakso Ayam Hijrah</span>
            <span className="block text-[11px] font-medium text-ink/55">Bakso keliling · Kota Medan</span>
          </span>
        </a>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-ink/70 md:flex">
          <a href="#lokasi" className="hover:text-brand-600">Live Location</a>
          <a href="#status" className="hover:text-brand-600">Status</a>
          <a href="#rute" className="hover:text-brand-600">Rute</a>
          <a href="#kontak" className="hover:text-brand-600">Kontak</a>
        </nav>
        <a href={waLink()} target="_blank" rel="noopener noreferrer" className="btn-wa btn-sm">
          <WhatsAppIcon className="h-4 w-4" /> <span className="hidden sm:inline">Pesan via</span> WhatsApp
        </a>
      </div>
    </header>
  );
}

export default function HomeClient() {
  const { state, stops, loading, error, realtime } = useVendorData();
  const now = useNow(1000);
  const mapRef = useRef(null);
  const watchRef = useRef(null);
  const centeredOnUser = useRef(false);
  const [follow, setFollow] = useState(true);
  const [userPos, setUserPos] = useState(null);
  const [userGeo, setUserGeo] = useState({ status: 'idle', message: '' });

  useEffect(
    () => () => {
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current);
    },
    []
  );

  const live = computeLiveStatus(state, now);
  const salesKey = state?.sales_status && SALES_STATUS[state.sales_status] ? state.sales_status : 'libur';
  const sales = SALES_STATUS[salesKey];
  const vendor = hasCoords(state) ? { lat: state.latitude, lng: state.longitude, accuracy: state.accuracy } : null;
  const currentStop = stops.find((s) => s.id === state?.current_stop_id) || null;
  const nearest = useMemo(
    () => (vendor && (live === 'live' || live === 'stale') ? findNearestStop(stops, vendor.lat, vendor.lng, 300) : null),
    [stops, vendor?.lat, vendor?.lng, live] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const distance = userPos && vendor ? haversine(userPos.lat, userPos.lng, vendor.lat, vendor.lng) : null;
  const notConfigured = error === 'NOT_CONFIGURED';
  const positionLabel = currentStop?.name || nearest?.stop?.name || null;

  function locateMe() {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setUserGeo({ status: 'error', message: 'Browser Anda tidak mendukung GPS.' });
      return;
    }
    if (watchRef.current != null && userPos) {
      setFollow(false);
      mapRef.current?.fitAll();
      return;
    }
    setUserGeo({ status: 'loading', message: 'Mencari lokasi Anda…' });
    centeredOnUser.current = false;
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        setUserGeo({ status: 'ok', message: '' });
        if (!centeredOnUser.current) {
          centeredOnUser.current = true;
          setFollow(false);
          setTimeout(() => mapRef.current?.fitAll(), 300);
        }
      },
      (err) => {
        setUserGeo({
          status: 'error',
          message:
            err.code === 1
              ? 'Izin lokasi ditolak. Izinkan akses lokasi untuk website ini di pengaturan browser.'
              : 'Lokasi Anda belum ditemukan. Pastikan GPS HP aktif.',
        });
        if (err.code === 1 && watchRef.current != null) {
          navigator.geolocation.clearWatch(watchRef.current);
          watchRef.current = null;
        }
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }

  function toggleFollow() {
    const next = !follow;
    setFollow(next);
    if (next) mapRef.current?.focusVendor();
  }

  const liveMessage = {
    live: `Lokasi diperbarui otomatis dari GPS HP penjual · ${timeAgo(state?.location_updated_at, now)}`,
    stale: `Sinyal terakhir ${timeAgo(state?.location_updated_at, now)}. HP penjual mungkin sedang kehilangan sinyal — posisi bisa sedikit tertinggal.`,
    off: `Penjual sedang tidak membagikan lokasi. Titik abu-abu adalah lokasi terakhir (${timeAgo(state?.location_updated_at, now)}).`,
    none: 'Belum ada data lokasi. Posisi akan muncul otomatis begitu penjual mengaktifkan Live Location.',
  }[live];

  return (
    <>
      <SiteHeader />

      {notConfigured && (
        <div className="bg-red-600 px-4 py-2 text-center text-sm font-medium text-white">
          Website belum terhubung ke database. Isi environment variable Supabase (lihat README).
        </div>
      )}
      {!notConfigured && error && !loading && (
        <div className="bg-amber-500 px-4 py-2 text-center text-sm font-medium text-white">
          Gagal memuat data terbaru ({error}). Mencoba lagi otomatis…
        </div>
      )}

      <main>
        {/* ================= HERO ================= */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-200/50 blur-3xl" />
          <div className="pointer-events-none absolute -left-24 top-48 h-72 w-72 rounded-full bg-brand-100/70 blur-3xl" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 md:grid-cols-2 md:pb-20 md:pt-16">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                {loading ? (
                  <span className="h-7 w-40 animate-pulse rounded-full bg-cream-300" />
                ) : (
                  <StatusBadge status={salesKey} size="lg" />
                )}
              </div>
              <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
                Bakso Ayam <span className="text-brand-500">Hijrah</span>
              </h1>
              <p className="mt-4 max-w-md text-lg text-ink/70">
                Bakso ayam keliling di Kota Medan. Pantau posisi abang bakso secara langsung lewat peta —
                <span className="font-semibold text-ink"> nggak perlu nanya, nggak perlu nunggu.</span>
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#lokasi" className="btn-primary px-6 py-3.5 text-base">
                  <MapPinIcon /> Lihat Posisi Penjual
                </a>
                <a href={waLink()} target="_blank" rel="noopener noreferrer" className="btn-outline px-6 py-3.5 text-base">
                  <WhatsAppIcon className="h-5 w-5 text-[#25D366]" /> Chat Penjual
                </a>
              </div>
              <dl className="mt-9 grid max-w-md grid-cols-3 gap-3">
                {[
                  ['GPS', 'Real-time'],
                  [stops.length ? `${stops.length} titik` : '—', 'Rute harian'],
                  ['Medan', 'Area jualan'],
                ].map(([v, k]) => (
                  <div key={k} className="rounded-2xl bg-white/70 px-3 py-3 ring-1 ring-cream-300/70">
                    <dt className="text-[11px] font-medium text-ink/55">{k}</dt>
                    <dd className="text-base font-extrabold text-brand-700">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Kartu ringkasan live */}
            <div className="card overflow-hidden">
              <div className={`bg-gradient-to-r ${sales.band} px-6 py-5 text-white`}>
                <p className="text-xs font-semibold uppercase tracking-widest text-white/80">Status hari ini</p>
                <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold">
                  <span>{sales.emoji}</span> {loading ? 'Memuat…' : sales.label}
                </p>
                <p className="mt-1 text-sm text-white/90">{sales.desc}</p>
              </div>
              <div className="divide-y divide-cream-200">
                <div className="flex items-center justify-between gap-4 px-6 py-4">
                  <span className="flex items-center gap-2 text-sm text-ink/60">
                    <SignalIcon className="h-4 w-4" /> Live Location
                  </span>
                  <LiveBadge live={live} />
                </div>
                <div className="flex items-center justify-between gap-4 px-6 py-4">
                  <span className="flex items-center gap-2 text-sm text-ink/60">
                    <ClockIcon className="h-4 w-4" /> Pembaruan terakhir
                  </span>
                  <span className="text-sm font-semibold">{timeAgo(state?.location_updated_at, now)}</span>
                </div>
                <div className="flex items-center justify-between gap-4 px-6 py-4">
                  <span className="flex items-center gap-2 text-sm text-ink/60">
                    <RouteIcon className="h-4 w-4" /> Posisi di rute
                  </span>
                  <span className="text-right text-sm font-semibold">{positionLabel || '—'}</span>
                </div>
                {distance != null && (
                  <div className="flex items-center justify-between gap-4 px-6 py-4">
                    <span className="flex items-center gap-2 text-sm text-ink/60">
                      <UserLocIcon className="h-4 w-4" /> Jarak dari Anda
                    </span>
                    <span className="text-sm font-extrabold text-brand-700">{formatDistance(distance)}</span>
                  </div>
                )}
                {state?.status_note && (
                  <div className="bg-cream-100 px-6 py-4 text-sm">
                    <span className="font-semibold text-brand-700">Pesan penjual: </span>
                    {state.status_note}
                  </div>
                )}
                <div className="px-6 py-4">
                  <a href="#lokasi" className="btn-primary w-full">
                    <MapPinIcon className="h-4 w-4" /> Buka Peta Live
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= LIVE LOCATION ================= */}
        <section id="lokasi" className="mx-auto max-w-6xl px-4 py-14">
          <SectionHeading
            eyebrow="Live Location"
            title="Posisi Penjual Saat Ini"
            desc="Peta bergerak otomatis setiap kali HP penjual mengirim lokasi GPS terbaru. Tidak perlu memuat ulang halaman."
          />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card relative overflow-hidden lg:col-span-2">
              <LiveMap
                ref={mapRef}
                className="h-[440px] md:h-[540px]"
                vendor={vendor}
                liveStatus={live}
                stops={stops}
                currentStopId={state?.current_stop_id}
                userPos={userPos}
                follow={follow}
              />
              <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex items-start justify-end gap-2 pl-12">
                <LiveBadge live={live} className="pointer-events-auto shadow-md" />
              </div>
              <div className="absolute inset-x-3 bottom-3 z-10 flex flex-wrap justify-center gap-2">
                <button type="button" className="map-btn" onClick={() => mapRef.current?.focusVendor()} disabled={!vendor}>
                  <CrosshairIcon className="h-4 w-4 text-brand-600" /> Pusatkan penjual
                </button>
                <button type="button" className="map-btn" onClick={locateMe}>
                  <UserLocIcon className="h-4 w-4 text-blue-600" />
                  {userGeo.status === 'loading' ? 'Mencari…' : 'Lokasi saya'}
                </button>
                <button
                  type="button"
                  className={`map-btn ${follow ? '!bg-brand-500 !text-white' : ''}`}
                  onClick={toggleFollow}
                  aria-pressed={follow}
                >
                  <NavigationIcon className="h-4 w-4" /> {follow ? 'Mengikuti' : 'Ikuti penjual'}
                </button>
                <button type="button" className="map-btn" onClick={() => mapRef.current?.fitRoute()}>
                  <RouteIcon className="h-4 w-4 text-brand-600" /> Lihat rute
                </button>
              </div>
            </div>

            <aside className="space-y-4">
              <div className="card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">Info Lokasi</h3>
                  <LiveBadge live={live} />
                </div>
                <p
                  className={`mt-3 rounded-2xl px-4 py-3 text-sm ${
                    live === 'live'
                      ? 'bg-emerald-50 text-emerald-800'
                      : live === 'stale'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-cream-200/70 text-ink/70'
                  }`}
                >
                  {loading ? 'Memuat data lokasi…' : liveMessage}
                </p>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/55">Status jualan</dt>
                    <dd className="font-semibold">{sales.short}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/55">Posisi di rute</dt>
                    <dd className="text-right font-semibold">{positionLabel || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/55">Akurasi GPS</dt>
                    <dd className="font-semibold">{state?.accuracy ? `± ${Math.round(state.accuracy)} m` : '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/55">Jarak dari Anda</dt>
                    <dd className="font-semibold text-brand-700">
                      {distance != null ? formatDistance(distance) : (
                        <button type="button" onClick={locateMe} className="font-semibold text-brand-700 underline">
                          Hitung
                        </button>
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink/55">Koneksi real-time</dt>
                    <dd className={`font-semibold ${realtime === 'connected' ? 'text-emerald-600' : 'text-amber-600'}`}>
                      {realtime === 'connected' ? 'Tersambung' : 'Menyambungkan…'}
                    </dd>
                  </div>
                </dl>
                {userGeo.status === 'error' && (
                  <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{userGeo.message}</p>
                )}
              </div>

              <div className="card space-y-3 p-5">
                <a
                  href={vendor ? directionsLink(vendor.lat, vendor.lng) : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!vendor}
                  className={`btn-primary w-full ${!vendor ? 'pointer-events-none opacity-50' : ''}`}
                >
                  <NavigationIcon className="h-4 w-4" /> Petunjuk Arah ke Penjual
                </a>
                <a
                  href={waLink(
                    positionLabel
                      ? `Halo Bakso Ayam Hijrah, saya lihat abang di sekitar ${positionLabel}. Saya mau pesan bakso, bisa mampir?`
                      : undefined
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-wa w-full"
                >
                  <WhatsAppIcon className="h-4 w-4" /> Minta Abang Mampir
                </a>
              </div>

              <div className="card p-5 text-xs text-ink/60">
                <p className="mb-2 font-bold text-ink">Keterangan peta</p>
                <ul className="space-y-2">
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-white bg-brand-500 shadow" /> Posisi penjual (live)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-white bg-gray-400 shadow" /> Lokasi terakhir (tidak live)
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-brand-500 bg-white text-[8px] font-bold text-brand-700">1</span>
                    Titik rute penjualan
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-white bg-blue-600 shadow" /> Lokasi Anda
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </section>

        {/* ================= STATUS ================= */}
        <section id="status" className="bg-white/60 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHeading
              eyebrow="Status Penjualan"
              title="Lagi jualan, habis, atau libur?"
              desc="Status diperbarui langsung oleh penjual dari HP-nya."
            />
            <div className="grid gap-4 md:grid-cols-3">
              {SALES_STATUS_ORDER.map((key) => {
                const s = SALES_STATUS[key];
                const active = !loading && key === salesKey;
                return (
                  <div
                    key={key}
                    className={`card relative p-6 transition ${active ? `ring-2 ${s.ring} scale-[1.01]` : 'opacity-60'}`}
                  >
                    {active && (
                      <span className="absolute right-4 top-4 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                        Saat ini
                      </span>
                    )}
                    <div className="text-4xl">{s.emoji}</div>
                    <h3 className="mt-3 text-lg font-extrabold">{s.label}</h3>
                    <p className="mt-1 text-sm text-ink/60">{s.desc}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink/60">
              <span>
                Status diubah: <b className="text-ink">{timeAgo(state?.status_updated_at, now)}</b>
              </span>
              {state?.status_note && (
                <span>
                  Pesan penjual: <b className="text-ink">{state.status_note}</b>
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ================= RUTE ================= */}
        <section id="rute" className="mx-auto max-w-6xl px-4 py-14">
          <div className="grid gap-10 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <SectionHeading
                eyebrow="Rute Penjualan"
                title="Rute keliling harian"
                desc="Abang bakso berkeliling mengikuti urutan rute ini setiap hari. Tunggu di titik terdekat dari tempat Anda!"
              />
              <div className="card space-y-3 p-5 text-sm">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full bg-brand-500" />
                  <p>
                    <b>Sedang di sini</b> — titik yang sedang disinggahi penjual saat ini.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full bg-emerald-500" />
                  <p>
                    <b>Penjual di dekat sini</b> — GPS penjual berada dalam radius ±300 m dari titik tersebut.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 h-3 w-3 shrink-0 rounded-full bg-brand-200" />
                  <p>
                    <b>Sudah dilewati</b> — titik sebelum posisi penjual saat ini.
                  </p>
                </div>
              </div>
            </div>
            <div className="lg:col-span-3">
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-16 animate-pulse rounded-2xl bg-cream-200" />
                  ))}
                </div>
              ) : (
                <RouteTimeline
                  stops={stops}
                  currentStopId={state?.current_stop_id}
                  nearestStopId={nearest?.stop?.id}
                  active={salesKey === 'berjualan'}
                />
              )}
            </div>
          </div>
        </section>

        {/* ================= CARA PAKAI ================= */}
        <section className="bg-white/60 py-14">
          <div className="mx-auto max-w-6xl px-4">
            <SectionHeading eyebrow="Cara Pakai" title="Pesan bakso jadi lebih gampang" />
            <div className="grid gap-4 md:grid-cols-3">
              {[
                ['1', 'Cek status', 'Lihat apakah abang sedang berjualan, dagangan sudah habis, atau sedang libur.'],
                ['2', 'Pantau di peta', 'Titik oranye bergerak mengikuti posisi GPS abang secara langsung.'],
                ['3', 'Hubungi via WhatsApp', 'Minta abang mampir ke tempat Anda atau tanya kapan lewat.'],
              ].map(([n, t, d]) => (
                <div key={n} className="card p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-500 text-lg font-extrabold text-white shadow-glow">
                    {n}
                  </span>
                  <h3 className="mt-4 text-lg font-extrabold">{t}</h3>
                  <p className="mt-1 text-sm text-ink/60">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ================= KONTAK ================= */}
        <section id="kontak" className="mx-auto max-w-6xl px-4 py-14">
          <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-500 via-brand-500 to-brand-700 px-6 py-12 text-white shadow-glow md:px-12">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-20 right-24 h-48 w-48 rounded-full bg-white/10" />
            <div className="relative grid items-center gap-8 md:grid-cols-3">
              <div className="md:col-span-2">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">Hubungi Penjual</p>
                <h2 className="mt-2 text-3xl font-extrabold md:text-4xl">Mau pesan atau minta abang mampir?</h2>
                <p className="mt-3 max-w-xl text-white/85">
                  Chat langsung ke WhatsApp penjual di <b>{BUSINESS.whatsappDisplay}</b>. Pesan untuk acara atau dalam jumlah
                  banyak juga bisa.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <a
                  href={waLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn bg-white px-6 py-4 text-base text-brand-700 hover:bg-cream-100"
                >
                  <WhatsAppIcon className="h-5 w-5 text-[#25D366]" /> Chat WhatsApp
                </a>
                <a href={`tel:+${BUSINESS.whatsapp}`} className="btn border border-white/40 px-6 py-3 text-white hover:bg-white/10">
                  Telepon {BUSINESS.whatsappDisplay}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-cream-300/70 bg-cream-200/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-ink/60 md:flex-row">
          <div className="flex items-center gap-2">
            <Image src="/logo.svg" alt="" width={28} height={28} />
            <span>
              © {new Date().getFullYear()} <b className="text-ink">Bakso Ayam Hijrah</b> · Kota Medan
            </span>
          </div>
          <div className="flex items-center gap-5">
            <span className="text-xs">Peta © OpenStreetMap</span>
            <Link href="/admin" className="font-semibold text-brand-700 hover:underline">
              Masuk Penjual
            </Link>
          </div>
        </div>
      </footer>

      {/* Tombol WhatsApp mengambang */}
      <a
        href={waLink()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat WhatsApp penjual"
        className="fixed bottom-5 right-5 z-[1100] flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_10px_30px_-6px_rgba(37,211,102,.7)] transition hover:scale-105 active:scale-95"
      >
        <WhatsAppIcon className="h-7 w-7" />
      </a>
    </>
  );
}
