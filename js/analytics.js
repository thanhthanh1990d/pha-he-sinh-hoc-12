/**
 * Mô-đun Quản trị & Thống kê số liệu truy cập, luyện tập (lưu cục bộ + hỗ trợ GA4 / Webhook khi xuất bản).
 */
window.APP_ANALYTICS = (function () {
  const STATS_KEY = 'sh12_pedigree_stats_v1';
  const ADMIN_KEY = 'sh12_pedigree_admin_v1';

  const DEFAULT_PIN_SHA256 = 'e892c2f1b66108810c920748fbe66e3f97e47653c41970b0eb32f1c3bf5a9cf5';
  const DEFAULT_PIN_FNV = 'fnv_ad154b62';

  const DEFAULT_ADMIN = {
    pinEnabled: true,
    pinHash: DEFAULT_PIN_SHA256,
    pinExplicitlyDisabled: false,
    examMode: false, // Ẩn gợi ý và nút đáp án ở Tab 2 khi làm kiểm tra
    teacherName: '',
    schoolName: 'Bộ sách Kết nối tri thức với cuộc sống • Sinh học 12',
    footerNote: 'Tài liệu hỗ trợ giảng dạy & tự luyện tập Di truyền học người',
    ga4Id: 'G-382LG1MS0T',
    webhookUrl: '',
    firebaseConfigJson: '',
    requireAuth: false,
    teacherEmail: 'lythanhthanh1990d@gmail.com'
  };

  function createEmptyStats() {
    return {
      sessions: 0,
      totalSeconds: 0,
      firstVisit: new Date().toISOString(),
      lastVisit: new Date().toISOString(),
      viewedVariants: [], // "caseId#v"
      byDevice: {}, // deviceLabel -> count
      totals: {
        stepAAttempts: 0, stepACorrect: 0,
        stepBAttempts: 0, stepBCorrect: 0,
        expectedAttempts: 0, expectedCorrect: 0,
        tab2Attempts: 0, tab2Correct: 0,
        tab3Attempts: 0, tab3Correct: 0,
        exportCount: 0,
        customEditCount: 0,
        shareCount: 0
      },
      byCase: {} // caseId -> { views, stepAAttempts, stepACorrect, stepBAttempts, stepBCorrect, tab2Attempts, tab2Correct, tab3Attempts, tab3Correct }
    };
  }

  function safeGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  let stats = { ...createEmptyStats(), ...safeGet(STATS_KEY, {}) };
  let adminCfg = { ...DEFAULT_ADMIN, ...safeGet(ADMIN_KEY, {}) };
  if (!adminCfg.pinHash && !adminCfg.pinExplicitlyDisabled) {
    adminCfg.pinEnabled = true;
    adminCfg.pinHash = DEFAULT_PIN_SHA256;
  }
  let sessionUnlocked = false;
  let timerStarted = false;

  function ensureCaseBucket(caseId) {
    if (!stats.byCase[caseId]) {
      stats.byCase[caseId] = {
        views: 0,
        stepAAttempts: 0, stepACorrect: 0,
        stepBAttempts: 0, stepBCorrect: 0,
        tab2Attempts: 0, tab2Correct: 0,
        tab3Attempts: 0, tab3Correct: 0
      };
    }
    return stats.byCase[caseId];
  }

  function saveStats() {
    safeSet(STATS_KEY, stats);
  }

  function saveAdminCfg() {
    safeSet(ADMIN_KEY, adminCfg);
  }

  async function hashPin(pin) {
    const str = `sh12_salt_${String(pin || '').trim()}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      try {
        const buf = new TextEncoder().encode(str);
        const digest = await window.crypto.subtle.digest('SHA-256', buf);
        return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
      } catch (e) {
        // Fallback bên dưới
      }
    }
    // FNV-1a fallback cho môi trường file:// không có crypto.subtle
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fnv_' + (h >>> 0).toString(16);
  }

  function getStudentMeta() {
    const dev = window.APP_CLOUD ? window.APP_CLOUD.detectDeviceMeta() : { os: 'Unknown', formFactor: 'Unknown', deviceLabel: 'Unknown' };
    const authUser = window.APP_CLOUD ? window.APP_CLOUD.getCurrentUser() : null;
    const p = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    return {
      nickname: (authUser && authUser.displayName) || (p && p.nickname) || 'Khách',
      auth_email: authUser ? (authUser.email || '') : '',
      auth_uid: authUser ? authUser.uid : '',
      device_os: dev.os,
      device_type: dev.formFactor,
      student_level: p ? p.rank.level : 1,
      student_rank: p ? p.rank.title : 'Tập sự Di truyền',
      student_xp: p ? (p.xp || 0) : 0
    };
  }

  function sendCloudEvent(eventName, payload) {
    const fullPayload = { ...getStudentMeta(), ...payload };
    if (adminCfg.ga4Id && typeof window.gtag === 'function') {
      try {
        window.gtag('event', eventName, fullPayload);
      } catch (e) {}
    }
    if (adminCfg.webhookUrl && /^https?:\/\//i.test(adminCfg.webhookUrl)) {
      try {
        const body = JSON.stringify({
          event: eventName,
          timestamp: new Date().toISOString(),
          ...fullPayload
        });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(adminCfg.webhookUrl, new Blob([body], { type: 'text/plain' }));
        } else {
          fetch(adminCfg.webhookUrl, { method: 'POST', mode: 'no-cors', body, keepalive: true }).catch(() => {});
        }
      } catch (e) {}
    }
  }

  function loadGa4IfConfigured() {
    const id = (adminCfg.ga4Id || '').trim();
    if (!id || !/^G-[A-Z0-9]+$/i.test(id) || window.__ga4LoadedId === id) return;
    window.__ga4LoadedId = id;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);
  }

  function initSession() {
    stats.sessions = (stats.sessions || 0) + 1;
    stats.lastVisit = new Date().toISOString();
    if (!stats.byDevice) stats.byDevice = {};
    if (window.APP_CLOUD) {
      const dev = window.APP_CLOUD.detectDeviceMeta();
      stats.byDevice[dev.deviceLabel] = (stats.byDevice[dev.deviceLabel] || 0) + 1;
      window.APP_CLOUD.init(adminCfg.firebaseConfigJson);
    }
    saveStats();
    loadGa4IfConfigured();
    sendCloudEvent('session_start', { sessions: stats.sessions });

    if (!timerStarted) {
      timerStarted = true;
      setInterval(() => {
        if (document.visibilityState === 'visible') {
          stats.totalSeconds = (stats.totalSeconds || 0) + 15;
          stats.lastVisit = new Date().toISOString();
          saveStats();
        }
      }, 15000);
    }
  }

  function trackView(caseId, variantIndex) {
    const b = ensureCaseBucket(caseId);
    b.views += 1;
    const tag = `${caseId}#${variantIndex || 0}`;
    if (!stats.viewedVariants.includes(tag)) {
      stats.viewedVariants.push(tag);
    }
    saveStats();
    sendCloudEvent('view_pedigree', { case_id: caseId, variant: (variantIndex || 0) + 1 });
  }

  function trackAttempt(area, caseId, isCorrect) {
    const b = ensureCaseBucket(caseId);
    if (area === 'stepA') {
      stats.totals.stepAAttempts += 1;
      b.stepAAttempts += 1;
      if (isCorrect) { stats.totals.stepACorrect += 1; b.stepACorrect += 1; }
    } else if (area === 'stepB') {
      stats.totals.stepBAttempts += 1;
      b.stepBAttempts += 1;
      if (isCorrect) { stats.totals.stepBCorrect += 1; b.stepBCorrect += 1; }
    } else if (area === 'expected') {
      stats.totals.expectedAttempts += 1;
      if (isCorrect) { stats.totals.expectedCorrect += 1; }
    } else if (area === 'tab2') {
      stats.totals.tab2Attempts += 1;
      b.tab2Attempts += 1;
      if (isCorrect) { stats.totals.tab2Correct += 1; b.tab2Correct += 1; }
    } else if (area === 'tab3') {
      stats.totals.tab3Attempts += 1;
      b.tab3Attempts += 1;
      if (isCorrect) { stats.totals.tab3Correct += 1; b.tab3Correct += 1; }
    }
    saveStats();
    sendCloudEvent(`practice_${area}`, { case_id: caseId, correct: Boolean(isCorrect) });
    if (window.APP_CLOUD && window.APP_CLOUD.isReady()) {
      window.APP_CLOUD.syncUserSnapshot();
    }
  }

  function trackExport(count) {
    stats.totals.exportCount += 1;
    saveStats();
    sendCloudEvent('export_worksheet', { exercise_count: count });
  }

  function trackCustomEdit() {
    stats.totals.customEditCount += 1;
    saveStats();
  }

  function trackShare(channel) {
    stats.totals.shareCount = (stats.totals.shareCount || 0) + 1;
    saveStats();
    sendCloudEvent('share_app', { channel: channel || 'copy' });
  }

  function trackChallengeResult(score, total, scopeCaseId) {
    stats.totals.challengeCount = (stats.totals.challengeCount || 0) + 1;
    saveStats();
    sendCloudEvent('challenge_complete', {
      score,
      total,
      accuracy_pct: total > 0 ? Math.round((score / total) * 100) : 0,
      scope: scopeCaseId || 'all'
    });
  }

  function resetStats() {
    stats = createEmptyStats();
    stats.sessions = 1;
    saveStats();
  }

  function getStats() {
    return stats;
  }

  function getAdminConfig() {
    return adminCfg;
  }

  async function updateAdminConfig(partial) {
    const extra = {};
    if (Object.prototype.hasOwnProperty.call(partial, 'pinEnabled')) {
      extra.pinExplicitlyDisabled = !partial.pinEnabled;
    }
    adminCfg = { ...adminCfg, ...partial, ...extra };
    saveAdminCfg();
    loadGa4IfConfigured();
    if (window.APP_CLOUD && adminCfg.firebaseConfigJson) {
      await window.APP_CLOUD.init(adminCfg.firebaseConfigJson);
    }
    return adminCfg;
  }

  async function setPin(newPin) {
    const hash = await hashPin(newPin);
    adminCfg.pinHash = hash;
    adminCfg.pinEnabled = true;
    adminCfg.pinExplicitlyDisabled = false;
    sessionUnlocked = true;
    saveAdminCfg();
    return true;
  }

  async function verifyPin(pin) {
    if (!adminCfg.pinEnabled || !adminCfg.pinHash) {
      sessionUnlocked = true;
      return true;
    }
    const h = await hashPin(pin);
    if (h === adminCfg.pinHash || (adminCfg.pinHash === DEFAULT_PIN_SHA256 && h === DEFAULT_PIN_FNV)) {
      sessionUnlocked = true;
      return true;
    }
    return false;
  }

  function isAdminAuthorized() {
    if (!adminCfg.pinEnabled || !adminCfg.pinHash) return true;
    return sessionUnlocked;
  }

  function lockAdminSession() {
    sessionUnlocked = false;
  }

  function buildCsvReport(casesList) {
    const pct = (ok, tot) => (tot > 0 ? `${Math.round((ok / tot) * 100)}%` : '0%');
    const lines = [
      ['Báo cáo Thống kê Luyện tập Phả Hệ Sinh Học 12'],
      ['Giáo viên / Đơn vị', `${adminCfg.teacherName || 'Chưa đặt'} - ${adminCfg.schoolName || ''}`],
      ['Số lượt truy cập', stats.sessions, 'Thời gian luyện tập (phút)', Math.round((stats.totalSeconds || 0) / 60)],
      ['Sơ đồ đã khám phá', `${stats.viewedVariants.length}/40`, 'Lượt xuất phiếu', stats.totals.exportCount],
      [],
      ['Tên bệnh / Chuyên đề', 'Lượt mở', 'Bước A (Đúng/Tổng)', 'Tỉ lệ A', 'Bước B (Đúng/Tổng)', 'Tỉ lệ B', 'Tab 2 Xác suất (Đúng/Tổng)', 'Tỉ lệ Tab 2', 'Tab 3 Trắc nghiệm (Đúng/Tổng)', 'Tỉ lệ Tab 3']
    ];

    casesList.forEach(c => {
      const b = stats.byCase[c.id] || { views: 0, stepAAttempts: 0, stepACorrect: 0, stepBAttempts: 0, stepBCorrect: 0, tab2Attempts: 0, tab2Correct: 0, tab3Attempts: 0, tab3Correct: 0 };
      lines.push([
        c.name,
        b.views,
        `${b.stepACorrect}/${b.stepAAttempts}`,
        pct(b.stepACorrect, b.stepAAttempts),
        `${b.stepBCorrect}/${b.stepBAttempts}`,
        pct(b.stepBCorrect, b.stepBAttempts),
        `${b.tab2Correct}/${b.tab2Attempts}`,
        pct(b.tab2Correct, b.tab2Attempts),
        `${b.tab3Correct}/${b.tab3Attempts}`,
        pct(b.tab3Correct, b.tab3Attempts)
      ]);
    });

    if (window.APP_STUDENT) {
      const profiles = window.APP_STUDENT.getAllProfiles();
      if (profiles.length) {
        lines.push([]);
        lines.push(['Bảng Thành tích & Danh hiệu Học sinh']);
        lines.push(['Nickname', 'Cấp độ', 'Danh hiệu', 'Điểm XP', 'Chuỗi đúng tốt nhất', 'Sơ đồ hoàn thành']);
        profiles.forEach(p => {
          lines.push([
            p.displayName,
            `Lv.${p.rank.level}`,
            p.rank.title,
            p.xp,
            p.bestStreak || 0,
            (p.completedVariants || []).length
          ]);
        });
      }
    }

    const csvText = '\uFEFF' + lines.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thong-ke-luyen-tap-pha-he-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    initSession,
    trackView,
    trackAttempt,
    trackExport,
    trackCustomEdit,
    trackShare,
    trackChallengeResult,
    resetStats,
    getStats,
    getAdminConfig,
    updateAdminConfig,
    setPin,
    verifyPin,
    isAdminAuthorized,
    lockAdminSession,
    buildCsvReport
  };
})();
