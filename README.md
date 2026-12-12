# Layar Shoutout Koplo

Layar LED untuk belakang DJ: wallpaper motion yang ikut irama, teks shoutout, dan foto penonton yang di-generate AI (Workers AI).

## Isi repo
- `public/index.html`: halaman operator + layar (buka layar penuh untuk LED)
- `src/worker.js`: Cloudflare Worker, menyajikan halaman dan endpoint `POST /api/style` (AI image-to-image)
- `wrangler.toml`: konfigurasi (static assets + binding Workers AI)

## Deploy (tanpa install apa pun)
1. Upload semua file ini ke repo GitHub (private).
2. Cloudflare Dashboard → Workers & Pages → Create → Import a repository → pilih repo ini.
   - Deploy command: `npx wrangler deploy` (bawaan)
3. Setelah deploy pertama: Worker `shoutout-koplo` → Settings → Variables and Secrets → tambah **Secret** `OPERATOR_KEY` (kunci bebas, misal 8+ karakter).
4. Buka `https://shoutout-koplo.<akun>.workers.dev`, centang "Pakai AI generate", isi kunci operator.

Setiap push ke GitHub akan otomatis deploy ulang.

## Catatan
- Model: `@cf/runwayml/stable-diffusion-v1-5-img2img`. Workers AI punya kuota gratis harian; di atas itu berbayar.
- Minta izin penonton sebelum fotonya ditayangkan, dan cek setiap foto sebelum tampil.
- Mic/line-in dan layar penuh butuh Chrome dan alamat https (workers.dev sudah https).
