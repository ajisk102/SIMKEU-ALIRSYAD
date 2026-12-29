/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Laporan Keuangan (Ekspor Excel & Cetak PDF Berkop Surat)
 * File: js/modules/laporan.js
 * Menangani route:
 *   - laporan-harian     (Laporan Harian Kas & Bank)
 *   - laporan-realisasi  (Laporan Realisasi Anggaran RAPBS)
 * ============================================================================
 */

window.Modules = window.Modules || {};

(function () {
  const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildUnitOptions(selectedUnit, includeAll) {
    let html = includeAll ? '<option value="ALL"' + (selectedUnit === 'ALL' ? ' selected' : '') + '>Semua Unit YSAIC (Konsolidasi)</option>' : '';
    CONFIG.UNITS.forEach(function (u) {
      const sel = u.kode_unit === selectedUnit ? ' selected' : '';
      html += '<option value="' + esc(u.kode_unit) + '"' + sel + '>' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    });
    return html;
  }

  function buildPrintKopHtml(unitCode, title, subtitle) {
    const unitName = unitCode === 'ALL'
      ? 'KONSOLIDASI SELURUH UNIT YAYASAN SOSIAL AL-IRSYAD CILACAP'
      : CONFIG.getUnitName(unitCode).toUpperCase();
    return (
      '<div class="print-only hidden" style="text-align:center;border-bottom:2px solid #000;padding-bottom:10px;margin-bottom:16px;">' +
      '  <div style="font-size:13pt;font-weight:700;">YAYASAN SOSIAL AL-IRSYAD CILACAP (YSAIC)</div>' +
      '  <div style="font-size:11pt;font-weight:600;">' + esc(unitName) + '</div>' +
      '  <div style="font-size:12pt;font-weight:700;margin-top:6px;">' + esc(title) + '</div>' +
      '  <div style="font-size:9.5pt;">' + esc(subtitle) + '</div>' +
      '</div>'
    );
  }

  /* ========================================================================
     1. LAPORAN HARIAN KAS & BANK
     ======================================================================== */
  window.Modules['laporan-harian'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = user.kode_unit;
    const today = new Date().toISOString().slice(0, 10);
    const firstOfMonth = today.slice(0, 8) + '01';
    let coaCache = [];
    let reportData = null;

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header no-print">' +
      '    <h3 class="card-title">Laporan Harian Kas &amp; Bank</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-exp-harian" class="btn btn-success btn-sm" disabled>Export Excel</button>' +
      '      <button id="btn-prt-harian" class="btn btn-outline btn-sm" onclick="window.print()">Cetak PDF</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar no-print">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="lh-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, false) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="lh-akun" class="form-control form-control-sm"><option value="">Memuat akun...</option></select>' +
      '      <input type="date" id="lh-mulai" class="form-control form-control-sm" value="' + firstOfMonth + '" />' +
      '      <span>s.d.</span>' +
      '      <input type="date" id="lh-akhir" class="form-control form-control-sm" value="' + today + '" />' +
      '      <button id="btn-load-harian" class="btn btn-primary btn-sm">Tampilkan Laporan</button>' +
      '    </div>' +
      '  </div>' +
      '  <div id="lh-kop-container"></div>' +
      '  <div class="stats-grid">' +
      '    <div class="stat-card"><div class="stat-label">Saldo Awal Periode</div><div class="stat-value" id="lh-saldo-awal">-</div></div>' +
      '    <div class="stat-card"><div class="stat-label">Total Debit (Masuk)</div><div class="stat-value" id="lh-tot-debit" style="color:var(--success)">-</div></div>' +
      '    <div class="stat-card"><div class="stat-label">Total Kredit (Keluar)</div><div class="stat-value" id="lh-tot-kredit" style="color:var(--danger)">-</div></div>' +
      '    <div class="stat-card"><div class="stat-label">Saldo Akhir</div><div class="stat-value" id="lh-saldo-akhir">-</div></div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Tanggal</th><th>No. Bukti</th><th>Uraian</th><th class="text-right">Debit</th><th class="text-right">Kredit</th><th class="text-right">Saldo</th></tr></thead>' +
      '      <tbody id="tbody-lh"><tr><td colspan="6" class="text-center text-muted">Pilih akun Kas/Bank lalu klik Tampilkan Laporan.</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    function populateAkun(uCode) {
      const list = coaCache.filter(function (c) {
        return c.kode_unit === uCode && (c.kelompok === 'Kas' || c.kelompok === 'Bank');
      });
      const sel = document.getElementById('lh-akun');
      if (list.length === 0) {
        sel.innerHTML = '<option value="">-- Belum ada COA Kas/Bank --</option>';
        return;
      }
      sel.innerHTML = list.map(function (c) {
        return '<option value="' + esc(c.kode_akun) + '">' + esc(c.kode_akun + ' — ' + c.nama_akun) + '</option>';
      }).join('');
    }

    async function loadCoa() {
      try {
        const res = await ApiService.post('getCoaList', { kode_unit: isSuper ? 'ALL' : user.kode_unit }, { loaderText: 'Memuat daftar akun Kas/Bank...' });
        coaCache = res.data.coa || [];
        populateAkun(selectedUnit);
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    async function loadLaporan() {
      const kodeAkun = document.getElementById('lh-akun').value;
      const tglMulai = document.getElementById('lh-mulai').value;
      const tglAkhir = document.getElementById('lh-akhir').value;
      if (!kodeAkun) {
        UI.showToast('Pilih akun Kas/Bank terlebih dahulu.', 'warning');
        return;
      }

      try {
        const res = await ApiService.post('getLaporanHarian', {
          kode_unit: selectedUnit,
          kode_akun: kodeAkun,
          tgl_mulai: tglMulai,
          tgl_akhir: tglAkhir
        }, { loaderText: 'Menyusun Laporan Harian...' });

        reportData = res.data;
        document.getElementById('lh-kop-container').innerHTML = buildPrintKopHtml(
          selectedUnit,
          'LAPORAN HARIAN KAS & BANK (' + kodeAkun + ')',
          'Periode: ' + tglMulai + ' s.d. ' + tglAkhir
        );

        document.getElementById('lh-saldo-awal').textContent = Formatters.currency(reportData.saldo_awal);
        document.getElementById('lh-tot-debit').textContent = Formatters.currency(reportData.total_debit);
        document.getElementById('lh-tot-kredit').textContent = Formatters.currency(reportData.total_kredit);
        document.getElementById('lh-saldo-akhir').textContent = Formatters.currency(reportData.saldo_akhir);
        document.getElementById('btn-exp-harian').disabled = false;

        const tbody = document.getElementById('tbody-lh');
        const items = reportData.items || [];
        if (items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Tidak ada mutasi transaksi pada periode ini.</td></tr>';
          return;
        }

        tbody.innerHTML = items.map(function (r) {
          return (
            '<tr>' +
            '  <td>' + esc(r.tanggal) + '</td>' +
            '  <td><code>' + esc(r.no_bukti) + '</code></td>' +
            '  <td>' + esc(r.uraian) + '</td>' +
            '  <td class="text-right">' + Formatters.number(r.debit) + '</td>' +
            '  <td class="text-right">' + Formatters.number(r.kredit) + '</td>' +
            '  <td class="text-right"><strong>' + Formatters.number(r.saldo) + '</strong></td>' +
            '</tr>'
          );
        }).join('');
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    const unitEl = document.getElementById('lh-unit');
    if (unitEl) {
      unitEl.addEventListener('change', function () {
        selectedUnit = unitEl.value;
        populateAkun(selectedUnit);
      });
    }
    document.getElementById('btn-load-harian').addEventListener('click', loadLaporan);

    document.getElementById('btn-exp-harian').addEventListener('click', function () {
      if (!reportData || typeof XLSX === 'undefined') return;
      const rows = (reportData.items || []).map(function (r) {
        return {
          Tanggal: r.tanggal,
          No_Bukti: r.no_bukti,
          Uraian: r.uraian,
          Debit: r.debit,
          Kredit: r.kredit,
          Saldo: r.saldo
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Laporan_Harian');
      XLSX.writeFile(wb, 'Laporan_Harian_' + reportData.kode_unit + '_' + reportData.kode_akun + '.xlsx');
    });

    loadCoa();
  };

  /* ========================================================================
     2. LAPORAN REALISASI ANGGARAN (RAPBS)
     ======================================================================== */
  window.Modules['laporan-realisasi'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;
    let selectedYear = new Date().getFullYear();
    let selectedMonth = new Date().getMonth() + 1;
    let reportItems = [];

    let yearOpts = '';
    for (let y = selectedYear - 2; y <= selectedYear + 2; y++) {
      yearOpts += '<option value="' + y + '"' + (y === selectedYear ? ' selected' : '') + '>' + y + '</option>';
    }
    const monthOpts = NAMA_BULAN.map(function (nm, idx) {
      const m = idx + 1;
      return '<option value="' + m + '"' + (m === selectedMonth ? ' selected' : '') + '>' + nm + '</option>';
    }).join('');

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header no-print">' +
      '    <h3 class="card-title">Laporan Realisasi Anggaran (RAPBS)</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-exp-realisasi" class="btn btn-success btn-sm">Export Excel</button>' +
      '      <button class="btn btn-outline btn-sm" onclick="window.print()">Cetak PDF</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar no-print">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="lr-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="lr-tahun" class="form-control form-control-sm">' + yearOpts + '</select>' +
      '      <select id="lr-bulan" class="form-control form-control-sm">' + monthOpts + '</select>' +
      '    </div>' +
      '  </div>' +
      '  <div id="lr-kop-container"></div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Jenis</th><th>Unit</th><th>Kode &amp; Nama Akun</th><th class="text-right">Pagu RAPBS</th><th class="text-right">Realisasi Bulan Ini</th><th class="text-right">Realisasi s.d. Bulan Ini</th><th class="text-right">Sisa Pagu</th><th class="text-right">% Serapan</th></tr></thead>' +
      '      <tbody id="tbody-lr"><tr><td colspan="8" class="text-center text-muted">Menyusun laporan realisasi...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadRealisasi() {
      try {
        const res = await ApiService.post('getLaporanRealisasi', {
          kode_unit: selectedUnit,
          tahun_buku: selectedYear,
          bulan: selectedMonth
        }, { loaderText: 'Menyusun Laporan Realisasi...' });

        reportItems = res.data.items || [];
        document.getElementById('lr-kop-container').innerHTML = buildPrintKopHtml(
          selectedUnit,
          'LAPORAN REALISASI ANGGARAN (RAPBS)',
          'Bulan: ' + NAMA_BULAN[selectedMonth - 1] + ' ' + selectedYear
        );

        const tbody = document.getElementById('tbody-lr');
        if (reportItems.length === 0) {
          tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Belum ada data anggaran atau realisasi untuk periode ini.</td></tr>';
          return;
        }

        tbody.innerHTML = reportItems.map(function (r) {
          return (
            '<tr>' +
            '  <td><span class="badge ' + (r.jenis_anggaran === 'PENDAPATAN' ? 'badge-aman' : 'badge-info') + '">' + esc(r.jenis_anggaran) + '</span></td>' +
            '  <td><strong>' + esc(r.kode_unit) + '</strong></td>' +
            '  <td><code>' + esc(r.kode_akun) + '</code> — ' + esc(r.nama_akun) + '</td>' +
            '  <td class="text-right">' + Formatters.number(r.pagu_rapbs) + '</td>' +
            '  <td class="text-right">' + Formatters.number(r.realisasi_bulan_ini) + '</td>' +
            '  <td class="text-right"><strong>' + Formatters.number(r.realisasi_sd_bulan_ini) + '</strong></td>' +
            '  <td class="text-right">' + Formatters.number(r.sisa_pagu) + '</td>' +
            '  <td class="text-right">' + r.persentase.toFixed(1) + '%</td>' +
            '</tr>'
          );
        }).join('');
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    const unitEl = document.getElementById('lr-unit');
    if (unitEl) {
      unitEl.addEventListener('change', function () {
        selectedUnit = unitEl.value;
        loadRealisasi();
      });
    }
    document.getElementById('lr-tahun').addEventListener('change', function (e) {
      selectedYear = Number(e.target.value);
      loadRealisasi();
    });
    document.getElementById('lr-bulan').addEventListener('change', function (e) {
      selectedMonth = Number(e.target.value);
      loadRealisasi();
    });

    document.getElementById('btn-exp-realisasi').addEventListener('click', function () {
      if (reportItems.length === 0 || typeof XLSX === 'undefined') return;
      const rows = reportItems.map(function (r) {
        return {
          Jenis: r.jenis_anggaran,
          Unit: r.kode_unit,
          Kode_Akun: r.kode_akun,
          Nama_Akun: r.nama_akun,
          Pagu_RAPBS: r.pagu_rapbs,
          Realisasi_Bulan_Ini: r.realisasi_bulan_ini,
          Realisasi_SD_Bulan_Ini: r.realisasi_sd_bulan_ini,
          Sisa_Pagu: r.sisa_pagu,
          Persentase_Serapan: r.persentase
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Realisasi_RAPBS');
      XLSX.writeFile(wb, 'Laporan_Realisasi_' + selectedUnit + '_' + selectedYear + '_' + selectedMonth + '.xlsx');
    });

    loadRealisasi();
  };
})();
