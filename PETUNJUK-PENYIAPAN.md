# Portal SDN 17 Sarang Burung Kuala

Starter portal statis Cloudflare Pages + Supabase. Bagian profil dan informasi saat ini berupa konten awal/placeholder. Fitur pendaftaran perangkat guru dan permintaan akses memakai Cloudflare Pages Functions.

## 1. Siapkan Supabase
1. Buat project baru di Supabase.
2. Buka SQL Editor, jalankan seluruh isi `schema.sql`.
3. Dari Project Settings > API, salin Project URL dan anon/public key.
4. Edit `assets/app.js`: isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`.
5. Buka Authentication > Users, buat akun email/password operator.
6. Salin UUID akun operator, lalu jalankan SQL: `insert into public.operator_users(user_id) values ('UUID_USER_OPERATOR');` ganti dengan UUID sebenarnya.

## 2. Deploy ke Cloudflare Pages
1. Unggah folder project ini ke repository GitHub.
2. Di Cloudflare Dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Pilih repository. Framework preset: None; Build command kosong; Build output directory: `/` (root project).
4. Setelah deploy, buka Settings > Variables and Secrets, tambahkan:
   - `SUPABASE_URL` = Project URL Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key Supabase (SECRET; jangan pernah taruh di app.js atau GitHub)
   - `ACCESS_TOKEN` = token rahasia yang dibuat operator dan dibagikan kepada guru
   - `ENROLLMENT_OPEN` = `true` selama masa pendaftaran perangkat; ubah ke `false` setelah semua perangkat guru terdaftar
5. Lakukan redeploy setelah menambahkan secrets.
6. Tambahkan domain `sdn17sbkuala.web.id` di Pages > Custom domains dan ikuti petunjuk DNS Cloudflare.

## 3. Alur penggunaan
- Guru membuka portal, masuk ke bagian Layanan e-Rapor, mengisi nama dan token satu kali pada browser/perangkat tersebut.
- Setelah terdaftar, token perangkat disimpan di localStorage browser dan token awal tidak diperlukan lagi pada perangkat yang sama.
- Guru menekan tombol permintaan saat membutuhkan operator menghidupkan laptop.
- Operator login pada bagian Panel Operator, memantau permintaan, menandai permintaan selesai, dan mengubah status laptop.
- Jika guru mengganti browser/perangkat atau menghapus data situs, perangkat perlu didaftarkan kembali selama pendaftaran dibuka.

## Catatan keamanan dan batasan
- Token bersama berlaku untuk pendaftaran perangkat, bukan token login operator. Tutup pendaftaran (`ENROLLMENT_OPEN=false`) setelah perangkat guru selesai didaftarkan.
- Jangan pernah membagikan `SUPABASE_SERVICE_ROLE_KEY` kepada publik.
- Token perangkat disimpan sebagai hash di database; token perangkat aslinya hanya berada di browser guru.
- Status “Laptop Sudah Aktif” adalah konfirmasi manual operator. Website ini tidak dapat menyalakan laptop dari jarak jauh. Laptop harus tetap menyala dan server e-Rapor harus berjalan agar dapat diakses.
- Konten profil, berita, pengelolaan logo, dan unggah pengumuman belum terhubung ke CMS. Itu tahap pengembangan berikutnya.
- Sebelum dipakai secara luas, tambahkan pembatasan spam/rate limit dan kebijakan retensi data permintaan.
- Agar daftar permintaan langsung diperbarui di dashboard, aktifkan Realtime untuk tabel `access_requests` di Supabase > Database > Publications/Replication.
