/**
 * ============================================================================
 * SIMKEU YSAIC - API Wrapper, Session Manager, Formatter & UI Controller
 * File: js/api.js
 * ============================================================================
 */

/* ==========================================================================
   1. MANAJEMEN LOADER GLOBAL
   ========================================================================== */
const Loader = (function () {
  let activeCount = 0;

  function show(message) {
    activeCount += 1;
    const overlay = document.getElementById('global-loader');
    const textEl = document.getElementById('loader-text');
    if (textEl) {
      textEl.textContent = message || 'Memproses data...';
    }
    if (overlay) {
      overlay.classList.remove('hidden');
    }
  }

  function hide() {
    activeCount = Math.max(0, activeCount - 1);
    if (activeCount === 0) {
      const overlay = document.getElementById('global-loader');
      if (overlay) {
        overlay.classList.add('hidden');
      }
    }
  }

  function reset() {
    activeCount = 0;
    const overlay = document.getElementById('global-loader');
    if (overlay) {
      overlay.classList.add('hidden');
    }
  }

  return { show: show, hide: hide, reset: reset };
})();

/* ==========================================================================
   2. UI HELPERS (TOAST & MODAL)
   ========================================================================== */
const UI = {
  showToast: function (message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'info');
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(function () {
      toast.remove();
    }, 3800);
  },

  openModal: function (title, bodyHtml, footerHtml) {
    const modal = document.getElementById('global-modal');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const footerEl = document.getElementById('modal-footer');

    if (!modal) return;
    titleEl.textContent = title || '';
    bodyEl.innerHTML = bodyHtml || '';

    if (footerHtml) {
      footerEl.innerHTML = footerHtml;
      footerEl.classList.remove('hidden');
    } else {
      footerEl.innerHTML = '';
      footerEl.classList.add('hidden');
    }

    modal.classList.remove('hidden');
  },

  closeModal: function () {
    const modal = document.getElementById('global-modal');
    if (modal) {
      modal.classList.add('hidden');
    }
  }
};

/* ==========================================================================
   3. HELPER FORMAT ANGKA & STATUS ANGGARAN (SESUAI PRD v1.1)
   ========================================================================== */
const Formatters = {
  /**
   * Format angka dengan pemisah ribuan titik (1.000.000).
   * Nilai 0 ditampilkan sebagai '-' sesuai PRD.
   * @param {number|string} value
   * @return {string}
   */
  number: function (value) {
    const num = Number(value);
    if (!num || isNaN(num) || num === 0) {
      return '-';
    }
    return new Intl.NumberFormat('id-ID').format(num);
  },

  /**
   * Format Rupiah (Rp 1.000.000) atau '-' jika 0
   * @param {number|string} value
   * @return {string}
   */
  currency: function (value) {
    const num = Number(value);
    if (!num || isNaN(num) || num === 0) {
      return '-';
    }
    return 'Rp ' + new Intl.NumberFormat('id-ID').format(num);
  },

  /**
   * Badge indikator status serapan anggaran:
   * < 80% Aman (hijau), 80%-99% Waspada (kuning), >= 100% Overbudget (merah)
   * @param {number} percent
   * @return {string} HTML string
   */
  budgetBadge: function (percent) {
    const p = Number(percent) || 0;
    if (p >= 100) {
      return '<span class="badge badge-overbudget">Overbudget (' + p.toFixed(1) + '%)</span>';
    }
    if (p >= 80) {
      return '<span class="badge badge-waspada">Waspada (' + p.toFixed(1) + '%)</span>';
    }
    return '<span class="badge badge-aman">Aman (' + p.toFixed(1) + '%)</span>';
  }
};

/* ==========================================================================
   4. API SERVICE (FETCH POST + LOCALSTORAGE TOKEN)
   ========================================================================== */
const ApiService = {
  getToken: function () {
    return localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN) || '';
  },

  getUser: function () {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  setSession: function (sessionData) {
    if (!sessionData) return;
    if (sessionData.token) {
      localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, sessionData.token);
    }
    if (sessionData.token_exp) {
      localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN_EXP, sessionData.token_exp);
    }
    if (sessionData.user) {
      localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(sessionData.user));
    }
  },

  clearSession: function () {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
    localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN_EXP);
    localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
  },

  isAuthenticated: function () {
    const token = this.getToken();
    const user = this.getUser();
    const exp = localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN_EXP);

    if (!token || !user) return false;
    if (exp) {
      const expTime = new Date(exp).getTime();
      if (!isNaN(expTime) && Date.now() > expTime) {
        this.clearSession();
        return false;
      }
    }
    return true;
  },

  /**
   * Mengirim request POST ke Google Apps Script Web App
   * Menggunakan header 'Content-Type: text/plain;charset=utf-8'
   * untuk mencegah CORS Preflight OPTIONS.
   *
   * @param {string} action
   * @param {Object=} payload
   * @param {Object=} options - { showLoader?: boolean, loaderText?: string }
   * @return {Promise<Object>}
   */
  post: async function (action, payload, options) {
    const opts = options || {};
    const useLoader = opts.showLoader !== false;

    if (!CONFIG.GAS_WEB_APP_URL || CONFIG.GAS_WEB_APP_URL.indexOf('GANTI_DENGAN_DEPLOYMENT_ID_ANDA') !== -1) {
      throw new Error('URL Web App GAS belum dikonfigurasi pada js/config.js.');
    }

    if (useLoader) {
      Loader.show(opts.loaderText || 'Memproses data...');
    }

    try {
      const response = await fetch(CONFIG.GAS_WEB_APP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          action: action,
          token: this.getToken(),
          payload: payload || {}
        })
      });

      if (!response.ok) {
        throw new Error('Gagal menghubungi server (HTTP ' + response.status + ').');
      }

      const result = await response.json();

      // Tangani sesi tidak valid/kedaluwarsa secara otomatis
      if (result.status === 'error' && result.data && result.data.code === 'UNAUTHORIZED') {
        this.clearSession();
        if (window.App && typeof window.App.showLoginView === 'function') {
          window.App.showLoginView(result.message);
        }
        throw new Error(result.message || 'Sesi berakhir. Silakan login kembali.');
      }

      if (result.status !== 'success') {
        throw new Error(result.message || 'Permintaan gagal diproses.');
      }

      return result;
    } finally {
      if (useLoader) {
        Loader.hide();
      }
    }
  }
};

/* ==========================================================================
   5. KONTROLER UTAMA APLIKASI (AUTENTIKASI & NAVIGASI SHELL)
   ========================================================================== */
const App = (function () {
  const ROUTE_TITLES = {
    'dashboard': 'Dashboard Ringkasan',
    'master-unit': 'Master Unit YSAIC',
    'master-coa': 'Master Akun (COA)',
    'master-user': 'Master User',
    'saldo-awal': 'Saldo Awal Tahun Buku',
    'anggaran-pendapatan': 'Input Anggaran Pendapatan',
    'anggaran-pengeluaran': 'Input Anggaran Pengeluaran',
    'pengajuan-anggaran': 'Pengajuan Anggaran (Approval Workflow)',
    'kontrol-anggaran': 'Kontrol Anggaran (Budget Control)',
    'jurnal-kas-masuk': 'Jurnal Kas Masuk',
    'jurnal-kas-keluar': 'Jurnal Kas Keluar',
    'jurnal-bank': 'Jurnal Bank',
    'mutasi-kas-bank': 'Mutasi Kas & Bank',
    'aktiva': 'Aktiva Tetap',
    'laporan-harian': 'Laporan Harian Kas & Bank',
    'laporan-realisasi': 'Laporan Realisasi Anggaran'
  };

  function init() {
    bindEvents();

    if (ApiService.isAuthenticated()) {
      showAppView();
      const initialRoute = (window.location.hash || '#dashboard').replace('#', '');
      navigateTo(ROUTE_TITLES[initialRoute] ? initialRoute : 'dashboard');
    } else {
      showLoginView();
    }
  }

  function bindEvents() {
    // Login form submit
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', handleLoginSubmit);
    }

    // Toggle password visibility
    const togglePassBtn = document.getElementById('btn-toggle-password');
    if (togglePassBtn) {
      togglePassBtn.addEventListener('click', function () {
        const input = document.getElementById('login-password');
        if (input) {
          input.type = input.type === 'password' ? 'text' : 'password';
        }
      });
    }

    // Logout button
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', handleLogout);
    }

    // Mobile sidebar toggle
    const openSidebarBtn = document.getElementById('btn-toggle-sidebar');
    const closeSidebarBtn = document.getElementById('btn-close-sidebar');
    const sidebarOverlay = document.getElementById('sidebar-overlay');
    if (openSidebarBtn) openSidebarBtn.addEventListener('click', openMobileSidebar);
    if (closeSidebarBtn) closeSidebarBtn.addEventListener('click', closeMobileSidebar);
    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeMobileSidebar);

    // Submenu accordion toggle
    document.querySelectorAll('.submenu-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parentItem = btn.closest('.nav-item.has-submenu');
        if (!parentItem) return;
        const isOpen = parentItem.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    });

    // Navigasi route link
    document.querySelectorAll('[data-route]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        e.preventDefault();
        const route = link.getAttribute('data-route');
        navigateTo(route);
        closeMobileSidebar();
      });
    });

    // Close modal
    const closeModalBtn = document.getElementById('btn-close-modal');
    if (closeModalBtn) {
      closeModalBtn.addEventListener('click', UI.closeModal);
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');
    const errorBox = document.getElementById('login-error');
    const submitBtn = document.getElementById('btn-login-submit');

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    errorBox.classList.add('hidden');
    errorBox.textContent = '';
    submitBtn.disabled = true;

    try {
      const res = await ApiService.post(
        'login',
        { username: username, password: password },
        { loaderText: 'Memverifikasi akun...' }
      );

      ApiService.setSession(res.data);
      passwordInput.value = '';
      UI.showToast(res.message || 'Login berhasil', 'success');
      showAppView();
      navigateTo('dashboard');
    } catch (err) {
      errorBox.textContent = err.message || 'Gagal login.';
      errorBox.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
    }
  }

  async function handleLogout() {
    try {
      await ApiService.post('logout', {}, { loaderText: 'Keluar dari sistem...' });
    } catch (e) {
      // Tetap lanjutkan pembersihan sesi lokal meskipun jaringan gagal
    } finally {
      ApiService.clearSession();
      UI.showToast('Anda telah keluar dari sistem.', 'info');
      showLoginView();
    }
  }

  function showLoginView(alertMessage) {
    document.getElementById('app-view').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');

    const errorBox = document.getElementById('login-error');
    if (alertMessage && errorBox) {
      errorBox.textContent = alertMessage;
      errorBox.classList.remove('hidden');
    }
  }

  function showAppView() {
    const user = ApiService.getUser();
    if (!user) {
      showLoginView();
      return;
    }

    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');

    // Update header info user & unit aktif
    document.getElementById('header-unit-code').textContent = user.kode_unit || '-';
    document.getElementById('header-unit-name').textContent =
      user.nama_unit || CONFIG.getUnitName(user.kode_unit);
    document.getElementById('header-user-name').textContent = user.nama_lengkap || user.username;
    document.getElementById('header-user-role').textContent = user.role || '-';
    document.getElementById('header-user-avatar').textContent =
      (user.nama_lengkap || user.username || 'U').charAt(0).toUpperCase();

    // Terapkan visibilitas menu berdasarkan role
    const isSuperadmin = user.role === 'SUPERADMIN';
    document.querySelectorAll('[data-role="SUPERADMIN"]').forEach(function (el) {
      if (isSuperadmin) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    });
  }

  function navigateTo(route) {
    const title = ROUTE_TITLES[route] || 'SIMKEU YSAIC';
    const pageTitleEl = document.getElementById('page-title');
    if (pageTitleEl) {
      pageTitleEl.textContent = title;
    }

    window.location.hash = route;

    // Update active state di sidebar
    document.querySelectorAll('.nav-link[data-route], .submenu-link[data-route]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-route') === route);
    });

    // Buka parent submenu jika route berada di dalam submenu
    const activeSubLink = document.querySelector('.submenu-link[data-route="' + route + '"]');
    if (activeSubLink) {
      const parentSub = activeSubLink.closest('.nav-item.has-submenu');
      if (parentSub) {
        parentSub.classList.add('open');
        const toggle = parentSub.querySelector('.submenu-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'true');
      }
    }

    renderRouteContent(route, title);
  }

  function renderRouteContent(route, title) {
    const container = document.getElementById('main-content');
    const user = ApiService.getUser();
    if (!container || !user) return;

    // Hook untuk modul-modul pada Tahap 2 - 4
    if (window.Modules && typeof window.Modules[route] === 'function') {
      window.Modules[route](container, user);
      return;
    }

    // Tampilan default Tahap 1
    if (route === 'dashboard') {
      container.innerHTML =
        '<div class="stats-grid">' +
        '  <div class="stat-card"><div class="stat-label">Unit Kerja Aktif</div><div class="stat-value">' + user.kode_unit + '</div></div>' +
        '  <div class="stat-card"><div class="stat-label">Hak Akses (Role)</div><div class="stat-value">' + user.role + '</div></div>' +
        '  <div class="stat-card"><div class="stat-label">Entitas Yayasan</div><div class="stat-value">' + CONFIG.UNITS.length + ' Unit</div></div>' +
        '  <div class="stat-card"><div class="stat-label">Status Koneksi</div><div class="stat-value"><span class="badge badge-aman">Terautentikasi</span></div></div>' +
        '</div>' +
        '<div class="card">' +
        '  <div class="card-header"><h3 class="card-title">Selamat Datang di SIMKEU YSAIC</h3></div>' +
        '  <p>Halo <strong>' + user.nama_lengkap + '</strong>, Anda login sebagai <strong>' + user.role + '</strong> untuk unit <strong>' + (user.nama_unit || CONFIG.getUnitName(user.kode_unit)) + '</strong>.</p>' +
        '  <div class="alert alert-info">Pondasi sistem &amp; autentikasi (Tahap 1) telah siap. Modul Master Data, Anggaran, Jurnal, Aktiva, dan Laporan akan diaktifkan pada tahap berikutnya.</div>' +
        '</div>';
      return;
    }

    container.innerHTML =
      '<div class="card">' +
      '  <div class="card-header"><h3 class="card-title">' + title + '</h3></div>' +
      '  <p>Halaman modul <strong>' + title + '</strong> siap diimplementasikan pada tahap selanjutnya.</p>' +
      '</div>';
  }

  function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.remove('hidden');
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.add('hidden');
  }

  return {
    init: init,
    navigateTo: navigateTo,
    showLoginView: showLoginView,
    showAppView: showAppView
  };
})();

window.App = App;
document.addEventListener('DOMContentLoaded', App.init);
