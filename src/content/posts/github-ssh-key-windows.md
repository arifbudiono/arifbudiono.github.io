---
title: "Setup SSH key untuk GitHub di Windows"
description: "Membuat SSH key ed25519, memuatnya ke ssh-agent bawaan Windows, mendaftarkannya ke GitHub, dan menghindari jebakan umum: Git memakai ssh.exe yang salah, port 22 diblokir, serta email kantor ikut ter-publish."
date: 2026-12-02
tags: [git, github, ssh, windows]
featured: false
lang: id
---

GitHub bisa diakses lewat HTTPS atau SSH. HTTPS sudah cukup untuk kebanyakan orang, karena di Windows login-nya diurus otomatis oleh Git Credential Manager. SSH berguna bila Anda ingin satu key untuk semua repository, tanpa token yang perlu diperbarui, dan dengan passphrase yang cukup diketik sekali per sesi.

Semua perintah di bawah dijalankan di PowerShell. Langkah 1 sampai 6 cukup dilakukan sekali per komputer.

## 1. Pastikan OpenSSH Client terpasang

Windows 10 (1809 ke atas) dan Windows 11 sudah membawa OpenSSH Client. Cek versinya:

```powershell
ssh -V
```

Bila perintah tidak dikenali, pasang lewat **Settings → Apps → Optional features → OpenSSH Client**.

## 2. Buat key

```powershell
ssh-keygen -t ed25519 -C "arifbudiono@github"
```

- Tekan Enter untuk lokasi default (`C:\Users\<nama>\.ssh\id_ed25519`).
- Isi **passphrase**. Tanpa passphrase, siapa pun yang mendapat file key bisa langsung memakainya.
- `-C` hanya label untuk mengenali key. Tidak harus email.

Hasilnya dua file: `id_ed25519` (private key, jangan pernah dibagikan) dan `id_ed25519.pub` (public key, yang didaftarkan ke GitHub).

## 3. Jalankan ssh-agent dan muat key

ssh-agent menyimpan key yang sudah dibuka, jadi passphrase tidak ditanya setiap kali push. Service-nya mati secara default. Aktifkan sekali dari **PowerShell sebagai Administrator**:

```powershell
Get-Service ssh-agent | Set-Service -StartupType Automatic
Start-Service ssh-agent
```

`Automatic` membuat agent ikut menyala setelah restart. Dengan `Manual`, Anda harus menjalankan `Start-Service` lagi setiap kali komputer dinyalakan ulang.

Kembali ke PowerShell biasa, lalu muat key (passphrase ditanya sekali):

```powershell
ssh-add $env:USERPROFILE\.ssh\id_ed25519
ssh-add -l    # harus menampilkan satu baris ED25519
```

## 4. Arahkan Git ke OpenSSH milik Windows

Ini jebakan yang paling sering membuat bingung. Git for Windows membawa `ssh.exe` sendiri, dan program itu **tidak** membaca ssh-agent Windows. Gejalanya: key sudah di-`ssh-add`, tapi setiap `git push` tetap menanyakan passphrase.

Perbaikannya satu baris:

```powershell
git config --global core.sshCommand "C:/Windows/System32/OpenSSH/ssh.exe"
```

## 5. Daftarkan public key ke GitHub

Salin isi public key ke clipboard:

```powershell
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
```

Di GitHub, buka **Settings → SSH and GPG keys → New SSH key**:

- **Title**: nama perangkat, misalnya `laptop-kantor`, agar mudah dicabut bila laptop hilang.
- **Key type**: Authentication Key.
- **Key**: tempel dari clipboard, lalu simpan.

## 6. Uji koneksi

```powershell
ssh -T git@github.com
```

Pada koneksi pertama muncul pertanyaan *"Are you sure you want to continue connecting?"* beserta sebuah fingerprint. Jangan langsung ketik `yes`: cocokkan dulu dengan daftar resmi di dokumentasi GitHub (cari "GitHub's SSH key fingerprints"). Bila cocok, jawab `yes`.

Hasil yang benar:

```text
Hi arifbudiono! You've successfully authenticated, but GitHub does not provide shell access.
```

## 7. Bila port 22 diblokir

Jaringan kantor sering menutup port 22, sehingga perintah di atas hanya diam lalu timeout. GitHub menyediakan SSH lewat port 443 di host `ssh.github.com`. Uji dulu:

```powershell
ssh -T -p 443 git@ssh.github.com
```

Bila berhasil, buat file `config` di folder `.ssh` agar semua koneksi ke `github.com` otomatis lewat port 443:

```powershell
New-Item -ItemType File -Force $env:USERPROFILE\.ssh\config
notepad $env:USERPROFILE\.ssh\config
```

Isi file-nya:

```ssh-config
Host github.com
  Hostname ssh.github.com
  Port 443
  User git
```

Pastikan nama file-nya `config` tanpa ekstensi. Notepad kadang menambahkan `.txt` diam-diam.

## 8. Atur identitas commit

Nama dan email di setiap commit terlihat oleh siapa pun yang membuka riwayat repository publik. Gunakan alamat `noreply` dari GitHub, yang tercantum di **Settings → Emails** dengan format `ID+username@users.noreply.github.com`. Di halaman yang sama, aktifkan **Keep my email addresses private**.

Di laptop kerja, atur identitas **per repository** (tanpa `--global`), supaya repository kantor tetap memakai email kantor:

```powershell
cd "D:\projects\personal-site"
git config user.name "Arif Budiono"
git config user.email "12345678+arifbudiono@users.noreply.github.com"
```

Di laptop pribadi, `--global` lebih praktis karena berlaku untuk semua repository.

## 9. Pakai remote SSH

Untuk repository baru:

```powershell
git remote add origin git@github.com:arifbudiono/arifbudiono.github.io.git
```

Untuk repository yang sudah memakai HTTPS, cukup ganti URL-nya:

```powershell
git remote set-url origin git@github.com:arifbudiono/arifbudiono.github.io.git
git remote -v
git push
```

## Bila ada masalah

| Gejala | Penyebab yang paling mungkin | Perbaikan |
|---|---|---|
| `Permission denied (publickey)` | Key belum dimuat atau belum didaftarkan ke GitHub | `ssh-add -l`, lalu cek langkah 3 dan 5 |
| Passphrase ditanya setiap push | Git memakai `ssh.exe` bawaannya sendiri | Langkah 4 |
| `ssh -T` diam lalu timeout | Port 22 diblokir | Langkah 7 |
| `ssh-add` gagal: *"Error connecting to agent"* | Service ssh-agent belum berjalan | Langkah 3 (PowerShell Administrator) |
| Commit tampil dengan email kantor | Identitas belum diatur untuk repository ini | Langkah 8 |

Untuk melihat apa yang sebenarnya terjadi saat koneksi, jalankan versi verbose: `ssh -vT git@github.com`. Baris-baris *"Offering public key"* menunjukkan key mana yang dicoba.
