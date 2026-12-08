-- =====================================================================
--  BAKSO AYAM HIJRAH — Skema Database Supabase
--  Jalankan SELURUH file ini sekali di: Supabase Dashboard > SQL Editor > New query > Run
--  Aman dijalankan ulang (idempotent).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabel admin (daftar akun yang boleh mengubah data)
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admin dapat melihat dirinya" on public.admins;
create policy "admin dapat melihat dirinya" on public.admins
  for select to authenticated
  using (user_id = auth.uid());

-- Fungsi pengecekan admin (dipakai oleh semua policy tulis)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Rute penjualan harian
-- ---------------------------------------------------------------------
create table if not exists public.route_stops (
  id            bigint generated always as identity primary key,
  position      integer not null default 0,
  name          text not null check (char_length(name) between 1 and 120),
  description   text check (description is null or char_length(description) <= 300),
  schedule_time text check (schedule_time is null or char_length(schedule_time) <= 40),
  latitude      double precision check (latitude is null or latitude between -90 and 90),
  longitude     double precision check (longitude is null or longitude between -180 and 180),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists route_stops_position_idx on public.route_stops (position);

-- ---------------------------------------------------------------------
-- 3. Status penjual & lokasi live (selalu 1 baris, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.vendor_state (
  id                  smallint primary key default 1 check (id = 1),
  sales_status        text not null default 'libur'
                      check (sales_status in ('berjualan', 'habis', 'libur')),
  status_note         text check (status_note is null or char_length(status_note) <= 200),
  status_updated_at   timestamptz default now(),
  is_sharing          boolean not null default false,
  latitude            double precision check (latitude is null or latitude between -90 and 90),
  longitude           double precision check (longitude is null or longitude between -180 and 180),
  accuracy            double precision,
  heading             double precision,
  speed               double precision,
  location_updated_at timestamptz,
  sharing_started_at  timestamptz,
  current_stop_id     bigint references public.route_stops(id) on delete set null,
  updated_at          timestamptz not null default now()
);

insert into public.vendor_state (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4. Trigger updated_at otomatis
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_vendor_state_touch on public.vendor_state;
create trigger trg_vendor_state_touch
  before update on public.vendor_state
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_route_stops_touch on public.route_stops;
create trigger trg_route_stops_touch
  before update on public.route_stops
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 5. Row Level Security: publik hanya boleh MEMBACA, admin boleh MENGUBAH
-- ---------------------------------------------------------------------
alter table public.vendor_state enable row level security;
alter table public.route_stops  enable row level security;

drop policy if exists "publik baca vendor_state" on public.vendor_state;
create policy "publik baca vendor_state" on public.vendor_state
  for select to anon, authenticated using (true);

drop policy if exists "admin ubah vendor_state" on public.vendor_state;
create policy "admin ubah vendor_state" on public.vendor_state
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "publik baca route_stops" on public.route_stops;
create policy "publik baca route_stops" on public.route_stops
  for select to anon, authenticated using (true);

drop policy if exists "admin tambah route_stops" on public.route_stops;
create policy "admin tambah route_stops" on public.route_stops
  for insert to authenticated with check (public.is_admin());

drop policy if exists "admin ubah route_stops" on public.route_stops;
create policy "admin ubah route_stops" on public.route_stops
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin hapus route_stops" on public.route_stops;
create policy "admin hapus route_stops" on public.route_stops
  for delete to authenticated using (public.is_admin());

grant select on public.vendor_state, public.route_stops to anon, authenticated;
grant update on public.vendor_state to authenticated;
grant insert, update, delete on public.route_stops to authenticated;

-- ---------------------------------------------------------------------
-- 6. Aktifkan Realtime (perubahan dikirim langsung ke browser pelanggan)
-- ---------------------------------------------------------------------
do $$
begin
  begin
    alter publication supabase_realtime add table public.vendor_state;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.route_stops;
  exception when duplicate_object then null;
  end;
end $$;

-- ---------------------------------------------------------------------
-- 7. Data rute awal (urutan resmi dari pemilik usaha).
--    Titik koordinat & jam sengaja dikosongkan: diisi penjual dari
--    Panel Admin (tombol "Pakai GPS saya" / "Pilih di peta").
-- ---------------------------------------------------------------------
insert into public.route_stops (position, name)
select v.position, v.name
from (values
  (1, 'Komplek Emerald Garden'),
  (2, 'Puskesmas Glugur Kota'),
  (3, 'Graha Niaga'),
  (4, 'Grafindo'),
  (5, 'Deli Maya Sari'),
  (6, 'Kantor Pertamina'),
  (7, 'Jalan Merak Jingga'),
  (8, 'Jalan Guru Patimpus (Deli Park / BINUS)')
) as v(position, name)
where not exists (select 1 from public.route_stops);

-- =====================================================================
--  LANGKAH TERAKHIR (jalankan TERPISAH setelah membuat akun penjual di
--  Authentication > Users). Ganti email di bawah dengan email penjual:
--
--  insert into public.admins (user_id)
--  select id from auth.users where email = 'email-penjual@gmail.com'
--  on conflict do nothing;
-- =====================================================================
