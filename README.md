# JawaDev Portfolio & CMS

Website portofolio proyek open-source dan blog teknis JawaDev, dilengkapi CMS penuh untuk mengelola konten, layout halaman, pengguna, integrasi, SEO, keamanan login, dan audit aktivitas. Antarmuka berbahasa Indonesia dan responsif untuk desktop maupun mobile.

## Fitur Utama

### Website Publik
- Landing page modular dengan urutan section dinamis (Navbar, Hero Cover, Proyek, Artikel, Teknologi, Partnership, Banner CTA, Kontak & Sosial Media, Footer, serta section tambahan).
- Filter proyek berdasarkan status siklus hidup: **Rilis**, **Progres**, **Update**, dan **Plan**.
- Halaman detail proyek lengkap dengan tech stack, fitur utama, galeri screenshot & dokumentasi PDF, changelog, demo langsung, dan tautan repositori.
- Blog & artikel teknis dengan kategori, pencarian, Markdown tersanitasi, daftar isi otomatis, tombol salin kode, berbagi, dan favorit.
- SEO dinamis (Meta Title, Description, Open Graph, JSON-LD, Google Search Console verification, `sitemap.xml`, `robots.txt`) serta favicon otomatis mengikuti logo website.
- Mode Terang & Gelap (Dark Mode) dan layar Mode Maintenance terintegrasi.

### Admin CMS (`/meadmin` → `/admin`)
- Terminal Login Admin (`/meadmin`) dengan proteksi **Fraud Defense** (Google Cloud reCAPTCHA Enterprise, reCAPTCHA v2, atau Captcha Manual), rate limiter anti brute-force, deteksi bot/CLI, dan IP blacklist.
- Autentikasi **SSO Google & GitHub OAuth** serta **2FA TOTP** (QR Code universal untuk Google Authenticator / Authy / 1Password) lengkap dengan **kode cadangan terenkripsi AES-256-GCM** dan alur pemulihan `[lupa OTP?]`.
- Kontrol akses berbasis role & permission (**Superadmin**, **Admin**, **Moderator**, **Editor Konten**).
- CRUD proyek (termasuk impor dari GitHub + unggah screenshot terkompresi/PDF) dan artikel (dengan bantuan **Gemini AI** opsional).
- Page Builder real-time preview untuk seluruh section bawaan maupun section tambahan (`banner_cta`, `content_grid`, `custom_html` tersanitasi).
- Pengaturan Situs, SEO & panduan Google Search Console, backup & restore data, log audit, dan Mode Maintenance.

## Teknologi

- **Framework:** Next.js 15 (App Router), React 19, TypeScript 5
- **Styling:** Tailwind CSS 4
- **Database:** PostgreSQL + Prisma ORM 6
- **Testing:** Vitest
- **Integrasi Opsional:** Google Gemini AI, GitHub API, Google & GitHub OAuth, Google Cloud Fraud Defense (reCAPTCHA Enterprise), Vercel Blob / Supabase Storage

## Menjalankan Secara Lokal

1. Clone repositori dan instal dependency:

   ```bash
   git clone <URL_REPOSITORY>
   cd JawaDev_LandingPage
   npm install
   ```

2. Salin `.env.example` menjadi `.env` dan isi variabel yang diperlukan (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`).

3. Sinkronkan Prisma Client, schema database, dan seed awal:

   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

   > Catatan: Secara default, `npm run db:seed` hanya membuat role, permission, kategori artikel, pengaturan dasar, 9 section bawaan, dan 1 akun Superadmin awal (bersih tanpa konten dummy). Untuk menyertakan konten demo lokal, jalankan dengan `SEED_DEMO_CONTENT=true`.

4. Jalankan server development:

   ```bash
   npm run dev
   ```

   Buka `http://localhost:3000` (panel login admin: `http://localhost:3000/meadmin`).

## Kredensial Admin Awal (Seed)

Di lingkungan **production**, `SEED_ADMIN_PASSWORD` (min. 6 karakter) **wajib** diset sebelum menjalankan seed. Di development lokal, bila tidak diset:

- **Username:** `arya`
- **Email:** `admin@jawadev.local`
- **Password:** `JawaDevAdmin2026!`

Segera ganti password dan aktifkan 2FA setelah login pertama.

## Perintah Tersedia

| Perintah | Kegunaan |
|---|---|
| `npm run dev` | Menjalankan server development |
| `npm run build` | Membuat build production |
| `npm run start` | Menjalankan hasil build production |
| `npm run lint` | Menjalankan ESLint |
| `npm run typecheck` | Memeriksa tipe TypeScript (`tsc --noEmit`) |
| `npm test` | Menjalankan seluruh unit test Vitest |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:push` | Sinkronisasi schema Prisma ke database |
| `npm run db:seed` | Menjalankan seed database idempoten |
| `npm run tunnel:cf` | Membuka Cloudflare Quick Tunnel HTTPS lokal untuk uji OAuth/SSO |

## Deploy ke Production (Vercel + PostgreSQL)

1. Siapkan database PostgreSQL hosted (mis. Supabase / Neon) dan pastikan `DATABASE_URL` menggunakan pooler dengan `pgbouncer=true&connection_limit=5&pool_timeout=20` serta `DIRECT_URL` untuk migrasi.
2. Atur seluruh Environment Variables di Vercel sesuai `.env.example` (`NEXT_PUBLIC_APP_URL`, `AUTH_SECRET`, `CRON_SECRET`, `MEDIA_STORAGE_DRIVER=vercel_blob` + `BLOB_READ_WRITE_TOKEN` atau driver cloud lainnya).
3. Jalankan `npx prisma db push` dan `SEED_ADMIN_PASSWORD="..." npm run db:seed` pada database production.
4. Verifikasi `/meadmin`, aktifkan 2FA + Fraud Defense, atur OAuth Callback URL ke domain production, lalu daftarkan `sitemap.xml` di Google Search Console.
