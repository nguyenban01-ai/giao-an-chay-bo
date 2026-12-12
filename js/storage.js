/* ==========================================================================
   js/storage.js — Lưu trữ LocalStorage & Sao lưu/Khôi phục JSON
   Cấu trúc dữ liệu sạch sẵn sàng mở rộng đồng bộ Google Cloud / Garmin / Strava
   ========================================================================== */

window.AppStorage = (function () {
  const STORAGE_KEY = 'giao_an_4_tru_cot_state_v1';
  const SCHEMA_VERSION = 1;

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function createDefaultState() {
    const today = getTodayISO();
    const presetProfile = window.AppData.createUltra55PresetProfile(today);
    const presetPlan = window.AppPlanner.generatePlan(presetProfile);

    return {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      syncMeta: {
        provider: 'local',
        garminConnected: false,
        stravaConnected: false,
        cloudTeamId: null
      },
      preferences: {
        theme: 'light',       // 'light' | 'dark'
        fontSize: 'medium',   // 'medium' | 'large' | 'xlarge'
        soundEnabled: true
      },
      activePlanId: presetPlan.id,
      plans: [presetPlan],
      // checkins[planId][dateISO] = { run: bool, nutrition: bool, recovery: bool, sleep: bool, cheatDay: bool, sleepHours: string, evening: { blue_light: bool, ... } }
      checkins: {}
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createDefaultState();
        saveState(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.plans) || parsed.plans.length === 0) {
        const fresh = createDefaultState();
        saveState(fresh);
        return fresh;
      }
      // Ensure preferences exist
      parsed.preferences = Object.assign(
        { theme: 'light', fontSize: 'medium', soundEnabled: true },
        parsed.preferences || {}
      );
      parsed.checkins = parsed.checkins || {};
      if (!parsed.plans.some((p) => p.id === parsed.activePlanId)) {
        parsed.activePlanId = parsed.plans[0].id;
      }
      return parsed;
    } catch (e) {
      console.error('Lỗi đọc LocalStorage, khởi tạo lại trạng thái mặc định:', e);
      const fresh = createDefaultState();
      saveState(fresh);
      return fresh;
    }
  }

  function saveState(state) {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error('Lỗi lưu LocalStorage:', e);
      return false;
    }
  }

  function getDayCheckin(state, planId, dateISO) {
    if (!state.checkins[planId]) state.checkins[planId] = {};
    if (!state.checkins[planId][dateISO]) {
      state.checkins[planId][dateISO] = {
        run: false,
        nutrition: false,
        recovery: false,
        sleep: false,
        cheatDay: false,
        sleepHours: '',
        evening: {}
      };
    }
    return state.checkins[planId][dateISO];
  }

  function exportBackupJSON(state) {
    const payload = Object.assign({}, state, {
      exportedAt: new Date().toISOString(),
      appName: 'Giáo Án Chạy Bộ 4 Trụ Cột'
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SaoLuu_GiaoAn4TruCot_${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function parseBackupJSON(text) {
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.plans) || data.plans.length === 0) {
      throw new Error('Tệp JSON không hợp lệ hoặc không chứa dữ liệu giáo án.');
    }
    if (!data.plans[0].profile || !Array.isArray(data.plans[0].weeks)) {
      throw new Error('Cấu trúc giáo án trong tệp JSON không đúng định dạng.');
    }
    data.schemaVersion = data.schemaVersion || SCHEMA_VERSION;
    data.preferences = Object.assign({ theme: 'light', fontSize: 'medium', soundEnabled: true }, data.preferences || {});
    data.checkins = data.checkins || {};
    if (!data.plans.some((p) => p.id === data.activePlanId)) {
      data.activePlanId = data.plans[0].id;
    }
    return data;
  }

  return {
    STORAGE_KEY,
    getTodayISO,
    createDefaultState,
    loadState,
    saveState,
    getDayCheckin,
    exportBackupJSON,
    parseBackupJSON
  };
})();
