---
title: "Dasar Docker: instalasi di Ubuntu dan SLES, lalu container pertama"
description: "Memasang Docker Engine dari repository resmi di Ubuntu dan dari Containers Module di SUSE Linux Enterprise Server, lalu mengenal image, container, volume, port, Dockerfile, dan Compose lewat contoh singkat."
date: 2026-12-08
tags: [docker, linux, ubuntu, sles]
featured: false
lang: id
---

Docker menjalankan aplikasi di dalam container: proses yang terisolasi, membawa semua dependency-nya sendiri, dan berjalan sama di laptop maupun di server. Bagi sysadmin, artinya aplikasi tidak lagi bentrok soal versi library, dan memindahkan layanan ke server lain cukup dengan memindahkan image dan datanya.

Tulisan ini membahas instalasi di dua distribusi yang umum dipakai di server, **Ubuntu** dan **SUSE Linux Enterprise Server (SLES)**, lalu perintah dasar yang dipakai sehari-hari.

## Istilah yang perlu dikenal

| Istilah | Artinya |
|---|---|
| **Image** | Template read-only berisi aplikasi dan dependency-nya, misalnya `nginx:alpine` |
| **Container** | Image yang sedang dijalankan; bisa dibuat, dihentikan, dan dihapus |
| **Registry** | Tempat menyimpan image; yang paling umum Docker Hub |
| **Volume** | Penyimpanan data yang tetap ada walau container dihapus |
| **Port mapping** | Menghubungkan port host ke port di dalam container |
| **Dockerfile** | Resep untuk membangun image sendiri |
| **Compose** | File YAML untuk menjalankan beberapa container sekaligus |

## Instalasi di Ubuntu

Ubuntu punya paket `docker.io` di repository bawaannya, tetapi versinya sering tertinggal. Untuk server, gunakan repository resmi Docker agar mendapat Docker Engine dan plugin Compose terbaru.

Hapus dulu paket lama yang bisa bentrok:

```bash
for pkg in docker.io docker-doc docker-compose podman-docker containerd runc; do
  sudo apt-get remove -y "$pkg"
done
```

Tambahkan kunci GPG dan repository Docker:

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
```

Pasang Docker Engine beserta plugin Buildx dan Compose:

```bash
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

Di Ubuntu, service Docker langsung aktif setelah instalasi. Cek dengan `systemctl status docker`.

## Instalasi di SLES

Di SLES, Docker disediakan dan didukung oleh SUSE lewat **Containers Module**, bukan dari repository Docker. Contoh berikut untuk SLES 15 dengan sistem yang sudah terdaftar (`SUSEConnect`).

Aktifkan Containers Module sesuai versi Service Pack yang terpasang:

```bash
sudo SUSEConnect --list-extensions | grep -i containers   # lihat nama modul yang tersedia
. /etc/os-release
sudo SUSEConnect -p "sle-module-containers/${VERSION_ID}/$(uname -m)"
```

`VERSION_ID` berisi versi seperti `15.6`, dan `uname -m` berisi arsitektur seperti `x86_64`, sehingga perintah di atas menjadi `sle-module-containers/15.6/x86_64`.

Pasang Docker lalu jalankan service-nya. Berbeda dengan Ubuntu, di SLES service belum aktif setelah instalasi:

```bash
sudo zypper refresh
sudo zypper install -y docker
sudo systemctl enable --now docker
```

Untuk Compose, cek dulu apakah paketnya tersedia di Service Pack Anda:

```bash
zypper search docker-compose
```

Bila tersedia, pasang dengan `sudo zypper install docker-compose`. Bila tidak, Compose bisa dipasang sebagai plugin CLI dari halaman rilis resmi `docker/compose` di GitHub, diletakkan di `/usr/local/lib/docker/cli-plugins/docker-compose`.

Di openSUSE Leap dan Tumbleweed, langkahnya lebih singkat: cukup `sudo zypper install docker docker-compose`, tanpa perlu `SUSEConnect`.

## Setelah instalasi (Ubuntu dan SLES)

Uji dengan container contoh:

```bash
sudo docker run --rm hello-world
```

Bila muncul pesan *"Hello from Docker!"*, Docker Engine sudah berjalan.

Agar user biasa bisa menjalankan `docker` tanpa `sudo`, tambahkan ke grup `docker`, lalu logout dan login lagi:

```bash
sudo usermod -aG docker "$USER"
```

> Anggota grup `docker` praktis punya akses setara root ke host, karena bisa menjalankan container yang me-mount folder sistem. Hanya tambahkan admin yang memang dipercaya.

Batasi ukuran log container sejak awal. Secara default log disimpan tanpa batas dan bisa memenuhi disk. Buat `/etc/docker/daemon.json`:

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

Lalu terapkan dengan `sudo systemctl restart docker`. Setelan ini berlaku untuk container yang dibuat setelahnya.

## Container pertama: Nginx

Jalankan web server Nginx di latar belakang:

```bash
docker run -d --name web -p 127.0.0.1:8080:80 nginx:alpine
```

- `-d` menjalankan container di latar belakang.
- `--name web` memberi nama agar mudah dirujuk.
- `-p 127.0.0.1:8080:80` meneruskan port 8080 di host ke port 80 di container, **hanya di localhost**.
- `nginx:alpine` adalah image dan tag-nya. Bila belum ada di lokal, Docker mengunduhnya otomatis.

Uji dari host:

```bash
curl -I http://127.0.0.1:8080
```

Bind ke `127.0.0.1` itu disengaja. Port yang di-publish Docker melewati aturan firewall host seperti nftables atau UFW (lihat [catatan di tulisan nftables](/posts/nftables-firewall/)). Untuk layanan yang perlu diakses dari luar, pasang [reverse proxy Nginx](/posts/nginx-reverse-proxy/) di depannya.

## Perintah sehari-hari

```bash
docker ps                    # container yang sedang berjalan
docker ps -a                 # termasuk yang sudah berhenti
docker logs -f web           # ikuti log container
docker exec -it web sh       # masuk ke shell di dalam container
docker stop web              # hentikan
docker start web             # jalankan lagi
docker rm -f web             # hentikan sekaligus hapus
docker images                # image yang ada di lokal
docker pull nginx:alpine     # unduh atau perbarui image
docker system df             # pemakaian disk oleh Docker
```

## Menyimpan data dengan volume

Isi container hilang ketika container dihapus. Data yang perlu bertahan disimpan di volume:

```bash
docker volume create web_data
docker run -d --name web -p 127.0.0.1:8080:80 \
  -v web_data:/usr/share/nginx/html nginx:alpine
```

Sekarang container `web` bisa dihapus dan dibuat ulang tanpa kehilangan isi `/usr/share/nginx/html`. Cara mem-backup volume dibahas di [tulisan backup volume Docker](/posts/docker-compose-volume-backup/).

## Membangun image sendiri

Dockerfile menjelaskan cara membangun image langkah demi langkah:

```dockerfile
FROM nginx:alpine
COPY site/ /usr/share/nginx/html/
```

```bash
docker build -t situs-saya:1.0 .
docker run -d --name situs -p 127.0.0.1:8081:80 situs-saya:1.0
```

Gunakan tag versi (`:1.0`) alih-alih hanya `latest`, agar jelas versi mana yang sedang berjalan dan mudah kembali ke versi sebelumnya.

## Compose untuk lebih dari satu container

Begitu layanan terdiri dari beberapa container, perintah `docker run` yang panjang lebih rapi ditulis sebagai `docker-compose.yaml`:

```yaml
services:
  web:
    image: nginx:alpine
    ports:
      - "127.0.0.1:8080:80"
    volumes:
      - web_data:/usr/share/nginx/html
    restart: unless-stopped

volumes:
  web_data:
```

```bash
docker compose up -d       # buat dan jalankan semua service
docker compose ps          # status
docker compose logs -f     # log semua service
docker compose down        # hentikan dan hapus container (volume tetap ada)
```

`restart: unless-stopped` membuat container otomatis jalan lagi setelah server reboot. Untuk memastikan aplikasinya benar-benar sehat, bukan sekadar prosesnya hidup, tambahkan healthcheck seperti di [tulisan Docker healthcheck](/posts/docker-healthcheck/).

## Bersih-bersih

Image dan container lama menumpuk diam-diam. Hapus yang sudah tidak terpakai:

```bash
docker container prune     # container yang sudah berhenti
docker image prune         # image tanpa tag
docker system prune        # keduanya, plus network yang tidak dipakai
```

`docker system prune` tidak menghapus volume kecuali diberi `--volumes`. Pakai opsi itu hanya bila Anda yakin datanya tidak dibutuhkan lagi.
