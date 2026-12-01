# POS Kantin — versi langsung jalan di Chrome

Versi ini tidak butuh install Node, tidak butuh terminal, tidak butuh internet.
Cukup buka di browser.

## Cara pakai

1. Extract file zip-nya (klik kanan → Extract All).
2. Buka folder hasil extract.
3. **Dobel-klik `index.html`** — akan terbuka di browser (Chrome / Edge).
4. Masuk dengan akun demo:

   - Username: `kasir`
   - Password: `kasir123`

   Atau klik tab **Buat akun** untuk mendaftar akun sendiri.

Setelah masuk, kamu langsung berada di dashboard kasir: pilih menu, atur jumlah,
isi diskon bila perlu, masukkan uang diterima, lalu klik **Bayar sekarang**.
Struk muncul dan bisa dicetak lewat tombol **Cetak struk** (atau Ctrl+P).

## Di mana datanya disimpan?

Semua data (akun kasir dan riwayat transaksi) disimpan di dalam browser
(localStorage), bukan di server. Artinya:

- Data tetap ada walau browser ditutup, selama kamu memakai browser & profil yang sama.
- Data **hanya ada di komputer ini**; tidak bisa dibuka dari komputer lain.
- Kalau kamu menghapus data browsing (cookie/site data) di browser, data kasir ikut terhapus.
- Buka dengan browser Chrome atau Edge. Firefox juga bisa, tapi tiap file dipisah
  penyimpanannya. Safari memblokir penyimpanan untuk file lokal.

## Isi folder

```
index.html       halaman login & daftar akun   (buka file ini)
dashboard.html   halaman kasir
store.js         "mesin" aplikasi: akun, sesi, menu, transaksi (pakai localStorage)
login.css        tampilan halaman login
app.css          tampilan dashboard + gaya cetak struk
login.js         logika halaman login
app.js           logika kasir (keranjang, bayar, struk, riwayat)
```

## Ingin dipakai beberapa komputer / jadi website online?

Versi berbasis server (folder `pos-kantin`) bisa dijalankan di satu komputer dan
dibuka dari HP/laptop lain di jaringan yang sama, serta datanya tersimpan sebagai file
di komputer itu. Versi Chrome ini cukup untuk pemakaian di satu komputer.
