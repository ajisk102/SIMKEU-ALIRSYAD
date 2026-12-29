/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Master Data & Saldo Awal
 * File: js/modules/master.js
 * Menangani route:
 *   - master-unit  (Khusus SUPERADMIN)
 *   - master-coa   (CRUD satuan, Bulk Edit, & Impor Excel SheetJS)
 *   - master-user  (Khusus SUPERADMIN, termasuk Reset Password)
 *   - saldo-awal   (Input Saldo Awal per Unit & Tahun Buku)
 * ============================================================================
 */

window.Modules = window.Modules || {};

(function () {
  const COA_KELOMPOK = ['Kas', 'Bank', 'Aset', 'Kewajiban', 'Modal', 'Pendapatan', 'Beban'];
  const SALDO_NORMAL = ['DEBIT', 'KREDIT'];

  function esc(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildUnitOptions(selectedUnit, includeAll) {
    let html = includeAll ? '<option value="ALL"' + (selectedUnit === 'ALL' ? ' selected' : '') + '>Semua Unit (12 Unit)</option>' : '';
    CONFIG.UNITS.forEach(function (u) {
      const sel = u.kode_unit === selectedUnit ? ' selected' : '';
      html += '<option value="' + esc(u.kode_unit) + '"' + sel + '>' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    });
    return html;
  }

  /* ========================================================================
     1. MASTER UNIT (SUPERADMIN)
     ======================================================================== */
  window.Modules['master-unit'] = async function (container, user) {
    if (user.role !== 'SUPERADMIN') {
      container.innerHTML = '<div class="alert alert-danger">Akses ditolak. Halaman ini khusus Superadmin Direktorat.</div>';
      return;
    }

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Daftar Unit Kerja YSAIC</h3>' +
      '    <button id="btn-add-unit" class="btn btn-primary btn-sm">+ Tambah Unit</button>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>No</th><th>Kode Unit</th><th>Nama Unit Resmi</th><th>Kategori</th><th>Status</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-master-unit"><tr><td colspan="6" class="text-center text-muted">Memuat data...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    let unitsCache = [];

    async function loadUnits() {
      try {
        const res = await ApiService.post('getUnits', {}, { loaderText: 'Memuat Master Unit...' });
        unitsCache = res.data.units || [];
        renderUnitRows();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderUnitRows() {
      const tbody = document.getElementById('tbody-master-unit');
      if (!tbody) return;
      if (unitsCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Belum ada data unit.</td></tr>';
        return;
      }
      tbody.innerHTML = unitsCache.map(function (u, idx) {
        const statusBadge = u.status === 'AKTIF'
          ? '<span class="badge badge-aman">AKTIF</span>'
          : '<span class="badge badge-overbudget">' + esc(u.status) + '</span>';
        return (
          '<tr>' +
          '  <td>' + (idx + 1) + '</td>' +
          '  <td><strong>' + esc(u.kode_unit) + '</strong></td>' +
          '  <td>' + esc(u.nama_unit) + '</td>' +
          '  <td>' + esc(u.kategori) + '</td>' +
          '  <td>' + statusBadge + '</td>' +
          '  <td class="text-center"><button class="btn btn-outline btn-sm btn-edit-unit" data-code="' + esc(u.kode_unit) + '">Edit</button></td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-unit').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const code = btn.getAttribute('data-code');
          const found = unitsCache.find(function (x) { return x.kode_unit === code; });
          if (found) openUnitModal(found);
        });
      });
    }

    function openUnitModal(unit) {
      const isEdit = Boolean(unit);
      const body =
        '<form id="form-unit">' +
        '  <div class="form-group">' +
        '    <label>Kode Unit</label>' +
        '    <input type="text" id="unit-kode" class="form-control" value="' + esc(unit ? unit.kode_unit : '') + '" ' + (isEdit ? 'readonly' : 'required') + ' placeholder="Contoh: SMA" />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Nama Unit Resmi</label>' +
        '    <input type="text" id="unit-nama" class="form-control" value="' + esc(unit ? unit.nama_unit : '') + '" required />' +
        '  </div>' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Kategori</label>' +
        '      <input type="text" id="unit-kategori" class="form-control" value="' + esc(unit ? unit.kategori : '') + '" required placeholder="Yayasan / SMA / SMP / SD / TK" />' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Status</label>' +
        '      <select id="unit-status" class="form-control">' +
        '        <option value="AKTIF"' + (!unit || unit.status === 'AKTIF' ? ' selected' : '') + '>AKTIF</option>' +
        '        <option value="NONAKTIF"' + (unit && unit.status === 'NONAKTIF' ? ' selected' : '') + '>NONAKTIF</option>' +
        '      </select>' +
        '    </div>' +
        '  </div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-unit" class="btn btn-primary">Simpan</button>';

      UI.openModal(isEdit ? 'Edit Unit Kerja' : 'Tambah Unit Kerja', body, footer);

      document.getElementById('btn-save-unit').addEventListener('click', async function () {
        const payload = {
          kode_unit: document.getElementById('unit-kode').value.trim().toUpperCase(),
          nama_unit: document.getElementById('unit-nama').value.trim(),
          kategori: document.getElementById('unit-kategori').value.trim(),
          status: document.getElementById('unit-status').value
        };
        try {
          const res = await ApiService.post('saveUnit', payload, { loaderText: 'Menyimpan Unit...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadUnits();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('btn-add-unit').addEventListener('click', function () {
      openUnitModal(null);
    });

    loadUnits();
  };

  /* ========================================================================
     2. MASTER AKUN (COA) — SATUAN, BULK EDIT & IMPOR EXCEL (SHEETJS)
     ======================================================================== */
  window.Modules['master-coa'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let coaCache = [];
    let isBulkMode = false;
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Master Bagan Akun (COA)</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-add-coa" class="btn btn-primary btn-sm">+ Tambah Akun</button>' +
      '      <button id="btn-bulk-coa" class="btn btn-warning btn-sm">Mode Edit Massal</button>' +
      '      <button id="btn-template-coa" class="btn btn-outline btn-sm">Template Excel</button>' +
      '      <label for="input-import-coa" class="btn btn-success btn-sm mb-0" style="cursor:pointer">Impor Excel</label>' +
      '      <input type="file" id="input-import-coa" accept=".xlsx,.xls,.csv" class="hidden" />' +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="filter-coa-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="filter-coa-kelompok" class="form-control form-control-sm">' +
      '        <option value="ALL">Semua Kelompok</option>' +
      COA_KELOMPOK.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('') +
      '      </select>' +
      '      <input type="text" id="filter-coa-search" class="form-control form-control-sm" placeholder="Cari kode / nama akun..." />' +
      '    </div>' +
      '    <div id="bulk-action-bar" class="toolbar-group hidden">' +
      '      <button id="btn-save-bulk-coa" class="btn btn-success btn-sm">Simpan Semua Perubahan</button>' +
      '      <button id="btn-cancel-bulk-coa" class="btn btn-secondary btn-sm">Batal</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Unit</th><th>Kode Akun</th><th>Nama Akun</th><th>Kelompok</th><th>Saldo Normal</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-coa"><tr><td colspan="6" class="text-center text-muted">Memuat data COA...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadCoa() {
      try {
        const res = await ApiService.post('getCoaList', { kode_unit: selectedUnit }, { loaderText: 'Memuat Master COA...' });
        coaCache = res.data.coa || [];
        renderCoaTable();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function getFilteredCoa() {
      const kel = document.getElementById('filter-coa-kelompok').value;
      const q = document.getElementById('filter-coa-search').value.trim().toLowerCase();
      return coaCache.filter(function (c) {
        if (kel !== 'ALL' && c.kelompok !== kel) return false;
        if (q && c.kode_akun.toLowerCase().indexOf(q) === -1 && c.nama_akun.toLowerCase().indexOf(q) === -1) return false;
        return true;
      });
    }

    function renderCoaTable() {
      const tbody = document.getElementById('tbody-coa');
      if (!tbody) return;
      const list = getFilteredCoa();

      if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Tidak ada data COA. Silakan tambah akun atau impor dari Excel.</td></tr>';
        return;
      }

      if (isBulkMode) {
        tbody.innerHTML = list.map(function (c) {
          return (
            '<tr data-id="' + esc(c.id_coa) + '" data-unit="' + esc(c.kode_unit) + '">' +
            '  <td><strong>' + esc(c.kode_unit) + '</strong></td>' +
            '  <td><input type="text" class="table-input bulk-kode" value="' + esc(c.kode_akun) + '" /></td>' +
            '  <td><input type="text" class="table-input bulk-nama" value="' + esc(c.nama_akun) + '" /></td>' +
            '  <td><select class="table-input bulk-kelompok">' +
            COA_KELOMPOK.map(function (k) {
              return '<option value="' + k + '"' + (c.kelompok === k ? ' selected' : '') + '>' + k + '</option>';
            }).join('') +
            '  </select></td>' +
            '  <td><select class="table-input bulk-saldo">' +
            SALDO_NORMAL.map(function (s) {
              return '<option value="' + s + '"' + (c.saldo_normal === s ? ' selected' : '') + '>' + s + '</option>';
            }).join('') +
            '  </select></td>' +
            '  <td class="text-center text-muted">-</td>' +
            '</tr>'
          );
        }).join('');
        return;
      }

      tbody.innerHTML = list.map(function (c) {
        return (
          '<tr>' +
          '  <td><strong>' + esc(c.kode_unit) + '</strong></td>' +
          '  <td><code>' + esc(c.kode_akun) + '</code></td>' +
          '  <td>' + esc(c.nama_akun) + '</td>' +
          '  <td><span class="badge badge-info">' + esc(c.kelompok) + '</span></td>' +
          '  <td>' + esc(c.saldo_normal) + '</td>' +
          '  <td class="text-center">' +
          '    <button class="btn btn-outline btn-sm btn-edit-coa" data-id="' + esc(c.id_coa) + '">Edit</button> ' +
          '    <button class="btn btn-outline-danger btn-sm btn-del-coa" data-id="' + esc(c.id_coa) + '">Hapus</button>' +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-coa').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-id');
          const item = coaCache.find(function (x) { return x.id_coa === id; });
          if (item) openCoaModal(item);
        });
      });

      tbody.querySelectorAll('.btn-del-coa').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const id = btn.getAttribute('data-id');
          if (!confirm('Hapus akun COA ini?')) return;
          try {
            const res = await ApiService.post('deleteCoa', { id_coa: id }, { loaderText: 'Menghapus COA...' });
            UI.showToast(res.message, 'success');
            loadCoa();
          } catch (err) {
            UI.showToast(err.message, 'error');
          }
        });
      });
    }

    function openCoaModal(coa) {
      const isEdit = Boolean(coa);
      const defaultUnit = coa ? coa.kode_unit : (selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit);
      const body =
        '<form id="form-coa">' +
        '  <div class="form-group">' +
        '    <label>Unit Kerja</label>' +
        (isSuper
          ? '<select id="coa-unit" class="form-control">' + buildUnitOptions(defaultUnit, false) + '</select>'
          : '<input type="text" id="coa-unit" class="form-control" value="' + esc(user.kode_unit) + '" readonly />') +
        '  </div>' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Kode Akun</label>' +
        '      <input type="text" id="coa-kode" class="form-control" value="' + esc(coa ? coa.kode_akun : '') + '" placeholder="Contoh: 1-1101" required />' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Kelompok</label>' +
        '      <select id="coa-kelompok" class="form-control">' +
        COA_KELOMPOK.map(function (k) {
          return '<option value="' + k + '"' + (coa && coa.kelompok === k ? ' selected' : '') + '>' + k + '</option>';
        }).join('') +
        '      </select>' +
        '    </div>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Nama Akun</label>' +
        '    <input type="text" id="coa-nama" class="form-control" value="' + esc(coa ? coa.nama_akun : '') + '" placeholder="Contoh: Kas Tunai Unit" required />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Saldo Normal</label>' +
        '    <select id="coa-saldo" class="form-control">' +
        SALDO_NORMAL.map(function (s) {
          return '<option value="' + s + '"' + (coa && coa.saldo_normal === s ? ' selected' : '') + '>' + s + '</option>';
        }).join('') +
        '    </select>' +
        '  </div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-coa" class="btn btn-primary">Simpan</button>';

      UI.openModal(isEdit ? 'Edit Akun COA' : 'Tambah Akun COA', body, footer);

      document.getElementById('btn-save-coa').addEventListener('click', async function () {
        const payload = {
          id_coa: coa ? coa.id_coa : '',
          kode_unit: document.getElementById('coa-unit').value,
          kode_akun: document.getElementById('coa-kode').value.trim(),
          nama_akun: document.getElementById('coa-nama').value.trim(),
          kelompok: document.getElementById('coa-kelompok').value,
          saldo_normal: document.getElementById('coa-saldo').value
        };
        try {
          const res = await ApiService.post('saveCoa', payload, { loaderText: 'Menyimpan COA...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadCoa();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    function setBulkMode(enabled) {
      isBulkMode = enabled;
      document.getElementById('bulk-action-bar').classList.toggle('hidden', !enabled);
      document.getElementById('btn-bulk-coa').classList.toggle('hidden', enabled);
      renderCoaTable();
    }

    function downloadCoaTemplate() {
      if (typeof XLSX === 'undefined') {
        UI.showToast('Library SheetJS (XLSX) belum termuat.', 'error');
        return;
      }
      const sampleUnit = selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit;
      const sampleData = [
        { kode_unit: sampleUnit, kode_akun: '1-1101', nama_akun: 'Kas Tunai', kelompok: 'Kas', saldo_normal: 'DEBIT' },
        { kode_unit: sampleUnit, kode_akun: '1-1201', nama_akun: 'Bank BSI Operasional', kelompok: 'Bank', saldo_normal: 'DEBIT' },
        { kode_unit: sampleUnit, kode_akun: '4-1001', nama_akun: 'Pendapatan SPP', kelompok: 'Pendapatan', saldo_normal: 'KREDIT' },
        { kode_unit: sampleUnit, kode_akun: '5-1001', nama_akun: 'Beban ATK & Operasional', kelompok: 'Beban', saldo_normal: 'DEBIT' }
      ];
      const ws = XLSX.utils.json_to_sheet(sampleData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Template_COA');
      XLSX.writeFile(wb, 'Template_Import_COA_' + sampleUnit + '.xlsx');
    }

    function handleImportExcel(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (typeof XLSX === 'undefined') {
        UI.showToast('Library SheetJS (XLSX) belum termuat.', 'error');
        return;
      }

      const reader = new FileReader();
      reader.onload = function (evt) {
        try {
          const wb = XLSX.read(evt.target.result, { type: 'array' });
          const firstSheet = wb.Sheets[wb.SheetNames[0]];
          const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

          if (rawRows.length === 0) {
            UI.showToast('File Excel kosong.', 'warning');
            return;
          }

          const parsedRows = rawRows.map(function (r) {
            return {
              kode_unit: isSuper
                ? String(r.kode_unit || r.KODE_UNIT || (selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit)).trim().toUpperCase()
                : user.kode_unit,
              kode_akun: String(r.kode_akun || r.KODE_AKUN || '').trim(),
              nama_akun: String(r.nama_akun || r.NAMA_AKUN || '').trim(),
              kelompok: String(r.kelompok || r.KELOMPOK || '').trim(),
              saldo_normal: String(r.saldo_normal || r.SALDO_NORMAL || '').trim().toUpperCase()
            };
          }).filter(function (r) { return r.kode_akun && r.nama_akun; });

          if (parsedRows.length === 0) {
            UI.showToast('Kolom Excel tidak sesuai template (wajib: kode_akun, nama_akun, kelompok, saldo_normal).', 'error');
            return;
          }

          const previewRows = parsedRows.slice(0, 8).map(function (r) {
            return '<tr><td>' + esc(r.kode_unit) + '</td><td>' + esc(r.kode_akun) + '</td><td>' + esc(r.nama_akun) + '</td><td>' + esc(r.kelompok) + '</td><td>' + esc(r.saldo_normal) + '</td></tr>';
          }).join('');

          const body =
            '<p>Ditemukan <strong>' + parsedRows.length + ' akun COA</strong> siap diimpor. Jika kode akun sudah ada pada unit terkait, data akan diperbarui.</p>' +
            '<div class="table-responsive"><table class="table"><thead><tr><th>Unit</th><th>Kode</th><th>Nama Akun</th><th>Kelompok</th><th>Saldo</th></tr></thead><tbody>' + previewRows + '</tbody></table></div>' +
            (parsedRows.length > 8 ? '<p class="text-muted mt-1">...dan ' + (parsedRows.length - 8) + ' baris lainnya.</p>' : '');
          const footer =
            '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
            '<button type="button" id="btn-confirm-import-coa" class="btn btn-success">Proses Impor Sekarang</button>';

          UI.openModal('Pratinjau Impor COA Excel', body, footer);

          document.getElementById('btn-confirm-import-coa').addEventListener('click', async function () {
            try {
              const res = await ApiService.post('bulkSaveCoa', { rows: parsedRows }, { loaderText: 'Mengimpor ' + parsedRows.length + ' akun COA...' });
              UI.closeModal();
              UI.showToast(res.message, 'success');
              loadCoa();
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          });
        } catch (err) {
          UI.showToast('Gagal membaca file Excel: ' + err.message, 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    }

    // Event listeners
    document.getElementById('btn-add-coa').addEventListener('click', function () { openCoaModal(null); });
    document.getElementById('btn-bulk-coa').addEventListener('click', function () { setBulkMode(true); });
    document.getElementById('btn-cancel-bulk-coa').addEventListener('click', function () { setBulkMode(false); });
    document.getElementById('btn-template-coa').addEventListener('click', downloadCoaTemplate);
    document.getElementById('input-import-coa').addEventListener('change', handleImportExcel);
    document.getElementById('filter-coa-kelompok').addEventListener('change', renderCoaTable);
    document.getElementById('filter-coa-search').addEventListener('input', renderCoaTable);

    const unitFilterEl = document.getElementById('filter-coa-unit');
    if (unitFilterEl) {
      unitFilterEl.addEventListener('change', function () {
        selectedUnit = unitFilterEl.value;
        loadCoa();
      });
    }

    document.getElementById('btn-save-bulk-coa').addEventListener('click', async function () {
      const trs = document.querySelectorAll('#tbody-coa tr[data-id]');
      const rows = [];
      trs.forEach(function (tr) {
        rows.push({
          id_coa: tr.getAttribute('data-id'),
          kode_unit: tr.getAttribute('data-unit'),
          kode_akun: tr.querySelector('.bulk-kode').value.trim(),
          nama_akun: tr.querySelector('.bulk-nama').value.trim(),
          kelompok: tr.querySelector('.bulk-kelompok').value,
          saldo_normal: tr.querySelector('.bulk-saldo').value
        });
      });

      try {
        const res = await ApiService.post('bulkSaveCoa', { rows: rows }, { loaderText: 'Menyimpan perubahan massal...' });
        UI.showToast(res.message, 'success');
        setBulkMode(false);
        loadCoa();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    });

    loadCoa();
  };

  /* ========================================================================
     3. MASTER USER (SUPERADMIN)
     ======================================================================== */
  window.Modules['master-user'] = async function (container, user) {
    if (user.role !== 'SUPERADMIN') {
      container.innerHTML = '<div class="alert alert-danger">Akses ditolak. Halaman ini khusus Superadmin Direktorat.</div>';
      return;
    }

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Manajemen Pengguna (Master User)</h3>' +
      '    <button id="btn-add-user" class="btn btn-primary btn-sm">+ Tambah User</button>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Username</th><th>Nama Lengkap</th><th>Unit Kerja</th><th>Role</th><th>Sesi</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-users"><tr><td colspan="6" class="text-center text-muted">Memuat data user...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    let usersCache = [];

    async function loadUsers() {
      try {
        const res = await ApiService.post('getUsers', {}, { loaderText: 'Memuat Master User...' });
        usersCache = res.data.users || [];
        renderUserRows();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderUserRows() {
      const tbody = document.getElementById('tbody-users');
      if (!tbody) return;
      if (usersCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Belum ada data user.</td></tr>';
        return;
      }

      tbody.innerHTML = usersCache.map(function (u) {
        const roleBadge = u.role === 'SUPERADMIN'
          ? '<span class="badge badge-info">SUPERADMIN</span>'
          : '<span class="badge badge-aman">ADMIN_UNIT</span>';
        const sesBadge = u.has_active_session
          ? '<span class="badge badge-aman">Aktif</span>'
          : '<span class="text-muted">Offline</span>';
        return (
          '<tr>' +
          '  <td><strong>' + esc(u.username) + '</strong></td>' +
          '  <td>' + esc(u.nama_lengkap) + '</td>' +
          '  <td>' + esc(u.kode_unit) + '</td>' +
          '  <td>' + roleBadge + '</td>' +
          '  <td>' + sesBadge + '</td>' +
          '  <td class="text-center">' +
          '    <button class="btn btn-outline btn-sm btn-edit-user" data-id="' + esc(u.user_id) + '">Edit</button> ' +
          '    <button class="btn btn-warning btn-sm btn-reset-pw" data-id="' + esc(u.user_id) + '">Reset Password</button>' +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-user').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-id');
          const found = usersCache.find(function (x) { return x.user_id === id; });
          if (found) openUserModal(found);
        });
      });

      tbody.querySelectorAll('.btn-reset-pw').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const id = btn.getAttribute('data-id');
          const found = usersCache.find(function (x) { return x.user_id === id; });
          if (found) openResetModal(found);
        });
      });
    }

    function openUserModal(target) {
      const isEdit = Boolean(target);
      const body =
        '<form id="form-user">' +
        '  <div class="form-group">' +
        '    <label>Username</label>' +
        '    <input type="text" id="usr-username" class="form-control" value="' + esc(target ? target.username : '') + '" required />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Nama Lengkap</label>' +
        '    <input type="text" id="usr-nama" class="form-control" value="' + esc(target ? target.nama_lengkap : '') + '" required />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Unit Kerja (Role otomatis SUPERADMIN untuk DIREKTORAT, selainnya ADMIN_UNIT)</label>' +
        '    <select id="usr-unit" class="form-control">' + buildUnitOptions(target ? target.kode_unit : 'UNAIC', false) + '</select>' +
        '  </div>' +
        (isEdit
          ? ''
          : '<div class="form-group"><label>Password Awal (min. 6 karakter)</label><input type="password" id="usr-password" class="form-control" required /></div>') +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-user" class="btn btn-primary">Simpan</button>';

      UI.openModal(isEdit ? 'Edit User' : 'Tambah User Baru', body, footer);

      document.getElementById('btn-save-user').addEventListener('click', async function () {
        const payload = {
          user_id: target ? target.user_id : '',
          username: document.getElementById('usr-username').value.trim(),
          nama_lengkap: document.getElementById('usr-nama').value.trim(),
          kode_unit: document.getElementById('usr-unit').value,
          password: isEdit ? '' : document.getElementById('usr-password').value
        };
        try {
          const res = await ApiService.post('saveUser', payload, { loaderText: 'Menyimpan User...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadUsers();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    function openResetModal(target) {
      const body =
        '<p>Reset password untuk akun <strong>' + esc(target.username) + '</strong> (' + esc(target.kode_unit) + ').</p>' +
        '<div class="form-group">' +
        '  <label>Password Baru (min. 6 karakter)</label>' +
        '  <input type="password" id="reset-new-pw" class="form-control" required />' +
        '</div>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-confirm-reset" class="btn btn-warning">Reset Password</button>';

      UI.openModal('Reset Password User', body, footer);

      document.getElementById('btn-confirm-reset').addEventListener('click', async function () {
        const newPw = document.getElementById('reset-new-pw').value;
        try {
          const res = await ApiService.post('resetUserPassword', { user_id: target.user_id, new_password: newPw }, { loaderText: 'Mereset password...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadUsers();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('btn-add-user').addEventListener('click', function () {
      openUserModal(null);
    });

    loadUsers();
  };

  /* ========================================================================
     4. SALDO AWAL TAHUN BUKU
     ======================================================================== */
  window.Modules['saldo-awal'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    const currentYear = new Date().getFullYear();
    let selectedYear = currentYear;
    let selectedUnit = user.kode_unit;
    let itemsCache = [];

    let yearOptions = '';
    for (let y = currentYear - 2; y <= currentYear + 2; y++) {
      yearOptions += '<option value="' + y + '"' + (y === selectedYear ? ' selected' : '') + '>' + y + '</option>';
    }

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Input Saldo Awal Per Unit</h3>' +
      '    <button id="btn-save-saldo-awal" class="btn btn-primary btn-sm">Simpan Saldo Awal</button>' +
      '  </div>' +
      '  <div class="toolbar">' +
      '    <div class="toolbar-group">' +
      '      <label class="mb-0"><strong>Tahun Buku:</strong></label>' +
      '      <select id="sa-tahun" class="form-control form-control-sm">' + yearOptions + '</select>' +
      (isSuper
        ? '<select id="sa-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, false) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="sa-filter-kelompok" class="form-control form-control-sm">' +
      '        <option value="NERACA" selected>Kas, Bank, Aset, Kewajiban &amp; Modal</option>' +
      '        <option value="ALL">Semua Akun COA</option>' +
      '      </select>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Kode Akun</th><th>Nama Akun</th><th>Kelompok</th><th>Saldo Normal</th><th class="text-right">Nominal Saldo Awal (Rp)</th></tr></thead>' +
      '      <tbody id="tbody-saldo-awal"><tr><td colspan="5" class="text-center text-muted">Memuat data saldo awal...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '  <div class="summary-bar">' +
      '    <span>Total Saldo Debit: <strong id="sa-total-debit">-</strong></span>' +
      '    <span>Total Saldo Kredit: <strong id="sa-total-kredit">-</strong></span>' +
      '  </div>' +
      '</div>';

    async function loadSaldoAwal() {
      try {
        const res = await ApiService.post('getSaldoAwal', {
          tahun_buku: selectedYear,
          kode_unit: selectedUnit
        }, { loaderText: 'Memuat Saldo Awal...' });
        itemsCache = res.data.items || [];
        renderSaldoTable();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderSaldoTable() {
      const tbody = document.getElementById('tbody-saldo-awal');
      const filterMode = document.getElementById('sa-filter-kelompok').value;
      if (!tbody) return;

      const list = itemsCache.filter(function (item) {
        if (filterMode === 'NERACA') {
          return ['Kas', 'Bank', 'Aset', 'Kewajiban', 'Modal'].indexOf(item.kelompok) !== -1;
        }
        return true;
      });

      if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Belum ada akun COA untuk unit ini. Silakan isi Master Akun (COA) terlebih dahulu.</td></tr>';
        updateTotals();
        return;
      }

      tbody.innerHTML = list.map(function (item) {
        return (
          '<tr>' +
          '  <td><code>' + esc(item.kode_akun) + '</code></td>' +
          '  <td>' + esc(item.nama_akun) + '</td>' +
          '  <td><span class="badge badge-info">' + esc(item.kelompok) + '</span></td>' +
          '  <td>' + esc(item.saldo_normal) + '</td>' +
          '  <td class="text-right">' +
          '    <input type="number" min="0" step="1" class="table-input text-right sa-nominal-input" data-kode="' + esc(item.kode_akun) + '" data-normal="' + esc(item.saldo_normal) + '" value="' + (Number(item.nominal) || 0) + '" />' +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.sa-nominal-input').forEach(function (inp) {
        inp.addEventListener('input', function () {
          const kode = inp.getAttribute('data-kode');
          const match = itemsCache.find(function (x) { return x.kode_akun === kode; });
          if (match) match.nominal = Number(inp.value) || 0;
          updateTotals();
        });
      });

      updateTotals();
    }

    function updateTotals() {
      let debit = 0;
      let kredit = 0;
      itemsCache.forEach(function (item) {
        const nom = Number(item.nominal) || 0;
        if (item.saldo_normal === 'KREDIT') {
          kredit += nom;
        } else {
          debit += nom;
        }
      });
      document.getElementById('sa-total-debit').textContent = Formatters.currency(debit);
      document.getElementById('sa-total-kredit').textContent = Formatters.currency(kredit);
    }

    document.getElementById('sa-tahun').addEventListener('change', function (e) {
      selectedYear = Number(e.target.value);
      loadSaldoAwal();
    });

    const saUnitEl = document.getElementById('sa-unit');
    if (saUnitEl) {
      saUnitEl.addEventListener('change', function (e) {
        selectedUnit = e.target.value;
        loadSaldoAwal();
      });
    }

    document.getElementById('sa-filter-kelompok').addEventListener('change', renderSaldoTable);

    document.getElementById('btn-save-saldo-awal').addEventListener('click', async function () {
      const payloadItems = itemsCache.map(function (item) {
        return { kode_akun: item.kode_akun, nominal: Number(item.nominal) || 0 };
      });
      try {
        const res = await ApiService.post('saveSaldoAwal', {
          tahun_buku: selectedYear,
          kode_unit: selectedUnit,
          items: payloadItems
        }, { loaderText: 'Menyimpan Saldo Awal...' });
        UI.showToast(res.message, 'success');
        loadSaldoAwal();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    });

    loadSaldoAwal();
  };
})();
