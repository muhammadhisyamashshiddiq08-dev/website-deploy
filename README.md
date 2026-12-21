# DeployHub — Vercel Deployment UI

Aplikasi web untuk mengirim project website statis (HTML atau ZIP) ke Vercel melalui Vercel API.

## Deploy ke Vercel
1. Ekstrak ZIP project ini.
2. Upload folder project ke GitHub sebagai repository baru.
3. Buka https://vercel.com/new dan import repository tersebut.
4. Framework Preset: **Other**. Build Command: kosong. Output Directory: `.` (atau biarkan default untuk static project).
5. Klik Deploy. Setelah selesai, buka URL Vercel yang diberikan.

## Menggunakan DeployHub
1. Buka website DeployHub yang sudah kamu deploy.
2. Buat Vercel Access Token di https://vercel.com/account/tokens.
3. Pilih Kode HTML atau File ZIP.
4. Isi nama project dan target deployment.
5. Tempel token lalu klik Deploy sekarang.

## Batasan dan keamanan
- Token dikirim hanya saat request ke fungsi serverless dan tidak disimpan di localStorage maupun database. Hapus token dari kolom setelah selesai.
- Project dibatasi sekitar 3,2 MB dan 100 file agar sesuai batas request serverless. Untuk project besar, gunakan metode Git integration Vercel.
- ZIP harus berisi `index.html` di root ZIP.
- Target Preview bukan jaminan akses privat. Untuk membatasi akses, aktifkan Deployment Protection pada pengaturan Vercel project/team jika fitur tersebut tersedia pada paket akun.
- Riwayat deployment disimpan di localStorage browser yang sedang digunakan, bukan di akun Vercel.
- API menggunakan Vercel API v13 deployments. Pastikan token memiliki izin yang diperlukan untuk membuat deployment.
