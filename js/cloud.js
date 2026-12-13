/**
 * Mô-đun Kết nối Tài khoản Google / Đăng ký người dùng & Thống kê đa thiết bị qua Firebase (Spark miễn phí).
 * Tự động tải SDK chính thức của Google chỉ khi cấu hình firebaseConfig hợp lệ.
 */
window.APP_CLOUD = (function () {
  const BUILTIN_FIREBASE_CONFIG = {
    apiKey: "AIzaSyCMcutXJjjS0MbU2f5B0UuUHcyNeSblQIE",
    authDomain: "sinhhoc12ab.firebaseapp.com",
    projectId: "sinhhoc12ab",
    storageBucket: "sinhhoc12ab.firebasestorage.app",
    messagingSenderId: "621887603397",
    appId: "1:621887603397:web:bffae432274982520366ac",
    measurementId: "G-382LG1MS0T"
  };

  const CLIENT_ID_KEY = 'sh12_device_client_id_v1';

  function getOrCreateClientId() {
    try {
      let id = localStorage.getItem(CLIENT_ID_KEY);
      if (!id) {
        id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
        localStorage.setItem(CLIENT_ID_KEY, id);
      }
      return id;
    } catch (e) {
      return 'dev_' + Math.random().toString(36).slice(2, 10);
    }
  }

  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let initPromise = null;
  let authListeners = [];
  let lastLoggedSessionKey = null;

  function detectDeviceMeta() {
    const ua = navigator.userAgent || '';
    let os = 'Khác';
    if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    const w = window.innerWidth || (screen && screen.width) || 0;
    let formFactor = 'Máy tính';
    if (/Mobi|Android.*Mobile|iPhone|iPod/i.test(ua) || (w > 0 && w <= 768)) {
      formFactor = 'Điện thoại';
    } else if (/iPad|Tablet/i.test(ua) || (w > 768 && w <= 1024)) {
      formFactor = 'Máy tính bảng';
    }

    return {
      os,
      formFactor,
      deviceLabel: `${os} (${formFactor})`,
      screen: `${window.innerWidth || 0}x${window.innerHeight || 0}`
    };
  }

  function parseFirebaseConfig(rawInput) {
    if (BUILTIN_FIREBASE_CONFIG && BUILTIN_FIREBASE_CONFIG.apiKey && BUILTIN_FIREBASE_CONFIG.projectId) {
      return BUILTIN_FIREBASE_CONFIG;
    }
    if (!rawInput) return null;
    if (typeof rawInput === 'object' && rawInput.apiKey && rawInput.projectId) return rawInput;
    const text = String(rawInput).trim();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.apiKey && parsed.projectId) return parsed;
    } catch (e) {
      // Hỗ trợ dán cả đoạn object JS copy từ Firebase Console (loại bỏ const firebaseConfig = ... ;)
      try {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          const jsonified = match[0]
            .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
            .replace(/'/g, '"')
            .replace(/,\s*}/g, '}');
          const parsed = JSON.parse(jsonified);
          if (parsed && parsed.apiKey && parsed.projectId) return parsed;
        }
      } catch (e2) {}
    }
    return null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Không tải được ${src}`));
      document.head.appendChild(s);
    });
  }

  function onAuthChange(cb) {
    if (typeof cb === 'function') authListeners.push(cb);
  }

  function notifyAuthChange(user) {
    currentUser = user || null;
    authListeners.forEach(cb => {
      try { cb(currentUser); } catch (e) {}
    });
  }

  async function init(rawConfig) {
    const cfg = parseFirebaseConfig(rawConfig);
    if (!cfg) return { enabled: false, reason: 'Chưa cấu hình Firebase' };
    if (fbApp && fbAuth && fbDb) return { enabled: true, user: currentUser };
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const BASE = 'https://www.gstatic.com/firebasejs/10.14.1';
      await loadScript(`${BASE}/firebase-app-compat.js`);
      await loadScript(`${BASE}/firebase-auth-compat.js`);
      await loadScript(`${BASE}/firebase-firestore-compat.js`);

      if (!window.firebase) throw new Error('Firebase SDK chưa sẵn sàng');
      fbApp = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(cfg);
      fbAuth = window.firebase.auth();
      fbDb = window.firebase.firestore();

      await new Promise(resolve => {
        let resolved = false;
        fbAuth.onAuthStateChanged(user => {
          notifyAuthChange(user);
          logVisitAndProfile(user);
          if (!resolved) {
            resolved = true;
            resolve();
          }
        });
      });

      return { enabled: true, user: currentUser };
    })().catch(err => {
      initPromise = null;
      return { enabled: false, reason: err.message };
    });

    return initPromise;
  }

  function isReady() {
    return Boolean(fbApp && fbAuth && fbDb);
  }

  function getCurrentUser() {
    return currentUser;
  }

  async function signInWithGoogle() {
    if (!fbAuth) return { ok: false, error: 'Chưa kết nối Firebase Auth trong mục Quản trị.' };
    const provider = new window.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const res = await fbAuth.signInWithPopup(provider);
      return { ok: true, user: res.user };
    } catch (e) {
      if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
        await fbAuth.signInWithRedirect(provider);
        return { ok: true, redirecting: true };
      }
      return { ok: false, error: e.message || 'Đăng nhập Google thất bại.' };
    }
  }

  async function registerWithEmail(email, password, displayName) {
    if (!fbAuth) return { ok: false, error: 'Chưa kết nối Firebase Auth trong mục Quản trị.' };
    try {
      const cred = await fbAuth.createUserWithEmailAndPassword(String(email).trim(), String(password));
      if (displayName && cred.user) {
        await cred.user.updateProfile({ displayName: String(displayName).trim() });
        notifyAuthChange(fbAuth.currentUser);
      }
      return { ok: true, user: fbAuth.currentUser };
    } catch (e) {
      return { ok: false, error: e.message || 'Đăng ký tài khoản thất bại.' };
    }
  }

  async function signInWithEmail(email, password) {
    if (!fbAuth) return { ok: false, error: 'Chưa kết nối Firebase Auth.' };
    try {
      const cred = await fbAuth.signInWithEmailAndPassword(String(email).trim(), String(password));
      return { ok: true, user: cred.user };
    } catch (e) {
      return { ok: false, error: e.message || 'Sai email hoặc mật khẩu.' };
    }
  }

  async function signOut() {
    if (!fbAuth) return;
    await fbAuth.signOut();
    notifyAuthChange(null);
  }

  async function logVisitAndProfile(user) {
    if (!fbDb) return;
    const clientId = getOrCreateClientId();
    const actorId = (user && user.uid) ? user.uid : clientId;
    const sessionTag = `${actorId}_${new Date().toISOString().slice(0, 13)}`;
    if (lastLoggedSessionKey === sessionTag) return;
    lastLoggedSessionKey = sessionTag;

    const dev = detectDeviceMeta();
    const stu = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    try {
      await fbDb.collection('visits').add({
        clientId,
        uid: actorId,
        isAuthenticated: Boolean(user),
        email: (user && user.email) || '',
        displayName: (user && user.displayName) || (stu && stu.nickname) || 'Khách',
        os: dev.os,
        formFactor: dev.formFactor,
        deviceLabel: dev.deviceLabel,
        screen: dev.screen,
        tsMs: Date.now(),
        createdAt: new Date().toISOString()
      });

      await syncUserSnapshot(user);
      await syncLeaderboardEntry();
    } catch (e) {}
  }

  function todayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function isPermissionErr(e) {
    const msg = String((e && (e.code || e.message)) || '').toLowerCase();
    return msg.includes('permission') || msg.includes('missing or insufficient');
  }

  async function syncLeaderboardEntry(extraStats = {}) {
    if (!fbDb) return { ok: false, error: 'offline' };
    const stu = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    if (!stu || !stu.nickname) return { ok: false, error: 'no_profile' };
    if (extraStats.skipIfZero && !(stu.xp > 0) && !(extraStats.duelWins > 0)) {
      return { ok: false, error: 'zero_xp' };
    }
    const clientId = getOrCreateClientId();
    const docId = stu.id ? `${clientId}_${stu.id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : clientId;
    const payload = {
      docId,
      clientId,
      nickname: String(stu.nickname).slice(0, 28),
      xp: Number(stu.xp) || 0,
      level: stu.rank ? Number(stu.rank.level) || 1 : 1,
      rankTitle: stu.rank ? String(stu.rank.title || '') : 'Tập sự Di truyền',
      rankBadge: stu.rank ? String(stu.rank.icon || stu.rank.badge || '🌱') : '🌱',
      completedVariants: Array.isArray(stu.completedVariants) ? stu.completedVariants.length : 0,
      correctActions: Number(stu.correctActions) || 0,
      totalActions: Number(stu.totalActions) || 0,
      updatedDate: todayDateKey(),
      updatedMs: Date.now(),
      updatedIso: new Date().toISOString()
    };
    if (typeof extraStats.duelWins === 'number') payload.duelWins = extraStats.duelWins;
    if (typeof extraStats.bestChallengeScore === 'number') payload.bestChallengeScore = extraStats.bestChallengeScore;
    if (typeof extraStats.bestChallengeTotal === 'number') payload.bestChallengeTotal = extraStats.bestChallengeTotal;
    if (typeof extraStats.bestChallengeSec === 'number') payload.bestChallengeSec = extraStats.bestChallengeSec;

    try {
      await fbDb.collection('leaderboard').doc(docId).set(payload, { merge: true });
      return { ok: true, entry: payload };
    } catch (e) {
      return { ok: false, isPermissionError: isPermissionErr(e), error: e.message || 'sync_failed' };
    }
  }

  async function fetchTop10Leaderboard() {
    if (!fbDb) return { ok: false, items: [], isPermissionError: false, error: 'Chưa kết nối Firebase.' };
    try {
      const snap = await fbDb.collection('leaderboard').orderBy('xp', 'desc').limit(10).get();
      const items = [];
      snap.forEach(doc => items.push(doc.data()));
      return { ok: true, items, fetchedAtMs: Date.now() };
    } catch (e) {
      return {
        ok: false,
        items: [],
        isPermissionError: isPermissionErr(e),
        error: e.message || 'Không thể tải Bảng xếp hạng Cloud.'
      };
    }
  }

  function encodeDuelUrl(baseUrl, duelMeta) {
    const cleanBase = String(baseUrl || window.location.href).split('#')[0].split('?')[0];
    const params = new URLSearchParams();
    params.set('duel', duelMeta.duelId || duelMeta.seed || '');
    params.set('seed', duelMeta.seed || duelMeta.duelId || '');
    params.set('cnt', String(duelMeta.count || 6));
    params.set('scp', String(duelMeta.scopeCaseId || 'all'));
    if (duelMeta.creatorName) params.set('from', String(duelMeta.creatorName).slice(0, 28));
    if (typeof duelMeta.creatorScore === 'number') params.set('sc', String(duelMeta.creatorScore));
    if (typeof duelMeta.creatorTotal === 'number') params.set('tot', String(duelMeta.creatorTotal));
    if (typeof duelMeta.creatorSec === 'number') params.set('sec', String(duelMeta.creatorSec));
    if (typeof duelMeta.creatorXp === 'number') params.set('xp', String(duelMeta.creatorXp));
    return `${cleanBase}?${params.toString()}`;
  }

  function parseDuelFromUrl(searchStr) {
    try {
      const sp = new URLSearchParams(typeof searchStr === 'string' ? searchStr : window.location.search);
      const duelId = sp.get('duel');
      if (!duelId) return null;
      const seed = sp.get('seed') || duelId;
      const count = Math.max(4, Math.min(12, parseInt(sp.get('cnt') || '6', 10) || 6));
      const scopeCaseId = sp.get('scp') || 'all';
      const creatorName = sp.get('from') || '';
      const creatorScore = sp.has('sc') ? parseInt(sp.get('sc'), 10) : null;
      const creatorTotal = sp.has('tot') ? parseInt(sp.get('tot'), 10) : null;
      const creatorSec = sp.has('sec') ? parseInt(sp.get('sec'), 10) : null;
      const creatorXp = sp.has('xp') ? parseInt(sp.get('xp'), 10) : null;
      return {
        duelId,
        seed,
        count,
        scopeCaseId,
        creatorName,
        creatorScore: Number.isFinite(creatorScore) ? creatorScore : null,
        creatorTotal: Number.isFinite(creatorTotal) ? creatorTotal : null,
        creatorSec: Number.isFinite(creatorSec) ? creatorSec : null,
        creatorXp: Number.isFinite(creatorXp) ? creatorXp : null
      };
    } catch (e) {
      return null;
    }
  }

  async function saveDuelRoom(duelMeta, creatorEntry) {
    if (!fbDb || !duelMeta || !duelMeta.duelId) return { ok: false };
    const cleanId = String(duelMeta.duelId).replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId) return { ok: false };
    const docData = {
      duelId: cleanId,
      seed: String(duelMeta.seed || cleanId),
      count: Number(duelMeta.count) || 6,
      scopeCaseId: String(duelMeta.scopeCaseId || 'all'),
      creatorName: String(duelMeta.creatorName || 'Người thách đấu').slice(0, 28),
      createdDate: todayDateKey(),
      createdMs: Date.now()
    };
    if (creatorEntry) {
      docData.entries = [creatorEntry];
    }
    try {
      await fbDb.collection('duels').doc(cleanId).set(docData, { merge: true });
      return { ok: true, room: docData };
    } catch (e) {
      return { ok: false, isPermissionError: isPermissionErr(e) };
    }
  }

  async function fetchDuelRoom(duelId) {
    if (!fbDb || !duelId) return { ok: false };
    const cleanId = String(duelId).replace(/[^a-zA-Z0-9_-]/g, '');
    try {
      const snap = await fbDb.collection('duels').doc(cleanId).get();
      if (!snap.exists) return { ok: false, notFound: true };
      return { ok: true, room: snap.data() };
    } catch (e) {
      return { ok: false, isPermissionError: isPermissionErr(e) };
    }
  }

  async function submitDuelEntry(duelMeta, entry) {
    if (!fbDb || !duelMeta || !duelMeta.duelId || !entry) return { ok: false };
    const cleanId = String(duelMeta.duelId).replace(/[^a-zA-Z0-9_-]/g, '');
    try {
      const ref = fbDb.collection('duels').doc(cleanId);
      const snap = await ref.get();
      const existing = snap.exists ? snap.data() : {
        duelId: cleanId,
        seed: String(duelMeta.seed || cleanId),
        count: Number(duelMeta.count) || 6,
        scopeCaseId: String(duelMeta.scopeCaseId || 'all'),
        creatorName: String(duelMeta.creatorName || entry.nickname || '').slice(0, 28),
        createdDate: todayDateKey(),
        createdMs: Date.now(),
        entries: []
      };
      const entries = Array.isArray(existing.entries) ? existing.entries.slice() : [];
      const key = entry.playerKey || entry.nickname;
      const idx = entries.findIndex(item => (item.playerKey || item.nickname) === key);
      if (idx >= 0) {
        const prev = entries[idx];
        const better = entry.score > prev.score || (entry.score === prev.score && entry.elapsedSec < prev.elapsedSec);
        if (better) entries[idx] = entry;
      } else {
        entries.push(entry);
      }
      entries.sort((a, b) => (b.score - a.score) || (a.elapsedSec - b.elapsedSec));
      await ref.set({ ...existing, entries, updatedMs: Date.now() }, { merge: true });
      return { ok: true, entries };
    } catch (e) {
      return { ok: false, isPermissionError: isPermissionErr(e) };
    }
  }

  async function syncUserSnapshot(userOverride) {
    const user = userOverride !== undefined ? userOverride : currentUser;
    if (!fbDb) return;
    const clientId = getOrCreateClientId();
    const docId = (user && user.uid) ? user.uid : clientId;
    const dev = detectDeviceMeta();
    const stu = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    const st = window.APP_ANALYTICS ? window.APP_ANALYTICS.getStats() : null;
    try {
      await fbDb.collection('users').doc(docId).set({
        docId,
        clientId,
        uid: (user && user.uid) || '',
        isAuthenticated: Boolean(user),
        email: (user && user.email) || '',
        displayName: (user && user.displayName) || (stu && stu.nickname) || (user && user.email) || 'Khách (Thiết bị)',
        xp: stu ? (stu.xp || 0) : 0,
        level: stu ? stu.rank.level : 1,
        rankTitle: stu ? stu.rank.title : 'Tập sự Di truyền',
        completedVariants: stu ? (stu.completedVariants || []).length : 0,
        correctActions: stu ? (stu.correctActions || 0) : 0,
        totalActions: stu ? (stu.totalActions || 0) : 0,
        localSessions: st ? (st.sessions || 1) : 1,
        lastDevice: dev.deviceLabel,
        lastSeenMs: Date.now(),
        lastSeenIso: new Date().toISOString()
      }, { merge: true });
    } catch (e) {}
  }

  async function fetchCrossDeviceReport() {
    if (!fbDb) return { ok: false, error: 'Chưa kết nối Firebase.' };
    if (!currentUser) return { ok: false, error: 'Vui lòng đăng nhập tài khoản Google (giáo viên) trước khi tải báo cáo đa thiết bị.' };

    try {
      const visitsSnap = await fbDb.collection('visits').orderBy('tsMs', 'desc').limit(500).get();
      const usersSnap = await fbDb.collection('users').orderBy('xp', 'desc').limit(200).get();

      const visits = [];
      const deviceCounts = {};
      const osCounts = {};
      visitsSnap.forEach(doc => {
        const d = doc.data();
        visits.push(d);
        const ff = d.formFactor || 'Khác';
        deviceCounts[ff] = (deviceCounts[ff] || 0) + 1;
        const os = d.os || 'Khác';
        osCounts[os] = (osCounts[os] || 0) + 1;
      });

      const users = [];
      usersSnap.forEach(doc => users.push(doc.data()));

      return {
        ok: true,
        totalVisits: visits.length,
        uniqueUsers: users.length,
        deviceCounts,
        osCounts,
        users,
        recentVisits: visits.slice(0, 25)
      };
    } catch (e) {
      return {
        ok: false,
        error: `${e.message || 'Không có quyền đọc báo cáo.'} Hãy kiểm tra đã tạo Firestore Database và Publish Rules cấp quyền đọc cho ${currentUser.email || 'Gmail giáo viên'} chưa.`
      };
    }
  }

  function getLocalTeacherProfile(uid) {
    if (!uid) return null;
    try {
      const raw = localStorage.getItem(`sh12_teacher_profile_${uid}`);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setLocalTeacherProfile(uid, profile) {
    if (!uid || !profile) return;
    try {
      localStorage.setItem(`sh12_teacher_profile_${uid}`, JSON.stringify(profile));
    } catch (e) {}
  }

  async function getTeacherProfile(userOverride) {
    const user = userOverride || currentUser;
    if (!user || !user.uid) return null;
    const local = getLocalTeacherProfile(user.uid);
    if (local && local.fullName) return local;
    if (fbDb) {
      try {
        const doc = await fbDb.collection('users').doc(user.uid).get();
        if (doc.exists) {
          const data = doc.data();
          if (data && data.teacherProfile && data.teacherProfile.fullName) {
            setLocalTeacherProfile(user.uid, data.teacherProfile);
            return data.teacherProfile;
          }
        }
      } catch (e) {}
    }
    return null;
  }

  async function saveTeacherProfile(profileData) {
    const user = currentUser;
    if (!user || !user.uid) return { ok: false, error: 'Chưa đăng nhập tài khoản.' };
    const clean = {
      fullName: String(profileData.fullName || '').trim(),
      school: String(profileData.school || '').trim(),
      province: String(profileData.province || '').trim(),
      subject: String(profileData.subject || 'Sinh học 12 — KNTT').trim(),
      phone: String(profileData.phone || '').trim(),
      email: user.email || '',
      registeredAt: new Date().toISOString()
    };
    if (!clean.fullName || !clean.school || !clean.province) {
      return { ok: false, error: 'Vui lòng điền đầy đủ Họ tên, Trường/Đơn vị và Tỉnh/Thành phố.' };
    }
    setLocalTeacherProfile(user.uid, clean);
    try {
      if (user.updateProfile) {
        await user.updateProfile({ displayName: clean.fullName });
      }
    } catch (e) {}
    if (fbDb) {
      const dev = detectDeviceMeta();
      const clientId = getOrCreateClientId();
      try {
        await fbDb.collection('users').doc(user.uid).set({
          docId: user.uid,
          clientId,
          uid: user.uid,
          isAuthenticated: true,
          isTeacher: true,
          email: user.email || '',
          displayName: clean.fullName,
          teacherProfile: clean,
          lastDevice: dev.deviceLabel,
          lastSeenMs: Date.now(),
          lastSeenIso: new Date().toISOString()
        }, { merge: true });
      } catch (e) {}
    }
    return { ok: true, profile: clean };
  }

  function exportCloudReportCsv(rep) {
    if (!rep || !rep.ok) return;
    const lines = [
      ['Báo cáo Thống kê Đa Thiết Bị — Phả Hệ Sinh Học 12'],
      ['Thời điểm xuất', new Date().toLocaleString('vi-VN')],
      ['Tổng lượt truy cập (Cloud)', rep.totalVisits, 'Số thiết bị / người dùng ghi nhận', rep.uniqueUsers],
      ['Phân bố thiết bị', Object.entries(rep.deviceCounts || {}).map(([k, v]) => `${k}: ${v}`).join(' | ')],
      ['Hệ điều hành', Object.entries(rep.osCounts || {}).map(([k, v]) => `${k}: ${v}`).join(' | ')],
      [],
      ['Họ tên / Nickname', 'Email Google', 'Cấp độ', 'Danh hiệu', 'Điểm XP', 'Sơ đồ 100%', 'Lượt đúng/Tổng', 'Thiết bị gần nhất', 'Hoạt động gần nhất']
    ];
    (rep.users || []).forEach(u => {
      lines.push([
        u.displayName || '',
        u.email || '',
        `Lv.${u.level || 1}`,
        u.rankTitle || '',
        u.xp || 0,
        u.completedVariants || 0,
        `${u.correctActions || 0}/${u.totalActions || 0}`,
        u.lastDevice || '',
        u.lastSeenIso || ''
      ]);
    });
    const csvText = '\uFEFF' + lines.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-da-thiet-bi-pha-he-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    detectDeviceMeta,
    parseFirebaseConfig,
    init,
    isReady,
    getCurrentUser,
    onAuthChange,
    signInWithGoogle,
    registerWithEmail,
    signInWithEmail,
    signOut,
    syncUserSnapshot,
    syncLeaderboardEntry,
    fetchTop10Leaderboard,
    encodeDuelUrl,
    parseDuelFromUrl,
    saveDuelRoom,
    fetchDuelRoom,
    submitDuelEntry,
    fetchCrossDeviceReport,
    exportCloudReportCsv,
    getTeacherProfile,
    saveTeacherProfile
  };
})();
