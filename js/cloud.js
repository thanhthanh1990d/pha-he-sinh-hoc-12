/**
 * Mô-đun Kết nối Tài khoản Google / Đăng ký người dùng & Thống kê đa thiết bị qua Firebase (Spark miễn phí).
 * Tự động tải SDK chính thức của Google chỉ khi cấu hình firebaseConfig hợp lệ.
 */
window.APP_CLOUD = (function () {
  // Nếu giáo viên muốn cấu hình sẵn cho toàn bộ học sinh trên mọi thiết bị qua GitHub Pages,
  // điền object firebaseConfig vào đây hoặc lưu trong Quản trị -> Thống kê trực tuyến.
  const BUILTIN_FIREBASE_CONFIG = null;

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
          if (user) {
            logVisitAndProfile(user);
          }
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
    if (!fbDb || !user) return;
    const sessionTag = `${user.uid}_${new Date().toISOString().slice(0, 13)}`;
    if (lastLoggedSessionKey === sessionTag) return;
    lastLoggedSessionKey = sessionTag;

    const dev = detectDeviceMeta();
    const stu = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    try {
      await fbDb.collection('visits').add({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || (stu && stu.nickname) || 'Người dùng',
        os: dev.os,
        formFactor: dev.formFactor,
        deviceLabel: dev.deviceLabel,
        screen: dev.screen,
        tsMs: Date.now(),
        createdAt: new Date().toISOString()
      });

      await syncUserSnapshot(user);
    } catch (e) {}
  }

  async function syncUserSnapshot(userOverride) {
    const user = userOverride || currentUser;
    if (!fbDb || !user) return;
    const dev = detectDeviceMeta();
    const stu = window.APP_STUDENT ? window.APP_STUDENT.getActiveProfile() : null;
    const st = window.APP_ANALYTICS ? window.APP_ANALYTICS.getStats() : null;
    try {
      await fbDb.collection('users').doc(user.uid).set({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || (stu && stu.nickname) || user.email || 'Học sinh',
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
      return { ok: false, error: e.message || 'Không có quyền đọc báo cáo hoặc chưa tạo Firestore Rules.' };
    }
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
    fetchCrossDeviceReport
  };
})();
