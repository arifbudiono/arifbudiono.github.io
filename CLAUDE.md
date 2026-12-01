# Proyek: Personal site Arif, blog & portofolio System Administrator

## Tujuan
Situs statis bergaya minimalis-teknis (terinspirasi tata letak blog teknis
bernuansa terminal). Konten: tulisan tentang Linux server, automation
(Python/Bash), Docker, Nginx, Windows Server, dan proyek open source.

## Stack
- Astro (output: static), content collections untuk Markdown/MDX
- Plain CSS + CSS variables (theme light/dark), tanpa Tailwind/UI framework
- Search: Pagefind (client-side). JS hanya untuk theme toggle, search,
  dan tombol copy pada code block
- Syntax highlighting: Shiki (bawaan Astro), tema mengikuti light/dark
- Deploy: Docker multi-stage (node build -> nginx:alpine serve)

## Desain
- Referensi visual: folder /reference (screenshot). Cocokkan spacing,
  tipografi, dan hierarki, tapi JANGAN menyalin teks/konten dari situs lain
- Heading, nav, label, tag: monospace. Isi artikel: sans-serif/serif
  yang nyaman dibaca, lebar baris maks ~70 karakter
- Section home bernomor: "01 / About", "02 / Featured writing", dst.
- Kartu proyek berisi cuplikan kode/terminal kecil (monospace) di sisi kiri
- Code block untuk artikel sysadmin: ada label bahasa (bash, yaml, nginx,
  powershell), tombol copy, dan dukungan baris panjang (scroll horizontal)

## Konten
- Posts: frontmatter wajib = title, description, date, tags, featured (bool)
  Opsional = updated, draft, series
- Tampilkan estimasi waktu baca dan tanggal "diperbarui" bila ada
- Projects: title, description, tags, repo (GitHub), snippet
- Semua konten contoh = placeholder, ditulis di /src/content

## Aturan kode
- Semantic HTML, aksesibel (skip link, kontras WCAG AA, focus state jelas)
- Mobile-first, tanpa horizontal scroll di halaman (kecuali code block)
- Tanpa dependensi yang tidak perlu; jelaskan dulu sebelum menambah paket
- Target Lighthouse >= 95 di semua kategori
- Hormati prefers-color-scheme dan prefers-reduced-motion

## Workflow
- Kerjakan satu tahap per sesi, jangan melompat
- Setelah tiap perubahan: `npm run build` harus lolos tanpa error/warning
- Commit kecil per fitur dengan pesan jelas (conventional commits)
- Jangan menyentuh /reference dan jangan hardcode secret/token