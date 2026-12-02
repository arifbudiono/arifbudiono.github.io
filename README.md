# personal-site

Blog dan portofolio Arif Budiono, System Administrator: catatan seputar Linux server, automation (Bash, Python, PowerShell), Docker, Nginx, dan Windows Server.

Situs statis dengan [Astro](https://astro.build/) dan pencarian [Pagefind](https://pagefind.app/), di-hosting di GitHub Pages: **https://arifbudiono.github.io/**

## Menjalankan di lokal

Butuh Node.js 22.23 atau lebih baru (versi LTS terbaru disarankan).

```bash
npm ci            # pasang dependency sesuai package-lock.json
npm run dev       # server pengembangan di http://localhost:4321
npm run build     # build ke dist/ + indeks pencarian Pagefind
npm run preview   # sajikan hasil build dari dist/
```

Pencarian hanya berfungsi setelah `npm run build`, karena indeks Pagefind dibuat saat build. Gunakan `npm run preview` untuk mengujinya.

## Menulis post baru

Buat file Markdown di `src/content/posts/`. Nama file menjadi URL, misalnya `backup-mysql.md` menjadi `/posts/backup-mysql/`.

```markdown
---
title: "Backup MySQL harian dengan mysqldump"
description: "Ringkasan 20–300 karakter, dipakai di daftar post, RSS, dan pratinjau media sosial."
date: 2026-12-10
tags: [linux, backup, mysql]
featured: false
# opsional:
# updated: 2026-12-20        # tampil sebagai "updated", tidak boleh lebih awal dari date
# draft: true                # hanya tampil di npm run dev, tidak ikut build
# series: "Nama seri"        # wajib berpasangan dengan seriesPart
# seriesPart: 1
# lang: en                   # default: id (SITE.contentLang)
---

Isi tulisan dalam Markdown. Gunakan `##` untuk subjudul; daftar isi dibuat otomatis.
```

Hal yang perlu diingat:

- Field wajib: `title`, `description`, `date`, `tags`, `featured`. Bila ada yang salah atau kurang, `npm run build` langsung gagal dengan pesan yang menunjuk field-nya.
- Tag ditulis huruf kecil dengan tanda hubung (`windows-server`, bukan `Windows Server`).
- Code block diberi bahasa (` ```bash `, ` ```yaml `, ` ```nginx `, ` ```powershell `) agar label dan pewarnaannya muncul.
- Post dengan `featured: true` tampil di bagian "Featured writing" di home (maksimal 4).

Proyek ditulis di `src/content/projects/` dengan pola serupa: `title`, `description`, `tags`, `repo` (URL GitHub), `snippet`, dan `order` opsional.

## File yang sering diubah

| Path | Isi |
|---|---|
| `src/content/posts/` | Tulisan blog |
| `src/content/projects/` | Kartu proyek |
| `src/config.ts` | Nama, peran, lokasi, URL situs, link GitHub/LinkedIn |
| `src/styles/tokens.css` | Semua warna (light/dark), font, dan spasi |
| `src/pages/about.astro` | Halaman About |
| `og/og-default.html` | Sumber gambar pratinjau media sosial (`public/og-default.png`); perintah render ulang ada di komentar file |

## Deploy

Setiap push ke branch `main` menjalankan [GitHub Actions](.github/workflows/deploy.yml): build Astro dan Pagefind, lalu publikasi `dist/` ke GitHub Pages.

Setup awal (sekali saja): di repository, buka **Settings → Pages** dan set **Source** ke **GitHub Actions**.

Alur sehari-hari:

```bash
npm run build                      # pastikan build lolos
git add -A
git commit -m "content: tulisan baru"
git push                           # deploy otomatis dalam 1–2 menit
```

Panduan lengkap (repository, domain sendiri, pengecekan) ada di post [Meng-online-kan website statis ke GitHub Pages](https://arifbudiono.github.io/posts/deploy-astro-github-pages/).
