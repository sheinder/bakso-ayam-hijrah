# 🍜 Bakso Ayam Hijrah — Live Location Bakso Keliling Kota Medan

Website sistem informasi UMKM **Bakso Ayam Hijrah**. Pelanggan bisa melihat posisi penjual **secara real-time** di peta, melihat rute penjualan harian, status jualan, dan menghubungi penjual lewat WhatsApp. Penjual mengatur semuanya dari HP melalui **Panel Penjual** tanpa perlu menyentuh kode.

| Bagian | Teknologi | Biaya |
|---|---|---|
| Frontend + Backend | **Next.js 14** (App Router) | Gratis |
| Hosting | **Vercel** (link `.vercel.app`) | Gratis (Hobby) |
| Database | **Supabase Postgres** | Gratis (Free plan) |
| Login admin | **Supabase Auth** (email + password) | Gratis |
| Real-time | **Supabase Realtime** (websocket) | Gratis |
| Peta | **Leaflet + OpenStreetMap** (tanpa API key) | Gratis |
| GPS | **Geolocation API** browser HP (`watchPosition`) | Gratis |

---

## ✨ Fitur

**Halaman pelanggan (`/`)**
- **Live Location**: titik penjual bergerak otomatis (animasi halus) setiap ada data GPS baru, lengkap dengan lingkar akurasi GPS, label `LIVE` / `Sinyal lemah` / `Tidak dibagikan`, dan keterangan “diperbarui X detik lalu”.
- Tombol **Pusatkan penjual**, **Lokasi saya** (menghitung jarak pelanggan ke penjual), **Ikuti penjual**, **Lihat rute**, dan **Petunjuk arah** (Google Maps).
- **Rute penjualan** berurutan (timeline), penanda “Sedang di sini”, “Penjual di dekat sini” (otomatis dari GPS, radius ±300 m), dan “Sudah dilewati”.
- **Status penjualan**: Sedang Berjualan / Dagangan Habis / Sedang Libur + pesan singkat penjual.
- **WhatsApp** (0813-6229-0913): tombol di header, hero, peta, kontak, dan tombol mengambang.
- Responsif HP & laptop, warna oranye–krem–putih.

**Panel Penjual (`/admin`)** — dilindungi login
- Tombol besar **Mulai / Hentikan Bagikan Lokasi**.
- Info GPS langsung: sinyal, akurasi, terakhir terkirim, jumlah terkirim, status layar tetap menyala, jam data di server.
- Ubah **status penjualan** (1 ketukan) + pesan singkat untuk pelanggan.
- Tandai **posisi di rute** (“Sedang di sini”).
- **Kelola rute**: ubah urutan, nama, jam, keterangan, tambah/hapus titik, dan atur titik peta dengan **“Pakai GPS saya di sini”** atau **“Pilih di peta”**.

### Cara kerja live location (teknis)

```mermaid
sequenceDiagram
    participant HP as HP Penjual (/admin)
    participant DB as Supabase (Postgres + RLS)
    participant RT as Supabase Realtime
    participant P as Browser Pelanggan (/)
    HP->>HP: navigator.geolocation.watchPosition (akurasi tinggi)
    loop Setiap gerak >= 5 m / tiap 10 dtk, heartbeat 15 dtk
        HP->>DB: UPDATE vendor_state (lat, lng, akurasi, waktu)
        DB-->>RT: perubahan baris (postgres_changes)
        RT-->>P: push websocket (< 1 detik)
        P->>P: marker bergerak di peta
    end
    Note over P: Cadangan: polling 20 dtk + refresh saat tab aktif lagi
    Note over P: Tidak ada update > 60 dtk → "Sinyal lemah"
```

- Hanya akun yang terdaftar di tabel `admins` yang bisa mengubah data (dijaga **Row Level Security** di database, bukan hanya di tampilan).
- Layar HP penjual dijaga tetap menyala dengan **Screen Wake Lock API** (Chrome Android & Safari iOS 16.4+).
- Jika halaman admin ter-reload, berbagi lokasi **otomatis dilanjutkan** (bila izin lokasi sudah diberikan).

---

## 📁 Struktur Project

```
bakso-ayam-hijrah/
├── app/
│   ├── layout.js               # Layout, font, metadata SEO
│   ├── page.js                 # Halaman pelanggan
│   ├── globals.css             # Tailwind + gaya marker peta
│   ├── manifest.js             # PWA (bisa "Tambahkan ke layar utama")
│   ├── api/state/route.js      # API publik read-only: /api/state
│   └── admin/
│       ├── layout.js
│       ├── page.js             # Panel penjual (cek login + admin di server)
│       └── login/page.js       # Halaman login
├── components/
│   ├── HomeClient.js           # Seluruh UI halaman pelanggan
│   ├── LiveMap.js              # Peta Leaflet (marker live, rute, lokasi user)
│   ├── RouteTimeline.js        # Timeline rute
│   ├── Badges.js, icons.js
│   └── admin/
│       ├── AdminDashboard.js   # UI panel penjual
│       ├── RouteManager.js     # CRUD rute
│       └── LogoutButton.js
├── lib/
│   ├── supabase/client.js      # Supabase client (browser)
│   ├── supabase/server.js      # Supabase client (server, cookie session)
│   ├── hooks/useVendorData.js  # Ambil data + langganan Realtime
│   ├── hooks/useLocationSharing.js  # Inti GPS penjual (watchPosition, throttle, heartbeat, wake lock)
│   ├── hooks/useNow.js
│   ├── vendorApi.js            # Operasi tulis ke database
│   ├── geo.js                  # Jarak, waktu relatif, status live
│   └── constants.js            # Nama usaha, nomor WA, warna status
├── supabase/schema.sql         # ⭐ Skema database lengkap (jalankan sekali)
├── middleware.js               # Proteksi /admin + refresh sesi login
├── public/logo.svg
├── .env.example
├── package.json, next.config.mjs, tailwind.config.js, postcss.config.js, jsconfig.json
└── README.md
```

---

## 🚀 Panduan Lengkap Sampai Online

Total waktu ±20–30 menit. Yang dibutuhkan: akun **GitHub**, **Supabase**, dan **Vercel** (semuanya gratis, bisa daftar pakai akun GitHub).

### Langkah 1 — Buat database di Supabase

1. Buka <https://supabase.com> → **Start your project** → login dengan GitHub.
2. Klik **New project**:
   - **Name**: `bakso-ayam-hijrah`
   - **Database Password**: buat password kuat (simpan baik-baik)
   - **Region**: **Southeast Asia (Singapore)** ← paling dekat dengan Medan, paling cepat
   - Plan: **Free** → **Create new project**. Tunggu ±2 menit.
3. Buka menu **SQL Editor** (ikon `>_` di kiri) → **New query**.
4. Buka file [`supabase/schema.sql`](supabase/schema.sql) dari project ini, **salin seluruh isinya**, tempel ke SQL Editor, klik **Run**.
   Harus muncul `Success. No rows returned`.
5. Cek hasilnya di **Table Editor**: ada tabel `admins`, `route_stops` (berisi 8 titik rute), dan `vendor_state` (1 baris).

> Realtime sudah diaktifkan oleh skrip SQL. Untuk memastikan: **Database → Publications → `supabase_realtime`** harus mencentang tabel `vendor_state` dan `route_stops`.

### Langkah 2 — Buat akun login penjual (admin)

1. Menu **Authentication → Users → Add user → Create new user**.
2. Isi **email** & **password** penjual, **centang “Auto Confirm User”**, klik **Create user**.
3. Kembali ke **SQL Editor → New query**, jalankan (ganti email-nya):

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'email-penjual@gmail.com'
   on conflict do nothing;
   ```

   Harus muncul `Success. 1 rows affected` (jika `0 rows`, email salah ketik).
4. **Matikan pendaftaran publik** (keamanan): **Authentication → Sign In / Providers** (atau *Providers → Email*) → matikan **“Allow new users to sign up”** → **Save**.
   (Walaupun ada yang berhasil mendaftar, mereka tetap tidak bisa mengubah data karena tidak ada di tabel `admins`.)

> Ingin menambah admin lain (mis. anggota keluarga)? Ulangi langkah 2 dengan email lain.
> Ganti password: **Authentication → Users → (pilih user) → Send password recovery** atau hapus & buat ulang user lalu jalankan lagi SQL di atas.

### Langkah 3 — Ambil kunci API Supabase

Menu **Project Settings (ikon ⚙️) → API** (di proyek baru bernama **API Keys** + **Data API**):

| Yang dicari | Dipakai sebagai |
|---|---|
| **Project URL** — `https://xxxx.supabase.co` | `NEXT_PUBLIC_SUPABASE_URL` |
| **anon public** key (tab *Legacy API keys*) **atau** **Publishable key** `sb_publishable_...` | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

> ⚠️ **Jangan** memakai `service_role` / `secret` key. Kunci anon/publishable memang aman berada di browser karena semua penulisan dijaga Row Level Security.

### Langkah 4 — (Opsional) Jalankan di komputer

Butuh [Node.js 18.18+](https://nodejs.org) (disarankan versi LTS).

```bash
cd bakso-ayam-hijrah
cp .env.example .env.local      # Windows PowerShell: Copy-Item .env.example .env.local
# edit .env.local, isi 2 nilai dari Langkah 3
npm install
npm run dev
```

Buka <http://localhost:3000> (pelanggan) dan <http://localhost:3000/admin> (penjual).
Catatan: GPS di HP **wajib HTTPS**, jadi uji GPS di HP sebaiknya langsung via link Vercel (Langkah 6).

### Langkah 5 — Upload ke GitHub

**Cara A — lewat terminal (butuh [Git](https://git-scm.com)):**

1. Buat repository baru di <https://github.com/new> → nama `bakso-ayam-hijrah` → **Private** atau Public → **Create repository** (jangan centang README).
2. Di folder project:

   ```bash
   git init
   git add .
   git commit -m "Bakso Ayam Hijrah - versi 1.0"
   git branch -M main
   git remote add origin https://github.com/USERNAME-ANDA/bakso-ayam-hijrah.git
   git push -u origin main
   ```

**Cara B — tanpa terminal:** di halaman repository baru, klik **uploading an existing file**, lalu seret semua file & folder project **kecuali** `node_modules`, `.next`, dan `.env.local` → **Commit changes**.

> File `.env.local` sudah otomatis diabaikan oleh `.gitignore`, jadi kunci tidak ikut ter-upload.

### Langkah 6 — Deploy ke Vercel

1. Buka <https://vercel.com> → **Sign Up / Log in with GitHub**.
2. **Add New… → Project** → pilih repo `bakso-ayam-hijrah` → **Import**.
3. Framework Preset otomatis **Next.js** (biarkan Build Command & Output default).
4. Buka **Environment Variables**, tambahkan dua variabel:

   | Key | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL dari Langkah 3 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon / publishable key dari Langkah 3 |

5. Klik **Deploy**. Tunggu ±1–2 menit sampai muncul **Congratulations!**
6. Link website Anda: `https://bakso-ayam-hijrah.vercel.app` (atau mirip). Nama bisa diganti di **Project → Settings → Domains** → edit domain `.vercel.app`.
7. (Disarankan) Di Supabase: **Authentication → URL Configuration → Site URL** isi dengan link Vercel Anda → **Save**.

> Jika env variable diisi/diubah setelah deploy: **Deployments → (deploy terakhir) → ⋯ → Redeploy**, karena variabel `NEXT_PUBLIC_*` dibaca saat build.

Setiap kali Anda `git push` ke GitHub, Vercel otomatis deploy ulang.

---

## 📱 Uji Live Location di HP (wajib dilakukan)

Siapkan **2 perangkat**: HP penjual + HP/laptop lain sebagai pelanggan.

1. **HP penjual** (Chrome di Android / Safari di iPhone): buka `https://NAMA-ANDA.vercel.app/admin` → login.
2. Tekan **Mulai Bagikan Lokasi** → saat browser bertanya izin lokasi, pilih **Izinkan / Allow** (di Android pilih “Lokasi akurat/tepat”).
3. Pastikan kartu Live Location menunjukkan:
   - **Sinyal GPS HP ini: GPS aktif** (hijau)
   - **Akurasi** di luar ruangan idealnya **± 5–30 m**
   - **Jumlah terkirim** terus bertambah, **Terakhir terkirim** < 15 detik
   - **Data di server** jamnya ikut berganti → artinya data benar-benar masuk database.
4. **Perangkat pelanggan**: buka `https://NAMA-ANDA.vercel.app` → bagian **Live Location**. Label harus **LIVE** (hijau) dan “diperbarui X detik lalu” selalu < 20 detik.
5. **Uji gerak**: bawa HP penjual berjalan ±50–100 m. Di perangkat pelanggan, titik 🍜 harus **berpindah sendiri** tanpa reload (biasanya < 2 detik setelah HP penjual mengirim).
6. **Uji putus sinyal**: kunci layar HP penjual ±1–2 menit. Di pelanggan, label harus berubah menjadi **Sinyal lemah**. Buka lagi layar HP penjual → otomatis kembali **LIVE**.
7. **Uji berhenti**: tekan **Hentikan Berbagi Lokasi** → pelanggan langsung melihat **Tidak dibagikan** (titik jadi abu-abu).
8. **Uji status & rute**: ubah status ke *Habis* / *Libur*, ketuk salah satu titik rute di “Sedang di mana?”, simpan pesan — semuanya harus langsung berubah di perangkat pelanggan.
9. **Cek data mentah** (opsional): buka `https://NAMA-ANDA.vercel.app/api/state` — terlihat `latitude`, `longitude`, `location_updated_at` terbaru dari database.

### Mengatur titik peta rute (sekali saja)

Titik koordinat rute **sengaja tidak diisi data karangan**. Atur sekali dari HP penjual:
- Saat berada di lokasi (mis. Komplek Emerald Garden): **Kelola rute → Edit → Pakai GPS saya di sini**; atau
- **Pilih di peta** → ketuk lokasi yang benar pada peta; atau
- Salin koordinat dari Google Maps (tekan lama di peta → angka seperti `3.59xx, 98.67xx`) ke kolom Latitude/Longitude → **Simpan**.

Setelah terisi, garis rute oranye & penanda “Penjual di dekat sini” otomatis aktif. Jam perkiraan tiap titik juga bisa diisi di sini.

---

## ⚠️ Penting: Batasan GPS di Browser HP (harap dibaca penjual)

Live location ini berjalan **di browser**, bukan aplikasi native. Konsekuensinya:

- **Halaman `/admin` harus tetap terbuka dan layar menyala.** Jika browser diminimalkan, pindah ke aplikasi lain, atau layar dikunci, Android/iOS akan **menghentikan sementara** GPS browser. Website sudah memakai *Wake Lock* agar layar tidak mati otomatis, dan **otomatis mengirim posisi lagi** begitu halaman dibuka kembali. Pelanggan akan melihat “Sinyal lemah” selama jeda tersebut — jadi pelanggan tidak tertipu posisi lama.
- Pasang HP di holder gerobak dengan **power bank**; atur kecerahan layar rendah untuk hemat baterai.
- Di Android: matikan **Penghemat baterai** untuk Chrome (Setelan → Aplikasi → Chrome → Baterai → *Tidak dibatasi*).
- Di iPhone: Setelan → Privasi → Layanan Lokasi → **Situs Web Safari → Saat Menggunakan App** + aktifkan **Lokasi Akurat**.
- Opsional: buka `/admin` → menu browser → **Tambahkan ke Layar Utama** agar bisa dibuka seperti aplikasi.

Pelacakan saat layar terkunci penuh hanya bisa dilakukan dengan aplikasi Android/iOS native — itu di luar cakupan website ini.

---

## 🛠️ Troubleshooting

| Masalah | Solusi |
|---|---|
| Banner merah “Website belum terhubung ke database” | Env variable belum diisi di Vercel → isi lalu **Redeploy**. |
| Login berhasil tapi muncul “Akun belum terdaftar sebagai admin” | Jalankan SQL `insert into public.admins …` (Langkah 2.3) dengan email yang tepat. |
| “Email atau password salah” | Cek di Authentication → Users. Pastikan user sudah *confirmed* (Auto Confirm). |
| “Izin lokasi ditolak” | Chrome: ikon gembok di address bar → Izin → Lokasi → Izinkan. iPhone: lihat pengaturan di atas. Lalu tekan Mulai lagi. |
| Akurasi besar (± 500 m+) | GPS HP mati / di dalam gedung. Aktifkan Lokasi mode akurasi tinggi, pindah ke tempat terbuka. |
| Pelanggan tidak bergerak otomatis | Cek Database → Publications → `supabase_realtime` mencakup `vendor_state`. (Tanpa Realtime pun peta tetap ter-update tiap 20 detik lewat polling cadangan.) |
| “Akun ini tidak memiliki izin admin” saat menekan tombol | Akun belum ada di tabel `admins`. |
| Website lambat/ error setelah lama tidak dipakai | Supabase Free **menjeda proyek setelah 7 hari tanpa aktivitas**. Buka dashboard Supabase → **Restore project**. Pemakaian harian otomatis mencegah jeda. |

---

## 🔧 Kustomisasi Cepat

- **Nomor WhatsApp / nama usaha / pesan WA default**: [`lib/constants.js`](lib/constants.js).
- **Warna**: [`tailwind.config.js`](tailwind.config.js) (`brand` = oranye, `cream` = krem).
- **Frekuensi kirim GPS**: konstanta di atas [`lib/hooks/useLocationSharing.js`](lib/hooks/useLocationSharing.js).
- **Batas “Sinyal lemah”** (default 60 detik): `STALE_MS` di [`lib/geo.js`](lib/geo.js).

## 📊 Kuota gratis (cukup untuk UMKM)

- Supabase Free: database 500 MB, 200 koneksi realtime bersamaan, 2 juta pesan realtime/bulan. Satu hari jualan 8 jam ≈ 3.000 update lokasi × jumlah pelanggan yang membuka web.
- Vercel Hobby: bandwidth 100 GB/bulan.
- Peta OpenStreetMap: gratis untuk penggunaan wajar.
