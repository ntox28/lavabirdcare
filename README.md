# LaVa BirdCare

Platform manajemen dan perawatan burung kicau berbasis **Progressive Web App (PWA)** yang responsif untuk desktop maupun mobile, berjalan di atas arsitektur **Full Firebase** (tanpa ketergantungan PostgreSQL, Supabase, atau database SQL eksternal).

## Arsitektur & Teknologi

- **Frontend & PWA**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, `vite-plugin-pwa`, Workbox, serta Dexie.js (IndexedDB) untuk caching offline spesies, prakiraan cuaca, dan audio pemasteran.
- **Database, Auth & Storage (Full Firebase)**:
  - **Firebase Authentication**: Google Sign-In dengan isolasi data penuh per `uid`.
  - **Cloud Firestore** (`firestore.rules`): Penyimpanan seluruh data pengguna, koleksi burung, profil rawatan, jadwal, log harian, kesehatan & mabung, playlist/sesi mastering, jadwal & log lomba, notifikasi, riwayat konsultasi AI, serta katalog global (spesies & aturan cuaca) dengan kontrol akses RBAC (`admin` vs `user`).
  - **Firebase Storage**: Penyimpanan privat foto burung (`users/{uid}/birds/...`) dan audio mastering unggahan pengguna (`users/{uid}/mastering/...`).
- **Audio Synth & Weather Engine (Client-Side)**:
  - Synthesizer WAV PCM 16-bit bawaan di browser (`src/lib/clientMasteringSynth.ts`) untuk 8 materi audio masteran Nusantara.
  - Klien Open-Meteo API & Geocoding (`src/lib/weatherClient.ts`) langsung di browser dengan cache IndexedDB dan evaluator jendela jemur/mandi/pengembunan.
- **AI Proxy Ringan (`server.ts` & `/api/*`)**:
  - Express server (`server.ts`) dan Vercel Serverless Functions (`/api/health.ts`, `/api/ai/ask.ts`) hanya digunakan untuk menyajikan aplikasi dan meneruskan permintaan Asisten AI ke Gemini API (`@google/genai` `gemini-4-hydrogen`) dengan verifikasi Firebase ID Token.

## Menjalankan di Localhost

Tidak diperlukan instalasi PostgreSQL, Neon, ataupun Supabase. Cukup Node.js v20+:

1. **Install dependensi**:
   ```bash
   npm install
   ```
2. **Opsional — aktifkan Asisten AI (Gemini API)**:
   Buat file `.env` di root proyek dan isi kunci Gemini Anda (jika tidak diisi, seluruh fitur Fase 1–7 dan Admin tetap berjalan normal, hanya tab Asisten AI yang meminta `GEMINI_API_KEY`):
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. **Jalankan server pengembangan (port 3000)**:
   ```bash
   npm run dev
   ```
4. Buka `http://localhost:3000` di browser.

## Upload ke Git & Deploy ke Vercel

1. **Push ke GitHub / GitLab / Bitbucket**:
   ```bash
   git init
   git add .
   git commit -m "LaVa BirdCare Full Firebase"
   git branch -M main
   git remote add origin <URL_REPO_GIT_ANDA>
   git push -u origin main
   ```
   *(File `.env` dan `node_modules` otomatis diabaikan oleh `.gitignore`; `firebase-applet-config.json` aman disertakan karena hanya berisi konfigurasi publik Firebase Client SDK).*

2. **Deploy ke Vercel**:
   - Impor repository Git Anda di dashboard Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
   - Tambahkan Environment Variable `GEMINI_API_KEY` di **Project Settings → Environment Variables** Vercel (untuk mengaktifkan endpoint `/api/ai/ask`).
   - File `vercel.json` dan fungsi serverless `/api/health.ts` + `/api/ai/ask.ts` sudah tersedia sehingga routing SPA dan endpoint AI langsung bekerja otomatis.

3. **Konfigurasi Penting di Firebase Console (`river-crowbar-lsjh2`)**:
   - **Authorized Domains**: Buka **Authentication → Settings → Authorized domains** di Firebase Console, lalu tambahkan domain Vercel Anda (misalnya `nama-proyek.vercel.app`) agar tombol **Masuk dengan Google** berfungsi di production (`localhost` sudah aktif secara default).
   - **Firebase Storage Rules**: Pastikan **Firebase Storage** sudah diaktifkan dan pasang rules agar hanya pemilik `uid` yang dapat membaca/menulis foldernya:
     ```
     rules_version = '2';
     service firebase.storage {
       match /b/{bucket}/o {
         match /users/{uid}/{allPaths=**} {
           allow read, write: if request.auth != null && request.auth.uid == uid;
         }
       }
     }
     ```

## Peta Jalan 8 Fase

1. **Fase 1**: Autentikasi Google, profil pengguna, ensiklopedia 10 spesies burung kicau, CRUD koleksi burung pribadi, tema terang/gelap, dan fondasi PWA + Dexie.js.
2. **Fase 2**: Profil lengkap burung, galeri foto via Firebase Storage (`bird_photos`), dan konfigurasi perawatan individu (`bird_care_profiles`).
3. **Fase 3**: Template perawatan spesies, jadwal personal (`daily`, `every_2_days`, `weekly`, `custom_days`, `once`), checklist harian, penyesuaian tanggal, kalender bulanan, dan riwayat log rawatan.
4. **Fase 4**: Pemantauan Kesehatan (`health_logs`), pelacakan siklus mabung (`moulting_cycles`), grafik perkembangan, dan peringatan dini.
5. **Fase 5**: Weather Intelligence Open-Meteo, jendela jemur/mandi/pengembunan, saran per burung, dan penyesuaian 1-klik ke jadwal harian.
6. **Fase 6**: Mastering Studio dengan 8 materi synth WAV bawaan, unggah audio pribadi via Firebase Storage, player lengkap, playlist burung, log sesi, dan cache audio offline.
7. **Fase 7**: Competition Management (persiapan lomba H-7 s/d Hari-H & catatan gantangan) serta Pusat Notifikasi dengan jam tenang.
8. **Fase 8**: AI Bird Assistant (`@google/genai` `gemini-4-hydrogen` via `/api/ai/ask`) dan Admin Content Management (`/admin`) untuk mengelola spesies, aturan cuaca, serta peran pengguna di Firestore.
