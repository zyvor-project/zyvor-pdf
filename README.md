# zyvor-pdf

Export novel dari [WTR-Lab](https://wtr-lab.com) menjadi **PDF novel A5 aesthetic**, sekaligus fitur **Search** & **Detail Novel**, lengkap dengan resolver glossary otomatis, pembersih token/simbol aneh, warna cover adaptif, dan translate multi-bahasa via Google Translate API.

## Fitur Utama

- **Search & Detail Novel**:
  - Mode `--search` (`-s`): cari novel di WTR-Lab (output JSON rapi berisi `raw_id`, judul asli/EN, author, sinopsis, cover, view, dan jumlah chapter; bisa sekalian diterjemahkan dengan `--to`).
  - Mode `--detail` (`-d`): ambil metadata lengkap + statistik chapter (`total`, `unlocked`, `locked`) + daftar chapter dari kata kunci, URL WTR-Lab, atau `raw_id`.
- **Fetch & Export PDF Otomatis**: cari novel berdasarkan kata kunci, URL WTR-Lab, atau daftar dari file `.txt`, ambil daftar chapter terurut, dan baca isinya lengkap dengan retry otomatis.
- **Pembersih Simbol & Glossary**:
  - Resolve placeholder glossary WTR-Lab (`※n⛬`, `※n〓`) memakai `glossary_data.terms`.
  - Bersihkan token `%{...|...}`, escape `\uXXXX`, HTML entities, zero-width chars, serta konversi `[part:...]` menjadi scene-break ornament dan `[image]` menjadi figure.
  - Fallback font Unicode lengkap (termasuk CJK, Arab/RTL, Thailand, simbol, dan kaomoji).
- **Layout Novel A5 Editorial**:
  - Cover full-bleed A5 dengan warna & aksen adaptif dari gambar cover asli.
  - Backdrop cover di-bake menjadi JPEG sRGB opaque via `<canvas>` agar warna konsisten di semua PDF viewer (Pdfium, PDF.js, Chrome, Adobe, Preview).
  - Halaman pembuka (*About This Edition* + sinopsis + *Table of Contents* bertitik), header judul berjalan, nomor halaman, drop cap, anti-overflow cover, dan hapus gambar rusak otomatis.
- **Translate Multi-Bahasa Google API**:
  - Mendukung endpoint publik `translate.googleapis.com` tanpa API key (default) maupun Google Cloud Translation API v2 (`GOOGLE_TRANSLATE_API_KEY`).
  - Batching hemat request, cache kalimat berulang, retry `429`/`5xx`, fallback pecah-baris agar urutan paragraf tetap presisi, serta dukungan teks RTL (`ar`, `fa`, `he`, `ur`).

## Persyaratan

- **Node.js >= 20**
- Browser **Chrome / Chromium / Microsoft Edge** terpasang di sistem (terdeteksi otomatis di Windows/macOS/Linux), atau set `CHROME_PATH`.

## Instalasi

```bash
npm install
```

## Cara Pakai

### 1. Search Novel (JSON)

```bash
# Cari 5 novel teratas
node zyvor-pdf.mjs --search -l 5 "ninja"

# Cari sambil translate judul & sinopsis ke Bahasa Indonesia
node zyvor-pdf.mjs --search --to=id -l 3 "soul land"
```

### 2. Cek Detail Novel & Daftar Chapter (JSON)

```bash
# Dari kata kunci (tampilkan 10 chapter pertama)
node zyvor-pdf.mjs --detail -c 10 "ninja"

# Dari URL WTR-Lab langsung (semua chapter + terjemahan Indonesia)
node zyvor-pdf.mjs --detail --to=id "https://wtr-lab.com/id/novel/124549/ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills"

# Dari raw_id (daftar chapter langsung)
node zyvor-pdf.mjs --detail 124549
```

### 3. Generate PDF (bahasa asli dari WTR-Lab)

```bash
node zyvor-pdf.mjs "ninja"

# Bisa juga langsung dari URL WTR-Lab
node zyvor-pdf.mjs -c 3 "https://wtr-lab.com/id/novel/124549/ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills"
```

### 4. Dengan Translate ke Bahasa Lain

```bash
# Bahasa Indonesia, 2 chapter
node zyvor-pdf.mjs --to=id -c 2 "ninja"

# Bahasa Jepang, 1 chapter
node zyvor-pdf.mjs --to=ja -c 1 "soul land"

# Bahasa Korea / Arab / Inggris / dll
node zyvor-pdf.mjs --lang=ko -c 3 "one piece"
node zyvor-pdf.mjs --to=ar -c 2 "bad women"
```

### 5. Batch dari File Teks

Buat file `keywords.txt` (satu kata kunci / URL per baris), lalu jalankan:

```bash
node zyvor-pdf.mjs --to=id -c 5 keywords.txt
```

### 6. Cek Daftar Bahasa Populer & Alias

```bash
node zyvor-pdf.mjs --list-langs
```

## Opsi CLI

| Flag | Deskripsi | Contoh |
| --- | --- | --- |
| `--search`, `-s` | Mode search novel (keluaran JSON tanpa render PDF, default `-l 10`) | `--search -l 5 "ninja"` |
| `--detail`, `-d` | Mode detail novel + daftar chapter (kata kunci, URL WTR-Lab, atau `raw_id`) | `--detail -c 20 "ninja"` |
| `--to=<kode>`, `-t <kode>`, `--lang=<kode>` | Bahasa target Google Translate (semua kode ISO/BCP-47 didukung + alias seperti `indo`, `jepang`, `korea`, `arab`) | `--to=id`, `-t ja` |
| `--from=<kode>` | Bahasa sumber (default: `auto`) | `--from=en` |
| `--chapters=<n>`, `-c <n>` | Jumlah chapter untuk PDF / batas daftar chapter di `--detail` | `-c 5` |
| `--limit=<n>`, `-l <n>` | Jumlah novel dari hasil search (default: `1` untuk PDF/detail, `10` untuk `--search`) | `-l 2` |
| `--google-key=<key>` | Opsional: API key Google Cloud Translation v2 | `--google-key=AIza...` |
| `--list-langs` | Tampilkan daftar bahasa populer beserta alias dalam JSON | `node zyvor-pdf.mjs --list-langs` |

## Environment Variables

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `WTR_BASE_URL` | `https://wtr-lab.com` | Base URL target |
| `WTR_CHAPTERS` | `1` | Jumlah chapter per novel |
| `WTR_LIMIT` | `1` | Jumlah hasil search per kata kunci |
| `WTR_LOCALE` | `id` | Locale URL WTR-Lab (`id` / `en`) |
| `WTR_SERVICE` | `ai` | Layanan baca WTR-Lab (`ai`, `web`, `webplus`) |
| `WTR_COOKIE` | `""` | Cookie login opsional untuk chapter terkunci |
| `WTR_USER_AGENT` | Chrome UA | User-Agent HTTP request |
| `OUT_DIR` | `./output/zyvor-pdf` | Folder output file PDF |
| `DELAY_MS` | `1500` | Jeda antar request chapter (ms) |
| `TRANSLATE_TO` / `TARGET_LANG` | `""` | Bahasa target translate default |
| `TRANSLATE_FROM` | `auto` | Bahasa sumber translate |
| `GOOGLE_TRANSLATE_API_KEY` | `""` | API key resmi Google Cloud Translation v2 |
| `TRANSLATE_DELAY_MS` | `250` | Jeda antar request batch translate (ms) |
| `CHROME_PATH` | `""` | Path custom executable Chrome/Chromium/Edge |
| `PDF_DEBUG_HTML` | `""` | Isi `1` untuk ikut simpan file `.html` sebelum dirender ke PDF |

**Contoh di PowerShell (Windows):**

```powershell
$env:WTR_CHAPTERS="5"; $env:TRANSLATE_TO="id"; node zyvor-pdf.mjs "one piece"
```

**Contoh di Bash (Linux/macOS):**

```bash
WTR_CHAPTERS=5 TRANSLATE_TO=id node zyvor-pdf.mjs "one piece"
```

## Format Output JSON

Script mencetak hasil terstruktur ke `stdout` sesuai mode yang dijalankan (`pdf`, `search`, atau `detail`). Jika gagal, keluar `"status": false` dan `"result": null`.

### Mode PDF (`default`)

```json
{
  "status": true,
  "code": 200,
  "mode": "pdf",
  "input": "--to=id -c 2 ninja",
  "result": [
    {
      "title": "Dunia Ninja: Saya Bertahan Hingga Akhir Seri Berkat Keterampilan Ilahi Saya",
      "author": "AI Kun",
      "url": "https://wtr-lab.com/id/novel/124549/ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills",
      "pdf": "C:\\...\\output\\zyvor-pdf\\ninja-world-i-survived-until-the-end-of-the-series-thanks-to-ch1-2-id.pdf",
      "translation": {
        "from": "en",
        "to": "id",
        "provider": "google-gtx",
        "translatedSegments": 106,
        "failedSegments": 0
      },
      "theme": {
        "coverBg": "hsl(24, 42%, 18%)",
        "coverAccent": "hsl(24, 45%, 76%)",
        "paperAccent": "hsl(24, 45%, 38%)"
      },
      "checks": {
        "weirdSymbolsRemaining": 0,
        "coverOverflowFixed": false,
        "brokenImagesRemoved": 0
      },
      "chapters": [
        {
          "chapter": 1,
          "title": "Saya sudah bertransmigrasi, tetapi sistem cheat saya tidak berfungsi. Apa yang harus saya lakukan?",
          "error": null
        },
        {
          "chapter": 2,
          "title": "Pelajaran Pertama Semester Baru",
          "error": null
        }
      ]
    }
  ]
}
```

### Mode Search (`--search`)

```json
{
  "status": true,
  "code": 200,
  "mode": "search",
  "input": "--search -l 2 ninja",
  "result": [
    {
      "raw_id": 124549,
      "id": 119041,
      "slug": "ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills",
      "title": "Ninja World: I Survived Until the End of the Series Thanks to My Divine Skills",
      "raw_title": "火影：我靠神功活到全剧终",
      "author": "AI Kun",
      "raw_author": "AI焜",
      "url": "https://wtr-lab.com/id/novel/124549/ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills",
      "image": "https://img.wtr-lab.com/cdn/series/...",
      "chapter_count": 375,
      "views": 2122,
      "in_library": 31,
      "rating": null,
      "total_rate": 0,
      "power": 21,
      "verified": true,
      "status": 0,
      "created_at": "2026-12-13 10:16:53.554+00",
      "updated_at": "2026-12-13 08:39:23.713641+00",
      "synopsis": "..."
    }
  ]
}
```

### Mode Detail (`--detail`)

```json
{
  "status": true,
  "code": 200,
  "mode": "detail",
  "input": "--detail --to=id -c 2 ninja",
  "result": [
    {
      "raw_id": 124549,
      "title": "Dunia Ninja: Saya Bertahan Hingga Akhir Seri Berkat Keterampilan Ilahi Saya",
      "chapter_stats": { "total": 375, "unlocked": 240, "locked": 135 },
      "chapters": [
        {
          "chapter": 1,
          "id": 62370765,
          "title": "Bab 1: Saya sudah bertransmigrasi, tetapi sistem cheat saya tidak berfungsi. Apa yang harus saya lakukan?",
          "raw_title": "第1章 穿越了，金手指没来，怎么办",
          "locked": false,
          "updated_at": "2026-12-13 08:39:23.558+00",
          "url": "https://wtr-lab.com/id/novel/124549/ninja-world-i-survived-until-the-end-of-the-series-thanks-to-my-divine-skills/chapter-1"
        }
      ]
    }
  ]
}
```

## Catatan & Troubleshooting

- **Format nama file PDF**: otomatis menjadi `<slug>-ch<awal>-<akhir>[-<kode-bahasa>].pdf` (mis. `...-ch1-2-id.pdf`) sehingga hasil terjemahan tiap bahasa tidak saling menimpa dan aman dari batas panjang path Windows.
- **Chapter terkunci (`locked: true`)**: jika chapter butuh login, isi `WTR_COOKIE` dari session browser kamu; tanpa cookie, chapter terkunci tetap tercatat rapi di halaman PDF tanpa menghentikan chapter lainnya.
- **Rate limit Google Translate (`HTTP 429`)**: untuk batch puluhan chapter sekaligus pada mode gratis `google-gtx`, naikkan `TRANSLATE_DELAY_MS` (mis. `500`–`800`) atau gunakan `GOOGLE_TRANSLATE_API_KEY`.
- **Browser tidak terdeteksi**: set `CHROME_PATH` ke lokasi `chrome.exe` / `msedge.exe` / `chromium`, atau unduh browser Puppeteer dengan `npx puppeteer browsers install chrome`.
- **Bahasa RTL (`ar`, `fa`, `he`, `ur`)**: paragraf isi dan sinopsis otomatis dirapikan `dir="rtl"` tanpa drop cap Latin.

## Info & Credit

- **Name**: `zyvor-pdf`
- **Creator**: zyvor-project
- **Category**: Search, Detail & PDF Converter
- **Base**: https://wtr-lab.com
- **Code**: https://github.com/zyvor-project/zyvor-pdf
- **Sumber**: https://whatsapp.com/channel/0029Vb8vO7o2f3EEsjefzm0w

## Lisensi

MIT
