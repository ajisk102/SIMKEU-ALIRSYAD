/**
 * ============================================================================
 * SIMKEU YSAIC - Konfigurasi Aplikasi Frontend
 * File: js/config.js
 * ============================================================================
 */

const CONFIG = {
  APP_NAME: 'SIMKEU YSAIC',
  APP_VERSION: '1.1',

  /**
   * Ganti URL di bawah ini dengan URL Web App hasil deploy Google Apps Script
   * (Deploy -> New deployment -> Web app -> Who has access: Anyone)
   */
  GAS_WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbyZRoRvhnfmlplUIEg4q_wY4Au9McOBhiFgHti5_zmmCy4-SEeMJSh48BhsK5HE8AYN/exec',

  STORAGE_KEYS: {
    TOKEN: 'simkeu_ysaic_token',
    TOKEN_EXP: 'simkeu_ysaic_token_exp',
    USER: 'simkeu_ysaic_user'
  },

  /**
   * Daftar 12 Unit Resmi Yayasan Sosial Al-Irsyad Cilacap (YSAIC)
   */
  UNITS: [
    {
      kode_unit: 'DIREKTORAT',
      nama_unit: 'Direktorat Yayasan Sosial Al-Irsyad Cilacap',
      kategori: 'Yayasan',
      role: 'SUPERADMIN'
    },
    {
      kode_unit: 'UNAIC',
      nama_unit: 'Universitas Al-Irsyad Cilacap',
      kategori: 'Perguruan Tinggi',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SMA',
      nama_unit: 'SMA Al-Irsyad Cilacap',
      kategori: 'SMA',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SMP',
      nama_unit: 'SMP Al-Irsyad Cilacap',
      kategori: 'SMP',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SMP-GT',
      nama_unit: 'SMP Al-Irsyad Gintungreja',
      kategori: 'SMP',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SD-01',
      nama_unit: 'SD Al-Irsyad 01 Cilacap',
      kategori: 'SD',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SD-02',
      nama_unit: 'SD Al-Irsyad 02 Cilacap',
      kategori: 'SD',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'SD-GT',
      nama_unit: 'SD Al-Irsyad Gintungreja',
      kategori: 'SD',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'TK-01',
      nama_unit: 'TK Al-Irsyad 01 Cilacap',
      kategori: 'TK',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'TK-02',
      nama_unit: 'TK Al-Irsyad 02 Cilacap',
      kategori: 'TK',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'TK-GT',
      nama_unit: 'TK Al-Irsyad Gintungreja',
      kategori: 'TK',
      role: 'ADMIN_UNIT'
    },
    {
      kode_unit: 'BLC',
      nama_unit: 'BLC (Butterfly Learning Centre)',
      kategori: 'Non-Formal',
      role: 'ADMIN_UNIT'
    }
  ],

  MAX_UPLOAD_SIZE_BYTES: 5 * 1024 * 1024, // 5 MB
  ALLOWED_UPLOAD_TYPES: ['application/pdf', 'image/jpeg', 'image/png'],

  /**
   * Helper mengambil nama unit berdasarkan kode_unit
   * @param {string} kodeUnit
   * @return {string}
   */
  getUnitName: function (kodeUnit) {
    const found = this.UNITS.find(function (u) {
      return u.kode_unit === kodeUnit;
    });
    return found ? found.nama_unit : kodeUnit;
  }
};
