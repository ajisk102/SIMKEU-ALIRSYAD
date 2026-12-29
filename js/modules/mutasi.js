/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Mutasi Kas & Bank (Khusus DIREKTORAT / SUPERADMIN)
 * File: js/modules/mutasi.js
 * Menangani route: mutasi-kas-bank
 * ============================================================================
 */

window.Modules = window.Modules || {};

(function () {
  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildUnitOptions(selectedUnit) {
    return CONFIG.UNITS.map(function (u) {
      return '<option value="' + esc(u.kode_unit) + '"' + (u.kode_unit === selectedUnit ? ' selected' : '') + '>' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    }).join('');
  }

  window.Modules['mutasi-kas-bank'] = async function (container, user) {
    if (user.role !== 'SUPERADMIN') {
      container.innerHTML = '<div class="alert alert-danger">Akses ditolak. Fitur Mutasi Kas &amp; Bank / Dropping Dana khusus Superadmin Direktorat.</div>';
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    let coaCache = [];
    let approvedPengajuan = [];

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Mutasi Rekening &amp; Dropping Dana Lintas Unit</h3>' +
      '  </div>' +
      '  <form id="form-mutasi">' +
      '    <div class="form-grid">' +
      '      <div class="form-group">' +
      '        <label>Tautkan Pengajuan Anggaran Disetujui (Opsional)</label>' +
      '        <select id="mut-pengajuan" class="form-control"><option value="">-- Mutasi Manual / Non-Pengajuan --</option></select>' +
      '      </div>' +
      '      <div class="form-group">' +
      '        <label>Tanggal Mutasi</label>' +
      '        <input type="date" id="mut-tgl" class="form-control" value="' + today + '" required />' +
      '      </div>' +
      '    </div>' +
      '    <div class="form-grid">' +
      '      <div class="form-group">' +
      '        <label>Unit Asal</label>' +
      '        <select id="mut-unit-asal" class="form-control">' + buildUnitOptions('DIREKTORAT') + '</select>' +
      '      </div>' +
      '      <div class="form-group">' +
      '        <label>Akun Kas/Bank Asal</label>' +
      '        <select id="mut-akun-asal" class="form-control" required></select>' +
      '      </div>' +
      '      <div class="form-group">' +
      '        <label>Unit Tujuan</label>' +
      '        <select id="mut-unit-tujuan" class="form-control">' + buildUnitOptions('UNAIC') + '</select>' +
      '      </div>' +
      '      <div class="form-group">' +
      '        <label>Akun Kas/Bank Tujuan</label>' +
      '        <select id="mut-akun-tujuan" class="form-control" required></select>' +
      '      </div>' +
      '    </div>' +
      '    <div class="form-grid">' +
      '      <div class="form-group">' +
      '        <label>Nominal Mutasi / Dropping (Rp)</label>' +
      '        <input type="number" id="mut-nominal" class="form-control" min="1" required />' +
      '      </div>' +
      '      <div class="form-group">' +
      '        <label>Keterangan Mutasi</label>' +
      '        <input type="text" id="mut-uraian" class="form-control" placeholder="Contoh: Dropping dana operasional bulan berjalan" required />' +
      '      </div>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-primary">Proses Mutasi &amp; Dropping Dana</button>' +
      '  </form>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-header"><h3 class="card-title">Riwayat Mutasi Kas &amp; Bank</h3></div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>No. Bukti</th><th>Tanggal</th><th>Unit</th><th>Akun Debit</th><th>Akun Kredit</th><th>Uraian</th><th class="text-right">Nominal</th></tr></thead>' +
      '      <tbody id="tbody-mutasi"><tr><td colspan="7" class="text-center text-muted">Memuat riwayat mutasi...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    function populateCashBankAccounts(unitCode, selectEl) {
      const list = coaCache.filter(function (c) {
        return c.kode_unit === unitCode && (c.kelompok === 'Kas' || c.kelompok === 'Bank');
      });
      if (list.length === 0) {
        selectEl.innerHTML = '<option value="">-- Belum ada COA Kas/Bank di ' + esc(unitCode) + ' --</option>';
        return;
      }
      selectEl.innerHTML = list.map(function (c) {
        return '<option value="' + esc(c.kode_akun) + '">' + esc(c.kode_akun + ' — ' + c.nama_akun) + '</option>';
      }).join('');
    }

    async function loadInit() {
      try {
        const [coaRes, pgRes, jrnRes] = await Promise.all([
          ApiService.post('getCoaList', { kode_unit: 'ALL' }, { loaderText: 'Memuat data mutasi...' }),
          ApiService.post('getPengajuanList', { kode_unit: 'ALL', status: 'DISETUJUI' }, { showLoader: false }),
          ApiService.post('getJurnalList', { kode_unit: 'ALL', jenis_list: ['MUTASI'] }, { showLoader: false })
        ]);

        coaCache = coaRes.data.coa || [];
        approvedPengajuan = pgRes.data.items || [];

        const pgSelect = document.getElementById('mut-pengajuan');
        pgSelect.innerHTML = '<option value="">-- Mutasi Manual / Non-Pengajuan --</option>' +
          approvedPengajuan.map(function (p) {
            return '<option value="' + esc(p.id_pengajuan) + '">' + esc(p.no_pengajuan + ' | ' + p.kode_unit + ' | ' + Formatters.currency(p.nominal_disetujui)) + '</option>';
          }).join('');

        populateCashBankAccounts(document.getElementById('mut-unit-asal').value, document.getElementById('mut-akun-asal'));
        populateCashBankAccounts(document.getElementById('mut-unit-tujuan').value, document.getElementById('mut-akun-tujuan'));

        const mutasiRows = jrnRes.data.items || [];
        const tbody = document.getElementById('tbody-mutasi');
        if (mutasiRows.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Belum ada riwayat mutasi kas &amp; bank.</td></tr>';
        } else {
          tbody.innerHTML = mutasiRows.map(function (r) {
            return (
              '<tr>' +
              '  <td><code>' + esc(r.no_bukti) + '</code></td>' +
              '  <td>' + esc(r.tanggal) + '</td>' +
              '  <td><strong>' + esc(r.kode_unit) + '</strong></td>' +
              '  <td><code>' + esc(r.akun_debit) + '</code></td>' +
              '  <td><code>' + esc(r.akun_kredit) + '</code></td>' +
              '  <td>' + esc(r.uraian) + '</td>' +
              '  <td class="text-right"><strong>' + Formatters.currency(r.nominal) + '</strong></td>' +
              '</tr>'
            );
          }).join('');
        }
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    document.getElementById('mut-unit-asal').addEventListener('change', function (e) {
      populateCashBankAccounts(e.target.value, document.getElementById('mut-akun-asal'));
    });
    document.getElementById('mut-unit-tujuan').addEventListener('change', function (e) {
      populateCashBankAccounts(e.target.value, document.getElementById('mut-akun-tujuan'));
    });
    document.getElementById('mut-pengajuan').addEventListener('change', function (e) {
      const found = approvedPengajuan.find(function (p) { return p.id_pengajuan === e.target.value; });
      if (found) {
        document.getElementById('mut-unit-tujuan').value = found.kode_unit;
        populateCashBankAccounts(found.kode_unit, document.getElementById('mut-akun-tujuan'));
        document.getElementById('mut-nominal').value = found.nominal_disetujui;
        document.getElementById('mut-uraian').value = 'Pencairan ' + found.no_pengajuan + ': ' + found.keterangan;
      }
    });

    document.getElementById('form-mutasi').addEventListener('submit', async function (e) {
      e.preventDefault();
      const payload = {
        id_pengajuan: document.getElementById('mut-pengajuan').value,
        tanggal: document.getElementById('mut-tgl').value,
        kode_unit_asal: document.getElementById('mut-unit-asal').value,
        akun_asal: document.getElementById('mut-akun-asal').value,
        kode_unit_tujuan: document.getElementById('mut-unit-tujuan').value,
        akun_tujuan: document.getElementById('mut-akun-tujuan').value,
        nominal: Number(document.getElementById('mut-nominal').value),
        uraian: document.getElementById('mut-uraian').value.trim()
      };
      try {
        const res = await ApiService.post('saveMutasi', payload, { loaderText: 'Memproses mutasi dana...' });
        UI.showToast(res.message, 'success');
        document.getElementById('mut-nominal').value = '';
        document.getElementById('mut-uraian').value = '';
        loadInit();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    });

    loadInit();
  };
})();
