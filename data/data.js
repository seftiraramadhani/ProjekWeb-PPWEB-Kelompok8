/* Halaman Data Kelompok: tiga bagian (Spin Putar, Gacha, Detektif) (Tim B)
   Membaca api/ambil_data.php?semua=1 */

const $ = (id) => document.getElementById(id);

const BAGIAN = [
  { kunci: "putar", judul: "Spin Putar", anggota: true,
    kosong: "Belum ada hasil Spin Putar yang tersimpan.", tombol: "Ke Spin Putar", tujuan: "../spin/" },
  { kunci: "gacha", judul: "Spin Gacha", anggota: false,
    kosong: "Belum ada hasil Gacha yang tersimpan.", tombol: "Ke Spin Gacha", tujuan: "../gacha/" },
  { kunci: "detektif", judul: "Detektif", anggota: true,
    kosong: "Belum ada hasil Detektif yang tersimpan.", tombol: "Ke Detektif", tujuan: "../detektif/" },
];

function el(tag, kelas, teks) {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks !== undefined) e.textContent = teks;
  return e;
}

function tampilPesan(teks) {
  const bagian = $("bagian");
  if (bagian) bagian.replaceChildren();
  $("pesan").textContent = teks;
  $("pesan").hidden = false;
}

function buatBaris(k, i, tampilAnggota) {
  const baris = el("div", "dt-baris");
  const medali = el("span", "dt-medali" + (i < 3 ? " m" + (i + 1) : ""), String(i + 1));
  const nama = el("span", "nama", k.nama);
  const wadah = el("div", "dt-anggota");

  if (tampilAnggota) {
    if (k.anggota.length === 0) {
      wadah.appendChild(el("span", "chip", "Belum ada anggota"));
    }
    k.anggota.forEach((a) => {
      wadah.appendChild(el("span", "chip" + (a.ketua ? " ketua" : ""), a.ketua ? a.nama + " (ketua)" : a.nama));
    });
  }
  baris.append(medali, nama, wadah);
  return baris;
}

function buatKosong(b, d) {
  const kotak = el("div", "dt-kosong");
  let teks = b.kosong;
  let tombol = b.tombol;
  let tujuan = b.tujuan;

  // Gacha mengambil kelompok dari Spin Putar, jadi Spin harus selesai dulu
  if (b.kunci === "gacha" && !d.putar) {
    teks = "Gacha mengambil kelompok dari Spin Putar. Selesaikan Spin Putar dulu.";
    tombol = "Ke Spin Putar";
    tujuan = "../spin/";
  }

  kotak.appendChild(el("p", "", teks));
  const link = el("a", "btn-pill", tombol);
  link.href = tujuan;
  kotak.appendChild(link);
  kotak.appendChild(el("p", "muted", "Sudah dimainkan? Pastikan klik Simpan hasil di halamannya."));
  return kotak;
}

function buatBagian(b, data, semua) {
  const bagian = el("section", "dt-bagian");
  const kepala = el("div", "dt-bagian-kepala");
  kepala.appendChild(el("h2", "", b.judul));

  if (!data) {
    kepala.appendChild(el("span", "dt-badge kosong", "Kosong"));
    bagian.append(kepala, buatKosong(b, semua));
    return bagian;
  }

  let ringkas = data.jumlah_kelompok + " kelompok";
  if (b.anggota) ringkas += " \u00b7 " + data.jumlah_anggota + " anggota";
  kepala.appendChild(el("span", "dt-badge", ringkas));

  const waktu = new Date(String(data.sesi.waktu).replace(" ", "T"));
  if (!isNaN(waktu)) kepala.appendChild(el("span", "muted", waktu.toLocaleString("id-ID")));

  bagian.appendChild(kepala);
  data.kelompok.forEach((k, i) => bagian.appendChild(buatBaris(k, i, b.anggota)));
  return bagian;
}

function render(d) {
  $("pesan").hidden = true;
  $("bagian").replaceChildren(...BAGIAN.map((b) => buatBagian(b, d[b.kunci], d)));
}

async function muat() {
  try {
    const res = await fetch("../api/ambil_data.php?semua=1");
    if (res.status === 401) return tampilPesan("Kamu belum masuk. Silakan login dulu.");
    const d = await res.json();
    if (!d.ok) return tampilPesan(d.pesan || "Gagal mengambil data.");
    if (d.tamu) return tampilPesan("Mode tamu: hasil tidak disimpan. Masuk dengan akun untuk melihat data.");
    render(d);
  } catch (e) {
    tampilPesan("Tidak bisa menghubungi server.");
  }
}

async function hapusSemua() {
  if (!confirm("Hapus SEMUA data hasil kelompok milikmu? Ini tidak bisa dibatalkan.")) return;
  try {
    const res = await fetch("../api/hapus_data.php", { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok || !d.ok) return alert(d.pesan || "Gagal menghapus data.");
    await muat();
  } catch (e) {
    alert("Tidak bisa menghapus data.");
  }
}

const tombolHapus = $("btnHapus");
if (tombolHapus) tombolHapus.addEventListener("click", hapusSemua);
muat();