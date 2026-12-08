'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { MEDAN_CENTER } from '@/lib/constants';
import { hasCoords } from '@/lib/geo';

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/**
 * Peta Leaflet + OpenStreetMap (gratis, tanpa API key).
 * Props:
 *  vendor      {lat, lng, accuracy} | null
 *  liveStatus  live | stale | off | none
 *  stops       daftar titik rute
 *  currentStopId
 *  userPos     {lat, lng, accuracy} | null
 *  follow      kamera mengikuti penjual
 *  onMapClick  (lat, lng) => void   (dipakai admin untuk memilih titik)
 *  picking     tampilkan kursor crosshair
 */
const LiveMap = forwardRef(function LiveMap(
  { vendor, liveStatus = 'none', stops = [], currentStopId = null, userPos = null, follow = false, onMapClick, picking = false, className = '' },
  ref
) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const LRef = useRef(null);
  const vendorMarkerRef = useRef(null);
  const accuracyRef = useRef(null);
  const vendorStatusRef = useRef(null);
  const stopsLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const animRef = useRef(0);
  const firstVendorFixRef = useRef(false);
  const stopsFittedRef = useRef(false);
  const clickRef = useRef(onMapClick);
  const [ready, setReady] = useState(false);
  const [tileError, setTileError] = useState(false);

  clickRef.current = onMapClick;

  // Inisialisasi peta (sekali)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !elRef.current || mapRef.current) return;
      LRef.current = L;
      const map = L.map(elRef.current, {
        center: MEDAN_CENTER,
        zoom: 13,
        zoomControl: true,
        attributionControl: true,
      });
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      });
      let errCount = 0;
      tiles.on('tileerror', () => {
        errCount += 1;
        if (errCount > 8) setTileError(true);
      });
      tiles.on('tileload', () => setTileError(false));
      tiles.addTo(map);
      stopsLayerRef.current = L.layerGroup().addTo(map);
      map.on('click', (e) => clickRef.current?.(e.latlng.lat, e.latlng.lng));
      mapRef.current = map;
      setReady(true);
      setTimeout(() => map.invalidateSize(), 250);
    })();

    const onResize = () => mapRef.current?.invalidateSize();
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animRef.current);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      vendorMarkerRef.current = null;
      accuracyRef.current = null;
      userMarkerRef.current = null;
      stopsLayerRef.current = null;
      vendorStatusRef.current = null;
      firstVendorFixRef.current = false;
      stopsFittedRef.current = false;
    };
  }, []);

  // Marker penjual (dengan animasi halus antar titik)
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;

    if (!vendor) {
      if (vendorMarkerRef.current) {
        map.removeLayer(vendorMarkerRef.current);
        vendorMarkerRef.current = null;
      }
      if (accuracyRef.current) {
        map.removeLayer(accuracyRef.current);
        accuracyRef.current = null;
      }
      return;
    }

    const target = L.latLng(vendor.lat, vendor.lng);
    const makeIcon = () =>
      L.divIcon({
        className: 'bah-icon',
        html: `<div class="vendor-marker ${liveStatus}"><span class="pulse"></span><span class="core">🍜</span></div>`,
        iconSize: [56, 56],
        iconAnchor: [28, 28],
      });

    if (!vendorMarkerRef.current) {
      vendorMarkerRef.current = L.marker(target, { icon: makeIcon(), zIndexOffset: 1000, keyboard: false })
        .addTo(map)
        .bindTooltip('Posisi Bakso Ayam Hijrah', { direction: 'top', offset: [0, -24] });
      vendorStatusRef.current = liveStatus;
    } else {
      if (vendorStatusRef.current !== liveStatus) {
        vendorMarkerRef.current.setIcon(makeIcon());
        vendorStatusRef.current = liveStatus;
      }
      const marker = vendorMarkerRef.current;
      const from = marker.getLatLng();
      if (!from.equals(target)) {
        cancelAnimationFrame(animRef.current);
        const startT = performance.now();
        const duration = 1000;
        const step = (now) => {
          const k = Math.min(1, (now - startT) / duration);
          const e = k < 0.5 ? 2 * k * k : -1 + (4 - 2 * k) * k;
          marker.setLatLng([from.lat + (target.lat - from.lat) * e, from.lng + (target.lng - from.lng) * e]);
          if (k < 1) animRef.current = requestAnimationFrame(step);
        };
        animRef.current = requestAnimationFrame(step);
      }
    }

    const acc = Number(vendor.accuracy);
    if (Number.isFinite(acc) && acc > 0 && acc < 1500 && liveStatus !== 'none') {
      if (!accuracyRef.current) {
        accuracyRef.current = L.circle(target, {
          radius: acc,
          color: '#F57C00',
          weight: 1,
          fillColor: '#F57C00',
          fillOpacity: 0.08,
          interactive: false,
        }).addTo(map);
      } else {
        accuracyRef.current.setLatLng(target).setRadius(acc);
      }
    } else if (accuracyRef.current) {
      map.removeLayer(accuracyRef.current);
      accuracyRef.current = null;
    }

    if (!firstVendorFixRef.current) {
      firstVendorFixRef.current = true;
      map.setView(target, 16);
    } else if (follow) {
      map.panTo(target, { animate: true, duration: 0.8 });
    }
  }, [ready, vendor?.lat, vendor?.lng, vendor?.accuracy, liveStatus, follow]); // eslint-disable-line react-hooks/exhaustive-deps

  // Titik-titik rute + garis rute
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    const layer = stopsLayerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();

    const withCoords = stops.filter(hasCoords);
    if (withCoords.length > 1) {
      L.polyline(
        withCoords.map((s) => [s.latitude, s.longitude]),
        { color: '#F57C00', weight: 4, opacity: 0.55, dashArray: '8 10', interactive: false }
      ).addTo(layer);
    }

    stops.forEach((s, i) => {
      if (!hasCoords(s)) return;
      const isCurrent = s.id === currentStopId;
      L.marker([s.latitude, s.longitude], {
        icon: L.divIcon({
          className: 'bah-icon',
          html: `<div class="stop-marker ${isCurrent ? 'current' : ''}">${i + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
        zIndexOffset: isCurrent ? 500 : 0,
      })
        .bindTooltip(`${i + 1}. ${escapeHtml(s.name)}${s.schedule_time ? ` · ${escapeHtml(s.schedule_time)}` : ''}`, {
          direction: 'top',
          offset: [0, -12],
        })
        .addTo(layer);
    });

    if (!stopsFittedRef.current && !firstVendorFixRef.current && withCoords.length > 0) {
      stopsFittedRef.current = true;
      if (withCoords.length === 1) map.setView([withCoords[0].latitude, withCoords[0].longitude], 15);
      else map.fitBounds(withCoords.map((s) => [s.latitude, s.longitude]), { padding: [40, 40], maxZoom: 16 });
    }
  }, [ready, stops, currentStopId]);

  // Posisi pengunjung (titik biru)
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (!userPos) {
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
        userMarkerRef.current = null;
      }
      return;
    }
    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker([userPos.lat, userPos.lng], {
        icon: L.divIcon({ className: 'bah-icon', html: '<div class="user-marker"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        zIndexOffset: 800,
      })
        .bindTooltip('Lokasi Anda', { direction: 'top', offset: [0, -10] })
        .addTo(map);
    } else {
      userMarkerRef.current.setLatLng([userPos.lat, userPos.lng]);
    }
  }, [ready, userPos?.lat, userPos?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(
    ref,
    () => ({
      focusVendor() {
        const map = mapRef.current;
        if (map && vendorMarkerRef.current) map.setView(vendorMarkerRef.current.getLatLng(), Math.max(map.getZoom(), 16));
      },
      focusUser() {
        const map = mapRef.current;
        if (map && userMarkerRef.current) map.setView(userMarkerRef.current.getLatLng(), Math.max(map.getZoom(), 16));
      },
      fitAll() {
        const map = mapRef.current;
        if (!map) return;
        const pts = [];
        if (vendorMarkerRef.current) pts.push(vendorMarkerRef.current.getLatLng());
        if (userMarkerRef.current) pts.push(userMarkerRef.current.getLatLng());
        if (pts.length === 1) map.setView(pts[0], 16);
        else if (pts.length > 1) map.fitBounds(pts, { padding: [60, 60], maxZoom: 17 });
      },
      fitRoute() {
        const map = mapRef.current;
        const layer = stopsLayerRef.current;
        if (!map || !layer) return;
        const pts = [];
        layer.eachLayer((l) => l.getLatLng && pts.push(l.getLatLng()));
        if (vendorMarkerRef.current) pts.push(vendorMarkerRef.current.getLatLng());
        if (pts.length === 1) map.setView(pts[0], 16);
        else if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
      },
      invalidate() {
        mapRef.current?.invalidateSize();
      },
    }),
    []
  );

  return (
    <div className={`relative isolate ${picking ? 'map-picking' : ''} ${className}`}>
      <div ref={elRef} className="h-full w-full" aria-label="Peta lokasi penjual" role="application" />
      {!ready && (
        <div className="absolute inset-0 z-[1000] grid place-items-center bg-cream-200">
          <div className="flex items-center gap-2 text-sm font-medium text-ink/60">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
            Memuat peta…
          </div>
        </div>
      )}
      {tileError && (
        <div className="absolute inset-x-3 bottom-3 z-[1000] rounded-xl bg-white/95 px-3 py-2 text-xs text-ink/70 shadow">
          Gambar peta gagal dimuat. Periksa koneksi internet Anda.
        </div>
      )}
    </div>
  );
});

export default LiveMap;
