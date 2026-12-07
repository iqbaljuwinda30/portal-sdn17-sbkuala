-- Jalankan seluruh SQL ini di Supabase > SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.teacher_devices (
  id uuid primary key default gen_random_uuid(),
  teacher_name text not null,
  device_token_hash text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  teacher_device_id uuid references public.teacher_devices(id) on delete set null,
  teacher_name text not null,
  status text not null default 'menunggu' check (status in ('menunggu','diproses_selesai')),
  created_at timestamptz not null default now()
);

create table if not exists public.operator_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.portal_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
insert into public.portal_settings(key,value) values ('server_active','false') on conflict (key) do nothing;

alter table public.teacher_devices enable row level security;
alter table public.access_requests enable row level security;
alter table public.operator_users enable row level security;
alter table public.portal_settings enable row level security;

-- Fungsi SECURITY DEFINER menghindari policy rekursif saat memeriksa daftar operator.
create or replace function public.is_school_operator()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.operator_users where user_id = auth.uid()) $$;

-- Hanya akun yang tercatat sebagai operator boleh membaca/mengubah data dashboard.
create policy "operator can read operator list" on public.operator_users for select to authenticated
using (public.is_school_operator());
create policy "operator can read requests" on public.access_requests for select to authenticated
using (public.is_school_operator());
create policy "operator can update requests" on public.access_requests for update to authenticated
using (public.is_school_operator())
with check (public.is_school_operator());
create policy "operator can read settings" on public.portal_settings for select to authenticated
using (public.is_school_operator());
create policy "operator can manage settings" on public.portal_settings for all to authenticated
using (public.is_school_operator())
with check (public.is_school_operator());

-- Setelah membuat akun operator melalui Authentication > Users, jalankan:
-- insert into public.operator_users(user_id) values ('UUID_USER_OPERATOR');
