/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Aktiva Tetap
 * File: js/modules/aktiva.js
 * Menangani route: aktiva
 * ============================================================================
 */

window.Modules = window.Modules || {};

(function () {
  const KONDISI_LIST = ['BAIK', 'RUSAK RINGAN', 'RUSAK BERAT'];

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildUnitOptions(selectedUnit, includeAll) {
    let html = includeAll ? '<option value="ALL"' + (selectedUnit === 'ALL' ? ' selected' : '') + '>Semua Unit</option>' : '';
    CONFIG.UNITS.forEach(function (u) {
      const sel = u.kode_unit === selectedUnit ? ' selected' : '';
      html += '<option value="' + esc(u.kode_unit) + '"' + sel + '>' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    });
    return html;
  }

  window.Modules['aktiva'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;
    let listCache = [];

    container.innerHTML =
      '<div class="stats-grid">' +
      '  <div class="stat-card"><div class="stat-label">Total Jenis / Item Aset</div><div class="stat-value" id="ast-tot-item">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Kuantitas Fisik</div><div class="stat-value" id="ast-tot-qty">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Nilai Perolehan</div><div class="stat-value" id="ast-tot-nilai">-</div></div>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Daftar Inventaris Aktiva Tetap</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-add-aktiva" class="btn btn-primary btn-sm">+ Tambah Aset</button>' +
      '      <button class="btn btn-outline btn-sm no-print" onclick="window.print()">Cetak Daftar</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar no-print">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="ast-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="ast-kondisi" class="form-control form-control-sm">' +
      '        <option value="ALL">Semua Kondisi</option>' +
      KONDISI_LIST.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('') +
      '      </select>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Unit</th><th>Kode Barang</th><th>Nama Aset</th><th>Tgl Perolehan</th><th class="text-right">Jumlah</th><th class="text-right">Nilai Perolehan</th><th>Kondisi</th><th class="text-center no-print">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-aktiva"><tr><td colspan="8" class="text-center text-muted">Memuat data aktiva...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadAktiva() {
      try {
        const res = await ApiService.post('getAktivaList', { kode_unit: selectedUnit }, { loaderText: 'Memuat Aktiva Tetap...' });
        listCache = res.data.items || [];
        renderTable();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderTable() {
      const kondisiFilter = document.getElementById('ast-kondisi').value;
      const filtered = listCache.filter(function (a) {
        return kondisiFilter === 'ALL' || a.kondisi === kondisiFilter;
      });

      let totQty = 0;
      let totNilai = 0;
      filtered.forEach(function (a) {
        totQty += a.jumlah;
        totNilai += a.nilai_perolehan;
      });

      document.getElementById('ast-tot-item').textContent = filtered.length + ' Item';
      document.getElementById('ast-tot-qty').textContent = Formatters.number(totQty);
      document.getElementById('ast-tot-nilai').textContent = Formatters.currency(totNilai);

      const tbody = document.getElementById('tbody-aktiva');
      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Belum ada data aktiva tetap.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.map(function (a) {
        const badgeCls = a.kondisi === 'BAIK' ? 'badge-aman' : (a.kondisi === 'RUSAK RINGAN' ? 'badge-waspada' : 'badge-overbudget');
        return (
          '<tr>' +
          '  <td><strong>' + esc(a.kode_unit) + '</strong></td>' +
          '  <td><code>' + esc(a.kode_barang) + '</code></td>' +
          '  <td>' + esc(a.nama_aset) + (a.keterangan ? '<br /><small class="text-muted">' + esc(a.keterangan) + '</small>' : '') + '</td>' +
          '  <td>' + esc(a.tgl_perolehan) + '</td>' +
          '  <td class="text-right">' + Formatters.number(a.jumlah) + '</td>' +
          '  <td class="text-right"><strong>' + Formatters.currency(a.nilai_perolehan) + '</strong></td>' +
          '  <td><span class="badge ' + badgeCls + '">' + esc(a.kondisi) + '</span></td>' +
          '  <td class="text-center no-print">' +
          '    <button class="btn btn-outline btn-sm btn-edit-ast" data-id="' + esc(a.id_aset) + '">Edit</button> ' +
          '    <button class="btn btn-outline-danger btn-sm btn-del-ast" data-id="' + esc(a.id_aset) + '">Hapus</button>' +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-ast').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const found = listCache.find(function (x) { return x.id_aset === btn.getAttribute('data-id'); });
          if (found) openModal(found);
        });
      });
      tbody.querySelectorAll('.btn-del-ast').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          if (!confirm('Hapus data aktiva tetap ini?')) return;
          try {
            const res = await ApiService.post('deleteAktiva', { id_aset: btn.getAttribute('data-id') }, { loaderText: 'Menghapus aset...' });
            UI.showToast(res.message, 'success');
            loadAktiva();
          } catch (err) {
            UI.showToast(err.message, 'error');
          }
        });
      });
    }

    function openModal(item) {
      const targetUnit = item ? item.kode_unit : (selectedUnit === 'ALL' ? user.kode_unit : selectedUnit);
      const today = new Date().toISOString().slice(0, 10);
      const body =
        '<form id="form-aktiva">' +
        '  <div class="form-grid">' +
        '    <div class="form-group"><label>Unit Kerja</label>' +
        (isSuper
          ? '<select id="ast-m-unit" class="form-control">' + buildUnitOptions(targetUnit, false) + '</select>'
          : '<input type="text" id="ast-m-unit" class="form-control" value="' + esc(user.kode_unit) + '" readonly />') +
        '    </div>' +
        '    <div class="form-group"><label>Kode Barang</label><input type="text" id="ast-m-kode" class="form-control" value="' + esc(item ? item.kode_barang : '') + '" required /></div>' +
        '  </div>' +
        '  <div class="form-group"><label>Nama Aset</label><input type="text" id="ast-m-nama" class="form-control" value="' + esc(item ? item.nama_aset : '') + '" required /></div>' +
        '  <div class="form-grid">' +
        '    <div class="form-group"><label>Tgl Perolehan</label><input type="date" id="ast-m-tgl" class="form-control" value="' + esc(item ? item.tgl_perolehan : today) + '" /></div>' +
        '    <div class="form-group"><label>Jumlah</label><input type="number" id="ast-m-jml" class="form-control" min="1" value="' + (item ? item.jumlah : 1) + '" required /></div>' +
        '    <div class="form-group"><label>Total Nilai Perolehan (Rp)</label><input type="number" id="ast-m-nilai" class="form-control" min="0" value="' + (item ? item.nilai_perolehan : 0) + '" required /></div>' +
        '  </div>' +
        '  <div class="form-group"><label>Kondisi</label><select id="ast-m-kondisi" class="form-control">' +
        KONDISI_LIST.map(function (k) {
          return '<option value="' + k + '"' + (item && item.kondisi === k ? ' selected' : '') + '>' + k + '</option>';
        }).join('') +
        '  </select></div>' +
        '  <div class="form-group"><label>Keterangan</label><input type="text" id="ast-m-ket" class="form-control" value="' + esc(item ? item.keterangan : '') + '" /></div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-aktiva" class="btn btn-primary">Simpan</button>';

      UI.openModal(item ? 'Edit Aktiva Tetap' : 'Tambah Aktiva Tetap', body, footer);

      document.getElementById('btn-save-aktiva').addEventListener('click', async function () {
        const payload = {
          id_aset: item ? item.id_aset : '',
          kode_unit: document.getElementById('ast-m-unit').value,
          kode_barang: document.getElementById('ast-m-kode').value.trim(),
          nama_aset: document.getElementById('ast-m-nama').value.trim(),
          tgl_perolehan: document.getElementById('ast-m-tgl').value,
          jumlah: Number(document.getElementById('ast-m-jml').value),
          nilai_perolehan: Number(document.getElementById('ast-m-nilai').value),
          kondisi: document.getElementById('ast-m-kondisi').value,
          keterangan: document.getElementById('ast-m-ket').value.trim()
        };
        try {
          const res = await ApiService.post('saveAktiva', payload, { loaderText: 'Menyimpan data aktiva...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadAktiva();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('btn-add-aktiva').addEventListener('click', function () { openModal(null); });
    document.getElementById('ast-kondisi').addEventListener('change', renderTable);
    const unitEl = document.getElementById('ast-unit');
    if (unitEl) {
      unitEl.addEventListener('change', function () {
        selectedUnit = unitEl.value;
        loadAktiva();
      });
    }

    loadAktiva();
  };
})();
