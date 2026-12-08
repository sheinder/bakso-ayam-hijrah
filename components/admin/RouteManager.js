'use client';

import { useEffect, useState } from 'react';
import { deleteStop, friendlyError, insertStop, updateStop } from '@/lib/vendorApi';
import { hasCoords } from '@/lib/geo';
import { ChevronIcon, CrosshairIcon, MapPinIcon } from '@/components/icons';

function parseCoord(v, min, max) {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) return undefined; // tidak valid
  return n;
}

function toForm(stop) {
  return {
    name: stop.name || '',
    description: stop.description || '',
    schedule_time: stop.schedule_time || '',
    latitude: stop.latitude ?? '',
    longitude: stop.longitude ?? '',
  };
}

function StopRow({ stop, index, total, supabase, fetchStops, notify, onMove, onPick, picking }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(() => toForm(stop));
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (!open) setForm(toForm(stop));
  }, [stop, open]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save() {
    const name = form.name.trim();
    if (!name) return notify('Nama titik tidak boleh kosong', 'error');
    const latitude = parseCoord(form.latitude, -90, 90);
    const longitude = parseCoord(form.longitude, -180, 180);
    if (latitude === undefined || longitude === undefined) return notify('Koordinat tidak valid', 'error');
    if ((latitude === null) !== (longitude === null)) return notify('Isi latitude dan longitude sekaligus', 'error');
    setBusy('save');
    try {
      await updateStop(supabase, stop.id, {
        name: name.slice(0, 120),
        description: form.description.trim() ? form.description.trim().slice(0, 300) : null,
        schedule_time: form.schedule_time.trim() ? form.schedule_time.trim().slice(0, 40) : null,
        latitude,
        longitude,
      });
      await fetchStops();
      setOpen(false);
      notify('Titik rute disimpan');
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      setBusy('');
    }
  }

  function takeGps() {
    if (!('geolocation' in navigator)) return notify('Browser tidak mendukung GPS', 'error');
    setBusy('gps');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const latitude = Number(pos.coords.latitude.toFixed(6));
          const longitude = Number(pos.coords.longitude.toFixed(6));
          await updateStop(supabase, stop.id, { latitude, longitude });
          setForm((f) => ({ ...f, latitude, longitude }));
          await fetchStops();
          notify(`Lokasi "${stop.name}" disimpan dari GPS (± ${Math.round(pos.coords.accuracy)} m)`);
        } catch (e) {
          notify(friendlyError(e), 'error');
        } finally {
          setBusy('');
        }
      },
      (err) => {
        setBusy('');
        notify(err.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi di pengaturan browser.' : 'GPS belum mendapat posisi. Coba lagi.', 'error');
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  }

  async function clearCoords() {
    setBusy('clear');
    try {
      await updateStop(supabase, stop.id, { latitude: null, longitude: null });
      await fetchStops();
      notify('Titik peta dihapus');
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      setBusy('');
    }
  }

  async function remove() {
    if (!window.confirm(`Hapus titik "${stop.name}" dari rute?`)) return;
    setBusy('delete');
    try {
      await deleteStop(supabase, stop.id);
      await fetchStops();
      notify('Titik rute dihapus');
    } catch (e) {
      notify(friendlyError(e), 'error');
      setBusy('');
    }
  }

  return (
    <li className={`rounded-2xl border-2 bg-white transition ${picking ? 'border-brand-500' : 'border-cream-300/80'}`}>
      <div className="flex items-center gap-3 p-3">
        <div className="flex flex-col">
          <button
            type="button"
            aria-label="Naikkan"
            disabled={index === 0 || !!busy}
            onClick={() => onMove(index, -1)}
            className="rounded-md p-1 text-ink/50 hover:bg-cream-200 disabled:opacity-25"
          >
            <ChevronIcon dir="up" />
          </button>
          <button
            type="button"
            aria-label="Turunkan"
            disabled={index === total - 1 || !!busy}
            onClick={() => onMove(index, 1)}
            className="rounded-md p-1 text-ink/50 hover:bg-cream-200 disabled:opacity-25"
          >
            <ChevronIcon dir="down" />
          </button>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-extrabold text-white">
          {index + 1}
        </span>
        <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen((o) => !o)}>
          <p className="truncate font-bold">{stop.name}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-[11px]">
            {stop.schedule_time && <span className="text-ink/55">⏰ {stop.schedule_time}</span>}
            {hasCoords(stop) ? (
              <span className="font-semibold text-emerald-600">✓ Titik peta tersimpan</span>
            ) : (
              <span className="font-semibold text-amber-600">Titik peta belum diatur</span>
            )}
          </p>
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} className="btn-ghost btn-sm">
          {open ? 'Tutup' : 'Edit'}
        </button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-cream-200 p-4">
          <div>
            <label className="label">Nama titik</label>
            <input className="input" value={form.name} onChange={set('name')} maxLength={120} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Perkiraan jam (opsional)</label>
              <input className="input" value={form.schedule_time} onChange={set('schedule_time')} maxLength={40} placeholder="cth: 10.00 – 10.30" />
            </div>
            <div>
              <label className="label">Keterangan (opsional)</label>
              <input className="input" value={form.description} onChange={set('description')} maxLength={300} placeholder="cth: depan gerbang utama" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Latitude</label>
              <input className="input" inputMode="decimal" value={form.latitude} onChange={set('latitude')} placeholder="3.59…" />
            </div>
            <div>
              <label className="label">Longitude</label>
              <input className="input" inputMode="decimal" value={form.longitude} onChange={set('longitude')} placeholder="98.67…" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-outline btn-sm" onClick={takeGps} disabled={!!busy}>
              <CrosshairIcon className="h-4 w-4" /> {busy === 'gps' ? 'Membaca GPS…' : 'Pakai GPS saya di sini'}
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={() => onPick(stop.id)} disabled={!!busy}>
              <MapPinIcon className="h-4 w-4" /> Pilih di peta
            </button>
            {hasCoords(stop) && (
              <button type="button" className="btn-ghost btn-sm" onClick={clearCoords} disabled={!!busy}>
                Hapus titik peta
              </button>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-cream-200 pt-3">
            <button type="button" className="btn btn-sm text-red-600 hover:bg-red-50" onClick={remove} disabled={!!busy}>
              {busy === 'delete' ? 'Menghapus…' : 'Hapus titik'}
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={save} disabled={!!busy}>
              {busy === 'save' ? 'Menyimpan…' : 'Simpan perubahan'}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function RouteManager({ supabase, stops, setStops, fetchStops, pickingId, onPick, notify }) {
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [moving, setMoving] = useState(false);

  async function move(index, dir) {
    const j = index + dir;
    if (moving || j < 0 || j >= stops.length) return;
    const arr = [...stops];
    [arr[index], arr[j]] = [arr[j], arr[index]];
    const reordered = arr.map((s, i) => ({ ...s, position: i + 1 }));
    const changed = reordered.filter((s) => stops.find((o) => o.id === s.id)?.position !== s.position);
    setStops(reordered);
    setMoving(true);
    try {
      await Promise.all(changed.map((s) => updateStop(supabase, s.id, { position: s.position })));
    } catch (e) {
      notify(friendlyError(e), 'error');
    } finally {
      await fetchStops();
      setMoving(false);
    }
  }

  async function add(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    try {
      const maxPos = stops.reduce((m, s) => Math.max(m, s.position || 0), 0);
      await insertStop(supabase, { name: name.slice(0, 120), position: maxPos + 1 });
      setNewName('');
      await fetchStops();
      notify(`Titik "${name}" ditambahkan`);
    } catch (err) {
      notify(friendlyError(err), 'error');
    } finally {
      setAdding(false);
    }
  }

  const missing = stops.filter((s) => !hasCoords(s)).length;

  return (
    <section className="card p-5">
      <p className="eyebrow">Rute Penjualan</p>
      <h2 className="mt-1 text-xl font-extrabold">Kelola rute harian</h2>
      <p className="mt-1 text-xs text-ink/55">
        Ubah urutan dengan panah, atur jam & titik peta. Perubahan langsung tampil di website pelanggan.
      </p>
      {missing > 0 && (
        <p className="mt-3 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
          <b>{missing} titik</b> belum punya lokasi di peta. Cara termudah: saat Anda berada di titik tersebut, buka
          <b> Edit → Pakai GPS saya di sini</b>. Atau pilih <b>Pilih di peta</b> lalu ketuk lokasinya.
        </p>
      )}
      <ul className="mt-4 space-y-2">
        {stops.map((s, i) => (
          <StopRow
            key={s.id}
            stop={s}
            index={i}
            total={stops.length}
            supabase={supabase}
            fetchStops={fetchStops}
            notify={notify}
            onMove={move}
            onPick={onPick}
            picking={pickingId === s.id}
          />
        ))}
      </ul>
      <form onSubmit={add} className="mt-4 flex gap-2">
        <input
          className="input"
          placeholder="Nama titik baru, cth: Jalan Gatot Subroto"
          value={newName}
          maxLength={120}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button type="submit" className="btn-primary btn-sm shrink-0" disabled={adding || !newName.trim()}>
          {adding ? 'Menambah…' : 'Tambah'}
        </button>
      </form>
    </section>
  );
}
