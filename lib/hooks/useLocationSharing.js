'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { friendlyError, updateVendorState } from '@/lib/vendorApi';
import { haversine } from '@/lib/geo';

const STORAGE_KEY = 'bah_sharing_active';
const MIN_INTERVAL_MS = 3000; // jeda minimum antar pengiriman
const MIN_DISTANCE_M = 5; // kirim bila bergerak >= 5 meter
const MAX_INTERVAL_MS = 10000; // kirim paling lambat tiap 10 detik walau diam
const HEARTBEAT_MS = 15000; // heartbeat bila GPS tidak memberi data baru
const MAX_ACCEPTED_ACCURACY_M = 500; // abaikan titik yang terlalu tidak akurat

function geoErrorMessage(err) {
  if (!err) return '';
  if (err.code === 1) {
    return 'Izin lokasi ditolak. Buka pengaturan browser > Izin situs > Lokasi, pilih "Izinkan" untuk website ini, lalu tekan tombol mulai lagi.';
  }
  if (err.code === 2) {
    return 'GPS tidak dapat menentukan posisi. Pastikan Lokasi/GPS HP aktif (mode akurasi tinggi) dan coba di tempat terbuka.';
  }
  if (err.code === 3) return 'Menunggu sinyal GPS… (belum ada respons dari GPS HP)';
  return err.message || 'Gagal membaca GPS.';
}

/**
 * Hook inti Live Location untuk HP penjual.
 * - navigator.geolocation.watchPosition (akurasi tinggi)
 * - kirim ke Supabase dengan throttling (gerak >= 5 m / tiap 10 dtk) + heartbeat 15 dtk
 * - Screen Wake Lock supaya layar tidak mati
 * - lanjut otomatis bila halaman dimuat ulang
 */
export function useLocationSharing({ onUpdated } = {}) {
  const [sharing, setSharing] = useState(false);
  const [phase, setPhase] = useState('idle'); // idle | waiting | active | error
  const [gps, setGps] = useState(null);
  const [lastSentAt, setLastSentAt] = useState(null);
  const [sendCount, setSendCount] = useState(0);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockSupported, setWakeLockSupported] = useState(true);
  const [resumeAvailable, setResumeAvailable] = useState(false);

  const watchIdRef = useRef(null);
  const heartbeatRef = useRef(null);
  const lastSentRef = useRef(null);
  const latestRef = useRef(null);
  const sendingRef = useRef(false);
  const wakeLockRef = useRef(null);
  const sharingRef = useRef(false);
  const onUpdatedRef = useRef(onUpdated);
  onUpdatedRef.current = onUpdated;

  const send = useCallback(async (coords) => {
    if (sendingRef.current || !sharingRef.current) return;
    sendingRef.current = true;
    try {
      const row = await updateVendorState(getSupabaseBrowser(), {
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        heading: coords.heading,
        speed: coords.speed,
        location_updated_at: new Date().toISOString(),
        is_sharing: true,
      });
      lastSentRef.current = { lat: coords.latitude, lng: coords.longitude, time: Date.now() };
      setLastSentAt(Date.now());
      setSendCount((c) => c + 1);
      setSendError('');
      onUpdatedRef.current?.(row);
    } catch (e) {
      setSendError(friendlyError(e));
    } finally {
      sendingRef.current = false;
    }
  }, []);

  const handlePosition = useCallback(
    (pos) => {
      const c = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy * 10) / 10 : null,
        heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
        speed: Number.isFinite(pos.coords.speed) ? pos.coords.speed : null,
      };
      latestRef.current = { coords: c, time: Date.now() };
      setGps({ ...c, timestamp: pos.timestamp || Date.now() });
      setPhase('active');
      setError('');

      const last = lastSentRef.current;
      if (!last) {
        send(c);
        return;
      }
      if (c.accuracy != null && c.accuracy > MAX_ACCEPTED_ACCURACY_M) return;
      const dt = Date.now() - last.time;
      const moved = haversine(last.lat, last.lng, c.latitude, c.longitude);
      if (dt >= MIN_INTERVAL_MS && (moved >= MIN_DISTANCE_M || dt >= MAX_INTERVAL_MS)) send(c);
    },
    [send]
  );

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release();
    } catch {
      /* abaikan */
    }
    wakeLockRef.current = null;
    setWakeLockActive(false);
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
      setWakeLockSupported(false);
      return;
    }
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      setWakeLockActive(true);
      lock.addEventListener('release', () => setWakeLockActive(false));
    } catch {
      setWakeLockActive(false);
    }
  }, []);

  const clearWatchers = useCallback(() => {
    if (watchIdRef.current != null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const stop = useCallback(async () => {
    sharingRef.current = false;
    clearWatchers();
    await releaseWakeLock();
    setSharing(false);
    setPhase('idle');
    setResumeAvailable(false);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* abaikan */
    }
    try {
      const row = await updateVendorState(getSupabaseBrowser(), { is_sharing: false });
      onUpdatedRef.current?.(row);
      setSendError('');
    } catch (e) {
      setSendError(friendlyError(e));
    }
  }, [clearWatchers, releaseWakeLock]);

  const handleError = useCallback(
    (err) => {
      setError(geoErrorMessage(err));
      if (err.code === 1) {
        setPhase('error');
        stop();
      } else if (!latestRef.current) {
        setPhase('waiting');
      }
    },
    [stop]
  );

  const start = useCallback(
    async (extraPatch = {}) => {
      setError('');
      setSendError('');
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setError('Browser ini tidak mendukung GPS. Gunakan Google Chrome (Android) atau Safari (iPhone).');
        return false;
      }
      if (!window.isSecureContext) {
        setError('Fitur lokasi hanya berjalan lewat HTTPS. Buka website melalui link https://….vercel.app');
        return false;
      }
      if (sharingRef.current) return true;

      sharingRef.current = true;
      lastSentRef.current = null;
      latestRef.current = null;
      setSendCount(0);
      setSharing(true);
      setPhase('waiting');
      setResumeAvailable(false);
      try {
        localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        /* abaikan */
      }

      watchIdRef.current = navigator.geolocation.watchPosition(handlePosition, handleError, {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 30000,
      });

      heartbeatRef.current = setInterval(() => {
        const last = lastSentRef.current;
        if (latestRef.current && (!last || Date.now() - last.time >= HEARTBEAT_MS - 500)) {
          send(latestRef.current.coords);
        }
      }, 5000);

      requestWakeLock();

      try {
        const row = await updateVendorState(getSupabaseBrowser(), {
          is_sharing: true,
          sharing_started_at: new Date().toISOString(),
          ...extraPatch,
        });
        onUpdatedRef.current?.(row);
      } catch (e) {
        setSendError(friendlyError(e));
      }
      return true;
    },
    [handlePosition, handleError, requestWakeLock, send]
  );

  // Saat halaman kembali aktif: nyalakan lagi wake lock & kirim posisi terbaru segera.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || !sharingRef.current) return;
      requestWakeLock();
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          lastSentRef.current = null; // paksa kirim
          handlePosition(pos);
        },
        () => {},
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
      );
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [handlePosition, requestWakeLock]);

  // Lanjutkan otomatis setelah reload bila sebelumnya sedang berbagi lokasi.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let wasSharing = false;
      try {
        wasSharing = localStorage.getItem(STORAGE_KEY) === '1';
      } catch {
        /* abaikan */
      }
      if (!wasSharing) return;
      let granted = false;
      try {
        const p = await navigator.permissions?.query({ name: 'geolocation' });
        granted = p?.state === 'granted';
      } catch {
        /* Safari lama tidak mendukung permissions API */
      }
      if (cancelled) return;
      if (granted) start();
      else setResumeAvailable(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bersihkan watcher saat komponen dilepas (status is_sharing di DB tetap,
  // pelanggan akan melihat "sinyal terputus" bila tidak ada update > 60 dtk).
  useEffect(
    () => () => {
      clearWatchers();
      wakeLockRef.current?.release?.().catch(() => {});
    },
    [clearWatchers]
  );

  return {
    sharing,
    phase,
    gps,
    lastSentAt,
    sendCount,
    error,
    sendError,
    wakeLockActive,
    wakeLockSupported,
    resumeAvailable,
    start,
    stop,
  };
}
