# Panduan Memahami & Memperbaiki Kode untuk Pemula — JawaDev Portfolio & CMS

Dokumen ini disusun khusus bagi developer pemula yang ingin memahami struktur proyek **JawaDev Portfolio & CMS**, melacak sumber masalah (*debugging*), serta memperbaiki bug secara aman tanpa merusak fitur keamanan atau arsitektur aplikasi.

---

## 1. Peta Folder Utama Proyek

```text
JawaDev_LandingPage/
├── prisma/
│   ├── schema.prisma        # Definisi seluruh tabel database PostgreSQL
│   └── seed.ts              # Data awal (role, permission, admin awal, 9 section)
├── public/
│   ├── images/brand/        # Logo resmi & foto cover bawaan
│   └── uploads/             # Folder upload lokal saat development (diabaikan Git)
├── src/
│   ├── middleware.ts        # Gerbang keamanan awal (cek CSRF Origin & Cache-Control)
│   ├── app/                 # Routing halaman & API (Next.js App Router)
│   │   ├── layout.tsx       # Root layout, font, tema gelap/terang, SEO & favicon
│   │   ├── globals.css      # Token warna light/dark & animasi CSS
│   │   ├── (public)/        # Halaman pengunjung: /, /proyek, /blog, dll.
│   │   ├── meadmin/         # Halaman Terminal Login Admin
│   │   ├── admin/           # Seluruh halaman Dashboard & CMS Admin
│   │   └── api/             # Seluruh REST API (public/, admin/, cron/, health)
│   ├── components/
│   │   ├── ui/              # Komponen kecil reusable (Button, Card, Spinner, Avatar)
│   │   ├── public/          # Komponen tampilan landing page & section publik
│   │   └── admin/           # Komponen form, editor section, dan manajemen CMS
│   └── lib/                 # Logika bisnis & helper (terpisah dari UI)
│       ├── auth/            # Session, password hash, RBAC, 2FA TOTP, OAuth, Captcha
│       ├── cms/             # Validasi, media storage, AI Gemini, GitHub import, Fraud Defense
│       ├── content/         # Parser & sanitasi Markdown aman
│       ├── public/          # Query data halaman publik
│       ├── security/        # Validasi Origin CSRF
│       ├── analytics/       # Pencatatan & agregasi pengunjung anonim
│       ├── db.ts            # Koneksi Prisma singleton
│       └── env.ts           # Pembacaan & validasi Environment Variables
└── tests/                   # Pengujian otomatis (Vitest)
```

---

## 2. Cara Kerja Alur Aplikasi (Dari Klik hingga Database)

1. **Halaman Publik (`src/app/(public)/`)**
   - `layout.tsx` memuat status Maintenance, pengaturan situs, Navbar, dan Footer.
   - `page.tsx` mengambil urutan section aktif dari tabel `PageSection` lalu merender masing-masing komponen (`HeroCoverSection`, `ProjectsSectionView`, `ArticlesSectionView`, dst.).
2. **Keamanan & Login Admin (`/meadmin` → `/admin`)**
   - Setiap permintaan mutasi (`POST/PATCH/DELETE`) ke `/api/admin/*` pertama kali diperiksa oleh `src/middleware.ts` untuk mencegah CSRF.
   - Saat login di `/meadmin`, `/api/admin/auth/login` memeriksa berurutan: **IP Blacklist → Deteksi Bot → Captcha / Fraud Defense → Rate Limiter → Password (bcryptjs) → 2FA TOTP / Backup Code → Membuat Session Cookie `HttpOnly`**.
   - Setiap halaman di `/admin/*` memanggil `requireAdmin(PERMISSIONS.XXX)` agar pengguna tanpa izin otomatis ditolak.
3. **Prinsip Penting Next.js App Router (Server vs Client Component)**
   - File **tanpa** `"use client"` di baris pertama adalah **Server Component** — boleh mengakses Prisma (`getDb()`), `process.env`, dan file sistem.
   - File **dengan** `"use client"` berjalan di browser — **JANGAN PERNAH** mengimpor `getDb()`, `@prisma/client`, atau secret server ke dalam file `"use client"`. Jika butuh fungsi murni (misal parser/formatter) di kedua sisi, taruh di file terpisah tanpa import Prisma.

---

## 3. Panduan Cepat Mencari & Memperbaiki Error Umum

### A. Error `Can't reach database server` (Prisma / Supabase)
- **Penyebab:** Koneksi internet terputus, URL Supabase salah, atau koneksi pooler penuh.
- **Cara cek & perbaiki:**
  1. Buka `.env` dan pastikan `DATABASE_URL` menggunakan port pooler (`6543`) dengan parameter `?pgbouncer=true&connection_limit=5&pool_timeout=20`.
  2. Pastikan `DIRECT_URL` menggunakan koneksi langsung (`5432`) untuk `prisma db push`.
  3. Hindari menjalankan banyak query `count()` / `findMany()` terpisah dalam satu halaman — gabungkan dengan `Promise.all()` atau raw count tunggal.

### B. Error `Hydration Mismatch` di Console Browser
- **Penyebab:** HTML dari server berbeda dengan hasil render awal di browser.
- **Cara cek:**
  1. Jika terlihat atribut aneh seperti `bis_skin_checked="1"`, itu berasal dari ekstensi browser (VPN/AdBlocker), bukan bug kode — uji di mode **Incognito**.
  2. Jika terjadi di Incognito, cari penggunaan `Date.now()`, `Math.random()`, `window`, atau `localStorage` di luar `useEffect()` pada Client Component, lalu pindahkan ke dalam `useEffect()`.

### C. Error `403 Permintaan lintas-origin tidak diizinkan (CSRF check)`
- **Penyebab:** Mengakses website lewat domain/tunnel baru (mis. Cloudflare Tunnel atau custom domain) yang belum cocok dengan `NEXT_PUBLIC_APP_URL` atau header proxy.
- **Cara perbaiki:** Periksa `src/lib/security/origin.ts` dan pastikan `NEXT_PUBLIC_APP_URL` di `.env` / Vercel sudah sesuai dengan domain aktif.

### D. Error OAuth Google / GitHub (`redirect_uri_mismatch`)
- **Penyebab:** Alamat callback yang terdaftar di Google Cloud Console atau GitHub OAuth App berbeda dengan domain saat ini.
- **Cara perbaiki:** Cocokkan persis:
  - Google: `https://<domain-anda>/api/admin/auth/oauth/google/callback`
  - GitHub: `https://<domain-anda>/api/admin/auth/oauth/github/callback`

### E. Modal / Popup Terpotong Header Atas
- **Penyebab:** Parent container memakai CSS `backdrop-blur` atau `transform`, yang membuat `position: fixed` terkurung di dalam parent tersebut.
- **Cara perbaiki:** Render modal menggunakan `createPortal(<Modal />, document.body)` dari `react-dom`.

### F. Menambah atau Mengubah Tabel Database
1. Edit `prisma/schema.prisma`.
2. Jalankan `npm run db:generate` lalu `npm run db:push`.
3. Perbarui `prisma/seed.ts` jika ada data default baru (pastikan tetap idempoten memakai `upsert`).
4. Perbarui juga validasi Zod di `src/lib/cms/` dan unit test di `tests/`.

---

## 4. Aturan Wajib Sebelum Mengubah & Menyimpan Kode

1. **Jangan pernah mematikan keamanan:** Jangan menghapus cek `requireAdmin()`, `hasPermission()`, validasi Zod, sanitasi HTML (`sanitize-html`), atau rate-limiter hanya agar fitur cepat jalan.
2. **Jangan menaruh rahasia di kode atau `NEXT_PUBLIC_*`:** Semua API Key, password, dan secret hanya boleh di `.env` / Environment Variables server.
3. **Wajib jalankan 3 perintah verifikasi setelah mengedit kode:**
   ```bash
   npm run typecheck   # Memastikan tidak ada error tipe TypeScript
   npm run lint        # Memastikan tidak ada error/warning ESLint
   npm test            # Memastikan seluruh unit test tetap lulus
   ```
4. **Jangan jalankan `npm run build` bersamaan dengan `npm run dev`:** Hentikan dulu `npm run dev` sebelum menjalankan `npm run build` agar folder `.next/` tidak bentrok di Windows.
5. **Periksa `git status` sebelum commit:** Pastikan `.env` dan file unggahan pribadi tidak pernah masuk ke Git.
