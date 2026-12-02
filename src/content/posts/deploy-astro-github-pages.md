---
title: "Meng-online-kan website statis ke GitHub Pages"
description: "Langkah demi langkah memublikasikan website statis Astro ke GitHub Pages: membuat repository, push kode, build otomatis dengan GitHub Actions, sampai domain sendiri. Contohnya situs ini."
date: 2026-12-02
updated: 2026-12-02
tags: [git, github, deployment, astro]
featured: false
lang: id
---

Website statis hanyalah kumpulan file HTML, CSS, dan JavaScript. Tidak butuh server aplikasi atau database, jadi bisa di-hosting gratis di GitHub Pages. Tulisan ini memakai situs yang sedang Anda baca sebagai contoh: dibangun dengan Astro, pencariannya memakai Pagefind, dan hasil build-nya ada di folder `dist/`.

Alurnya seperti ini: kode di-push ke GitHub, GitHub Actions menjalankan `npm run build`, lalu isi folder `dist/` dipublikasikan ke GitHub Pages. Setiap kali Anda push perubahan, situs ikut ter-update secara otomatis.

## Yang dibutuhkan

- Akun GitHub
- Git terpasang di komputer (`git --version` untuk mengecek)
- Proyek yang sudah bisa di-build di lokal: `npm run build` lolos tanpa error

## Menjalankan dan menghentikan di lokal

Sebelum online, biasakan mengecek situs di komputer sendiri. Jalankan perintah berikut dari folder proyek:

```bash
npm run dev
```

Buka `http://localhost:4321`. Setiap kali file disimpan, halaman di browser langsung ter-update tanpa perlu restart.

Untuk **menghentikan**, tekan **Ctrl+C** di terminal tempat server berjalan. Di Windows, bila muncul pertanyaan *"Terminate batch job (Y/N)?"*, jawab `Y`.

Kalau terminalnya sudah tertutup, server bisa tertinggal di latar belakang dan muncul pesan *"Another astro dev server is already running"* saat menjalankan ulang. Hentikan dengan:

```bash
npx astro dev stop
```

`npm run dev` belum bisa menguji pencarian, karena indeks Pagefind baru dibuat saat build. Untuk melihat hasil akhir persis seperti nanti di GitHub Pages, gunakan `build` lalu `preview`:

```bash
npm run build      # build ke dist/ + indeks pencarian
npm run preview    # sajikan dist/ di http://localhost:4321
```

Cara menghentikannya sama: Ctrl+C, atau `npx astro preview stop` bila server tertinggal. `dev` dan `preview` memakai port yang sama, jadi jalankan salah satu saja.

## 1. Tentukan nama repository dan alamat situs

GitHub Pages punya dua jenis situs, dan pilihan ini memengaruhi konfigurasi:

| Nama repository | Alamat situs | Catatan |
|---|---|---|
| `arifbudiono.github.io` | `https://arifbudiono.github.io/` | Situs utama akun, langsung di root |
| `personal-site` | `https://arifbudiono.github.io/personal-site/` | Situs proyek, ada sub-folder di URL |

Untuk situs pribadi, pilih jenis pertama. Situs ini memakai link absolut seperti `/posts/` dan `/tags/`, dan itu langsung bekerja di root. Pada situs proyek, semua link harus diberi awalan `/personal-site/` lewat opsi `base` di Astro.

## 2. Sesuaikan alamat situs di konfigurasi

Astro memakai alamat situs untuk canonical URL, sitemap, RSS, dan Open Graph. Di proyek ini alamatnya diatur di satu tempat, yaitu `src/config.ts`:

```ts
export const SITE = {
  url: 'https://arifbudiono.github.io',
  // ...
};
```

`astro.config.mjs` membaca nilai itu untuk opsi `site`, jadi tidak perlu diubah dua kali. Jalankan `npm run build` sekali lagi dan pastikan tidak ada error.

## 3. Rapikan identitas Git

Sebelum push ke repository publik, cek nama dan email yang tercatat di setiap commit. Email ini akan terlihat oleh siapa pun yang membuka riwayat commit:

```bash
git config user.name
git config user.email
```

Kalau masih memakai email kantor dan Anda lebih suka email pribadi atau alamat `noreply` dari GitHub, ganti untuk repository ini saja. Alamat `noreply` milik akun Anda tercantum di **GitHub → Settings → Emails**, bentuknya seperti `12345678+arifbudiono@users.noreply.github.com`:

```bash
git config user.name "Arif Budiono"
git config user.email "12345678+arifbudiono@users.noreply.github.com"
```

Pengaturan ini hanya berlaku untuk commit berikutnya. Commit yang sudah ada tetap memakai identitas lama.

## 4. Pastikan file yang tidak perlu tidak ikut ter-upload

Cek `.gitignore`. Folder hasil build dan dependency tidak perlu masuk repository, karena GitHub Actions akan membuatnya sendiri:

```text
node_modules/
dist/
.astro/
.env
.env.*
reference/
```

`reference/` di sini berisi screenshot desain dari situs lain. Folder itu hanya untuk keperluan lokal dan tidak boleh ikut dipublikasikan.

## 5. Buat repository dan push kode

Buat repository baru di GitHub (tombol **New repository**) dengan nama `arifbudiono.github.io`. Biarkan kosong: jangan centang README, `.gitignore`, atau license, karena proyek lokal sudah punya semuanya.

Lalu hubungkan proyek lokal dan push:

```bash
git remote add origin https://github.com/arifbudiono/arifbudiono.github.io.git
git branch -M main
git push -u origin main
```

Saat push pertama, Git akan meminta login. Di Windows biasanya muncul jendela login GitHub dari Git Credential Manager.

Lebih suka SSH daripada HTTPS? Ikuti [Setup SSH key untuk GitHub di Windows](/posts/github-ssh-key-windows/), lalu gunakan remote `git@github.com:arifbudiono/arifbudiono.github.io.git`.

## 6. Tambahkan workflow GitHub Actions

Buat file `.github/workflows/deploy.yml`. Workflow ini berjalan setiap kali ada push ke branch `main`:

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run build # astro build && pagefind --site dist
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

Beberapa hal yang perlu diperhatikan:

- `npm ci` memasang dependency persis sesuai `package-lock.json`, jadi hasil build di GitHub sama dengan di komputer Anda.
- Script `build` di proyek ini sudah menjalankan Pagefind setelah Astro, sehingga indeks pencarian ikut terunggah.
- `node-version: 24` dipilih karena Astro versi ini membutuhkan Node 22 atau lebih baru.
- Nomor versi action (`@v4`, `@v3`) bisa bertambah seiring waktu. Cek halaman masing-masing action di GitHub Marketplace untuk versi terbaru.

Commit dan push file tersebut:

```bash
git add .github/workflows/deploy.yml
git commit -m "ci: deploy to GitHub Pages"
git push
```

## 7. Aktifkan GitHub Pages

Di repository, buka **Settings → Pages**. Pada bagian **Build and deployment**, ubah **Source** menjadi **GitHub Actions**.

Buka tab **Actions** untuk melihat workflow berjalan. Setelah kedua job (`build` dan `deploy`) hijau, situs bisa diakses di `https://arifbudiono.github.io/`. Proses pertama biasanya selesai dalam satu sampai dua menit.

## 8. Cek hasilnya

Setelah situs online, cek beberapa hal berikut:

- Halaman utama, daftar post, dan satu halaman post terbuka normal
- Pencarian di `/search/` mengembalikan hasil (indeks Pagefind ikut ter-deploy)
- Halaman yang tidak ada menampilkan 404 custom. GitHub Pages otomatis memakai file `404.html` dari hasil build
- `/rss.xml` dan `/sitemap-index.xml` memakai alamat situs yang benar, bukan `example.com`

## Opsional: domain sendiri

Kalau punya domain, misalnya `arifbudiono.dev`:

1. Di **Settings → Pages → Custom domain**, isi nama domainnya.
2. Di pengelola DNS domain, buat record `CNAME` dari `www` ke `arifbudiono.github.io`. Untuk domain utama (tanpa `www`), buat record `A` ke IP GitHub Pages yang tercantum di dokumentasi resmi GitHub.
3. Setelah DNS aktif, centang **Enforce HTTPS**.
4. Ganti `SITE.url` di `src/config.ts` menjadi domain baru, lalu push agar canonical URL, sitemap, dan RSS ikut berubah.

## Alur kerja sehari-hari

Setelah semua terpasang, menerbitkan tulisan baru cukup seperti ini:

```bash
npm run dev            # tulis dan cek di lokal
npm run build          # pastikan build lolos
git add -A
git commit -m "content: tulisan baru tentang ..."
git push               # GitHub Actions build dan deploy otomatis
```

Tidak ada server yang perlu dirawat, tidak ada biaya hosting, dan setiap versi situs tercatat di riwayat Git. Kalau ada yang salah, cukup revert commit-nya dan push ulang.
