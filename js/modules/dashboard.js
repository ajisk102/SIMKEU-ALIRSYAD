/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Dashboard Ringkasan
 * File: js/modules/dashboard.js
 * Menangani route: dashboard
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

  window.Modules['dashboard'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;
    const currentYear = new Date().getFullYear();

    let unitOptions = '<option value="ALL">Semua Unit YSAIC (Konsolidasi)</option>';
    CONFIG.UNITS.forEach(function (u) {
      unitOptions += '<option value="' + esc(u.kode_unit) + '">' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    });

    container.innerHTML =
      '<div class="toolbar">' +
      '  <div class="toolbar-group">' +
      '    <strong>Tahun Buku: ' + currentYear + '</strong>' +
      (isSuper
        ? '<select id="dash-unit-filter" class="form-control form-control-sm">' + unitOptions + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit + ' — ' + (user.nama_unit || CONFIG.getUnitName(user.kode_unit))) + '</span>') +
      '  </div>' +
      '  <button id="btn-dash-refresh" class="btn btn-outline btn-sm">Muat Ulang</button>' +
      '</div>' +
      '<div class="stats-grid">' +
      '  <div class="stat-card"><div class="stat-label">Total Saldo Kas Tunai</div><div class="stat-value" id="dash-kas">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Saldo Bank</div><div class="stat-value" id="dash-bank">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Realisasi Pendapatan</div><div class="stat-value" id="dash-pendapatan" style="color:var(--success)">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Realisasi Belanja</div><div class="stat-value" id="dash-belanja" style="color:var(--danger)">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Pengajuan Menunggu Persetujuan</div><div class="stat-value" id="dash-pengajuan">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Persentase Serapan Anggaran</div><div class="stat-value" id="dash-serapan">-</div></div>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-header"><h3 class="card-title">Transaksi Jurnal Terbaru</h3></div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>No. Bukti</th><th>Tanggal</th><th>Unit</th><th>Jenis</th><th>Uraian</th><th class="text-right">Nominal</th></tr></thead>' +
      '      <tbody id="tbody-dash-recent"><tr><td colspan="6" class="text-center text-muted">Memuat ringkasan...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadDashboard() {
      try {
        const res = await ApiService.post('getDashboardSummary', {
          tahun_buku: currentYear,
          kode_unit: selectedUnit
        }, { loaderText: 'Memuat ringkasan dashboard...' });

        const st = res.data.stats || {};
        document.getElementById('dash-kas').textContent = Formatters.currency(st.total_kas);
        document.getElementById('dash-bank').textContent = Formatters.currency(st.total_bank);
        document.getElementById('dash-pendapatan').textContent = Formatters.currency(st.realisasi_pendapatan);
        document.getElementById('dash-belanja').textContent = Formatters.currency(st.realisasi_belanja);
        document.getElementById('dash-pengajuan').textContent = (st.pengajuan_menunggu || 0) + ' Pengajuan';
        document.getElementById('dash-serapan').innerHTML = Formatters.budgetBadge(st.persentase_serapan || 0);

        const recent = res.data.recent_jurnal || [];
        const tbody = document.getElementById('tbody-dash-recent');
        if (recent.length === 0) {
          tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Belum ada transaksi tercatat pada tahun buku ini.</td></tr>';
          return;
        }
        tbody.innerHTML = recent.map(function (r) {
          return (
            '<tr>' +
            '  <td><code>' + esc(r.no_bukti) + '</code></td>' +
            '  <td>' + esc(r.tanggal) + '</td>' +
            '  <td><strong>' + esc(r.kode_unit) + '</strong></td>' +
            '  <td><span class="badge badge-info">' + esc(r.jenis_transaksi) + '</span></td>' +
            '  <td>' + esc(r.uraian) + '</td>' +
            '  <td class="text-right"><strong>' + Formatters.currency(r.nominal) + '</strong></td>' +
            '</tr>'
          );
        }).join('');
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    const unitEl = document.getElementById('dash-unit-filter');
    if (unitEl) {
      unitEl.addEventListener('change', function () {
        selectedUnit = unitEl.value;
        loadDashboard();
      });
    }
    document.getElementById('btn-dash-refresh').addEventListener('click', loadDashboard);

    loadDashboard();
  };
})();
