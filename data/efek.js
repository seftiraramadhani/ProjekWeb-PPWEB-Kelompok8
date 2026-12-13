/* Efek halaman Data (Tim A): lipat-buka bagian, sorotan kursor, angka menghitung naik.
   Hanya mengurus tampilan. Data dan isi bagian dibuat data.js (Tim B), dan skrip ini tidak mengubah datanya. */
(() => {
  const wadah = document.getElementById("bagian");
  if (!wadah) return;
  const kurangGerak = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function hitungNaik(el) {
    const akhir = el.textContent;
    if (kurangGerak || !/\d/.test(akhir)) return;
    const t0 = performance.now(), dur = 900;
    (function frame(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? akhir.replace(/\d+/g, (n) => Math.round(Number(n) * e)) : akhir;
      if (k < 1) requestAnimationFrame(frame);
    })(t0);
  }

  function rapikan(bagian) {
    if (bagian.dataset.siap) return;
    bagian.dataset.siap = "1";
    const kepala = bagian.querySelector(".dt-bagian-kepala");

    // pastikan isi punya pembungkus supaya bisa dilipat dengan mulus
    let isi = bagian.querySelector(":scope > .dt-bagian-isi");
    if (!isi) {
      isi = document.createElement("div");
      isi.className = "dt-bagian-isi";
      [...bagian.children].filter((c) => c !== kepala).forEach((c) => isi.appendChild(c));
      bagian.appendChild(isi);
    }
    if (!isi.querySelector(":scope > .dt-isi-dalam")) {
      const dalam = document.createElement("div");
      dalam.className = "dt-isi-dalam";
      while (isi.firstChild) dalam.appendChild(isi.firstChild);
      isi.appendChild(dalam);
    }

    if (kepala) {
      kepala.tabIndex = 0;
      kepala.setAttribute("role", "button");
      kepala.setAttribute("aria-expanded", "true");
      const ubah = () => {
        const tutup = bagian.classList.toggle("tutup");
        kepala.setAttribute("aria-expanded", String(!tutup));
      };
      kepala.addEventListener("click", ubah);
      kepala.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ubah(); }
      });
      kepala.querySelectorAll(".dt-badge:not(.kosong)").forEach(hitungNaik);
    }

    bagian.addEventListener("pointermove", (e) => {
      const baris = e.target.closest(".dt-baris");
      if (!baris) return;
      const b = baris.getBoundingClientRect();
      baris.style.setProperty("--mx", e.clientX - b.left + "px");
      baris.style.setProperty("--my", e.clientY - b.top + "px");
    });
  }

  const pantau = () => wadah.querySelectorAll(":scope > .dt-bagian").forEach(rapikan);
  new MutationObserver(pantau).observe(wadah, { childList: true });   // hanya anak langsung, supaya tidak berulang
  pantau();
})();
