/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Anggaran Lengkap (4 Submenu)
 * File: js/modules/anggaran.js
 * Menangani route:
 *   - anggaran-pendapatan   (Submenu 1: Input Anggaran Pendapatan)
 *   - anggaran-pengeluaran  (Submenu 2: Input Anggaran Pengeluaran + Surplus/Defisit)
 *   - pengajuan-anggaran    (Submenu 3: Pengajuan Anggaran & Approval Direktorat)
 *   - kontrol-anggaran      (Submenu 4: Kontrol Anggaran / Budget Control)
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

  function buildYearOptions(selectedYear) {
    const cur = new Date().getFullYear();
    let html = '';
    for (let y = cur - 2; y <= cur + 2; y++) {
      html += '<option value="' + y + '"' + (y === selectedYear ? ' selected' : '') + '>' + y + '</option>';
    }
    return html;
  }

  function buildUnitOptions(selectedUnit, includeAll) {
    let html = includeAll ? '<option value="ALL"' + (selectedUnit === 'ALL' ? ' selected' : '') + '>Semua Unit (Konsolidasi)</option>' : '';
    CONFIG.UNITS.forEach(function (u) {
      const sel = u.kode_unit === selectedUnit ? ' selected' : '';
      html += '<option value="' + esc(u.kode_unit) + '"' + sel + '>' + esc(u.kode_unit + ' — ' + u.nama_unit) + '</option>';
    });
    return html;
  }

  function readFileAsBase64(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(new Error('Gagal membaca file lampiran.')); };
      reader.readAsDataURL(file);
    });
  }

  /* ========================================================================
     SUBMENU 1 & 2: ANGGARAN PENDAPATAN & ANGGARAN PENGELUARAN
     ======================================================================== */
  function renderRapbsModule(container, user, jenisAnggaran) {
    const isSuper = user.role === 'SUPERADMIN';
    const isPendapatan = jenisAnggaran === 'PENDAPATAN';
    const allowedKelompok = isPendapatan ? ['Pendapatan'] : ['Beban', 'Aset'];

    let selectedYear = new Date().getFullYear();
    let selectedUnit = isSuper ? user.kode_unit : user.kode_unit;
    let itemsCache = [];
    let coaCache = [];
    let summaryCache = { total_pendapatan: 0, total_pengeluaran: 0, surplus_defisit: 0, is_locked: false };

    container.innerHTML =
      '<div class="stats-grid">' +
      '  <div class="stat-card"><div class="stat-label">Total Anggaran Pendapatan</div><div class="stat-value" id="rapbs-tot-pendapatan">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Total Anggaran Pengeluaran</div><div class="stat-value" id="rapbs-tot-pengeluaran">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Proyeksi Surplus / Defisit RAPBS</div><div class="stat-value" id="rapbs-surplus-defisit">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Status Pengesahan</div><div class="stat-value" id="rapbs-lock-status"><span class="badge badge-info">Draf</span></div></div>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Daftar Anggaran ' + (isPendapatan ? 'Pendapatan' : 'Pengeluaran') + '</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-add-anggaran" class="btn btn-primary btn-sm">+ Tambah Item</button>' +
      '      <button id="btn-tpl-anggaran" class="btn btn-outline btn-sm">Template Excel</button>' +
      '      <label for="input-import-anggaran" class="btn btn-success btn-sm mb-0" style="cursor:pointer">Impor Excel</label>' +
      '      <input type="file" id="input-import-anggaran" accept=".xlsx,.xls,.csv" class="hidden" />' +
      (isSuper ? '<button id="btn-lock-anggaran" class="btn btn-warning btn-sm">Kunci RAPBS</button>' : '') +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar">' +
      '    <div class="toolbar-group">' +
      '      <label class="mb-0"><strong>Tahun:</strong></label>' +
      '      <select id="ang-tahun" class="form-control form-control-sm">' + buildYearOptions(selectedYear) + '</select>' +
      (isSuper
        ? '<select id="ang-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Unit</th><th>Kode Akun</th><th>Uraian Kegiatan</th><th class="text-right">Vol</th><th>Satuan</th><th class="text-right">Harga Satuan</th><th class="text-right">Pagu RAPBS</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-anggaran"><tr><td colspan="8" class="text-center text-muted">Memuat data anggaran...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadData() {
      try {
        const [angRes, coaRes] = await Promise.all([
          ApiService.post('getAnggaranList', {
            tahun_buku: selectedYear,
            kode_unit: selectedUnit,
            jenis_anggaran: jenisAnggaran
          }, { loaderText: 'Memuat Anggaran...' }),
          ApiService.post('getCoaList', { kode_unit: selectedUnit }, { showLoader: false })
        ]);

        itemsCache = angRes.data.items || [];
        summaryCache = angRes.data.summary || summaryCache;
        coaCache = (coaRes.data.coa || []).filter(function (c) {
          return allowedKelompok.indexOf(c.kelompok) !== -1;
        });

        renderSummary();
        renderTable();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderSummary() {
      document.getElementById('rapbs-tot-pendapatan').textContent = Formatters.currency(summaryCache.total_pendapatan);
      document.getElementById('rapbs-tot-pengeluaran').textContent = Formatters.currency(summaryCache.total_pengeluaran);

      const sd = Number(summaryCache.surplus_defisit) || 0;
      const sdEl = document.getElementById('rapbs-surplus-defisit');
      sdEl.textContent = sd < 0
        ? '- ' + Formatters.currency(Math.abs(sd))
        : Formatters.currency(sd);
      sdEl.style.color = sd < 0 ? 'var(--danger)' : 'var(--success)';

      const lockEl = document.getElementById('rapbs-lock-status');
      lockEl.innerHTML = summaryCache.is_locked
        ? '<span class="badge badge-overbudget">Terkunci (Disahkan)</span>'
        : '<span class="badge badge-aman">Terbuka (Draf)</span>';

      const lockBtn = document.getElementById('btn-lock-anggaran');
      if (lockBtn) {
        lockBtn.textContent = summaryCache.is_locked ? 'Buka Kunci RAPBS' : 'Kunci RAPBS';
      }

      const canEdit = isSuper || !summaryCache.is_locked;
      document.getElementById('btn-add-anggaran').disabled = !canEdit;
    }

    function renderTable() {
      const tbody = document.getElementById('tbody-anggaran');
      if (!tbody) return;
      if (itemsCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Belum ada item anggaran ' + jenisAnggaran.toLowerCase() + ' untuk tahun ' + selectedYear + '.</td></tr>';
        return;
      }

      tbody.innerHTML = itemsCache.map(function (item) {
        const canModify = isSuper || !item.is_locked;
        return (
          '<tr>' +
          '  <td><strong>' + esc(item.kode_unit) + '</strong></td>' +
          '  <td><code>' + esc(item.kode_akun) + '</code><br /><small class="text-muted">' + esc(item.nama_akun) + '</small></td>' +
          '  <td>' + esc(item.uraian_kegiatan) + '</td>' +
          '  <td class="text-right">' + Formatters.number(item.volume) + '</td>' +
          '  <td>' + esc(item.satuan) + '</td>' +
          '  <td class="text-right">' + Formatters.currency(item.harga_satuan) + '</td>' +
          '  <td class="text-right"><strong>' + Formatters.currency(item.pagu_rapbs) + '</strong></td>' +
          '  <td class="text-center">' +
          (canModify
            ? '<button class="btn btn-outline btn-sm btn-edit-ang" data-id="' + esc(item.id_anggaran) + '">Edit</button> ' +
              '<button class="btn btn-outline-danger btn-sm btn-del-ang" data-id="' + esc(item.id_anggaran) + '">Hapus</button>'
            : '<span class="badge badge-info">Terkunci</span>') +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-ang').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const found = itemsCache.find(function (x) { return x.id_anggaran === btn.getAttribute('data-id'); });
          if (found) openAnggaranModal(found);
        });
      });

      tbody.querySelectorAll('.btn-del-ang').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          if (!confirm('Hapus item anggaran ini?')) return;
          try {
            const res = await ApiService.post('deleteAnggaran', { id_anggaran: btn.getAttribute('data-id') }, { loaderText: 'Menghapus item...' });
            UI.showToast(res.message, 'success');
            loadData();
          } catch (err) {
            UI.showToast(err.message, 'error');
          }
        });
      });
    }

    function openAnggaranModal(item) {
      const isEdit = Boolean(item);
      const targetUnit = item ? item.kode_unit : (selectedUnit === 'ALL' ? user.kode_unit : selectedUnit);

      function buildCoaOptionsForUnit(uCode, selectedCode) {
        const list = coaCache.filter(function (c) { return c.kode_unit === uCode; });
        if (list.length === 0) {
          return '<option value="">-- Belum ada COA kelompok ' + allowedKelompok.join('/') + ' pada unit ' + esc(uCode) + ' --</option>';
        }
        return list.map(function (c) {
          return '<option value="' + esc(c.kode_akun) + '"' + (c.kode_akun === selectedCode ? ' selected' : '') + '>' + esc(c.kode_akun + ' — ' + c.nama_akun) + '</option>';
        }).join('');
      }

      const body =
        '<form id="form-anggaran">' +
        '  <div class="form-group">' +
        '    <label>Unit Kerja</label>' +
        (isSuper
          ? '<select id="ang-m-unit" class="form-control">' + buildUnitOptions(targetUnit, false) + '</select>'
          : '<input type="text" id="ang-m-unit" class="form-control" value="' + esc(user.kode_unit) + '" readonly />') +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Akun COA (' + allowedKelompok.join(' / ') + ')</label>' +
        '    <select id="ang-m-akun" class="form-control" required>' + buildCoaOptionsForUnit(targetUnit, item ? item.kode_akun : '') + '</select>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Uraian Kegiatan / Sumber Dana</label>' +
        '    <input type="text" id="ang-m-uraian" class="form-control" value="' + esc(item ? item.uraian_kegiatan : '') + '" required />' +
        '  </div>' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Volume</label>' +
        '      <input type="number" id="ang-m-vol" class="form-control" min="1" step="1" value="' + (item ? item.volume : 1) + '" required />' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Satuan</label>' +
        '      <input type="text" id="ang-m-satuan" class="form-control" value="' + esc(item ? item.satuan : 'Paket') + '" required />' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Harga Satuan (Rp)</label>' +
        '      <input type="number" id="ang-m-harga" class="form-control" min="1" step="1" value="' + (item ? item.harga_satuan : 0) + '" required />' +
        '    </div>' +
        '  </div>' +
        '  <div class="summary-bar"><span>Total Pagu RAPBS:</span><strong id="ang-m-total">-</strong></div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-ang" class="btn btn-primary">Simpan</button>';

      UI.openModal((isEdit ? 'Edit ' : 'Tambah ') + 'Anggaran ' + (isPendapatan ? 'Pendapatan' : 'Pengeluaran'), body, footer);

      function recalc() {
        const v = Number(document.getElementById('ang-m-vol').value) || 0;
        const h = Number(document.getElementById('ang-m-harga').value) || 0;
        document.getElementById('ang-m-total').textContent = Formatters.currency(v * h);
      }
      recalc();
      document.getElementById('ang-m-vol').addEventListener('input', recalc);
      document.getElementById('ang-m-harga').addEventListener('input', recalc);

      const mUnitEl = document.getElementById('ang-m-unit');
      if (isSuper && mUnitEl) {
        mUnitEl.addEventListener('change', function () {
          document.getElementById('ang-m-akun').innerHTML = buildCoaOptionsForUnit(mUnitEl.value, '');
        });
      }

      document.getElementById('btn-save-ang').addEventListener('click', async function () {
        const payload = {
          id_anggaran: item ? item.id_anggaran : '',
          tahun_buku: selectedYear,
          kode_unit: document.getElementById('ang-m-unit').value,
          jenis_anggaran: jenisAnggaran,
          kode_akun: document.getElementById('ang-m-akun').value,
          uraian_kegiatan: document.getElementById('ang-m-uraian').value.trim(),
          volume: Number(document.getElementById('ang-m-vol').value),
          satuan: document.getElementById('ang-m-satuan').value.trim(),
          harga_satuan: Number(document.getElementById('ang-m-harga').value)
        };
        try {
          const res = await ApiService.post('saveAnggaran', payload, { loaderText: 'Menyimpan anggaran...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadData();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    function downloadTemplate() {
      if (typeof XLSX === 'undefined') {
        UI.showToast('Library SheetJS (XLSX) belum termuat.', 'error');
        return;
      }
      const u = selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit;
      const sample = isPendapatan
        ? [{ kode_unit: u, kode_akun: '4-1001', uraian_kegiatan: 'Penerimaan SPP Siswa 12 Bulan', volume: 12, satuan: 'Bulan', harga_satuan: 50000000 }]
        : [{ kode_unit: u, kode_akun: '5-1001', uraian_kegiatan: 'Pengadaan ATK & Operasional', volume: 12, satuan: 'Bulan', harga_satuan: 2500000 }];
      const ws = XLSX.utils.json_to_sheet(sample);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Template_Anggaran');
      XLSX.writeFile(wb, 'Template_Anggaran_' + jenisAnggaran + '_' + u + '.xlsx');
    }

    function handleImportExcel(e) {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file || typeof XLSX === 'undefined') return;

      const reader = new FileReader();
      reader.onload = async function (evt) {
        try {
          const wb = XLSX.read(evt.target.result, { type: 'array' });
          const raw = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
          const rows = raw.map(function (r) {
            return {
              kode_unit: isSuper ? String(r.kode_unit || (selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit)).trim().toUpperCase() : user.kode_unit,
              kode_akun: String(r.kode_akun || '').trim(),
              uraian_kegiatan: String(r.uraian_kegiatan || '').trim(),
              volume: Number(r.volume) || 0,
              satuan: String(r.satuan || 'Paket').trim(),
              harga_satuan: Number(r.harga_satuan) || 0
            };
          }).filter(function (r) { return r.kode_akun && r.uraian_kegiatan; });

          if (rows.length === 0) {
            UI.showToast('Tidak ada baris valid pada file Excel.', 'warning');
            return;
          }
          const res = await ApiService.post('bulkImportAnggaran', {
            tahun_buku: selectedYear,
            kode_unit: selectedUnit !== 'ALL' ? selectedUnit : user.kode_unit,
            jenis_anggaran: jenisAnggaran,
            rows: rows
          }, { loaderText: 'Mengimpor ' + rows.length + ' item anggaran...' });
          UI.showToast(res.message, 'success');
          loadData();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      };
      reader.readAsArrayBuffer(file);
    }

    document.getElementById('ang-tahun').addEventListener('change', function (e) {
      selectedYear = Number(e.target.value);
      loadData();
    });
    const angUnitEl = document.getElementById('ang-unit');
    if (angUnitEl) {
      angUnitEl.addEventListener('change', function (e) {
        selectedUnit = e.target.value;
        loadData();
      });
    }
    document.getElementById('btn-add-anggaran').addEventListener('click', function () { openAnggaranModal(null); });
    document.getElementById('btn-tpl-anggaran').addEventListener('click', downloadTemplate);
    document.getElementById('input-import-anggaran').addEventListener('change', handleImportExcel);

    const lockBtn = document.getElementById('btn-lock-anggaran');
    if (lockBtn) {
      lockBtn.addEventListener('click', async function () {
        if (selectedUnit === 'ALL') {
          UI.showToast('Pilih satu unit spesifik terlebih dahulu untuk mengunci/membuka RAPBS.', 'warning');
          return;
        }
        const nextLock = !summaryCache.is_locked;
        try {
          const res = await ApiService.post('toggleLockAnggaran', {
            tahun_buku: selectedYear,
            kode_unit: selectedUnit,
            jenis_anggaran: jenisAnggaran,
            is_locked: nextLock
          }, { loaderText: 'Memperbarui status kunci RAPBS...' });
          UI.showToast(res.message, 'success');
          loadData();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    loadData();
  }

  window.Modules['anggaran-pendapatan'] = function (container, user) {
    renderRapbsModule(container, user, 'PENDAPATAN');
  };

  window.Modules['anggaran-pengeluaran'] = function (container, user) {
    renderRapbsModule(container, user, 'PENGELUARAN');
  };

  /* ========================================================================
     SUBMENU 3: PENGAJUAN ANGGARAN (APPROVAL WORKFLOW)
     ======================================================================== */
  window.Modules['pengajuan-anggaran'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;
    let selectedStatus = 'ALL';
    let listCache = [];
    let coaCache = [];

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Pengajuan Anggaran &amp; Persetujuan Direktorat</h3>' +
      '    <button id="btn-new-pengajuan" class="btn btn-primary btn-sm">+ Buat Pengajuan Baru</button>' +
      '  </div>' +
      '  <div class="toolbar">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="pg-filter-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <select id="pg-filter-status" class="form-control form-control-sm">' +
      '        <option value="ALL">Semua Status</option>' +
      '        <option value="DRAFT">DRAFT</option>' +
      '        <option value="DIAJUKAN">DIAJUKAN</option>' +
      '        <option value="DISETUJUI">DISETUJUI</option>' +
      '        <option value="DITOLAK">DITOLAK</option>' +
      '        <option value="DICAIRKAN">DICAIRKAN</option>' +
      '      </select>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>No. Pengajuan</th><th>Tanggal</th><th>Unit</th><th>Akun &amp; Keterangan</th><th class="text-right">Diajukan</th><th class="text-right">Disetujui</th><th>Lampiran</th><th>Status</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-pengajuan"><tr><td colspan="9" class="text-center text-muted">Memuat daftar pengajuan...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    function statusBadge(st) {
      if (st === 'DISETUJUI' || st === 'DICAIRKAN') return '<span class="badge badge-aman">' + esc(st) + '</span>';
      if (st === 'DIAJUKAN') return '<span class="badge badge-waspada">' + esc(st) + '</span>';
      if (st === 'DITOLAK') return '<span class="badge badge-overbudget">' + esc(st) + '</span>';
      return '<span class="badge badge-info">' + esc(st) + '</span>';
    }

    async function loadPengajuan() {
      try {
        const [pgRes, coaRes] = await Promise.all([
          ApiService.post('getPengajuanList', { kode_unit: selectedUnit, status: selectedStatus }, { loaderText: 'Memuat Pengajuan...' }),
          ApiService.post('getCoaList', { kode_unit: selectedUnit }, { showLoader: false })
        ]);
        listCache = pgRes.data.items || [];
        coaCache = (coaRes.data.coa || []).filter(function (c) {
          return ['Beban', 'Aset'].indexOf(c.kelompok) !== -1;
        });
        renderRows();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderRows() {
      const tbody = document.getElementById('tbody-pengajuan');
      if (!tbody) return;
      if (listCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Belum ada data pengajuan anggaran.</td></tr>';
        return;
      }

      tbody.innerHTML = listCache.map(function (r) {
        const lampiran = r.link_proposal
          ? '<a href="' + esc(r.link_proposal) + '" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Lihat File</a>'
          : '<span class="text-muted">-</span>';

        let aksiHtml = '';
        if (r.status === 'DRAFT' || r.status === 'DITOLAK') {
          aksiHtml += '<button class="btn btn-outline btn-sm btn-edit-pg" data-id="' + esc(r.id_pengajuan) + '">Edit/Ajukan</button> ';
        }
        if (isSuper && r.status === 'DIAJUKAN') {
          aksiHtml += '<button class="btn btn-primary btn-sm btn-review-pg" data-id="' + esc(r.id_pengajuan) + '">Proses Approval</button>';
        }
        if (!aksiHtml) {
          aksiHtml = '<span class="text-muted">' + esc(r.approved_by || '-') + '</span>';
        }

        return (
          '<tr>' +
          '  <td><code>' + esc(r.no_pengajuan) + '</code><br /><small class="text-muted">' + esc(r.jenis_pengajuan) + '</small></td>' +
          '  <td>' + esc(r.tanggal) + '</td>' +
          '  <td><strong>' + esc(r.kode_unit) + '</strong></td>' +
          '  <td><strong>' + esc(r.kode_akun) + '</strong> — ' + esc(r.nama_akun) + '<br /><small class="text-muted">' + esc(r.keterangan) + '</small>' +
          (r.catatan_direktorat ? '<br /><small style="color:var(--primary)">Catatan Direktorat: ' + esc(r.catatan_direktorat) + '</small>' : '') +
          '  </td>' +
          '  <td class="text-right">' + Formatters.currency(r.nominal_diajukan) + '</td>' +
          '  <td class="text-right"><strong>' + Formatters.currency(r.nominal_disetujui) + '</strong></td>' +
          '  <td>' + lampiran + '</td>' +
          '  <td>' + statusBadge(r.status) + '</td>' +
          '  <td class="text-center">' + aksiHtml + '</td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-edit-pg').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const found = listCache.find(function (x) { return x.id_pengajuan === btn.getAttribute('data-id'); });
          if (found) openFormModal(found);
        });
      });

      tbody.querySelectorAll('.btn-review-pg').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const found = listCache.find(function (x) { return x.id_pengajuan === btn.getAttribute('data-id'); });
          if (found) openApprovalModal(found);
        });
      });
    }

    function openFormModal(item) {
      const targetUnit = item ? item.kode_unit : (selectedUnit === 'ALL' ? user.kode_unit : selectedUnit);
      const today = new Date().toISOString().slice(0, 10);

      function buildAkunOpts(uCode, selCode) {
        const list = coaCache.filter(function (c) { return c.kode_unit === uCode; });
        if (list.length === 0) return '<option value="">-- Tidak ada COA Beban/Aset pada unit ' + esc(uCode) + ' --</option>';
        return list.map(function (c) {
          return '<option value="' + esc(c.kode_akun) + '"' + (c.kode_akun === selCode ? ' selected' : '') + '>' + esc(c.kode_akun + ' — ' + c.nama_akun) + '</option>';
        }).join('');
      }

      const body =
        '<form id="form-pengajuan">' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Unit Kerja</label>' +
        (isSuper
          ? '<select id="pg-m-unit" class="form-control">' + buildUnitOptions(targetUnit, false) + '</select>'
          : '<input type="text" id="pg-m-unit" class="form-control" value="' + esc(user.kode_unit) + '" readonly />') +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Tanggal Pengajuan</label>' +
        '      <input type="date" id="pg-m-tgl" class="form-control" value="' + esc(item ? item.tanggal : today) + '" required />' +
        '    </div>' +
        '  </div>' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Jenis Pengajuan</label>' +
        '      <select id="pg-m-jenis" class="form-control">' +
        ['PENCAIRAN_PROGRAM', 'OPERASIONAL', 'INVESTASI', 'REVISI_PAGU'].map(function (j) {
          return '<option value="' + j + '"' + (item && item.jenis_pengajuan === j ? ' selected' : '') + '>' + j + '</option>';
        }).join('') +
        '      </select>' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Akun COA Terkait</label>' +
        '      <select id="pg-m-akun" class="form-control" required>' + buildAkunOpts(targetUnit, item ? item.kode_akun : '') + '</select>' +
        '    </div>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Nominal Diajukan (Rp)</label>' +
        '    <input type="number" id="pg-m-nominal" class="form-control" min="1" value="' + (item ? item.nominal_diajukan : 0) + '" required />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Keterangan / Rincian Kebutuhan</label>' +
        '    <textarea id="pg-m-ket" class="form-control" rows="3" required>' + esc(item ? item.keterangan : '') + '</textarea>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Lampiran Proposal / RAB (PDF, JPG, PNG, maks. 5 MB)</label>' +
        '    <input type="file" id="pg-m-file" class="form-control" accept=".pdf,.jpg,.jpeg,.png" />' +
        '  </div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-pg-draft" class="btn btn-outline">Simpan Draft</button>' +
        '<button type="button" id="btn-pg-submit" class="btn btn-primary">Kirim ke Direktorat</button>';

      UI.openModal(item ? 'Ubah Pengajuan Anggaran' : 'Buat Pengajuan Anggaran', body, footer);

      const mUnitEl = document.getElementById('pg-m-unit');
      if (isSuper && mUnitEl) {
        mUnitEl.addEventListener('change', function () {
          document.getElementById('pg-m-akun').innerHTML = buildAkunOpts(mUnitEl.value, '');
        });
      }

      async function submitForm(targetStatus) {
        const fileInput = document.getElementById('pg-m-file');
        const file = fileInput.files[0];
        let fileBase64 = '';
        let fileName = '';
        let fileMime = '';

        if (file) {
          if (file.size > CONFIG.MAX_UPLOAD_SIZE_BYTES) {
            UI.showToast('Ukuran file melebihi batas 5 MB.', 'error');
            return;
          }
          fileBase64 = await readFileAsBase64(file);
          fileName = file.name;
          fileMime = file.type;
        }

        const payload = {
          id_pengajuan: item ? item.id_pengajuan : '',
          kode_unit: document.getElementById('pg-m-unit').value,
          tanggal: document.getElementById('pg-m-tgl').value,
          jenis_pengajuan: document.getElementById('pg-m-jenis').value,
          kode_akun: document.getElementById('pg-m-akun').value,
          nominal_diajukan: Number(document.getElementById('pg-m-nominal').value),
          keterangan: document.getElementById('pg-m-ket').value.trim(),
          status: targetStatus,
          file_base64: fileBase64,
          file_name: fileName,
          file_mime: fileMime
        };

        try {
          const res = await ApiService.post('savePengajuanAnggaran', payload, { loaderText: 'Mengirim pengajuan...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadPengajuan();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      }

      document.getElementById('btn-pg-draft').addEventListener('click', function () { submitForm('DRAFT'); });
      document.getElementById('btn-pg-submit').addEventListener('click', function () { submitForm('DIAJUKAN'); });
    }

    function openApprovalModal(item) {
      const body =
        '<p><strong>No. Pengajuan:</strong> ' + esc(item.no_pengajuan) + ' (' + esc(item.kode_unit) + ')</p>' +
        '<p><strong>Akun:</strong> ' + esc(item.kode_akun + ' — ' + item.nama_akun) + '</p>' +
        '<p><strong>Keterangan:</strong> ' + esc(item.keterangan) + '</p>' +
        '<p><strong>Nominal Diajukan:</strong> ' + Formatters.currency(item.nominal_diajukan) + '</p>' +
        (item.link_proposal ? '<p><a href="' + esc(item.link_proposal) + '" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Buka Lampiran Proposal</a></p>' : '') +
        '<div class="form-group mt-2">' +
        '  <label>Nominal Disetujui (Rp)</label>' +
        '  <input type="number" id="app-nominal" class="form-control" min="0" value="' + Number(item.nominal_diajukan) + '" />' +
        '</div>' +
        '<div class="form-group">' +
        '  <label>Catatan Direktorat</label>' +
        '  <textarea id="app-catatan" class="form-control" rows="2" placeholder="Opsional untuk persetujuan, wajib diisi jika ditolak..."></textarea>' +
        '</div>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-app-reject" class="btn btn-outline-danger">Tolak</button>' +
        '<button type="button" id="btn-app-approve" class="btn btn-success">Setujui Pengajuan</button>';

      UI.openModal('Approval Pengajuan Direktorat', body, footer);

      async function sendDecision(decision) {
        try {
          const res = await ApiService.post('approvePengajuan', {
            id_pengajuan: item.id_pengajuan,
            status: decision,
            nominal_disetujui: Number(document.getElementById('app-nominal').value),
            catatan_direktorat: document.getElementById('app-catatan').value.trim()
          }, { loaderText: 'Menyimpan keputusan...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadPengajuan();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      }

      document.getElementById('btn-app-approve').addEventListener('click', function () { sendDecision('DISETUJUI'); });
      document.getElementById('btn-app-reject').addEventListener('click', function () { sendDecision('DITOLAK'); });
    }

    document.getElementById('btn-new-pengajuan').addEventListener('click', function () { openFormModal(null); });
    document.getElementById('pg-filter-status').addEventListener('change', function (e) {
      selectedStatus = e.target.value;
      loadPengajuan();
    });
    const pgUnitEl = document.getElementById('pg-filter-unit');
    if (pgUnitEl) {
      pgUnitEl.addEventListener('change', function (e) {
        selectedUnit = e.target.value;
        loadPengajuan();
      });
    }

    loadPengajuan();
  };

  /* ========================================================================
     SUBMENU 4: KONTROL ANGGARAN (BUDGET CONTROL MONITORING)
     ======================================================================== */
  window.Modules['kontrol-anggaran'] = async function (container, user) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedYear = new Date().getFullYear();
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;

    container.innerHTML =
      '<div class="stats-grid">' +
      '  <div class="stat-card"><div class="stat-label">Total Pagu RAPBS</div><div class="stat-value" id="ka-tot-pagu">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Dana Komitmen (Diajukan/Disetujui)</div><div class="stat-value" id="ka-tot-komitmen">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Realisasi Aktual (Jurnal)</div><div class="stat-value" id="ka-tot-realisasi">-</div></div>' +
      '  <div class="stat-card"><div class="stat-label">Sisa Pagu Efektif</div><div class="stat-value" id="ka-tot-sisa">-</div></div>' +
      '</div>' +
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">Kontrol Anggaran Real-Time (Pagu vs Komitmen vs Realisasi)</h3>' +
      '    <button id="btn-print-kontrol" class="btn btn-outline btn-sm no-print" onclick="window.print()">Cetak Laporan</button>' +
      '  </div>' +
      '  <div class="toolbar no-print">' +
      '    <div class="toolbar-group">' +
      '      <label class="mb-0"><strong>Tahun:</strong></label>' +
      '      <select id="ka-tahun" class="form-control form-control-sm">' + buildYearOptions(selectedYear) + '</select>' +
      (isSuper
        ? '<select id="ka-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>Unit</th><th>Kode &amp; Nama Akun</th><th class="text-right">Pagu RAPBS</th><th class="text-right">Komitmen</th><th class="text-right">Realisasi</th><th class="text-right">Sisa Pagu Efektif</th><th class="text-center">Status Serapan</th></tr></thead>' +
      '      <tbody id="tbody-kontrol"><tr><td colspan="7" class="text-center text-muted">Menghitung kontrol anggaran...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadKontrol() {
      try {
        const res = await ApiService.post('getKontrolAnggaran', {
          tahun_buku: selectedYear,
          kode_unit: selectedUnit
        }, { loaderText: 'Menghitung serapan anggaran...' });

        const items = res.data.items || [];
        let totPagu = 0;
        let totKomitmen = 0;
        let totRealisasi = 0;
        let totSisa = 0;

        items.forEach(function (it) {
          totPagu += it.pagu_rapbs;
          totKomitmen += it.komitmen;
          totRealisasi += it.realisasi;
          totSisa += it.sisa_efektif;
        });

        document.getElementById('ka-tot-pagu').textContent = Formatters.currency(totPagu);
        document.getElementById('ka-tot-komitmen').textContent = Formatters.currency(totKomitmen);
        document.getElementById('ka-tot-realisasi').textContent = Formatters.currency(totRealisasi);
        const sisaEl = document.getElementById('ka-tot-sisa');
        sisaEl.textContent = totSisa < 0 ? '- ' + Formatters.currency(Math.abs(totSisa)) : Formatters.currency(totSisa);
        sisaEl.style.color = totSisa < 0 ? 'var(--danger)' : 'var(--primary)';

        const tbody = document.getElementById('tbody-kontrol');
        if (items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Belum ada data pagu pengeluaran atau realisasi untuk filter ini.</td></tr>';
          return;
        }

        tbody.innerHTML = items.map(function (it) {
          const sisaText = it.sisa_efektif < 0
            ? '<span style="color:var(--danger);font-weight:700">- ' + Formatters.currency(Math.abs(it.sisa_efektif)) + '</span>'
            : '<strong>' + Formatters.currency(it.sisa_efektif) + '</strong>';
          return (
            '<tr>' +
            '  <td><strong>' + esc(it.kode_unit) + '</strong></td>' +
            '  <td><code>' + esc(it.kode_akun) + '</code><br /><small class="text-muted">' + esc(it.nama_akun) + '</small></td>' +
            '  <td class="text-right">' + Formatters.currency(it.pagu_rapbs) + '</td>' +
            '  <td class="text-right">' + Formatters.currency(it.komitmen) + '</td>' +
            '  <td class="text-right">' + Formatters.currency(it.realisasi) + '</td>' +
            '  <td class="text-right">' + sisaText + '</td>' +
            '  <td class="text-center">' + Formatters.budgetBadge(it.persentase_serapan) + '</td>' +
            '</tr>'
          );
        }).join('');
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    document.getElementById('ka-tahun').addEventListener('change', function (e) {
      selectedYear = Number(e.target.value);
      loadKontrol();
    });
    const kaUnitEl = document.getElementById('ka-unit');
    if (kaUnitEl) {
      kaUnitEl.addEventListener('change', function (e) {
        selectedUnit = e.target.value;
        loadKontrol();
      });
    }

    loadKontrol();
  };
})();
