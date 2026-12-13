/**
 * Mô-đun Hồ sơ Học sinh: Lưu Nickname, tích lũy điểm XP, thăng cấp và mở khóa Danh hiệu.
 */
window.APP_STUDENT = (function () {
  const STORAGE_KEY = 'sh12_student_profiles_v1';

  const RANKS = [
    { level: 1, minXp: 0, icon: '🌱', title: 'Tập sự Di truyền', desc: 'Bước đầu làm quen sơ đồ phả hệ và quy ước di truyền.' },
    { level: 2, minXp: 40, icon: '🔬', title: 'Người đọc Phả hệ', desc: 'Nhận diện thành thạo quy luật di truyền qua 3 thế hệ.' },
    { level: 3, minXp: 100, icon: '🧬', title: 'Thám tử Allele', desc: 'Suy luận chính xác kiểu gene từng cá thể và người mang gene ẩn.' },
    { level: 4, minXp: 180, icon: '📊', title: 'Bậc thầy Xác suất', desc: 'Thành thạo phép lai giả định, lưới Punnett và tính xác suất.' },
    { level: 5, minXp: 280, icon: '🧪', title: 'Chuyên gia Lai phân tích', desc: 'Giải mã nhanh các tình huống con dự kiến và bài toán TN THPT.' },
    { level: 6, minXp: 420, icon: '🩺', title: 'Cố vấn Di truyền Y học', desc: 'Nắm vững cơ chế bệnh di truyền NST thường, giới tính & ty thể.' },
    { level: 7, minXp: 600, icon: '🎓', title: 'Thủ khoa Di truyền học', desc: 'Chinh phục đa số sơ đồ phả hệ và hệ thống câu hỏi Đúng/Sai.' },
    { level: 8, minXp: 850, icon: '🏆', title: 'Nhà Di truyền học Tài ba', desc: 'Danh hiệu cao nhất — Bậc thầy phân tích phả hệ Sinh học 12!' }
  ];

  function createEmptyStore() {
    return {
      activeId: null,
      profiles: {}
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyStore();
      const parsed = JSON.parse(raw);
      return {
        activeId: parsed.activeId || null,
        profiles: parsed.profiles && typeof parsed.profiles === 'object' ? parsed.profiles : {}
      };
    } catch (e) {
      return createEmptyStore();
    }
  }

  let store = loadStore();

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }

  function makeProfileId(nickname) {
    const clean = String(nickname || '').trim().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return 'stu_' + (clean || 'hs') + '_' + Math.random().toString(36).slice(2, 6);
  }

  function getRankForXp(xp) {
    const val = Math.max(0, Number(xp) || 0);
    let current = RANKS[0];
    for (let i = 0; i < RANKS.length; i++) {
      if (val >= RANKS[i].minXp) current = RANKS[i];
    }
    const idx = RANKS.findIndex(r => r.level === current.level);
    const next = idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
    const span = next ? (next.minXp - current.minXp) : 1;
    const gained = next ? (val - current.minXp) : span;
    const progressPct = next ? Math.min(100, Math.max(0, Math.round((gained / span) * 100))) : 100;
    const xpToNext = next ? Math.max(0, next.minXp - val) : 0;
    return { ...current, next, progressPct, xpToNext };
  }

  function ensureActiveProfile() {
    if (store.activeId && store.profiles[store.activeId]) {
      return store.profiles[store.activeId];
    }
    if (!store.profiles.__guest__) {
      store.profiles.__guest__ = {
        id: '__guest__',
        nickname: '',
        isGuest: true,
        xp: 0,
        streak: 0,
        bestStreak: 0,
        correctActions: 0,
        totalActions: 0,
        completedVariants: [],
        awardedKeys: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
    }
    store.activeId = '__guest__';
    return store.profiles.__guest__;
  }

  function getActiveProfile() {
    const p = ensureActiveProfile();
    return {
      ...p,
      displayName: p.nickname ? p.nickname : 'Khách (Chưa đặt tên)',
      rank: getRankForXp(p.xp)
    };
  }

  function findProfileByNickname(nickname) {
    const target = String(nickname || '').trim().toLowerCase();
    if (!target) return null;
    return Object.values(store.profiles).find(
      p => !p.isGuest && p.nickname && p.nickname.trim().toLowerCase() === target
    ) || null;
  }

  /**
   * Lưu hoặc đổi nickname cho hồ sơ hiện tại.
   * Nếu trùng với một hồ sơ đã lưu trước đó và không ở chế độ tạo mới bắt buộc, chuyển sang hồ sơ đó (cộng gộp XP khách nếu đang dùng khách).
   */
  function saveNickname(rawName) {
    const nickname = String(rawName || '').trim().slice(0, 32);
    if (!nickname) return { ok: false, error: 'Vui lòng nhập nickname hoặc tên học sinh.' };

    const cur = ensureActiveProfile();
    const existing = findProfileByNickname(nickname);

    if (existing && existing.id !== cur.id) {
      // Nếu hồ sơ hiện tại là khách có tích lũy điểm, gộp sang hồ sơ tìm thấy
      if (cur.isGuest && cur.xp > 0) {
        existing.xp += cur.xp;
        existing.correctActions += cur.correctActions || 0;
        existing.totalActions += cur.totalActions || 0;
        existing.bestStreak = Math.max(existing.bestStreak || 0, cur.bestStreak || 0);
        (cur.completedVariants || []).forEach(v => {
          if (!existing.completedVariants.includes(v)) existing.completedVariants.push(v);
        });
        (cur.awardedKeys || []).forEach(k => {
          if (!existing.awardedKeys.includes(k)) existing.awardedKeys.push(k);
        });
        delete store.profiles.__guest__;
      }
      existing.updatedAt = new Date().toISOString();
      store.activeId = existing.id;
      saveStore();
      return { ok: true, switched: true, profile: getActiveProfile() };
    }

    if (cur.isGuest) {
      const newId = makeProfileId(nickname);
      const promoted = {
        ...cur,
        id: newId,
        nickname,
        isGuest: false,
        updatedAt: new Date().toISOString()
      };
      delete store.profiles.__guest__;
      store.profiles[newId] = promoted;
      store.activeId = newId;
    } else {
      cur.nickname = nickname;
      cur.updatedAt = new Date().toISOString();
    }

    saveStore();
    return { ok: true, switched: false, profile: getActiveProfile() };
  }

  /**
   * Tạo mới hoặc chuyển sang một học sinh khác (rất hữu ích khi nhiều học sinh thay phiên trên máy chiếu/máy tính chung).
   */
  function switchOrCreateStudent(rawName) {
    const nickname = String(rawName || '').trim().slice(0, 32);
    if (!nickname) return { ok: false, error: 'Vui lòng nhập nickname cho học sinh mới.' };

    const existing = findProfileByNickname(nickname);
    if (existing) {
      existing.updatedAt = new Date().toISOString();
      store.activeId = existing.id;
      saveStore();
      return { ok: true, existed: true, profile: getActiveProfile() };
    }

    const newId = makeProfileId(nickname);
    store.profiles[newId] = {
      id: newId,
      nickname,
      isGuest: false,
      xp: 0,
      streak: 0,
      bestStreak: 0,
      correctActions: 0,
      totalActions: 0,
      completedVariants: [],
      awardedKeys: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    store.activeId = newId;
    saveStore();
    return { ok: true, existed: false, profile: getActiveProfile() };
  }

  function selectProfileById(id) {
    if (!store.profiles[id]) return false;
    store.activeId = id;
    saveStore();
    return true;
  }

  function deleteProfileById(id) {
    if (!store.profiles[id]) return false;
    delete store.profiles[id];
    if (store.activeId === id) {
      const remaining = getAllProfiles();
      store.activeId = remaining.length ? remaining[0].id : null;
    }
    saveStore();
    return true;
  }

  function clearAllProfiles() {
    store = createEmptyStore();
    saveStore();
  }

  /**
   * Ghi nhận kết quả tương tác và cộng XP (chống cộng trùng lặp cùng một ý).
   */
  function recordProgress({ rewardKey, xpAmount, isCorrect, reason, completedVariantTag }) {
    const p = ensureActiveProfile();
    p.totalActions = (p.totalActions || 0) + 1;

    if (!isCorrect) {
      p.streak = 0;
      p.updatedAt = new Date().toISOString();
      saveStore();
      return {
        awarded: false,
        xpAdded: 0,
        leveledUp: false,
        profile: getActiveProfile()
      };
    }

    p.correctActions = (p.correctActions || 0) + 1;
    p.streak = (p.streak || 0) + 1;
    p.bestStreak = Math.max(p.bestStreak || 0, p.streak);

    if (completedVariantTag && !p.completedVariants.includes(completedVariantTag)) {
      p.completedVariants.push(completedVariantTag);
    }

    if (!rewardKey || p.awardedKeys.includes(rewardKey)) {
      p.updatedAt = new Date().toISOString();
      saveStore();
      return {
        awarded: false,
        xpAdded: 0,
        leveledUp: false,
        profile: getActiveProfile()
      };
    }

    const oldRank = getRankForXp(p.xp);
    let bonus = 0;
    let streakBonusReason = '';
    if (p.streak > 0 && p.streak % 5 === 0) {
      bonus = 10;
      streakBonusReason = ` (+${bonus} XP chuỗi ${p.streak} đúng liên tiếp 🔥)`;
    }

    const totalAdded = Math.max(0, Number(xpAmount) || 0) + bonus;
    p.awardedKeys.push(rewardKey);
    p.xp = (p.xp || 0) + totalAdded;
    p.updatedAt = new Date().toISOString();
    saveStore();

    const newRank = getRankForXp(p.xp);
    return {
      awarded: totalAdded > 0,
      xpAdded: totalAdded,
      reason: (reason || 'Hoàn thành chính xác!') + streakBonusReason,
      oldRank,
      newRank,
      leveledUp: newRank.level > oldRank.level,
      profile: getActiveProfile()
    };
  }

  function getLastNamedProfile() {
    const named = Object.values(store.profiles)
      .filter(p => !p.isGuest && p.nickname)
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    if (store.activeId && store.profiles[store.activeId] && !store.profiles[store.activeId].isGuest) {
      const cur = store.profiles[store.activeId];
      return { ...cur, displayName: cur.nickname, rank: getRankForXp(cur.xp) };
    }
    if (named.length) {
      const top = named[0];
      return { ...top, displayName: top.nickname, rank: getRankForXp(top.xp) };
    }
    return null;
  }

  function recordChallengeBonus(xpAmount, reason, meta = {}) {
    const p = ensureActiveProfile();
    const oldRank = getRankForXp(p.xp);
    p.xp = (p.xp || 0) + Math.max(0, Number(xpAmount) || 0);
    p.challengesCompleted = (p.challengesCompleted || 0) + 1;
    if (meta.duelWon) {
      p.duelWins = (p.duelWins || 0) + 1;
    }
    if (typeof meta.score === 'number' && typeof meta.total === 'number' && meta.total > 0) {
      const pct = Math.round((meta.score / meta.total) * 100);
      const prevPct = typeof p.bestChallengePct === 'number' ? p.bestChallengePct : -1;
      const better = pct > prevPct || (pct === prevPct && typeof meta.secsUsed === 'number' && (!p.bestChallengeSec || meta.secsUsed < p.bestChallengeSec));
      if (better) {
        p.bestChallengePct = pct;
        p.bestChallengeScore = meta.score;
        p.bestChallengeTotal = meta.total;
        if (typeof meta.secsUsed === 'number') p.bestChallengeSec = meta.secsUsed;
      }
    }
    p.updatedAt = new Date().toISOString();
    saveStore();
    const newRank = getRankForXp(p.xp);
    return {
      awarded: xpAmount > 0,
      xpAdded: xpAmount,
      reason: reason || 'Hoàn thành bài Thử thách!',
      oldRank,
      newRank,
      leveledUp: newRank.level > oldRank.level,
      profile: getActiveProfile()
    };
  }

  function getAllProfiles() {
    return Object.values(store.profiles)
      .filter(p => !p.isGuest || p.xp > 0)
      .map(p => ({
        ...p,
        displayName: p.nickname || 'Khách (Chưa đặt tên)',
        rank: getRankForXp(p.xp)
      }))
      .sort((a, b) => (b.xp - a.xp) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
  }

  return {
    RANKS,
    getRankForXp,
    getActiveProfile,
    getLastNamedProfile,
    saveNickname,
    switchOrCreateStudent,
    selectProfileById,
    deleteProfileById,
    clearAllProfiles,
    recordProgress,
    recordChallengeBonus,
    getAllProfiles
  };
})();
