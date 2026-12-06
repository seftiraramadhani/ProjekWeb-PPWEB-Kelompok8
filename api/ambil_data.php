<?php
require 'db.php';
session_start();

function balas($kode, $isi) {
  http_response_code($kode);
  echo json_encode($isi);
  exit;
}

if (!isset($_SESSION['username'])) {
  balas(401, ['ok'=>false, 'pesan'=>'Silakan masuk dulu.']);
}

$semua = isset($_GET['semua']);   // ?semua=1 -> hasil terbaru per jenis

$kosong = ['ok'=>true, 'tamu'=>false, 'sesi'=>null, 'urutan_dari'=>null,
           'jumlah_kelompok'=>0, 'jumlah_anggota'=>0, 'kelompok'=>[]];

// Tamu tidak punya data tersimpan
if (!empty($_SESSION['tamu'])) {
  if ($semua) {
    balas(200, ['ok'=>true, 'tamu'=>true, 'putar'=>null, 'gacha'=>null, 'detektif'=>null]);
  }
  $kosong['tamu'] = true;
  balas(200, $kosong);
}

$userId = $_SESSION['user_id'];
$sesiId = isset($_GET['sesi_id']) ? (int)$_GET['sesi_id'] : 0;

// Sesi terbaru milik user ini. $gacha=true: hanya gacha, false: selain gacha.
function sesiTerbaru($pdo, $userId, $gacha) {
  $op = $gacha ? '=' : '<>';
  $q = $pdo->prepare("SELECT id, jenis, created_at FROM sesi_spin
                      WHERE user_id = ? AND jenis $op 'gacha' ORDER BY id DESC LIMIT 1");
  $q->execute([$userId]);
  return $q->fetch() ?: null;
}

// Sesi terbaru untuk satu jenis tertentu (putar, gacha, atau detektif)
function sesiJenis($pdo, $userId, $jenis) {
  $q = $pdo->prepare("SELECT id, jenis, created_at FROM sesi_spin
                      WHERE user_id = ? AND jenis = ? ORDER BY id DESC LIMIT 1");
  $q->execute([$userId, $jenis]);
  return $q->fetch() ?: null;
}

// Kelompokkan baris satu sesi per nama kelompok. Baris penanda gacha (nama kosong)
// membuat kelompoknya tampil, tapi tidak dihitung sebagai anggota.
function bacaKelompok($pdo, $sesiId) {
  $q = $pdo->prepare("SELECT nama_kelompok, nama_anggota, is_ketua, urutan_tampil
                      FROM hasil_kelompok WHERE sesi_id = ? ORDER BY is_ketua DESC, id");
  $q->execute([$sesiId]);
  $hasil = [];
  foreach ($q->fetchAll() as $b) {
    $nama = $b['nama_kelompok'];
    if (!isset($hasil[$nama])) {
      $hasil[$nama] = ['nama'=>$nama, 'urutan'=>$b['urutan_tampil'] !== null ? (int)$b['urutan_tampil'] : null, 'anggota'=>[]];
    }
    if ($b['nama_anggota'] === '') continue;
    $hasil[$nama]['anggota'][] = ['nama'=>$b['nama_anggota'], 'ketua'=>(bool)$b['is_ketua']];
  }
  return $hasil;
}

function infoSesi($s) {
  return ['id'=>(int)$s['id'], 'jenis'=>$s['jenis'], 'waktu'=>$s['created_at']];
}

// Urut menurut urutan tampil (yang belum punya urutan di paling bawah)
function urutkan($kel) {
  $daftar = array_values($kel);
  usort($daftar, function ($a, $b) {
    $ua = $a['urutan'] ?? PHP_INT_MAX;
    $ub = $b['urutan'] ?? PHP_INT_MAX;
    return $ua <=> $ub ?: strnatcmp($a['nama'], $b['nama']);
  });
  return $daftar;
}

// Satu sesi menjadi satu paket data. Kalau sesinya tidak ada: null.
function rakitSesi($pdo, $sesi) {
  if (!$sesi) return null;
  $daftar = urutkan(bacaKelompok($pdo, $sesi['id']));
  $jumlahAnggota = 0;
  foreach ($daftar as $k) $jumlahAnggota += count($k['anggota']);
  return [
    'sesi'            => infoSesi($sesi),
    'jumlah_kelompok' => count($daftar),
    'jumlah_anggota'  => $jumlahAnggota,
    'kelompok'        => $daftar,
  ];
}

try {
  // Mode baru: hasil terbaru per jenis, tanpa penggabungan
  if ($semua) {
    balas(200, [
      'ok'       => true,
      'tamu'     => false,
      'putar'    => rakitSesi($pdo, sesiJenis($pdo, $userId, 'putar')),
      'gacha'    => rakitSesi($pdo, sesiJenis($pdo, $userId, 'gacha')),
      'detektif' => rakitSesi($pdo, sesiJenis($pdo, $userId, 'detektif')),
    ]);
  }

  // Mode lama (tidak diubah): tampilan gabungan atau satu sesi tertentu
  $urutanDari = null;

  if ($sesiId > 0) {
    $q = $pdo->prepare("SELECT id, jenis, created_at FROM sesi_spin WHERE id = ? AND user_id = ?");
    $q->execute([$sesiId, $userId]);
    $utama = $q->fetch() ?: null;
    if (!$utama) balas(200, $kosong);
    $kel = bacaKelompok($pdo, $utama['id']);
  } else {
    $anggotaSesi = sesiTerbaru($pdo, $userId, false);
    $gachaSesi   = sesiTerbaru($pdo, $userId, true);
    $utama = $anggotaSesi ?: $gachaSesi;
    if (!$utama) balas(200, $kosong);

    $kel = bacaKelompok($pdo, $utama['id']);

    if ($anggotaSesi && $gachaSesi) {
      foreach ($kel as &$k) { $k['urutan'] = null; }
      unset($k);
      foreach (bacaKelompok($pdo, $gachaSesi['id']) as $nama => $gk) {
        if (isset($kel[$nama])) {
          $kel[$nama]['urutan'] = $gk['urutan'];
        } else {
          $kel[$nama] = ['nama'=>$nama, 'urutan'=>$gk['urutan'], 'anggota'=>[]];
        }
      }
      $urutanDari = infoSesi($gachaSesi);
    }
  }

  $daftar = urutkan($kel);
  $jumlahAnggota = 0;
  foreach ($daftar as $k) $jumlahAnggota += count($k['anggota']);

  balas(200, [
    'ok'              => true,
    'tamu'            => false,
    'sesi'            => infoSesi($utama),
    'urutan_dari'     => $urutanDari,
    'jumlah_kelompok' => count($daftar),
    'jumlah_anggota'  => $jumlahAnggota,
    'kelompok'        => $daftar,
  ]);
} catch (Throwable $e) {
  balas(500, ['ok'=>false, 'pesan'=>'Gagal mengambil data.']);
}