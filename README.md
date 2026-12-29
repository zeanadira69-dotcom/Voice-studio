# Pono Voice

Naskah jadi suara (Gemini TTS) dan rencana visual per adegan untuk Shorts 9:16. Tanpa build, tanpa server, jalan di browser HP.

## Tiga halaman, satu alamat
| Alamat | Isi |
|---|---|
| `/` | **AI Voice**: naskah, suara (label pria/wanita), emosi, konteks, kamus ejaan, hasil MP3/WAV, durasi gambar. Tombol "Voice + Visual →" di atas. |
| `/studio` | **Voice + Visual**: tiga tab, yaitu 1 Naskah & suara, 2 Visual, 3 Paket CapCut. |
| `/cerita` | **Cerita**: banyak suara (narator, pemeran 1, 2, dst.) sekali generate. |

Pindah halaman lewat menu tiga tombol di bawah judul. Pilihan tampilan (Otomatis / Terang / Gelap) ada di pojok kanan atas dan berlaku di semua halaman.
API key dan pengaturan dibagi antar halaman (disimpan di browser). Naskah halaman Cerita disimpan terpisah supaya tidak menimpa naskah di halaman lain.

## Alur di /studio
1. **Naskah & suara**: tulis naskah (adegan dipisah baris kosong), lalu **Generate** suara. Atau **Impor audio jadi** (MP3/WAV) supaya tidak memakai kuota suara. Batas adegan pada audio impor dideteksi dari jeda, lalu diperkirakan dari panjang teks, dan bisa digeser per adegan.
2. **Visual**: pilih gaya dan jenis prompt (Gambar atau Video), lalu **Rencanakan visual**. Gemini membuat **master prompt** (mengunci gaya, palet, pencahayaan, subjek berulang) dan isi tiap adegan. Master dipasang di depan setiap prompt, jadi hasilnya konsisten. Master bisa dikunci dan dipakai ulang untuk video lain. Tool ini tidak membuat gambar atau video, hanya prompt untuk dipakai di generator text-to-image/video pilihanmu.
3. **Paket CapCut**: unduh MP3/WAV, salin durasi gambar per adegan, dan ringkasan (teks + prompt final + waktu) sebagai teks atau file `.txt`.

## Beberapa API key + mode hemat (seperti 9router)
Isi 2 atau 3 key di kolom API key (satu per baris). Tiap request mencoba jalur berurutan: **key 1 utama, key 1 hemat, key 2 utama, key 2 hemat**, dan seterusnya. Kena limit (429), jalur itu masuk cooldown dan otomatis pindah ke jalur berikutnya; request selanjutnya melewati jalur yang masih cooldown dan kembali ke jalur utama setelah cooldown habis. Mode hemat memakai `gemini-3.8-flash-lite-tts` dan bisa dimatikan lewat centang di bawah kolom key. Key yang ditolak (tidak valid) dilewati. Kalau semua jalur limit sebentar, tool menunggu otomatis (maks sekitar 70 detik); kalau kuota harian habis, berhenti dan tombol **Lanjutkan** melanjutkan dari baris yang belum jadi. Status adegan menandai baris yang dibuat lewat mode hemat atau key lain.

## Alur di /cerita
1. **Daftar pemeran**: bawaan Narator, Pemeran 1, Pemeran 2. Tiap pemeran punya nama, suara (label pria/wanita), dan emosi bawaan. Tombol ▶ untuk tes suara, **+ Tambah pemeran** sampai 8. Ganti nama pemeran otomatis mengganti nama itu di naskah.
2. **Tulis cerita**: satu baris = satu ucapan, format `Nama: teks`. Teks tanpa nama (setelah baris kosong) dibaca Narator. Baris lanjutan tanpa nama menyambung ucapan sebelumnya. Emosi per baris ditulis di kurung: `Sari (bisik): ...` (ceria, serius, penasaran, bisik, santai, dramatis, tegas, hangat, antusias, atau tulis bebas). Ketuk nama di atas kolom naskah untuk menyisipkannya. Nama yang belum terdaftar diberi peringatan dengan tombol tambah.
3. **Generate**: sekali klik membuat semua baris, tiap baris dengan suara pemerannya, lalu digabung jadi satu audio (MP3/WAV). Gagal atau limit di tengah? Ganti key, tekan **Lanjutkan**, baris yang sudah jadi dilewati. Mengganti suara satu pemeran lalu menekan **Perbarui suara** hanya membuat ulang baris pemeran itu.

Tiap baris adalah satu request, jadi cerita 30 baris memakai 30 request kuota.

## Efek suara (SFX)
Tulis tag di naskah, di halaman mana pun: `[sfx: nama]`, `[sfx: nama, 40]` (volume 40%), `[sfx: nama, sendiri]` (efek diputar dulu, suara menunggu). Tag di akhir kalimat/paragraf berbunyi saat adegan berikutnya mulai; tag di tengah kalimat berbunyi di posisi kira-kira sesuai letaknya; tag di paling akhir naskah berbunyi setelah suara terakhir. Tag tidak ikut dibaca dan tidak memakai kuota.
- **Bawaan** (20, dibuat langsung di browser): hujan, angin, petir, ketuk, langkah, bel, whoosh, ledakan, klik; transisi/aksen: naik, turun, impak, pop, notif, swipe, tepuk, detak, glitch, salah, benar. Alias: pintu, guntur, lonceng, ding, jalan, boom, click, riser, up, down, hit, swish, geser, clap, jantung, heartbeat, error, buzzer, sukses, success, ting.
- **Upload sendiri**: kartu Efek suara, tombol upload (maks 8 MB, 30 dtk). Nama = nama file, tersimpan di browser. Ketuk chip untuk menyisipkan tag, ▶ untuk tes, × untuk hapus.
- **Volume**: Pelan/Sedang/Keras. **Terapkan SFX** mencampur ulang tanpa generate suara (selama teks naskah tidak berubah).
- **Fallback**: tombol **SFX aktif/mati** mengembalikan perilaku sebelumnya (tag diabaikan, audio polos). Kalau SFX error, otomatis dimatikan dan audio tetap jadi. Kalau `sfx.js` gagal dimuat, semua tetap jalan seperti biasa.
- SFX hanya ada di audio gabungan, bukan di file per adegan.
- Rollback total: revert PR di GitHub, atau Vercel > Deployments > Instant Rollback.

## Di CapCut (HP)
- Impor audio. Atur panjang tiap klip sesuai "gambar … dtk" (sudah termasuk jeda antar adegan, totalnya sama dengan panjang audio).
- CapCut HP tidak bisa impor SRT. Subtitle lewat *Auto captions*.

## File
`index.html`, `studio.html`, `cerita.html` (halaman), `style.css`, `theme.js`, `markup.js`, `core.js` (kode bersama), `studio.js`, `story.js` (khusus halaman), `sfx.js` (efek suara), `vercel.json` (alamat `/studio` dan `/cerita` tanpa `.html`).

## Deploy (dari HP)
1. GitHub: unggah semua file (Add file → Upload files → pilih semua), lalu Commit.
2. Vercel: Add New → Project → pilih repo, Framework Preset = **Other**, tanpa Build Command, Deploy.

## Catatan teknis
- API key hanya disimpan di browser (jika dicentang "Ingat key") dan dikirim langsung ke `generativelanguage.googleapis.com`. Setelah deploy, batasi key ke domain Vercel kamu.
- Suara: `POST /v1beta/interactions`. Rencana visual: `POST /v1beta/models/{model}:generateContent` (default `gemini-3.8-flash`, bisa diganti di bagian "API key").
- MP3 memakai lamejs yang dimuat dari cdnjs saat tombol ditekan (perlu internet). Jika gagal, pakai WAV.
- Memakai kuota API key: **Tes**, **Generate**, **Ulang**, dan **Rencanakan visual**. Impor audio tidak memakai kuota.
