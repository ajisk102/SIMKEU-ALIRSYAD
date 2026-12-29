/**
 * ============================================================================
 * SIMKEU YSAIC - Modul Jurnal Transaksi
 * File: js/modules/jurnal.js
 * Menangani route:
 *   - jurnal-kas-masuk   (KAS_MASUK)
 *   - jurnal-kas-keluar  (KAS_KELUAR + Impor Massal Excel Superadmin)
 *   - jurnal-bank        (BANK_MASUK & BANK_KELUAR)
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

  function buildUnitOptions(selectedUnit, includeAll) {
    let html = includeAll ? '<option value="ALL"' + (selectedUnit === 'ALL' ? ' selected' : '') + '>Semua Unit</option>' : '';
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
      reader.onerror = function () { reject(new Error('Gagal membaca file bukti transaksi.')); };
      reader.readAsDataURL(file);
    });
  }

  function renderJurnalPage(container, user, mode) {
    const isSuper = user.role === 'SUPERADMIN';
    let selectedUnit = isSuper ? 'ALL' : user.kode_unit;
    const today = new Date().toISOString().slice(0, 10);
    const firstOfMonth = today.slice(0, 8) + '01';

    let jenisList = [];
    let title = '';
    if (mode === 'KAS_MASUK') {
      jenisList = ['KAS_MASUK'];
      title = 'Jurnal Kas Masuk';
    } else if (mode === 'KAS_KELUAR') {
      jenisList = ['KAS_KELUAR'];
      title = 'Jurnal Kas Keluar';
    } else {
      jenisList = ['BANK_MASUK', 'BANK_KELUAR'];
      title = 'Jurnal Bank (Masuk & Keluar)';
    }

    let coaCache = [];
    let itemsCache = [];

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <h3 class="card-title">' + title + '</h3>' +
      '    <div class="toolbar-group">' +
      '      <button id="btn-add-jurnal" class="btn btn-primary btn-sm">+ Input Transaksi</button>' +
      (mode === 'KAS_KELUAR' && isSuper
        ? '<button id="btn-tpl-jurnal" class="btn btn-outline btn-sm">Template Excel</button>' +
          '<label for="input-import-jurnal" class="btn btn-success btn-sm mb-0" style="cursor:pointer">Impor Massal Excel</label>' +
          '<input type="file" id="input-import-jurnal" accept=".xlsx,.xls,.csv" class="hidden" />'
        : '') +
      '    </div>' +
      '  </div>' +
      '  <div class="toolbar">' +
      '    <div class="toolbar-group">' +
      (isSuper
        ? '<select id="jrn-unit" class="form-control form-control-sm">' + buildUnitOptions(selectedUnit, true) + '</select>'
        : '<span class="badge badge-info">Unit: ' + esc(user.kode_unit) + '</span>') +
      '      <input type="date" id="jrn-tgl-mulai" class="form-control form-control-sm" value="' + firstOfMonth + '" />' +
      '      <span>s.d.</span>' +
      '      <input type="date" id="jrn-tgl-akhir" class="form-control form-control-sm" value="' + today + '" />' +
      '      <button id="btn-filter-jurnal" class="btn btn-secondary btn-sm">Tampilkan</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="table-responsive">' +
      '    <table class="table">' +
      '      <thead><tr><th>No. Bukti</th><th>Tanggal</th><th>Unit</th><th>Akun Debit</th><th>Akun Kredit</th><th>Uraian</th><th class="text-right">Nominal</th><th>Bukti</th><th class="text-center">Aksi</th></tr></thead>' +
      '      <tbody id="tbody-jurnal"><tr><td colspan="9" class="text-center text-muted">Memuat data jurnal...</td></tr></tbody>' +
      '    </table>' +
      '  </div>' +
      '</div>';

    async function loadJurnal() {
      try {
        const [jRes, cRes] = await Promise.all([
          ApiService.post('getJurnalList', {
            kode_unit: selectedUnit,
            jenis_list: jenisList,
            tgl_mulai: document.getElementById('jrn-tgl-mulai').value,
            tgl_akhir: document.getElementById('jrn-tgl-akhir').value
          }, { loaderText: 'Memuat transaksi jurnal...' }),
          ApiService.post('getCoaList', { kode_unit: selectedUnit }, { showLoader: false })
        ]);
        itemsCache = jRes.data.items || [];
        coaCache = cRes.data.coa || [];
        renderRows();
      } catch (err) {
        UI.showToast(err.message, 'error');
      }
    }

    function renderRows() {
      const tbody = document.getElementById('tbody-jurnal');
      if (!tbody) return;
      if (itemsCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted">Tidak ada transaksi pada rentang tanggal ini.</td></tr>';
        return;
      }

      tbody.innerHTML = itemsCache.map(function (r) {
        const buktiLink = r.link_bukti
          ? '<a href="' + esc(r.link_bukti) + '" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Lihat</a>'
          : '<span class="text-muted">-</span>';
        return (
          '<tr>' +
          '  <td><code>' + esc(r.no_bukti) + '</code><br /><small class="text-muted">' + esc(r.jenis_transaksi) + '</small></td>' +
          '  <td>' + esc(r.tanggal) + '</td>' +
          '  <td><strong>' + esc(r.kode_unit) + '</strong></td>' +
          '  <td><code>' + esc(r.akun_debit) + '</code><br /><small class="text-muted">' + esc(r.nama_akun_debit) + '</small></td>' +
          '  <td><code>' + esc(r.akun_kredit) + '</code><br /><small class="text-muted">' + esc(r.nama_akun_kredit) + '</small></td>' +
          '  <td>' + esc(r.uraian) + '</td>' +
          '  <td class="text-right"><strong>' + Formatters.currency(r.nominal) + '</strong></td>' +
          '  <td>' + buktiLink + '</td>' +
          '  <td class="text-center">' +
          (!r.is_locked
            ? '<button class="btn btn-outline-danger btn-sm btn-del-jrn" data-id="' + esc(r.id_transaksi) + '">Hapus</button>'
            : '<span class="badge badge-info">Terkunci</span>') +
          '  </td>' +
          '</tr>'
        );
      }).join('');

      tbody.querySelectorAll('.btn-del-jrn').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          if (!confirm('Hapus transaksi jurnal ini?')) return;
          try {
            const res = await ApiService.post('deleteJurnal', { id_transaksi: btn.getAttribute('data-id') }, { loaderText: 'Menghapus transaksi...' });
            UI.showToast(res.message, 'success');
            loadJurnal();
          } catch (err) {
            UI.showToast(err.message, 'error');
          }
        });
      });
    }

    function openJurnalModal() {
      const targetUnit = selectedUnit === 'ALL' ? user.kode_unit : selectedUnit;
      const defaultJenis = mode === 'BANK' ? 'BANK_MASUK' : mode;

      function buildCoaOpts(uCode, filterGroups) {
        const list = coaCache.filter(function (c) {
          if (c.kode_unit !== uCode) return false;
          if (filterGroups && filterGroups.length > 0) {
            return filterGroups.indexOf(c.kelompok) !== -1;
          }
          return true;
        });
        if (list.length === 0) return '<option value="">-- Tidak ada COA sesuai pada unit ' + esc(uCode) + ' --</option>';
        return list.map(function (c) {
          return '<option value="' + esc(c.kode_akun) + '">' + esc(c.kode_akun + ' — ' + c.nama_akun + ' (' + c.kelompok + ')') + '</option>';
        }).join('');
      }

      const body =
        '<form id="form-jurnal">' +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label>Unit Kerja</label>' +
        (isSuper
          ? '<select id="jm-unit" class="form-control">' + buildUnitOptions(targetUnit, false) + '</select>'
          : '<input type="text" id="jm-unit" class="form-control" value="' + esc(user.kode_unit) + '" readonly />') +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label>Tanggal Transaksi</label>' +
        '      <input type="date" id="jm-tgl" class="form-control" value="' + today + '" required />' +
        '    </div>' +
        '  </div>' +
        (mode === 'BANK'
          ? '<div class="form-group"><label>Jenis Transaksi Bank</label><select id="jm-jenis" class="form-control"><option value="BANK_MASUK">BANK_MASUK (Penerimaan Bank)</option><option value="BANK_KELUAR">BANK_KELUAR (Pengeluaran Bank)</option></select></div>'
          : '<input type="hidden" id="jm-jenis" value="' + defaultJenis + '" />') +
        '  <div class="form-grid">' +
        '    <div class="form-group">' +
        '      <label id="lbl-debit">Akun Debit</label>' +
        '      <select id="jm-debit" class="form-control" required></select>' +
        '    </div>' +
        '    <div class="form-group">' +
        '      <label id="lbl-kredit">Akun Kredit</label>' +
        '      <select id="jm-kredit" class="form-control" required></select>' +
        '    </div>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Nominal (Rp)</label>' +
        '    <input type="number" id="jm-nominal" class="form-control" min="1" required />' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Uraian Transaksi</label>' +
        '    <textarea id="jm-uraian" class="form-control" rows="2" required></textarea>' +
        '  </div>' +
        '  <div class="form-group">' +
        '    <label>Unggah Bukti Transaksi (PDF, JPG, PNG, maks. 5 MB)</label>' +
        '    <input type="file" id="jm-file" class="form-control" accept=".pdf,.jpg,.jpeg,.png" />' +
        '  </div>' +
        '</form>';
      const footer =
        '<button type="button" class="btn btn-secondary" onclick="UI.closeModal()">Batal</button>' +
        '<button type="button" id="btn-save-jurnal" class="btn btn-primary">Simpan Transaksi</button>';

      UI.openModal('Input ' + title, body, footer);

      function refreshAccountDropdowns() {
        const u = document.getElementById('jm-unit').value;
        const jns = document.getElementById('jm-jenis').value;
        const debEl = document.getElementById('jm-debit');
        const kreEl = document.getElementById('jm-kredit');

        if (jns === 'KAS_MASUK') {
          debEl.innerHTML = buildCoaOpts(u, ['Kas']);
          kreEl.innerHTML = buildCoaOpts(u, ['Pendapatan', 'Kewajiban', 'Modal', 'Aset']);
        } else if (jns === 'KAS_KELUAR') {
          debEl.innerHTML = buildCoaOpts(u, ['Beban', 'Aset', 'Kewajiban', 'Modal']);
          kreEl.innerHTML = buildCoaOpts(u, ['Kas']);
        } else if (jns === 'BANK_MASUK') {
          debEl.innerHTML = buildCoaOpts(u, ['Bank']);
          kreEl.innerHTML = buildCoaOpts(u, ['Pendapatan', 'Kewajiban', 'Modal', 'Aset']);
        } else {
          debEl.innerHTML = buildCoaOpts(u, ['Beban', 'Aset', 'Kewajiban', 'Modal']);
          kreEl.innerHTML = buildCoaOpts(u, ['Bank']);
        }
      }

      refreshAccountDropdowns();
      if (isSuper) document.getElementById('jm-unit').addEventListener('change', refreshAccountDropdowns);
      if (mode === 'BANK') document.getElementById('jm-jenis').addEventListener('change', refreshAccountDropdowns);

      document.getElementById('btn-save-jurnal').addEventListener('click', async function () {
        const file = document.getElementById('jm-file').files[0];
        let fileBase64 = '';
        let fileName = '';
        let fileMime = '';

        if (file) {
          if (file.size > CONFIG.MAX_UPLOAD_SIZE_BYTES) {
            UI.showToast('Ukuran bukti melebihi batas 5 MB.', 'error');
            return;
          }
          fileBase64 = await readFileAsBase64(file);
          fileName = file.name;
          fileMime = file.type;
        }

        const payload = {
          kode_unit: document.getElementById('jm-unit').value,
          tanggal: document.getElementById('jm-tgl').value,
          jenis_transaksi: document.getElementById('jm-jenis').value,
          akun_debit: document.getElementById('jm-debit').value,
          akun_kredit: document.getElementById('jm-kredit').value,
          nominal: Number(document.getElementById('jm-nominal').value),
          uraian: document.getElementById('jm-uraian').value.trim(),
          file_base64: fileBase64,
          file_name: fileName,
          file_mime: fileMime
        };

        try {
          const res = await ApiService.post('saveJurnal', payload, { loaderText: 'Menyimpan transaksi...' });
          UI.closeModal();
          UI.showToast(res.message, 'success');
          loadJurnal();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      });
    }

    document.getElementById('btn-add-jurnal').addEventListener('click', openJurnalModal);
    document.getElementById('btn-filter-jurnal').addEventListener('click', loadJurnal);
    const unitEl = document.getElementById('jrn-unit');
    if (unitEl) {
      unitEl.addEventListener('change', function () {
        selectedUnit = unitEl.value;
        loadJurnal();
      });
    }

    // Impor massal Kas Keluar (khusus Superadmin)
    const tplBtn = document.getElementById('btn-tpl-jurnal');
    const impInput = document.getElementById('input-import-jurnal');
    if (tplBtn && typeof XLSX !== 'undefined') {
      tplBtn.addEventListener('click', function () {
        const ws = XLSX.utils.json_to_sheet([
          { kode_unit: 'UNAIC', tanggal: today, akun_debit: '5-1001', akun_kredit: '1-1101', nominal: 500000, uraian: 'Pembelian ATK Kantor' }
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template_Kas_Keluar');
        XLSX.writeFile(wb, 'Template_Import_Jurnal_Kas_Keluar.xlsx');
      });
    }
    if (impInput) {
      impInput.addEventListener('change', function (e) {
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
                kode_unit: String(r.kode_unit || '').trim().toUpperCase(),
                tanggal: String(r.tanggal || today).trim(),
                jenis_transaksi: 'KAS_KELUAR',
                akun_debit: String(r.akun_debit || '').trim(),
                akun_kredit: String(r.akun_kredit || '').trim(),
                nominal: Number(r.nominal) || 0,
                uraian: String(r.uraian || '').trim()
              };
            }).filter(function (r) { return r.kode_unit && r.akun_debit && r.nominal > 0; });

            const res = await ApiService.post('bulkImportJurnal', { rows: rows }, { loaderText: 'Mengimpor transaksi...' });
            UI.showToast(res.message, 'success');
            loadJurnal();
          } catch (err) {
            UI.showToast(err.message, 'error');
          }
        };
        reader.readAsArrayBuffer(file);
      });
    }

    loadJurnal();
  }

  window.Modules['jurnal-kas-masuk'] = function (c, u) { renderJurnalPage(c, u, 'KAS_MASUK'); };
  window.Modules['jurnal-kas-keluar'] = function (c, u) { renderJurnalPage(c, u, 'KAS_KELUAR'); };
  window.Modules['jurnal-bank'] = function (c, u) { renderJurnalPage(c, u, 'BANK'); };
})();
