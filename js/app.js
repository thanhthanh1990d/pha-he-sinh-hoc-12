(function () {
  const DATA = window.PEDIGREE_DATA;
  const ENGINE = window.GENETICS_ENGINE;
  const ANALYTICS = window.APP_ANALYTICS;
  const STUDENT = window.APP_STUDENT;
  const CHALLENGE = window.APP_CHALLENGE;
  const CLOUD = window.APP_CLOUD;

  let xpToastTimer = null;
  let audioCtx = null;
  let autoCloseGenoTimer = null;

  const $ = id => document.getElementById(id);

  const state = {
    caseId: DATA.cases[0].id,
    variantByCase: {}, // caseId -> active variant index (0..3)
    selectedId: null,
    selectedUid: null,
    teacherMode: false,
    projectorMode: false,
    fullscreenActive: false,
    svgExpanded: false,
    showCarriers: false,
    revealAll: false,
    highlightClues: false,
    progressByCase: {},
    tab2ViewMode: 'practice', // 'practice' | 'answer'
    tab2ShowScaffold: false,
    tab2Answers: {},

    // Cấu hình Xuất phiếu nhiều bệnh & nhiều sơ đồ
    exportSelectedIds: [DATA.cases[0].id],
    exportVariantsCount: 1,
    exportVariantOrders: {}, // caseId -> shuffled array [0,1,2,3]

    // Vai trò, Chế độ Học tập & Âm thanh hiệu ứng
    userRole: 'student', // 'student' | 'teacher'
    appMode: 'practice', // 'practice' | 'challenge'
    activeSubtab: 'predict', // 'predict' | 'punnett' | 'quiz' | 'info'
    refDockCollapsed: false,
    soundEnabled: true,
    pendingDuel: null,
    challenge: {
      phase: 'setup', // 'setup' | 'running' | 'finished'
      count: 6,
      scopeCaseId: 'all',
      seed: '',
      duel: null,
      duelOutcome: null,
      secsUsed: 0,
      questions: [],
      currentIndex: 0,
      answers: {},
      timeLeft: 0,
      timerId: null,
      startedAt: 0,
      finishedAt: 0,
      results: [],
      xpEarned: 0
    },

    // Trạng thái phả hệ tự tạo & chỉnh sửa trực tiếp trên SVG
    customEditing: true,
    quickFlipOnClick: true,
    showLiveGenoOnSvg: true,
    customActiveMode: 'autosomal_recessive',
    customTree: null,
    customSolvedCase: null,
    customModeEval: null,
    uidSeq: 100
  };

  function nextUid(prefix = 'u') {
    state.uidSeq += 1;
    return `${prefix}_${state.uidSeq}`;
  }

  function createDefaultCustomTree() {
    return {
      nodes: [
        { uid: 'u_1', gen: 1, sex: 'M', affected: false },
        { uid: 'u_2', gen: 1, sex: 'F', affected: false },
        { uid: 'u_3', gen: 2, sex: 'M', affected: false },
        { uid: 'u_4', gen: 2, sex: 'F', affected: true }
      ],
      marriages: [
        { uid: 'm_1', p1Uid: 'u_1', p2Uid: 'u_2', childUids: ['u_3', 'u_4'] }
      ]
    };
  }

  function cloneCaseToCustomTree(caseObj) {
    const uidMap = {};
    const nodes = caseObj.individuals.map(ind => {
      const uid = nextUid('c');
      uidMap[ind.id] = uid;
      return {
        uid,
        gen: ind.gen,
        sex: ind.sex,
        affected: ind.affected
      };
    });
    const marriages = caseObj.marriages.map(m => ({
      uid: nextUid('m'),
      p1Uid: uidMap[m.p1],
      p2Uid: uidMap[m.p2],
      childUids: (m.children || []).map(cid => uidMap[cid]).filter(Boolean)
    }));
    state.customTree = { nodes, marriages };
    state.customActiveMode = caseObj.mode;
    state.selectedUid = nodes[0] ? nodes[0].uid : null;
  }

  /**
   * Tự động bố trí tọa độ X, Y không chồng chéo và đánh số La Mã / Ả Rập cho cây phả hệ tự tạo (1-3 thế hệ).
   */
  function layoutCustomTree(tree) {
    const byUid = Object.fromEntries(tree.nodes.map(n => [n.uid, { ...n }]));
    const genY = { 1: 70, 2: 198, 3: 326 };

    const childParentM = {};
    tree.marriages.forEach(m => {
      m.childUids.forEach(cid => { childParentM[cid] = m; });
    });

    const nodeMarriages = {};
    tree.marriages.forEach(m => {
      nodeMarriages[m.p1Uid] = nodeMarriages[m.p1Uid] || [];
      nodeMarriages[m.p1Uid].push(m);
      nodeMarriages[m.p2Uid] = nodeMarriages[m.p2Uid] || [];
      nodeMarriages[m.p2Uid].push(m);
    });

    const placedX = {};
    const gen1Marriages = tree.marriages.filter(m => byUid[m.p1Uid].gen === 1 && byUid[m.p2Uid].gen === 1);
    const gen2Marriages = tree.marriages.filter(m => byUid[m.p1Uid].gen === 2 && byUid[m.p2Uid].gen === 2);

    // Gán thứ tự ngang cho từng thế hệ theo cây gia đình
    const gen1Order = [];
    const gen2Order = [];
    const gen3Order = [];

    const placedInGen2 = new Set();
    gen1Marriages.forEach(m1 => {
      if (!gen1Order.includes(m1.p1Uid)) gen1Order.push(m1.p1Uid);
      if (!gen1Order.includes(m1.p2Uid)) gen1Order.push(m1.p2Uid);

      m1.childUids.forEach((cid, idx) => {
        if (!placedInGen2.has(cid)) {
          // Kiểm tra nếu có vợ/chồng là người ngoài (không có cha mẹ trong cây)
          const ownM = gen2Marriages.find(m2 => m2.p1Uid === cid || m2.p2Uid === cid);
          if (ownM) {
            const spouseUid = ownM.p1Uid === cid ? ownM.p2Uid : ownM.p1Uid;
            const spouseIsOutsider = !childParentM[spouseUid];
            if (spouseIsOutsider && idx === 0 && !placedInGen2.has(spouseUid)) {
              gen2Order.push(spouseUid);
              placedInGen2.add(spouseUid);
            }
            gen2Order.push(cid);
            placedInGen2.add(cid);
            if (spouseIsOutsider && idx > 0 && !placedInGen2.has(spouseUid)) {
              gen2Order.push(spouseUid);
              placedInGen2.add(spouseUid);
            }
          } else {
            gen2Order.push(cid);
            placedInGen2.add(cid);
          }
        }
      });
    });

    // Bất kỳ nút thế hệ 1 hoặc 2 nào chưa có trong danh sách
    tree.nodes.forEach(n => {
      if (n.gen === 1 && !gen1Order.includes(n.uid)) gen1Order.push(n.uid);
      if (n.gen === 2 && !gen2Order.includes(n.uid)) gen2Order.push(n.uid);
    });

    // Bố trí X cho thế hệ 2 trước (vì thường rộng nhất)
    const gen2Step = gen2Order.length <= 5 ? 115 : Math.max(76, Math.floor(610 / Math.max(1, gen2Order.length - 1)));
    const gen2Width = Math.max(0, gen2Order.length - 1) * gen2Step;
    const gen2Start = 395 - gen2Width / 2;
    gen2Order.forEach((uid, idx) => {
      placedX[uid] = Math.round(gen2Start + idx * gen2Step);
    });

    // Bố trí X cho thế hệ 1 căn giữa trên các con của từng cặp
    if (gen1Marriages.length === 1) {
      const m1 = gen1Marriages[0];
      const childXs = m1.childUids.map(cid => placedX[cid]).filter(v => v !== undefined);
      const center = childXs.length > 0 ? (Math.min(...childXs) + Math.max(...childXs)) / 2 : 395;
      placedX[m1.p1Uid] = Math.round(center - 60);
      placedX[m1.p2Uid] = Math.round(center + 60);
    } else {
      gen1Marriages.forEach((m1, mIdx) => {
        const childXs = m1.childUids.map(cid => placedX[cid]).filter(v => v !== undefined);
        const center = childXs.length > 0 ? (Math.min(...childXs) + Math.max(...childXs)) / 2 : (180 + mIdx * 380);
        placedX[m1.p1Uid] = Math.round(center - 55);
        placedX[m1.p2Uid] = Math.round(center + 55);
      });
    }

    // Thế hệ 3: căn dưới từng cặp hôn nhân thế hệ 2 (sắp theo X trung điểm cặp bố mẹ)
    const sortedGen2M = [...gen2Marriages].sort((a, b) => {
      const midA = (placedX[a.p1Uid] + placedX[a.p2Uid]) / 2;
      const midB = (placedX[b.p1Uid] + placedX[b.p2Uid]) / 2;
      return midA - midB;
    });

    sortedGen2M.forEach(m2 => {
      m2.childUids.forEach(cid => {
        if (!gen3Order.includes(cid)) gen3Order.push(cid);
      });
    });

    if (gen3Order.length > 0) {
      // Đặt ban đầu theo trung điểm từng cặp bố mẹ
      sortedGen2M.forEach(m2 => {
        const mid = (placedX[m2.p1Uid] + placedX[m2.p2Uid]) / 2;
        const nC = m2.childUids.length;
        const step = nC <= 3 ? 95 : 80;
        const start = mid - ((nC - 1) * step) / 2;
        m2.childUids.forEach((cid, idx) => {
          placedX[cid] = Math.round(start + idx * step);
        });
      });

      // Chống chồng chéo toàn thế hệ 3
      const minGap = gen3Order.length <= 5 ? 92 : 76;
      for (let i = 1; i < gen3Order.length; i++) {
        const prev = gen3Order[i - 1];
        const curr = gen3Order[i];
        if (placedX[curr] - placedX[prev] < minGap) {
          placedX[curr] = placedX[prev] + minGap;
        }
      }
      // Giữ trong khung [85, 695]
      const maxX3 = Math.max(...gen3Order.map(u => placedX[u]));
      if (maxX3 > 695) {
        const shift = maxX3 - 695;
        gen3Order.forEach(u => { placedX[u] -= shift; });
      }
      const minX3 = Math.min(...gen3Order.map(u => placedX[u]));
      if (minX3 < 85) {
        const shift = 85 - minX3;
        gen3Order.forEach(u => { placedX[u] += shift; });
      }
    }

    // Clamp toàn bộ X trong [80, 700]
    Object.keys(placedX).forEach(uid => {
      placedX[uid] = Math.max(80, Math.min(700, placedX[uid]));
    });

    // Đánh số La Mã và Ả Rập chuẩn từ trái sang phải trong mỗi thế hệ
    const romans = { 1: 'I', 2: 'II', 3: 'III' };
    const idMap = {};
    [1, 2, 3].forEach(g => {
      const nodesInGen = tree.nodes
        .filter(n => n.gen === g)
        .sort((a, b) => (placedX[a.uid] || 0) - (placedX[b.uid] || 0));
      nodesInGen.forEach((n, idx) => {
        idMap[n.uid] = `${romans[g]}.${idx + 1}`;
      });
    });

    const individuals = tree.nodes
      .map(n => ({
        uid: n.uid,
        id: idMap[n.uid],
        gen: n.gen,
        sex: n.sex,
        affected: n.affected,
        x: placedX[n.uid] || 395,
        y: genY[n.gen] || 70
      }))
      .sort((a, b) => a.gen - b.gen || a.x - b.x);

    const marriages = tree.marriages.map(m => {
      const p1 = individuals.find(i => i.uid === m.p1Uid);
      const gen = p1 ? p1.gen : 1;
      return {
        uid: m.uid,
        p1: idMap[m.p1Uid],
        p2: idMap[m.p2Uid],
        children: m.childUids.map(cid => idMap[cid]).filter(Boolean),
        sibY: gen === 1 ? 134 : 262
      };
    });

    return { individuals, marriages, idMap };
  }

  /**
   * Tính toán lại toàn bộ mô hình phả hệ tự tạo và đồng bộ Tab 1, Tab 2, Tab 3, Tab 4.
   */
  function recomputeCustomCase(resetQuizProgress = true) {
    if (!state.customTree) state.customTree = createDefaultCustomTree();
    const { individuals, marriages } = layoutCustomTree(state.customTree);
    const modeEval = ENGINE.evaluateAllModes(individuals, marriages);
    state.customModeEval = modeEval;

    // Nếu quy luật đang chọn không còn hợp lệ, tự động chuyển sang quy luật hợp lệ đầu tiên
    const validModes = Object.keys(modeEval).filter(m => modeEval[m].valid);
    if (!modeEval[state.customActiveMode] || !modeEval[state.customActiveMode].valid) {
      if (validModes.length > 0) {
        state.customActiveMode = validModes[0];
      }
    }

    const activeSolve = modeEval[state.customActiveMode];
    const modeInfo = DATA.inheritanceModes.find(m => m.id === state.customActiveMode);

    // Gắn đáp án đã giải vào từng cá thể
    const solvedIndividuals = individuals.map(ind => {
      const sol = activeSolve && activeSolve.valid ? activeSolve.solvedById[ind.id] : null;
      return {
        ...ind,
        correct: sol ? sol.correct : '?',
        punnettStr: sol ? sol.punnettStr : '?',
        carrier: sol ? sol.isCarrier : false,
        hint: sol ? sol.hint : 'Không phù hợp với quy luật hiện tại.'
      };
    });

    // Tạo danh sách cặp vợ chồng đồng bộ cho Tab 2
    const byId = Object.fromEntries(solvedIndividuals.map(i => [i.id, i]));
    const couplePresets = [];
    let expectedChild = null;
    marriages.forEach((m, mIdx) => {
      const p1 = byId[m.p1];
      const p2 = byId[m.p2];
      if (!p1 || !p2 || p1.sex === p2.sex) return;
      const f = p1.sex === 'M' ? p1 : p2;
      const mo = p1.sex === 'F' ? p1 : p2;
      couplePresets.push({
        label: `Cặp ${f.id} × ${mo.id} (${f.punnettStr} × ${mo.punnettStr})`,
        father: f.punnettStr,
        mother: mo.punnettStr
      });

      // Tự động đặt nhánh "Con dự kiến" cho cặp hôn nhân cuối cùng nếu còn chỗ
      if (mIdx === marriages.length - 1) {
        if (!m.children || m.children.length === 0) {
          expectedChild = {
            p1: m.p1,
            p2: m.p2,
            fatherGeno: f.punnettStr,
            motherGeno: mo.punnettStr,
            sibY: f.y,
            x: Math.round((p1.x + p2.x) / 2),
            y: f.y + 92,
            isCenteredBelow: true
          };
        } else {
          const childNodes = m.children.map(cid => byId[cid]).filter(Boolean);
          const childGen = childNodes[0].gen;
          const childY = childNodes[0].y;
          const sameGenNodes = solvedIndividuals.filter(n => n.gen === childGen);
          const maxCX = Math.max(...childNodes.map(ch => ch.x));
          const minCX = Math.min(...childNodes.map(ch => ch.x));
          const candRight = maxCX + 88;
          const candLeft = minCX - 88;
          const freeAt = x => x >= 75 && x <= 695 && !sameGenNodes.some(n => Math.abs(n.x - x) < 72);
          const chosenX = freeAt(candRight) ? candRight : (freeAt(candLeft) ? candLeft : null);
          if (chosenX !== null) {
            expectedChild = {
              p1: m.p1,
              p2: m.p2,
              fatherGeno: f.punnettStr,
              motherGeno: mo.punnettStr,
              sibY: m.sibY,
              x: chosenX,
              y: childY
            };
          }
        }
      }
    });

    // Nếu người dùng muốn thử ghép thêm cặp chưa kết hôn ở thế hệ cuối
    if (couplePresets.length === 0) {
      const opts = ENGINE.getParentOptions({ mode: state.customActiveMode, alleles: ENGINE.getDefaultAlleles(state.customActiveMode) });
      if (opts.father[0] && opts.mother[0]) {
        couplePresets.push({ label: 'Phép lai mẫu', father: opts.father[0], mother: opts.mother[0] });
      }
    }

    const quizzes = (activeSolve && activeSolve.valid)
      ? ENGINE.generateDynamicQuizzes(solvedIndividuals, marriages, modeEval, state.customActiveMode)
      : [];

    const validLabels = validModes.map(m => DATA.inheritanceModes.find(x => x.id === m).short);

    state.customSolvedCase = {
      id: 'custom',
      name: 'Phả hệ Tự tạo (Tương tác trực tiếp)',
      shortName: '🛠️ Tự tạo',
      difficulty: validModes.length === 1 ? 'Duy nhất 1 quy luật' : `${validModes.length} quy luật phù hợp`,
      badgeColor: validModes.length > 0 ? 'purple' : 'amber',
      mode: state.customActiveMode,
      validModes,
      alleles: ENGINE.getDefaultAlleles(state.customActiveMode),
      context: `Đang khảo sát ${solvedIndividuals.length} cá thể. Quy luật phù hợp: ${validLabels.length > 0 ? validLabels.join(', ') : 'Chưa có (xem lý do loại trừ)'}.`,
      clueNodes: [],
      modeHint: validLabels.length > 0
        ? `Hãy đối chiếu các cặp bố mẹ-con cái trên sơ đồ để loại trừ các quy luật không phù hợp. Các quy luật có thể đúng: ${validLabels.join(', ')}.`
        : 'Hiện chưa có quy luật nào thỏa mãn toàn bộ sơ đồ.',
      modeExplanation: activeSolve && activeSolve.valid
        ? `Theo giả thiết ${modeInfo.label}, toàn bộ phả hệ hoàn toàn hợp lệ (${activeSolve.exactCount}/${activeSolve.totalCount} cá thể xác định duy nhất kiểu gene).`
        : 'Không hợp lệ.',
      walkthrough: activeSolve && activeSolve.valid ? activeSolve.walkthrough : ['Chưa giải được theo quy luật này.'],
      genotypeOptions: ENGINE.getGenotypeOptionsForMode(state.customActiveMode, ENGINE.getDefaultAlleles(state.customActiveMode)),
      individuals: solvedIndividuals,
      marriages,
      expectedChild,
      couplePresets,
      quizzes,
      medicalInfo: {
        mechanism: `Phả hệ đang được phân tích theo giả thiết: ${modeInfo ? modeInfo.label : ''}. Thầy/cô có thể đổi qua lại giữa các quy luật hợp lệ ở Tab 1 để học sinh so sánh sự thay đổi kiểu gene và xác suất.`,
        vietnamContext: 'Trong SGK Sinh học 12 — Kết nối tri thức với cuộc sống, kỹ năng tự xây dựng và biến đổi phả hệ giúp học sinh nắm chắc bản chất loại trừ quy luật thay vì học vẹt.',
        counseling: 'Mọi thay đổi trực tiếp trên sơ đồ SVG (đổi bệnh/lành, thêm con, thêm vợ/chồng) đều tự động cập nhật sang Bảng Punnett (Tab 2) và Ngân hàng câu hỏi (Tab 3).'
      }
    };

    if (resetQuizProgress) {
      state.progressByCase['custom'] = {
        modeAnswered: null,
        modeCorrect: false,
        genotypes: {},
        quizAnswers: {},
        score: 0
      };
    }

    // Đồng bộ selectedId từ selectedUid
    if (state.selectedUid) {
      const found = solvedIndividuals.find(i => i.uid === state.selectedUid);
      state.selectedId = found ? found.id : null;
      if (!found) state.selectedUid = null;
    }
  }

  function getActiveVariantIndex(caseId = state.caseId) {
    if (caseId === 'custom') return 0;
    const base = DATA.cases.find(c => c.id === caseId);
    const total = base && base.variants ? base.variants.length : 1;
    if (state.variantByCase[caseId] === undefined) {
      state.variantByCase[caseId] = Math.floor(Math.random() * total);
    }
    return state.variantByCase[caseId];
  }

  function pickRandomVariant(caseId, avoidCurrent = false) {
    if (caseId === 'custom') return 0;
    const base = DATA.cases.find(c => c.id === caseId);
    const total = base && base.variants ? base.variants.length : 1;
    if (total <= 1) return 0;
    const curr = state.variantByCase[caseId];
    let next = Math.floor(Math.random() * total);
    if (avoidCurrent && curr !== undefined && next === curr) {
      next = (curr + 1 + Math.floor(Math.random() * (total - 1))) % total;
    }
    state.variantByCase[caseId] = next;
    return next;
  }

  function getMergedCase(base, variantIdx) {
    if (!base.variants || base.variants.length === 0) return base;
    const v = base.variants[variantIdx] || base.variants[0];
    return {
      ...base,
      ...v,
      variantCount: base.variants.length
    };
  }

  function getCase() {
    if (state.caseId === 'custom') {
      if (!state.customSolvedCase) recomputeCustomCase(true);
      return state.customSolvedCase;
    }
    const base = DATA.cases.find(c => c.id === state.caseId);
    return getMergedCase(base, getActiveVariantIndex(state.caseId));
  }

  function getCaseStateKey(caseId = state.caseId) {
    if (caseId === 'custom') return 'custom';
    return `${caseId}_v${getActiveVariantIndex(caseId)}`;
  }

  function getCaseState(caseId = state.caseId) {
    const key = getCaseStateKey(caseId);
    if (!state.progressByCase[key]) {
      state.progressByCase[key] = {
        modeAnswered: null,
        modeCorrect: false,
        stepAExpanded: true,
        genotypes: {},
        expected: {
          desiredType: null,
          chosenGeno: null,
          genoChecked: false,
          genoCorrect: false,
          probInput: '',
          probChecked: false,
          probValidFormat: true,
          probCorrect: false,
          probShowHint: false
        },
        quizAnswers: {},
        score: 0
      };
    }
    if (!state.progressByCase[key].expected) {
      state.progressByCase[key].expected = {
        desiredType: null, chosenGeno: null, genoChecked: false, genoCorrect: false,
        probInput: '', probChecked: false, probValidFormat: true, probCorrect: false, probShowHint: false
      };
    }
    return state.progressByCase[key];
  }

  function init() {
    if (CLOUD) {
      CLOUD.onAuthChange(user => {
        if (user && STUDENT) {
          const nm = user.displayName || (user.email ? user.email.split('@')[0] : 'Học sinh');
          STUDENT.saveNickname(nm);
          renderStudentPill();
        }
      });
      state.pendingDuel = CLOUD.parseDuelFromUrl(window.location.search);
    }
    ANALYTICS.initSession();
    renderDiseaseTabs();
    bindTopControls();
    bindStudentModal();
    bindAdminAndPinModals();
    bindSubtabs();
    setUserRole('student');
    setAppMode('practice');
    updateSoundUI();
    renderStudentPill();
    renderFooter();
    loadCase(state.caseId);
    openEntryModal();
  }

  function playAnswerEffect(isCorrect, targetEl) {
    if (targetEl) {
      targetEl.classList.remove('fx-correct', 'fx-wrong');
      void targetEl.offsetWidth;
      targetEl.classList.add(isCorrect ? 'fx-correct' : 'fx-wrong');
    }
    if (!state.soundEnabled) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const notes = isCorrect ? [523.25, 659.25, 783.99] : [261.63, 220];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = isCorrect ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.08, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.18);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.2);
      });
    } catch (e) {}
  }

  function updateSoundUI() {
    const btn = $('btn-sound-toggle');
    const icon = $('sound-icon');
    if (!btn || !icon) return;
    icon.textContent = state.soundEnabled ? '🔊' : '🔇';
    btn.classList.toggle('active', state.soundEnabled);
  }

  function setUserRole(role) {
    state.userRole = role === 'teacher' ? 'teacher' : 'student';
    document.body.classList.toggle('role-student', state.userRole === 'student');
    document.body.classList.toggle('role-teacher', state.userRole === 'teacher');
    const lbl = $('role-switch-label');
    if (lbl) lbl.textContent = state.userRole === 'teacher' ? 'Giao diện HS' : 'Giáo viên';

    const predLbl = $('subtab-predict-label');
    if (predLbl) predLbl.textContent = state.userRole === 'teacher' ? '1. Dự đoán & Tự tạo' : '1. Dự đoán';

    if (state.userRole === 'student') {
      state.teacherMode = false;
      state.showCarriers = false;
      state.revealAll = false;
      state.highlightClues = false;
      if ($('btn-teacher')) $('btn-teacher').classList.remove('active');
      if ($('teacher-toolbar')) $('teacher-toolbar').classList.add('hidden');
      if ($('chk-show-carriers')) $('chk-show-carriers').checked = false;
      if ($('chk-reveal-all')) $('chk-reveal-all').checked = false;
      if (state.caseId === 'custom') {
        state.customEditing = false;
        state.caseId = DATA.cases[0].id;
      }
      updateWalkthroughVisibility();
    } else {
      setAppMode('practice');
    }
    renderDiseaseTabs();
    loadCase(state.caseId);
  }

  function stopChallengeTimer() {
    if (state.challenge.timerId) {
      clearInterval(state.challenge.timerId);
      state.challenge.timerId = null;
    }
  }

  function setAppMode(mode) {
    state.appMode = mode === 'challenge' ? 'challenge' : 'practice';
    if (state.appMode !== 'challenge') {
      stopChallengeTimer();
    }
    document.body.classList.toggle('mode-challenge', state.appMode === 'challenge');
    const chWrap = $('challenge-workspace');
    if (chWrap) chWrap.classList.toggle('hidden', state.appMode !== 'challenge');

    document.querySelectorAll('[data-appmode]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.appmode === state.appMode);
    });

    if (state.appMode === 'challenge') {
      hideMobileGenoSheet();
      renderChallengeView();
    }
  }

  function showXpToast(res) {
    const toast = $('xp-toast');
    if (!toast || !res || !res.awarded) return;
    clearTimeout(xpToastTimer);
    if (res.leveledUp && res.newRank) {
      toast.className = 'xp-toast level-up';
      toast.innerHTML = `
        <div style="font-size:1rem">🎉 <strong>THĂNG CẤP! Đạt Lv.${res.newRank.level}</strong></div>
        <div>${res.newRank.icon} Danh hiệu mới: <strong>${escapeHtml(res.newRank.title)}</strong> (+${res.xpAdded} XP)</div>
      `;
    } else {
      toast.className = 'xp-toast';
      toast.innerHTML = `⚡ <strong>+${res.xpAdded} XP</strong> • ${escapeHtml(res.reason || 'Chính xác!')}`;
    }
    toast.classList.remove('hidden');
    xpToastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, res.leveledUp ? 4200 : 2500);
    syncLeaderboardSilent();
  }

  function syncLeaderboardSilent(extraStats = {}) {
    if (CLOUD && CLOUD.isReady()) {
      CLOUD.syncLeaderboardEntry({ skipIfZero: true, ...extraStats });
    }
  }

  function renderStudentPill() {
    if (!STUDENT) return;
    const p = STUDENT.getActiveProfile();
    const btn = $('btn-student-profile');
    const iconEl = $('stu-pill-icon');
    const textEl = $('stu-pill-text');
    if (!btn || !iconEl || !textEl) return;

    iconEl.textContent = p.rank.icon;
    btn.classList.toggle('has-name', !p.isGuest);
    if (p.isGuest) {
      textEl.textContent = `Đặt Nickname • Lv.${p.rank.level} (${p.xp} XP)`;
    } else {
      textEl.textContent = `${p.nickname} • Lv.${p.rank.level} (${p.xp} XP)`;
    }
  }

  function recordStudentOutcome(area, c, detailKey, isCorrect, targetEl) {
    playAnswerEffect(isCorrect, targetEl);
    ANALYTICS.trackAttempt(area, c.id, isCorrect);
    if (!STUDENT || state.teacherMode || state.revealAll) return;

    const xpMap = {
      stepA: { xp: 15, reason: 'Xác định đúng quy luật di truyền' },
      stepB: { xp: 5, reason: 'Dự đoán đúng kiểu gene' },
      expected: { xp: 10, reason: 'Giải đúng Con dự kiến' },
      tab2: { xp: 10, reason: 'Tính đúng xác suất phép lai' },
      tab3: { xp: 8, reason: 'Trả lời đúng câu hỏi' }
    };
    const cfg = xpMap[area] || { xp: 5, reason: 'Chính xác!' };
    const vIdx = c.id === 'custom' ? 'custom' : getActiveVariantIndex(c.id);
    const rewardKey = `${area}:${c.id}:${vIdx}:${detailKey}`;

    const res = STUDENT.recordProgress({
      rewardKey,
      xpAmount: cfg.xp,
      isCorrect,
      reason: cfg.reason
    });
    renderStudentPill();
    if (res.awarded) showXpToast(res);
  }

  function renderFooter() {
    const cfg = ANALYTICS.getAdminConfig();
    const stats = ANALYTICS.getStats();
    const el = $('app-footer');
    if (!el) return;
    const parts = [];
    if (cfg.teacherName) parts.push(`<strong>${escapeHtml(cfg.teacherName)}</strong>`);
    if (cfg.schoolName) parts.push(escapeHtml(cfg.schoolName));
    if (cfg.footerNote) parts.push(escapeHtml(cfg.footerNote));
    parts.push(`Lượt truy cập trên thiết bị: <strong>${stats.sessions}</strong>`);
    el.innerHTML = parts.join(' • ');
  }

  function updateFullscreenUI() {
    const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    const active = isNativeFs || state.fullscreenActive;
    document.body.classList.toggle('fullscreen-active', active);
    const btn = $('btn-fullscreen');
    btn.classList.toggle('active', active);
    btn.querySelector('span:last-child').textContent = active ? 'Thoát toàn màn hình' : 'Toàn màn hình';
  }

  function updateExpandSvgUI() {
    const panel = document.querySelector('.pedigree-panel');
    panel.classList.toggle('svg-expanded', state.svgExpanded);
    const btn = $('btn-expand-svg');
    btn.textContent = state.svgExpanded ? '⤡ Thu gọn' : '⤢ Phóng to';
    btn.classList.toggle('primary-outline', state.svgExpanded);
    renderExpandedQuickBar();
  }

  function renderExpandedQuickBar() {
    const bar = $('expanded-quick-bar');
    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    if (!state.svgExpanded || isCustomEdit || !state.selectedId) {
      bar.classList.add('hidden');
      return;
    }
    const c = getCase();
    const cs = getCaseState();

    if (state.selectedId === '__EXPECTED__' && c.expectedChild) {
      const ec = c.expectedChild;
      const exp = cs.expected;
      const opts = [
        { id: 'son_normal', label: '□ Nam bình thường' },
        { id: 'daughter_normal', label: '○ Nữ bình thường' },
        { id: 'son_affected', label: '□ Nam bị bệnh' },
        { id: 'daughter_affected', label: '○ Nữ bị bệnh' }
      ];
      const analysis = exp.desiredType
        ? ENGINE.analyzeExpectedChild(c, ec.fatherGeno, ec.motherGeno, exp.desiredType)
        : null;
      bar.classList.remove('hidden');
      bar.innerHTML = `
        <div>
          <strong>◆ Con dự kiến (${ec.p1} × ${ec.p2})</strong>
          ${analysis ? `<span style="margin-left:8px;font-size:0.86rem">Kiểu gene: <strong>${analysis.expectedGenoLabel}</strong> • Xác suất: <strong>${analysis.targetFracText}</strong></span>` : '<span style="margin-left:8px;font-size:0.86rem">Chọn kiểu hình mong muốn:</span>'}
        </div>
        <div class="expanded-quick-choices">
          ${opts.map(o => `<button type="button" class="small-btn ${exp.desiredType === o.id ? 'primary-outline' : ''}" data-eq-exp="${o.id}">${o.label}</button>`).join('')}
        </div>
      `;
      bar.querySelectorAll('[data-eq-exp]').forEach(btn => {
        btn.addEventListener('click', () => {
          exp.desiredType = btn.dataset.eqExp;
          exp.chosenGeno = null;
          exp.genoChecked = false;
          exp.genoCorrect = false;
          exp.probInput = '';
          exp.probChecked = false;
          exp.probCorrect = false;
          renderPedigreeSVG();
          renderInspector();
          renderExpandedQuickBar();
        });
      });
      return;
    }

    const ind = c.individuals.find(x => x.id === state.selectedId);
    if (!ind) {
      bar.classList.add('hidden');
      return;
    }
    const pred = cs.genotypes[ind.id];
    const sexLabel = ind.sex === 'M' ? 'Nam' : 'Nữ';
    const phenoLabel = ind.affected ? '🔴 Bị bệnh' : '⚪ Bình thường';

    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div>
        <strong>${ind.id}</strong> (${sexLabel} • ${phenoLabel})
        ${pred ? (pred.correct ? `<span style="color:#15803d;font-weight:700;margin-left:8px">✅ Chính xác!</span>` : `<span style="color:#dc2626;font-weight:700;margin-left:8px">❌ Gợi ý: ${ind.hint}</span>`) : ''}
      </div>
      <div class="expanded-quick-choices">
        ${c.genotypeOptions.map(opt => {
          let cls = 'small-btn';
          if (pred && pred.chosen === opt) {
            cls += pred.correct ? ' primary-outline' : ' danger-outline';
          }
          return `<button type="button" class="${cls}" data-eq-geno="${opt}">${opt}</button>`;
        }).join('')}
      </div>
    `;

    bar.querySelectorAll('[data-eq-geno]').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.eqGeno;
        const isOk = chosen === ind.correct;
        cs.genotypes[ind.id] = { chosen, correct: isOk };
        recordStudentOutcome('stepB', c, ind.id, isOk, bar);
        updateProgress();
        renderPedigreeSVG();
        renderInspector();
        renderExpandedQuickBar();
        renderMobileGenoSheet();
        if (isOk) {
          scheduleAutoCloseGenoPopup(ind.id, 380);
        } else {
          clearTimeout(autoCloseGenoTimer);
        }
      });
    });
  }

  function scheduleAutoCloseGenoPopup(targetId, delayMs) {
    clearTimeout(autoCloseGenoTimer);
    autoCloseGenoTimer = setTimeout(() => {
      if (state.selectedId !== targetId) return;
      state.selectedId = null;
      hideMobileGenoSheet();
      renderExpandedQuickBar();
      renderPedigreeSVG();
    }, delayMs || 380);
  }

  function hideMobileGenoSheet() {
    clearTimeout(autoCloseGenoTimer);
    const sheet = $('mobile-geno-sheet');
    if (sheet) sheet.classList.add('hidden');
  }

  function renderMobileGenoSheet() {
    const sheet = $('mobile-geno-sheet');
    const content = $('mobile-geno-sheet-content');
    if (!sheet || !content) return;
    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    if (window.innerWidth > 900 || state.appMode !== 'practice' || isCustomEdit || !state.selectedId) {
      sheet.classList.add('hidden');
      return;
    }

    const c = getCase();
    const cs = getCaseState();
    sheet.classList.remove('hidden');

    if (state.selectedId === '__EXPECTED__' && c.expectedChild) {
      const ec = c.expectedChild;
      const exp = cs.expected;
      const phenos = [
        { id: 'son_normal', label: '□ Nam lành' },
        { id: 'daughter_normal', label: '○ Nữ lành' },
        { id: 'son_affected', label: '□ Nam bệnh' },
        { id: 'daughter_affected', label: '○ Nữ bệnh' },
        { id: 'any_normal', label: '◇ Lành (chung)' },
        { id: 'any_affected', label: '◇ Bệnh (chung)' }
      ];
      const analysis = exp.desiredType
        ? ENGINE.analyzeExpectedChild(c, ec.fatherGeno, ec.motherGeno, exp.desiredType)
        : null;
      let genoOptions = [...c.genotypeOptions, 'Không thể xảy ra'];
      if (analysis && !genoOptions.includes(analysis.expectedGenoLabel)) {
        genoOptions.splice(genoOptions.length - 1, 0, analysis.expectedGenoLabel);
      }

      content.innerHTML = `
        <div class="section-title-row" style="margin-bottom:8px">
          <strong>◆ Con dự kiến (${ec.p1} × ${ec.p2})</strong>
          <button type="button" class="small-btn" id="btn-mgs-close">✕ Đóng</button>
        </div>
        <div class="expected-pheno-grid" style="margin-bottom:8px">
          ${phenos.map(p => `<button type="button" class="choice-btn ${exp.desiredType === p.id ? 'correct' : ''}" data-mgs-pheno="${p.id}">${p.label}</button>`).join('')}
        </div>
        ${analysis ? `
          <div style="font-size:0.84rem;font-weight:700;margin-bottom:6px">Kiểu gene của "${analysis.phenoTitle}":</div>
          <div class="geno-grid" style="margin-bottom:8px">
            ${genoOptions.map(opt => {
              let cls = 'geno-btn';
              if (exp.genoChecked && exp.chosenGeno === opt) cls += exp.genoCorrect ? ' correct' : ' wrong';
              return `<button type="button" class="${cls}" data-mgs-expg="${opt}">${opt}</button>`;
            }).join('')}
          </div>
          ${exp.genoChecked ? `<div class="feedback-box ${exp.genoCorrect ? 'success' : 'error'}" style="margin-bottom:8px">${exp.genoCorrect ? '✅ Chính xác!' : '❌ Chưa hợp lý.'}</div>` : ''}
          <div class="practice-input-row">
            <input type="text" id="mgs-prob-inp" class="practice-input" value="${escapeHtml(exp.probInput || '')}" placeholder="Xác suất VD: 1/4 hoặc 25%" />
            <button type="button" id="btn-mgs-prob-chk" class="small-btn primary-outline">Kiểm tra</button>
          </div>
          ${exp.probChecked ? `<div class="feedback-box ${exp.probValidFormat && exp.probCorrect ? 'success' : 'error'}" style="margin-top:6px">${!exp.probValidFormat ? '⚠️ Nhập VD 1/4 hoặc 25%' : (exp.probCorrect ? `✅ Chính xác! ${analysis.targetFracText}` : '❌ Chưa đúng, thử tính lại nhé!')}</div>` : ''}
        ` : ''}
      `;

      $('btn-mgs-close').onclick = () => { state.selectedId = null; hideMobileGenoSheet(); renderPedigreeSVG(); };
      content.querySelectorAll('[data-mgs-pheno]').forEach(b => {
        b.onclick = () => {
          exp.desiredType = b.dataset.mgsPheno;
          exp.chosenGeno = null; exp.genoChecked = false; exp.probChecked = false;
          renderPedigreeSVG(); renderInspector(); renderMobileGenoSheet();
        };
      });
      content.querySelectorAll('[data-mgs-expg]').forEach(b => {
        b.onclick = () => {
          exp.chosenGeno = b.dataset.mgsExpg;
          exp.genoChecked = true;
          exp.genoCorrect = exp.chosenGeno === analysis.expectedGenoLabel;
          recordStudentOutcome('expected', c, `geno_${exp.desiredType}`, exp.genoCorrect, sheet);
          renderPedigreeSVG(); renderInspector(); renderMobileGenoSheet();
        };
      });
      const chkBtn = $('btn-mgs-prob-chk');
      if (chkBtn && analysis) {
        chkBtn.onclick = () => {
          const val = $('mgs-prob-inp').value;
          const chk = ENGINE.checkProbabilityAnswer(val, analysis.targetFrac);
          exp.probInput = val; exp.probChecked = true; exp.probValidFormat = chk.validFormat; exp.probCorrect = chk.isCorrect;
          if (chk.validFormat) recordStudentOutcome('expected', c, `prob_${exp.desiredType}`, chk.isCorrect, sheet);
          renderPedigreeSVG(); renderInspector(); renderMobileGenoSheet();
          if (chk.validFormat && chk.isCorrect) {
            scheduleAutoCloseGenoPopup('__EXPECTED__', 550);
          } else {
            clearTimeout(autoCloseGenoTimer);
          }
        };
      }
      return;
    }

    const ind = c.individuals.find(x => x.id === state.selectedId);
    if (!ind) { sheet.classList.add('hidden'); return; }
    const pred = cs.genotypes[ind.id];
    const sexLabel = ind.sex === 'M' ? 'Nam (□)' : 'Nữ (○)';
    const phenoLabel = ind.affected ? '🔴 Bị bệnh' : '⚪ Bình thường';
    const total = c.individuals.length;
    const solved = Object.values(cs.genotypes).filter(g => g.correct).length;
    const allSolved = total > 0 && solved === total;

    content.innerHTML = `
      <div class="section-title-row" style="margin-bottom:8px">
        <div><strong>${ind.id}</strong> • ${sexLabel} • ${phenoLabel}</div>
        <button type="button" class="small-btn" id="btn-mgs-close">✕ Đóng</button>
      </div>
      <div class="geno-grid">
        ${c.genotypeOptions.map(opt => {
          let cls = 'geno-btn';
          if (pred && pred.chosen === opt) cls += pred.correct ? ' correct' : ' wrong';
          return `<button type="button" class="${cls}" data-mgs-geno="${opt}">${opt}</button>`;
        }).join('')}
      </div>
      ${pred ? (
        pred.correct
          ? `<div class="feedback-box success" style="margin-top:8px"><strong>✅ Chính xác!</strong> ${ind.hint}</div>`
          : `<div class="feedback-box error" style="margin-top:8px"><strong>❌ Chưa đúng.</strong> Gợi ý: ${ind.hint}</div>`
      ) : `<p class="helper-text" style="margin:6px 0 0">Chạm kiểu gene phù hợp cho cá thể <strong>${ind.id}</strong>.</p>`}
      ${allSolved ? `
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="btn-mgs-next-tab2" class="ctrl-btn export-primary" style="flex:1;justify-content:center;min-height:36px">🔬 Sang Tab 2: Lai & Xác suất →</button>
        </div>
      ` : ''}
    `;

    $('btn-mgs-close').onclick = () => { state.selectedId = null; hideMobileGenoSheet(); renderPedigreeSVG(); };
    if ($('btn-mgs-next-tab2')) {
      $('btn-mgs-next-tab2').onclick = () => {
        hideMobileGenoSheet();
        switchToSubtab('punnett');
      };
    }
    content.querySelectorAll('[data-mgs-geno]').forEach(btn => {
      btn.onclick = () => {
        const chosen = btn.dataset.mgsGeno;
        const isOk = chosen === ind.correct;
        cs.genotypes[ind.id] = { chosen, correct: isOk };
        recordStudentOutcome('stepB', c, ind.id, isOk, sheet);
        updateProgress();
        renderPedigreeSVG();
        renderInspector();
        renderMobileGenoSheet();
        if (isOk) {
          scheduleAutoCloseGenoPopup(ind.id, 380);
        } else {
          clearTimeout(autoCloseGenoTimer);
        }
      };
    });
  }

  function closeMobileMenus() {
    const navBtn = $('btn-nav-toggle');
    const navMenu = $('topbar-menu');
    if (navMenu) navMenu.classList.remove('open');
    if (navBtn) navBtn.setAttribute('aria-expanded', 'false');

    const disBtn = $('btn-disease-toggle');
    const disTabs = $('disease-tabs');
    if (disTabs) disTabs.classList.remove('open');
    if (disBtn) disBtn.setAttribute('aria-expanded', 'false');
  }

  function bindTopControls() {
    if ($('btn-nav-toggle') && $('topbar-menu')) {
      $('btn-nav-toggle').addEventListener('click', () => {
        const menu = $('topbar-menu');
        const isOpen = menu.classList.toggle('open');
        $('btn-nav-toggle').setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
      $('topbar-menu').querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', () => {
          $('topbar-menu').classList.remove('open');
          $('btn-nav-toggle').setAttribute('aria-expanded', 'false');
        });
      });
    }

    if ($('btn-disease-toggle') && $('disease-tabs')) {
      $('btn-disease-toggle').addEventListener('click', () => {
        const tabs = $('disease-tabs');
        const isOpen = tabs.classList.toggle('open');
        $('btn-disease-toggle').setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    if ($('btn-toggle-ref-dock')) {
      $('btn-toggle-ref-dock').addEventListener('click', () => {
        state.refDockCollapsed = !state.refDockCollapsed;
        renderMobileRefDock();
      });
    }
    document.querySelectorAll('[data-appmode]').forEach(btn => {
      btn.addEventListener('click', () => {
        setAppMode(btn.dataset.appmode);
      });
    });

    if ($('btn-sound-toggle')) {
      $('btn-sound-toggle').addEventListener('click', () => {
        state.soundEnabled = !state.soundEnabled;
        updateSoundUI();
        if (state.soundEnabled) playAnswerEffect(true, $('btn-sound-toggle'));
      });
    }

    if ($('btn-switch-role')) {
      $('btn-switch-role').addEventListener('click', () => {
        if (state.userRole === 'teacher') {
          setUserRole('student');
        } else {
          ensureTeacherGate(() => setUserRole('teacher'));
        }
      });
    }

    $('btn-fullscreen').addEventListener('click', () => {
      const docEl = document.documentElement;
      const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (!isNativeFs && !state.fullscreenActive) {
        state.fullscreenActive = true;
        updateFullscreenUI();
        try {
          if (docEl.requestFullscreen) {
            const p = docEl.requestFullscreen();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else if (docEl.webkitRequestFullscreen) {
            docEl.webkitRequestFullscreen();
          }
        } catch (err) {
          // Fallback CSS fullscreen vẫn hoạt động
        }
      } else {
        state.fullscreenActive = false;
        updateFullscreenUI();
        try {
          if (document.fullscreenElement && document.exitFullscreen) {
            const p = document.exitFullscreen();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
          }
        } catch (err) {
          // Bỏ qua nếu đã thoát
        }
      }
    });

    document.addEventListener('fullscreenchange', () => {
      const isNativeFs = Boolean(document.fullscreenElement);
      state.fullscreenActive = isNativeFs;
      updateFullscreenUI();
    });

    $('btn-expand-svg').addEventListener('click', () => {
      state.svgExpanded = !state.svgExpanded;
      updateExpandSvgUI();
    });

    $('btn-projector').addEventListener('click', () => {
      state.projectorMode = !state.projectorMode;
      document.body.classList.toggle('projector-mode', state.projectorMode);
      $('btn-projector').classList.toggle('active', state.projectorMode);
    });

    function applyTeacherToggle() {
      state.teacherMode = !state.teacherMode;
      $('btn-teacher').classList.toggle('active', state.teacherMode);
      $('teacher-toolbar').classList.toggle('hidden', !state.teacherMode);
      if (!state.teacherMode) {
        state.showCarriers = false;
        state.revealAll = false;
        state.highlightClues = false;
        $('chk-show-carriers').checked = false;
        $('chk-reveal-all').checked = false;
      }
      updateWalkthroughVisibility();
      renderPedigreeSVG();
      renderInspector();
    }

    $('btn-teacher').addEventListener('click', () => {
      if (state.teacherMode) {
        applyTeacherToggle();
        return;
      }
      ensureTeacherGate(applyTeacherToggle);
    });

    $('btn-admin').addEventListener('click', () => {
      ensureTeacherGate(openAdminModal);
    });

    $('chk-show-carriers').addEventListener('change', e => {
      state.showCarriers = e.target.checked;
      renderPedigreeSVG();
    });

    $('chk-reveal-all').addEventListener('change', e => {
      state.revealAll = e.target.checked;
      renderPedigreeSVG();
      renderInspector();
    });

    $('btn-highlight-clue').addEventListener('click', () => {
      state.highlightClues = !state.highlightClues;
      renderPedigreeSVG();
    });

    $('btn-reset-case').addEventListener('click', () => {
      delete state.progressByCase[getCaseStateKey()];
      state.selectedId = null;
      state.highlightClues = false;
      hideMobileGenoSheet();
      if (state.caseId === 'custom') {
        recomputeCustomCase(true);
      }
      loadCase(state.caseId);
    });

    $('btn-shuffle-variant').addEventListener('click', () => {
      if (state.caseId === 'custom') return;
      pickRandomVariant(state.caseId, true);
      state.selectedId = null;
      state.highlightClues = false;
      hideMobileGenoSheet();
      loadCase(state.caseId);
    });

    $('btn-clone-to-edit').addEventListener('click', () => {
      const current = getCase();
      cloneCaseToCustomTree(current);
      state.caseId = 'custom';
      state.customEditing = true;
      recomputeCustomCase(true);
      renderDiseaseTabs();
      loadCase('custom');
    });

    $('btn-tab1-mode-switch').addEventListener('click', () => {
      if (state.caseId !== 'custom') {
        if (!state.customTree) state.customTree = createDefaultCustomTree();
        state.caseId = 'custom';
        state.customEditing = true;
        recomputeCustomCase(true);
        renderDiseaseTabs();
        loadCase('custom');
      } else {
        state.customEditing = !state.customEditing;
        loadCase('custom');
      }
    });

    $('chk-quick-flip').addEventListener('change', e => {
      state.quickFlipOnClick = e.target.checked;
    });

    $('chk-show-live-geno').addEventListener('change', e => {
      state.showLiveGenoOnSvg = e.target.checked;
      renderPedigreeSVG();
    });

    $('btn-toggle-custom-quiz').addEventListener('click', () => {
      state.customEditing = !state.customEditing;
      if (!state.customEditing) {
        // Khi chuyển sang Đố học sinh, xóa đáp án cũ của học sinh để làm mới
        delete state.progressByCase['custom'];
        state.selectedId = null;
      }
      loadCase('custom');
    });

    $('btn-reset-custom-template').addEventListener('click', () => {
      state.customTree = createDefaultCustomTree();
      state.selectedUid = 'u_1';
      state.customActiveMode = 'autosomal_recessive';
      recomputeCustomCase(true);
      loadCase('custom');
    });

    if ($('btn-tour')) {
      $('btn-tour').addEventListener('click', () => openOnboardingTour());
    }
    if ($('btn-leaderboard')) {
      $('btn-leaderboard').addEventListener('click', openLeaderboardModal);
    }
    if ($('btn-share')) {
      $('btn-share').addEventListener('click', () => openShareModal(null));
    }
    $('btn-guide').addEventListener('click', () => $('guide-modal').classList.remove('hidden'));
    $('btn-close-guide').addEventListener('click', () => $('guide-modal').classList.add('hidden'));
    $('guide-modal').addEventListener('click', e => {
      if (e.target === $('guide-modal')) $('guide-modal').classList.add('hidden');
    });

    $('btn-export').addEventListener('click', openExportModal);
    $('btn-close-export').addEventListener('click', () => $('export-modal').classList.add('hidden'));
    $('export-modal').addEventListener('click', e => {
      if (e.target === $('export-modal')) $('export-modal').classList.add('hidden');
    });
    ['exp-title', 'exp-inc-geno', 'exp-inc-quiz', 'exp-inc-info'].forEach(id => {
      $(id).addEventListener('input', refreshExportPreview);
      $(id).addEventListener('change', refreshExportPreview);
    });
    document.querySelectorAll('input[name="exp-role"]').forEach(r => {
      r.addEventListener('change', refreshExportPreview);
    });
    $('exp-variants-count').addEventListener('change', e => {
      state.exportVariantsCount = Math.max(1, Math.min(4, Number(e.target.value) || 1));
      refreshExportPreview();
    });
    $('btn-exp-reroll').addEventListener('click', () => {
      rerollExportVariantOrders();
      refreshExportPreview();
    });
    $('btn-exp-current').addEventListener('click', () => {
      state.exportSelectedIds = [state.caseId];
      renderExportDiseaseList();
      refreshExportPreview();
    });
    $('btn-exp-all').addEventListener('click', () => {
      state.exportSelectedIds = DATA.cases.map(c => c.id);
      renderExportDiseaseList();
      refreshExportPreview();
    });
    $('btn-exp-none').addEventListener('click', () => {
      state.exportSelectedIds = [];
      renderExportDiseaseList();
      refreshExportPreview();
    });
    $('btn-exp-rand').addEventListener('click', () => {
      const n = Math.max(1, Math.min(DATA.cases.length, Number($('exp-rand-count').value) || 1));
      $('exp-rand-count').value = n;
      const pool = DATA.cases.map(c => c.id).sort(() => Math.random() - 0.5);
      state.exportSelectedIds = pool.slice(0, n);
      rerollExportVariantOrders();
      renderExportDiseaseList();
      refreshExportPreview();
    });
    $('btn-do-print').addEventListener('click', () => {
      const list = buildWorksheetCasesList();
      ANALYTICS.trackExport(list.length);
      $('print-area').innerHTML = buildWorksheetInnerHtml();
      window.print();
    });
    $('btn-do-download-html').addEventListener('click', downloadWorksheetHtml);

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!$('pin-modal').classList.contains('hidden')) {
          $('pin-modal').classList.add('hidden');
        } else if (!$('admin-modal').classList.contains('hidden')) {
          $('admin-modal').classList.add('hidden');
        } else if (!$('export-modal').classList.contains('hidden')) {
          $('export-modal').classList.add('hidden');
        } else if (!$('guide-modal').classList.contains('hidden')) {
          $('guide-modal').classList.add('hidden');
        } else if (state.svgExpanded) {
          state.svgExpanded = false;
          updateExpandSvgUI();
        } else if (state.fullscreenActive && !document.fullscreenElement) {
          state.fullscreenActive = false;
          updateFullscreenUI();
        }
      }
    });

    $('btn-mode-hint').addEventListener('click', () => {
      const c = getCase();
      const fb = $('mode-feedback');
      fb.className = 'feedback-box info';
      fb.innerHTML = `<strong>💡 Gợi ý dấu hiệu:</strong> ${c.modeHint}`;
      fb.classList.remove('hidden');
      state.highlightClues = true;
      renderPedigreeSVG();
    });

    $('btn-expand-step-a').addEventListener('click', () => {
      const cs = getCaseState();
      cs.stepAExpanded = true;
      renderModeOptions();
    });

    $('btn-collapse-step-a').addEventListener('click', () => {
      const cs = getCaseState();
      cs.stepAExpanded = false;
      renderModeOptions();
    });
  }

  function renderMobileRefDock() {
    const dock = $('mobile-ref-svg-dock');
    const svgRef = $('mobile-ref-svg');
    const srcSvg = $('pedigree-svg');
    const wrap = $('mobile-ref-svg-wrap');
    const btn = $('btn-toggle-ref-dock');
    const titleEl = $('mobile-ref-dock-title');
    if (!dock || !svgRef || !srcSvg) return;

    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    const show = state.appMode === 'practice' && !isCustomEdit && (state.activeSubtab === 'punnett' || state.activeSubtab === 'quiz');
    dock.classList.toggle('hidden', !show);
    if (!show) return;

    const c = getCase();
    if (titleEl) {
      titleEl.textContent = `🧬 ${c.shortName} (${c.variantLabel || 'Sơ đồ #1'}/${c.variantCount || 1})`;
    }
    if (wrap) wrap.classList.toggle('hidden', state.refDockCollapsed);
    if (btn) btn.textContent = state.refDockCollapsed ? 'Hiện sơ đồ ▼' : 'Thu gọn ▲';

    // Nhân bản SVG kèm các kiểu gene đã giải mã ở Tab 1, loại bỏ id trùng lặp
    svgRef.innerHTML = srcSvg.innerHTML.replace(/\sid="[^"]*"/g, '');
  }

  function switchToSubtab(tabName) {
    state.activeSubtab = tabName;
    document.querySelectorAll('.subtab').forEach(b => {
      const isTarget = b.dataset.tab === tabName;
      b.classList.toggle('active', isTarget);
      b.setAttribute('aria-selected', isTarget ? 'true' : 'false');
    });
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    const targetPanel = $(`tab-${tabName}`);
    if (targetPanel) {
      targetPanel.classList.add('active');
    }
    renderMobileRefDock();
    if (targetPanel && window.innerWidth <= 900) {
      const stickyHead = $('mobile-sticky-header') || document.querySelector('.subtabs');
      if (stickyHead && (tabName === 'punnett' || tabName === 'quiz')) {
        try { stickyHead.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      }
    }
  }

  function bindSubtabs() {
    document.querySelectorAll('.subtab').forEach(btn => {
      btn.addEventListener('click', () => switchToSubtab(btn.dataset.tab));
    });
  }

  function renderDiseaseTabs() {
    const container = $('disease-tabs');
    container.innerHTML = '';
    DATA.cases.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `disease-tab ${c.id === state.caseId ? 'active' : ''}`;
      btn.innerHTML = `<span>${c.shortName}</span>`;
      btn.addEventListener('click', () => {
        if (state.caseId !== c.id) {
          pickRandomVariant(c.id, false);
        }
        state.caseId = c.id;
        state.selectedId = null;
        state.selectedUid = null;
        state.highlightClues = false;
        hideMobileGenoSheet();
        closeMobileMenus();
        renderDiseaseTabs();
        loadCase(c.id);
      });
      container.appendChild(btn);
    });

    if (state.userRole === 'teacher') {
      const customBtn = document.createElement('button');
      customBtn.type = 'button';
      customBtn.className = `disease-tab ${state.caseId === 'custom' ? 'active' : ''}`;
      customBtn.innerHTML = `<span>🛠️ Tự tạo trên SVG</span>`;
      customBtn.addEventListener('click', () => {
        if (!state.customTree) state.customTree = createDefaultCustomTree();
        state.caseId = 'custom';
        state.customEditing = true;
        recomputeCustomCase(true);
        closeMobileMenus();
        renderDiseaseTabs();
        loadCase('custom');
      });
      container.appendChild(customBtn);
    }

    const activeCaseObj = DATA.cases.find(x => x.id === state.caseId);
    if ($('disease-toggle-name')) {
      $('disease-toggle-name').textContent = state.caseId === 'custom'
        ? 'Tự tạo trên SVG'
        : (activeCaseObj ? activeCaseObj.shortName : DATA.cases[0].shortName);
    }
  }

  function updateWalkthroughVisibility() {
    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    $('step-walkthrough-box').classList.toggle('hidden', !state.teacherMode || isCustomEdit);
  }

  function loadCase(caseId) {
    const c = getCase();
    const isCustom = caseId === 'custom';
    const isCustomEdit = isCustom && state.customEditing;
    const admCfg = ANALYTICS.getAdminConfig();

    ANALYTICS.trackView(caseId, isCustom ? 0 : getActiveVariantIndex(caseId));
    renderFooter();

    $('btn-mode-hint').classList.toggle('hidden', Boolean(admCfg.examMode));

    $('case-title').textContent = c.name;
    $('case-badge').textContent = c.difficulty;
    $('case-badge').className = `badge ${c.badgeColor}`;
    $('case-context').textContent = c.context;

    const vPill = $('variant-pill');
    const shuffleBtn = $('btn-shuffle-variant');
    if (isCustom) {
      vPill.classList.add('hidden');
      shuffleBtn.classList.add('hidden');
    } else {
      vPill.classList.remove('hidden');
      shuffleBtn.classList.remove('hidden');
      vPill.textContent = `${c.variantLabel || 'Sơ đồ #1'}/${c.variantCount || 1}`;
    }

    // Header actions visibility
    $('btn-clone-to-edit').classList.toggle('hidden', isCustom);
    $('progress-pill').classList.toggle('hidden', isCustomEdit);
    $('btn-reset-case').classList.toggle('hidden', isCustomEdit);
    $('custom-edit-bar').classList.toggle('hidden', !isCustomEdit);

    // Tab 1 mode switcher & panels
    if (isCustom) {
      $('tab1-banner-sub').textContent = isCustomEdit
        ? 'Đang chỉnh sửa trực tiếp trên sơ đồ SVG (đã đồng bộ Tab 2 & Tab 3).'
        : 'Đang ở chế độ Đố học sinh với phả hệ tự tạo.';
      $('btn-tab1-mode-switch').textContent = isCustomEdit ? '🎓 Chuyển sang Đố học sinh' : '✏️ Quay lại sửa SVG';
      $('btn-toggle-custom-quiz').textContent = '🎓 Chuyển sang Đố học sinh';
    } else {
      $('tab1-banner-sub').textContent = 'Mở trình tạo trực tiếp trên SVG để tự thiết lập gia đình & đồng bộ Tab 2, 3.';
      $('btn-tab1-mode-switch').textContent = '🛠️ Tạo mới trên SVG';
    }

    $('custom-builder-panel').classList.toggle('hidden', !isCustomEdit);
    $('student-predict-panel').classList.toggle('hidden', isCustomEdit);

    const wt = $('step-walkthrough-list');
    wt.innerHTML = c.walkthrough.map(step => `<li>${step}</li>`).join('');
    updateWalkthroughVisibility();

    renderPedigreeSVG();
    renderExpandedQuickBar();
    if (isCustomEdit) {
      $('individual-inspector').innerHTML = '';
      renderCustomBuilderPanel();
    } else {
      $('custom-node-editor').innerHTML = '';
      renderModeOptions();
      renderInspector();
    }
    renderPunnettTab();
    renderQuizzes();
    renderMedicalInfo();
    updateProgress();
  }

  function updateTab1CompletionCta(solved, total, c) {
    const cta = $('tab1-next-cta');
    if (!cta) return;
    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    if (!total || solved < total || isCustomEdit) {
      cta.classList.add('hidden');
      cta.innerHTML = '';
      return;
    }

    cta.classList.remove('hidden');
    cta.innerHTML = `
      <div style="font-weight:800;color:#14532d">🎉 Tuyệt vời! Bạn đã giải mã xong toàn bộ <strong>${total}/${total}</strong> cá thể của sơ đồ ${escapeHtml(c.shortName)}!</div>
      <div style="font-size:0.86rem;color:#334155">Tiếp tục rèn kỹ năng tính xác suất và trả lời câu hỏi TN THPT cho sơ đồ này:</div>
      <div class="tab1-next-cta-actions">
        <button type="button" id="btn-cta-to-tab2" class="ctrl-btn export-primary">🔬 Sang Tab 2: Lai & Xác suất →</button>
        <button type="button" id="btn-cta-to-tab3" class="small-btn primary-outline">📝 Sang Tab 3: Trắc nghiệm</button>
      </div>
    `;
    $('btn-cta-to-tab2').onclick = () => switchToSubtab('punnett');
    $('btn-cta-to-tab3').onclick = () => switchToSubtab('quiz');
  }

  function updateProgress() {
    const c = getCase();
    const cs = getCaseState();
    const total = c.individuals.length;
    const solved = Object.values(cs.genotypes).filter(g => g.correct).length;
    $('progress-text').textContent = `${solved}/${total}`;
    updateTab1CompletionCta(solved, total, c);

    if (STUDENT && total > 0 && solved === total && !state.teacherMode && !state.revealAll) {
      const vIdx = c.id === 'custom' ? 'custom' : getActiveVariantIndex(c.id);
      const res = STUDENT.recordProgress({
        rewardKey: `complete:${c.id}:${vIdx}`,
        xpAmount: 20,
        isCorrect: true,
        reason: `Hoàn thành 100% kiểu gene sơ đồ ${c.shortName}!`,
        completedVariantTag: `${c.id}#${vIdx}`
      });
      renderStudentPill();
      if (res.awarded) showXpToast(res);
    }
  }

  // Các hành động sửa trực tiếp trên cây tự tạo
  function mutateCustomTree(mutatorFn) {
    mutatorFn(state.customTree);
    ANALYTICS.trackCustomEdit();
    recomputeCustomCase(true);
    loadCase('custom');
  }

  function canAddChildToMarriage(m) {
    return m.childUids.length < 4 && state.customTree.nodes.length < 14;
  }

  function canAddSpouseToNode(node) {
    if (node.gen >= 3) return false;
    const alreadyMarried = state.customTree.marriages.some(m => m.p1Uid === node.uid || m.p2Uid === node.uid);
    if (alreadyMarried) return false;
    if (state.customTree.nodes.length >= 13) return false;
    const gen2MarriagesCount = state.customTree.marriages.filter(m => {
      const p1 = state.customTree.nodes.find(x => x.uid === m.p1Uid);
      return p1 && p1.gen === 2;
    }).length;
    if (node.gen === 2 && gen2MarriagesCount >= 2) return false;
    return true;
  }

  function canDeleteNode(node) {
    // Chỉ cho xóa nút lá (chưa có con) và không xóa 2 người sáng lập gốc nếu làm mất hôn nhân cuối cùng
    const ownM = state.customTree.marriages.find(m => m.p1Uid === node.uid || m.p2Uid === node.uid);
    if (ownM && ownM.childUids.length > 0) return false;
    if (node.gen === 1 && state.customTree.marriages.length <= 1) return false;
    if (node.gen === 2) {
      const parentM = state.customTree.marriages.find(m => m.childUids.includes(node.uid));
      if (parentM && parentM.childUids.length <= 1 && !ownM) return false;
    }
    return true;
  }

  function deleteNodeFromCustomTree(uid) {
    mutateCustomTree(tree => {
      // Nếu có hôn nhân rỗng thì xóa luôn
      tree.marriages = tree.marriages.filter(m => m.p1Uid !== uid && m.p2Uid !== uid);
      tree.marriages.forEach(m => {
        m.childUids = m.childUids.filter(cid => cid !== uid);
      });
      tree.nodes = tree.nodes.filter(n => n.uid !== uid);
      if (state.selectedUid === uid) {
        state.selectedUid = tree.nodes[0] ? tree.nodes[0].uid : null;
      }
    });
  }

  function addChildToCustomMarriage(mUid) {
    mutateCustomTree(tree => {
      const m = tree.marriages.find(x => x.uid === mUid);
      if (!m) return;
      const p1 = tree.nodes.find(x => x.uid === m.p1Uid);
      const childGen = (p1 ? p1.gen : 1) + 1;
      const newUid = nextUid('c');
      const sex = m.childUids.length % 2 === 0 ? 'M' : 'F';
      tree.nodes.push({ uid: newUid, gen: childGen, sex, affected: false });
      m.childUids.push(newUid);
      state.selectedUid = newUid;
    });
  }

  function addSpouseToCustomNode(uid) {
    mutateCustomTree(tree => {
      const node = tree.nodes.find(x => x.uid === uid);
      if (!node) return;
      const spUid = nextUid('s');
      const spSex = node.sex === 'M' ? 'F' : 'M';
      tree.nodes.push({ uid: spUid, gen: node.gen, sex: spSex, affected: false });
      const newM = {
        uid: nextUid('m'),
        p1Uid: node.sex === 'M' ? node.uid : spUid,
        p2Uid: node.sex === 'F' ? node.uid : spUid,
        childUids: []
      };
      // Tự thêm sẵn 1 người con thế hệ dưới để đường nối rõ ràng và tiện tính toán ngay
      const chUid = nextUid('c');
      tree.nodes.push({ uid: chUid, gen: node.gen + 1, sex: 'M', affected: false });
      newM.childUids.push(chUid);
      tree.marriages.push(newM);
      state.selectedUid = spUid;
    });
  }

  function toggleNodeAffected(uid) {
    mutateCustomTree(tree => {
      const n = tree.nodes.find(x => x.uid === uid);
      if (n) n.affected = !n.affected;
      state.selectedUid = uid;
    });
  }

  function toggleNodeSex(uid) {
    mutateCustomTree(tree => {
      const n = tree.nodes.find(x => x.uid === uid);
      if (!n) return;
      n.sex = n.sex === 'M' ? 'F' : 'M';
      // Nếu đang có vợ/chồng, tự động đổi giới tính vợ/chồng tương ứng để cặp hôn nhân luôn hợp lệ (Nam × Nữ)
      const ownM = tree.marriages.find(m => m.p1Uid === uid || m.p2Uid === uid);
      if (ownM) {
        const spUid = ownM.p1Uid === uid ? ownM.p2Uid : ownM.p1Uid;
        const sp = tree.nodes.find(x => x.uid === spUid);
        if (sp) sp.sex = n.sex === 'M' ? 'F' : 'M';
      }
      state.selectedUid = uid;
    });
  }

  function renderInsideGenotypeSvg(ind, genoText, half) {
    const textColor = ind.affected ? '#ffffff' : '#14532d';
    if (genoText.includes(' hoặc ')) {
      const [p1, p2] = genoText.split(' hoặc ');
      const fs = p1.length <= 2 ? 14 : 12;
      const smallFs = p1.length <= 2 ? 9.5 : 8.5;
      return `
        <text x="${ind.x}" y="${ind.y - 7}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${textColor}">${p1}</text>
        <text x="${ind.x}" y="${ind.y + 3.5}" text-anchor="middle" font-size="${smallFs}" font-weight="600" fill="${textColor}" opacity="0.85">hoặc</text>
        <text x="${ind.x}" y="${ind.y + 16.5}" text-anchor="middle" font-size="${fs}" font-weight="800" fill="${textColor}">${p2}</text>
      `;
    }
    if (genoText.startsWith('mtDNA ')) {
      const sub = genoText.includes('đột biến') ? 'đột biến' : 'lành';
      return `
        <text x="${ind.x}" y="${ind.y - 2}" text-anchor="middle" font-size="11" font-weight="800" fill="${textColor}">mtDNA</text>
        <text x="${ind.x}" y="${ind.y + 12}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${textColor}">${sub}</text>
      `;
    }
    const fontSize = genoText.length <= 2 ? 19 : (genoText.length === 3 ? 16 : 13.5);
    const dy = Math.round(fontSize * 0.36);
    return `<text x="${ind.x}" y="${ind.y + dy}" text-anchor="middle" font-size="${fontSize}" font-weight="800" fill="${textColor}">${genoText}</text>`;
  }

  function renderExpectedChildBranchSvg(c, byId, half, expectedState, isSelected, isInteractive) {
    const ec = c.expectedChild;
    if (!ec) return '';
    const p1 = byId[ec.p1];
    const p2 = byId[ec.p2];
    if (!p1 || !p2) return '';

    const parts = [];
    const midX = (p1.x + p2.x) / 2;

    if (ec.isCenteredBelow) {
      parts.push(`<line x1="${midX}" y1="${p1.y}" x2="${ec.x}" y2="${ec.y - half}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3" />`);
    } else {
      const m = c.marriages.find(x => (x.p1 === ec.p1 && x.p2 === ec.p2) || (x.p1 === ec.p2 && x.p2 === ec.p1));
      const childNodes = m ? (m.children || []).map(cid => byId[cid]).filter(Boolean) : [];
      if (childNodes.length > 0) {
        const minCX = Math.min(...childNodes.map(ch => ch.x));
        const maxCX = Math.max(...childNodes.map(ch => ch.x));
        const anchorX = ec.x < minCX ? minCX : maxCX;
        parts.push(
          `<line x1="${anchorX}" y1="${ec.sibY}" x2="${ec.x}" y2="${ec.sibY}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3" />`,
          `<line x1="${ec.x}" y1="${ec.sibY}" x2="${ec.x}" y2="${ec.y - half}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3" />`
        );
      } else {
        parts.push(`<line x1="${midX}" y1="${p1.y}" x2="${ec.x}" y2="${ec.y - half}" stroke="#0284c7" stroke-width="2" stroke-dasharray="4 3" />`);
      }
    }

    const desiredType = expectedState ? expectedState.desiredType : null;
    const analysis = desiredType ? ENGINE.analyzeExpectedChild(c, ec.fatherGeno, ec.motherGeno, desiredType) : null;
    const isAff = desiredType ? desiredType.endsWith('_affected') : false;

    let fill = '#e0f2fe';
    let stroke = '#0284c7';
    if (desiredType) {
      fill = isAff ? '#dc2626' : '#ffffff';
      stroke = isAff ? '#991b1b' : '#0284c7';
    }

    let shapeSvg = '';
    let ringSvg = '';
    if (desiredType && desiredType.startsWith('son_')) {
      shapeSvg = `<rect class="node-shape" x="${ec.x - half}" y="${ec.y - half}" width="${half * 2}" height="${half * 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-dasharray="5 3" />`;
      ringSvg = `<rect class="node-ring" x="${ec.x - half - 5}" y="${ec.y - half - 5}" width="${half * 2 + 10}" height="${half * 2 + 10}" rx="7" fill="none" stroke="#0284c7" stroke-width="3" opacity="0" />`;
    } else if (desiredType && desiredType.startsWith('daughter_')) {
      shapeSvg = `<circle class="node-shape" cx="${ec.x}" cy="${ec.y}" r="${half}" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-dasharray="5 3" />`;
      ringSvg = `<circle class="node-ring" cx="${ec.x}" cy="${ec.y}" r="${half + 5}" fill="none" stroke="#0284c7" stroke-width="3" opacity="0" />`;
    } else {
      shapeSvg = `<polygon class="node-shape" points="${ec.x},${ec.y - half} ${ec.x + half},${ec.y} ${ec.x},${ec.y + half} ${ec.x - half},${ec.y}" fill="${fill}" stroke="${stroke}" stroke-width="2.4" stroke-dasharray="5 3" />`;
      ringSvg = `<polygon class="node-ring" points="${ec.x},${ec.y - half - 6} ${ec.x + half + 6},${ec.y} ${ec.x},${ec.y + half + 6} ${ec.x - half - 6},${ec.y}" fill="none" stroke="#0284c7" stroke-width="3" opacity="0" />`;
    }

    let insideContent = `<text x="${ec.x}" y="${ec.y + 6}" text-anchor="middle" font-size="18" font-weight="800" fill="${isAff ? '#ffffff' : '#0369a1'}">?</text>`;
    if (expectedState && expectedState.genoCorrect && analysis) {
      if (analysis.expectedGenoLabel === 'Không thể xảy ra') {
        insideContent = `<text x="${ec.x}" y="${ec.y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="${isAff ? '#ffffff' : '#991b1b'}">0%</text>`;
      } else if (analysis.expectedGenoLabel.includes(',')) {
        insideContent = `<text x="${ec.x}" y="${ec.y + 5}" text-anchor="middle" font-size="11.5" font-weight="800" fill="${isAff ? '#ffffff' : '#14532d'}">Nhiều KG</text>`;
      } else {
        insideContent = renderInsideGenotypeSvg({ x: ec.x, y: ec.y, affected: isAff }, analysis.expectedGenoLabel, half);
      }
    }

    const probTag = (expectedState && expectedState.probCorrect && analysis)
      ? ` (${analysis.targetFracText.split(' ')[0]})`
      : '';
    const labelSvg = `<text x="${ec.x}" y="${ec.y + half + 17}" text-anchor="middle" font-size="12" font-weight="700" fill="#0369a1">Con dự kiến${probTag}</text>`;

    parts.push(`
      <g ${isInteractive ? 'id="ped-expected-node"' : ''} class="ped-node expected-node ${isSelected ? 'selected' : ''}" data-id="__EXPECTED__">
        ${ringSvg}
        ${shapeSvg}
        ${insideContent}
        ${labelSvg}
      </g>
    `);

    return parts.join('');
  }

  function renderPedigreeSVG() {
    const c = getCase();
    const cs = getCaseState();
    const svg = $('pedigree-svg');
    const HALF = 25;
    const isCustomEdit = state.caseId === 'custom' && state.customEditing;
    const parts = [];

    // Nhãn thế hệ I, II, III
    const gens = [...new Set(c.individuals.map(i => i.gen))].sort((a, b) => a - b);
    const romans = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
    gens.forEach(g => {
      const sample = c.individuals.find(i => i.gen === g);
      parts.push(`<text x="26" y="${sample.y + 6}" font-size="18" font-weight="700" fill="#334155">${romans[g] || g}</text>`);
      parts.push(`<line x1="48" y1="${sample.y}" x2="735" y2="${sample.y}" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4 4" />`);
    });

    // Đường hôn nhân & con cái
    const byId = Object.fromEntries(c.individuals.map(i => [i.id, i]));
    c.marriages.forEach(m => {
      const p1 = byId[m.p1];
      const p2 = byId[m.p2];
      if (!p1 || !p2) return;
      const left = p1.x < p2.x ? p1 : p2;
      const right = p1.x < p2.x ? p2 : p1;
      const midX = (left.x + right.x) / 2;

      parts.push(`<line x1="${left.x + HALF}" y1="${left.y}" x2="${right.x - HALF}" y2="${right.y}" stroke="#334155" stroke-width="2.2" />`);

      if (m.children && m.children.length > 0) {
        parts.push(`<line x1="${midX}" y1="${left.y}" x2="${midX}" y2="${m.sibY}" stroke="#334155" stroke-width="2.2" />`);
        const childNodes = m.children.map(cid => byId[cid]).filter(Boolean);
        const minX = Math.min(...childNodes.map(ch => ch.x));
        const maxX = Math.max(...childNodes.map(ch => ch.x));

        if (childNodes.length > 1) {
          parts.push(`<line x1="${minX}" y1="${m.sibY}" x2="${maxX}" y2="${m.sibY}" stroke="#334155" stroke-width="2.2" />`);
        } else if (minX !== midX) {
          parts.push(`<line x1="${midX}" y1="${m.sibY}" x2="${minX}" y2="${m.sibY}" stroke="#334155" stroke-width="2.2" />`);
        }

        childNodes.forEach(ch => {
          parts.push(`<line x1="${ch.x}" y1="${m.sibY}" x2="${ch.x}" y2="${ch.y - HALF}" stroke="#334155" stroke-width="2.2" />`);
        });
      }

      // Nút + Con ngay trên đường hôn nhân khi ở chế độ Sửa trực tiếp SVG
      if (isCustomEdit && m.uid) {
        const rawM = state.customTree.marriages.find(x => x.uid === m.uid);
        if (rawM && canAddChildToMarriage(rawM)) {
          parts.push(`
            <g class="svg-action-pill svg-add-child" data-muid="${m.uid}">
              <rect x="${midX - 24}" y="${left.y - 12}" width="48" height="22" rx="11" fill="#dcfce7" stroke="#15803d" stroke-width="1.5" />
              <text x="${midX}" y="${left.y + 3}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#14532d">+ Con</text>
            </g>
          `);
        }
      }
    });

    // Cá thể
    c.individuals.forEach(ind => {
      const isSelected = isCustomEdit ? (state.selectedUid === ind.uid) : (state.selectedId === ind.id);
      const isClue = state.highlightClues && c.clueNodes.includes(ind.id);
      const pred = cs.genotypes[ind.id];

      let showGeno = null;
      if (isCustomEdit) {
        if (state.showLiveGenoOnSvg && ind.correct && ind.correct !== '?') {
          showGeno = ind.correct;
        }
      } else {
        showGeno = state.revealAll ? ind.correct : (pred && pred.correct ? pred.chosen : null);
      }

      const fill = ind.affected ? '#dc2626' : '#ffffff';
      const stroke = ind.affected ? '#991b1b' : '#1e293b';

      let shapeSvg = '';
      let ringSvg = '';
      let clueSvg = '';

      if (ind.sex === 'M') {
        shapeSvg = `<rect class="node-shape" x="${ind.x - HALF}" y="${ind.y - HALF}" width="${HALF * 2}" height="${HALF * 2}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2.4" />`;
        ringSvg = `<rect class="node-ring" x="${ind.x - HALF - 5}" y="${ind.y - HALF - 5}" width="${HALF * 2 + 10}" height="${HALF * 2 + 10}" rx="7" fill="none" stroke="#0284c7" stroke-width="3" opacity="0" />`;
        clueSvg = `<rect class="clue-ring" x="${ind.x - HALF - 7}" y="${ind.y - HALF - 7}" width="${HALF * 2 + 14}" height="${HALF * 2 + 14}" rx="9" fill="none" stroke="#f59e0b" stroke-width="4" opacity="0" />`;
      } else {
        shapeSvg = `<circle class="node-shape" cx="${ind.x}" cy="${ind.y}" r="${HALF}" fill="${fill}" stroke="${stroke}" stroke-width="2.4" />`;
        ringSvg = `<circle class="node-ring" cx="${ind.x}" cy="${ind.y}" r="${HALF + 5}" fill="none" stroke="#0284c7" stroke-width="3" opacity="0" />`;
        clueSvg = `<circle class="clue-ring" cx="${ind.x}" cy="${ind.y}" r="${HALF + 7}" fill="none" stroke="#f59e0b" stroke-width="4" opacity="0" />`;
      }

      const showCarrierDot = (state.showCarriers || (isCustomEdit && state.showLiveGenoOnSvg)) && ind.carrier && !ind.affected;
      let carrierDot = '';
      if (showCarrierDot) {
        if (showGeno) {
          const cx = ind.sex === 'M' ? ind.x + HALF - 8 : ind.x + 12;
          const cy = ind.sex === 'M' ? ind.y - HALF + 8 : ind.y - 12;
          carrierDot = `<circle cx="${cx}" cy="${cy}" r="4.2" fill="#d97706" />`;
        } else {
          carrierDot = `<circle cx="${ind.x}" cy="${ind.y}" r="6" fill="#d97706" />`;
        }
      }

      const idLabel = `<text x="${ind.x}" y="${ind.y + HALF + 17}" text-anchor="middle" font-size="13" font-weight="700" fill="#1e293b">${ind.id}</text>`;

      const genoInside = showGeno ? renderInsideGenotypeSvg(ind, showGeno, HALF) : '';

      parts.push(`
        <g class="ped-node ${isSelected ? 'selected' : ''} ${isClue ? 'clue-highlight' : ''}" data-id="${ind.id}" data-uid="${ind.uid || ''}">
          ${clueSvg}
          ${ringSvg}
          ${shapeSvg}
          ${carrierDot}
          ${genoInside}
          ${idLabel}
        </g>
      `);
    });

    // Nhánh Con dự kiến tương tác
    if (c.expectedChild) {
      parts.push(renderExpectedChildBranchSvg(c, byId, HALF, cs.expected, state.selectedId === '__EXPECTED__', true));
    }

    // Nút thao tác nhanh nổi trên SVG cho cá thể đang chọn ở chế độ Chỉnh sửa
    if (isCustomEdit && state.selectedUid) {
      const selInd = c.individuals.find(i => i.uid === state.selectedUid);
      const rawNode = state.customTree.nodes.find(n => n.uid === state.selectedUid);
      if (selInd && rawNode) {
        const pills = [
          { action: 'sex', label: selInd.sex === 'M' ? '→ Nữ' : '→ Nam', bg: '#e0f2fe', stroke: '#0284c7', color: '#0369a1' },
          { action: 'aff', label: selInd.affected ? '→ Lành' : '→ Bệnh', bg: '#fee2e2', stroke: '#dc2626', color: '#991b1b' }
        ];
        if (canAddSpouseToNode(rawNode)) {
          pills.push({ action: 'spouse', label: '+Cặp', bg: '#f3e8ff', stroke: '#7e22ce', color: '#6b21a8' });
        }
        if (canDeleteNode(rawNode)) {
          pills.push({ action: 'del', label: '✕', bg: '#f1f5f9', stroke: '#64748b', color: '#334155' });
        }

        const pillW = 46;
        const gap = 4;
        const totalW = pills.length * pillW + (pills.length - 1) * gap;
        const startX = Math.max(48, Math.min(730 - totalW, selInd.x - totalW / 2));
        const pillY = selInd.y - HALF - 29;

        pills.forEach((p, idx) => {
          const px = startX + idx * (pillW + gap);
          parts.push(`
            <g class="svg-action-pill svg-node-act" data-act="${p.action}" data-uid="${rawNode.uid}">
              <rect x="${px}" y="${pillY}" width="${pillW}" height="21" rx="6" fill="${p.bg}" stroke="${p.stroke}" stroke-width="1.3" />
              <text x="${px + pillW / 2}" y="${pillY + 14}" text-anchor="middle" font-size="11" font-weight="700" fill="${p.color}">${p.label}</text>
            </g>
          `);
        });
      }
    }

    svg.innerHTML = parts.join('');

    svg.querySelectorAll('.ped-node').forEach(node => {
      node.addEventListener('click', () => {
        if (node.dataset.id === '__EXPECTED__') {
          state.selectedId = '__EXPECTED__';
          renderPedigreeSVG();
          if (isCustomEdit) renderCustomBuilderPanel();
          else renderInspector();
          renderExpandedQuickBar();
          renderMobileGenoSheet();
          return;
        }
        if (isCustomEdit) {
          const uid = node.dataset.uid;
          if (state.quickFlipOnClick) {
            toggleNodeAffected(uid);
          } else {
            state.selectedUid = uid;
            state.selectedId = node.dataset.id;
            renderPedigreeSVG();
            renderCustomBuilderPanel();
          }
        } else {
          state.selectedId = node.dataset.id;
          renderPedigreeSVG();
          renderInspector();
          renderExpandedQuickBar();
          renderMobileGenoSheet();
        }
      });
    });

    svg.querySelectorAll('.svg-add-child').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        addChildToCustomMarriage(btn.dataset.muid);
      });
    });

    svg.querySelectorAll('.svg-node-act').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const act = btn.dataset.act;
        const uid = btn.dataset.uid;
        if (act === 'sex') toggleNodeSex(uid);
        else if (act === 'aff') toggleNodeAffected(uid);
        else if (act === 'spouse') addSpouseToCustomNode(uid);
        else if (act === 'del') deleteNodeFromCustomTree(uid);
      });
    });

    renderMobileRefDock();
  }

  function renderCustomBuilderPanel() {
    const c = getCase();
    const cs = getCaseState();
    const pill = $('custom-selected-pill');
    const editor = $('custom-node-editor');

    if (state.selectedId === '__EXPECTED__' && c.expectedChild) {
      renderExpectedInspector(editor, pill, c, cs);
      return;
    }

    const selInd = c.individuals.find(i => i.uid === state.selectedUid);
    const rawNode = state.customTree.nodes.find(n => n.uid === state.selectedUid);

    if (!selInd || !rawNode) {
      pill.textContent = 'Chưa chọn';
      editor.innerHTML = '<p class="empty-state">👆 Nhấp vào một hình vuông/tròn trên sơ đồ SVG để chỉnh sửa hoặc bấm nút <strong>+ Con</strong> ngay trên đường hôn nhân.</p>';
    } else {
      pill.textContent = `${selInd.id} (${selInd.sex === 'M' ? 'Nam' : 'Nữ'})`;
      const ownM = state.customTree.marriages.find(m => m.p1Uid === rawNode.uid || m.p2Uid === rawNode.uid);
      const canAddChild = ownM && canAddChildToMarriage(ownM);
      const canSpouse = canAddSpouseToNode(rawNode);
      const canDel = canDeleteNode(rawNode);

      editor.innerHTML = `
        <div class="ind-header">
          <span><strong>${selInd.id}</strong> • ${selInd.sex === 'M' ? 'Nam (□)' : 'Nữ (○)'} • ${selInd.affected ? '🔴 Bị bệnh' : '⚪ Bình thường'}</span>
        </div>
        <div class="feedback-box info" style="margin-top:0">
          <strong>Kiểu gene suy luận:</strong> <code>${selInd.punnettStr || selInd.correct}</code><br/>
          <span style="font-size:0.84rem">${selInd.hint}</span>
        </div>
        <div class="node-action-grid">
          <button type="button" class="small-btn" id="ce-flip-aff">${selInd.affected ? '⚪ Đổi thành Bình thường' : '🔴 Đổi thành Bị bệnh'}</button>
          <button type="button" class="small-btn" id="ce-flip-sex">${selInd.sex === 'M' ? '○ Đổi thành Nữ' : '□ Đổi thành Nam'}</button>
          ${canAddChild ? `<button type="button" class="small-btn primary-outline" id="ce-add-child">+ Thêm con cho cặp này</button>` : ''}
          ${canSpouse ? `<button type="button" class="small-btn primary-outline" id="ce-add-spouse">+ Thêm vợ/chồng (thế hệ sau)</button>` : ''}
          ${canDel ? `<button type="button" class="small-btn danger-outline" id="ce-del-node">✕ Xóa cá thể ${selInd.id}</button>` : ''}
        </div>
      `;

      $('ce-flip-aff').onclick = () => toggleNodeAffected(rawNode.uid);
      $('ce-flip-sex').onclick = () => toggleNodeSex(rawNode.uid);
      if (canAddChild) $('ce-add-child').onclick = () => addChildToCustomMarriage(ownM.uid);
      if (canSpouse) $('ce-add-spouse').onclick = () => addSpouseToCustomNode(rawNode.uid);
      if (canDel) $('ce-del-node').onclick = () => deleteNodeFromCustomTree(rawNode.uid);
    }

    // Hiển thị bảng kết quả phân tích 6 quy luật
    const resultsBox = $('custom-mode-results');
    const modeEval = state.customModeEval || {};
    resultsBox.innerHTML = DATA.inheritanceModes.map(m => {
      const res = modeEval[m.id];
      if (!res) return '';
      if (res.valid) {
        const isActive = state.customActiveMode === m.id;
        return `
          <div class="mode-result-card valid ${isActive ? 'active-mode' : ''}" data-select-mode="${m.id}">
            <strong>✅ ${m.label}</strong> ${isActive ? '<span class="pill sync-pill" style="margin-left:6px">Đang chọn</span>' : '<span style="font-size:0.78rem;color:#0369a1">(Nhấp để chọn)</span>'}
            <div style="font-size:0.82rem;margin-top:2px">Xác định chính xác ${res.exactCount}/${res.totalCount} cá thể.</div>
          </div>
        `;
      }
      return `
        <div class="mode-result-card invalid">
          <strong>❌ ${m.label}</strong>
          <div style="font-size:0.82rem;margin-top:2px">${res.reason}</div>
        </div>
      `;
    }).join('');

    resultsBox.querySelectorAll('[data-select-mode]').forEach(card => {
      card.addEventListener('click', () => {
        state.customActiveMode = card.dataset.selectMode;
        recomputeCustomCase(true);
        loadCase('custom');
      });
    });
  }

  function renderModeOptions() {
    const c = getCase();
    const cs = getCaseState();
    const container = $('mode-options');
    const fb = $('mode-feedback');
    const stepABox = $('step-a-box');
    const stepASummary = $('step-a-summary');
    const stepAFull = $('step-a-full');
    const collapseBtn = $('btn-collapse-step-a');

    const isCollapsed = cs.modeCorrect && !cs.stepAExpanded;
    stepABox.classList.toggle('step-a-collapsed', isCollapsed);
    stepASummary.classList.toggle('hidden', !isCollapsed);
    stepAFull.classList.toggle('hidden', isCollapsed);
    collapseBtn.classList.toggle('hidden', !cs.modeCorrect);

    if (isCollapsed) {
      const matched = DATA.inheritanceModes.find(m => m.id === (cs.modeAnswered || c.mode));
      $('step-a-solved-label').textContent = matched ? matched.label : '';
      return;
    }

    container.innerHTML = '';

    DATA.inheritanceModes.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn';
      btn.textContent = m.short;

      if (cs.modeAnswered === m.id) {
        btn.classList.add(cs.modeCorrect ? 'correct' : 'wrong');
      }

      btn.addEventListener('click', () => {
        cs.modeAnswered = m.id;
        // Nếu là phả hệ tự tạo có nhiều quy luật hợp lệ, chấp nhận mọi quy luật hợp lệ
        if (c.id === 'custom' && c.validModes && c.validModes.includes(m.id)) {
          cs.modeCorrect = true;
          cs.stepAExpanded = false;
          if (state.customActiveMode !== m.id) {
            state.customActiveMode = m.id;
            recomputeCustomCase(false);
          }
        } else {
          cs.modeCorrect = m.id === c.mode;
          cs.stepAExpanded = !cs.modeCorrect;
        }
        recordStudentOutcome('stepA', c, 'mode', cs.modeCorrect, $('step-a-box'));
        renderModeOptions();
        renderPedigreeSVG();
        renderInspector();
        renderPunnettTab();
        renderQuizzes();

        if (!cs.modeCorrect) {
          const reason = (c.id === 'custom' && state.customModeEval && state.customModeEval[m.id])
            ? state.customModeEval[m.id].reason
            : 'Hãy kiểm tra lại bằng cách bấm <em>"Gợi ý dấu hiệu"</em>.';
          fb.className = 'feedback-box error';
          fb.innerHTML = `<strong>❌ Chưa chính xác.</strong> ${reason}`;
          fb.classList.remove('hidden');
        }
      });

      container.appendChild(btn);
    });

    if (cs.modeAnswered) {
      fb.className = `feedback-box ${cs.modeCorrect ? 'success' : 'error'}`;
      fb.innerHTML = cs.modeCorrect
        ? `<strong>✅ Chính xác!</strong> ${c.modeExplanation}`
        : `<strong>❌ Chưa chính xác.</strong> Hãy thử lại hoặc bấm "Gợi ý dấu hiệu".`;
      fb.classList.remove('hidden');
    } else {
      fb.classList.add('hidden');
    }
  }

  function renderExpectedInspector(box, pill, c, cs) {
    const ec = c.expectedChild;
    if (!ec) return;
    const exp = cs.expected;
    pill.textContent = `Con dự kiến (${ec.p1} × ${ec.p2})`;

    const phenoOptions = [
      { id: 'son_normal', label: '□ Nam bình thường' },
      { id: 'daughter_normal', label: '○ Nữ bình thường' },
      { id: 'son_affected', label: '□ Nam bị bệnh' },
      { id: 'daughter_affected', label: '○ Nữ bị bệnh' },
      { id: 'any_normal', label: '◇ Bình thường (chung)' },
      { id: 'any_affected', label: '◇ Bị bệnh (chung)' }
    ];

    const analysis = exp.desiredType
      ? ENGINE.analyzeExpectedChild(c, ec.fatherGeno, ec.motherGeno, exp.desiredType)
      : null;

    let genoOptions = [...c.genotypeOptions, 'Không thể xảy ra'];
    if (analysis && !genoOptions.includes(analysis.expectedGenoLabel)) {
      genoOptions.splice(genoOptions.length - 1, 0, analysis.expectedGenoLabel);
    }

    let html = `
      <div class="ind-header" style="justify-content:space-between">
        <span><strong>◆ Con dự kiến</strong> của cặp <strong>${ec.p1} × ${ec.p2}</strong></span>
        <button type="button" class="link-btn" id="btn-exp-open-tab2">🔬 Mở ở Tab 2</button>
      </div>
      <div class="expected-step-title">1. Chọn kiểu hình mong muốn / dự kiến:</div>
      <div class="expected-pheno-grid">
        ${phenoOptions.map(p => `
          <button type="button" class="choice-btn ${exp.desiredType === p.id ? 'correct' : ''}" data-exp-pheno="${p.id}">${p.label}</button>
        `).join('')}
      </div>
    `;

    if (analysis) {
      html += `
        <div class="expected-step-block">
          <div class="expected-step-title">2. Dự đoán kiểu gene phù hợp của "${analysis.phenoTitle}":</div>
          <div class="geno-grid">
            ${genoOptions.map(opt => {
              let cls = 'geno-btn';
              if (exp.genoChecked && exp.chosenGeno === opt) {
                cls += exp.genoCorrect ? ' correct' : ' wrong';
              }
              return `<button type="button" class="${cls}" data-exp-geno="${opt}">${opt}</button>`;
            }).join('')}
          </div>
          ${exp.genoChecked ? (
            exp.genoCorrect
              ? `<div class="feedback-box success"><strong>✅ Chính xác!</strong> ${analysis.genoExplain}</div>`
              : `<div class="feedback-box error"><strong>❌ Chưa hợp lý.</strong> Hãy đối chiếu kiểu gene của bố mẹ (${ec.fatherGeno} × ${ec.motherGeno}) với kiểu hình "${analysis.phenoTitle}".</div>`
          ) : ''}
        </div>

        <div class="expected-step-block">
          <div class="expected-step-title">3. Tính xác suất xuất hiện "${analysis.phenoTitle}":</div>
          <div class="practice-input-row">
            <input type="text" class="practice-input" id="exp-prob-input" value="${escapeHtml(exp.probInput || '')}" placeholder="VD: 1/4 hoặc 25%" />
            <button type="button" class="small-btn primary-outline" id="btn-exp-prob-check">Kiểm tra</button>
            <button type="button" class="small-btn" id="btn-exp-prob-hint">💡 Gợi ý</button>
          </div>
          ${exp.probChecked ? (
            !exp.probValidFormat
              ? `<div class="feedback-box error">⚠️ Vui lòng nhập phân số (<code>1/4</code>), số thập phân (<code>0.25</code>) hoặc phần trăm (<code>25%</code>).</div>`
              : (exp.probCorrect
                  ? `<div class="feedback-box success"><strong>✅ Chính xác (${analysis.targetFracText})!</strong> ${analysis.probExplain}</div>`
                  : `<div class="feedback-box error"><strong>❌ Chưa chính xác.</strong> ${analysis.probHint}</div>`)
          ) : (exp.probShowHint ? `<div class="feedback-box info">💡 ${analysis.probHint}</div>` : '')}
        </div>
      `;

      if (state.teacherMode && state.revealAll) {
        html += `<div class="feedback-box info"><strong>👩‍🏫 Đáp án GV:</strong> Kiểu gene: <code>${analysis.expectedGenoLabel}</code> • Xác suất: <strong>${analysis.targetFracText}</strong></div>`;
      }
    }

    box.innerHTML = html;

    const openTab2Btn = box.querySelector('#btn-exp-open-tab2');
    if (openTab2Btn) {
      openTab2Btn.onclick = () => {
        const tab2Btn = document.querySelector('.subtab[data-tab="punnett"]');
        if (tab2Btn) tab2Btn.click();
        const fSel = $('father-geno');
        const mSel = $('mother-geno');
        if (fSel && mSel) {
          if ([...fSel.options].some(o => o.value === ec.fatherGeno)) fSel.value = ec.fatherGeno;
          if ([...mSel.options].some(o => o.value === ec.motherGeno)) mSel.value = ec.motherGeno;
          mSel.dispatchEvent(new Event('change'));
        }
      };
    }

    box.querySelectorAll('[data-exp-pheno]').forEach(btn => {
      btn.addEventListener('click', () => {
        exp.desiredType = btn.dataset.expPheno;
        exp.chosenGeno = null;
        exp.genoChecked = false;
        exp.genoCorrect = false;
        exp.probInput = '';
        exp.probChecked = false;
        exp.probValidFormat = true;
        exp.probCorrect = false;
        exp.probShowHint = false;
        renderPedigreeSVG();
        renderExpectedInspector(box, pill, c, cs);
        renderExpandedQuickBar();
      });
    });

    box.querySelectorAll('[data-exp-geno]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!analysis) return;
        exp.chosenGeno = btn.dataset.expGeno;
        exp.genoChecked = true;
        exp.genoCorrect = exp.chosenGeno === analysis.expectedGenoLabel;
        recordStudentOutcome('expected', c, `geno_${exp.desiredType}`, exp.genoCorrect, box);
        renderPedigreeSVG();
        renderExpectedInspector(box, pill, c, cs);
      });
    });

    const probInput = box.querySelector('#exp-prob-input');
    const probCheckBtn = box.querySelector('#btn-exp-prob-check');
    const probHintBtn = box.querySelector('#btn-exp-prob-hint');
    if (probInput && probCheckBtn && analysis) {
      const submitExpProb = () => {
        const val = probInput.value;
        const chk = ENGINE.checkProbabilityAnswer(val, analysis.targetFrac);
        exp.probInput = val;
        exp.probChecked = true;
        exp.probValidFormat = chk.validFormat;
        exp.probCorrect = chk.isCorrect;
        if (chk.validFormat) recordStudentOutcome('expected', c, `prob_${exp.desiredType}`, chk.isCorrect, box);
        renderPedigreeSVG();
        renderExpectedInspector(box, pill, c, cs);
      };
      probInput.addEventListener('input', () => { exp.probInput = probInput.value; });
      probInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitExpProb();
        }
      });
      probCheckBtn.addEventListener('click', submitExpProb);
      if (probHintBtn) {
        probHintBtn.addEventListener('click', () => {
          exp.probShowHint = true;
          exp.probChecked = false;
          renderExpectedInspector(box, pill, c, cs);
        });
      }
    }
  }

  function renderInspector() {
    const c = getCase();
    const cs = getCaseState();
    const pill = $('selected-id-pill');
    const box = $('individual-inspector');

    if (state.selectedId === '__EXPECTED__' && c.expectedChild) {
      renderExpectedInspector(box, pill, c, cs);
      return;
    }

    if (!state.selectedId) {
      pill.textContent = 'Chưa chọn cá thể';
      box.innerHTML = '<p class="empty-state">👆 Nhấp vào một hình vuông (nam), hình tròn (nữ) hoặc ô <strong>◆ Con dự kiến</strong> trên phả hệ để suy luận.</p>';
      return;
    }

    const ind = c.individuals.find(x => x.id === state.selectedId);
    if (!ind) return;

    const sexLabel = ind.sex === 'M' ? 'Nam (□)' : 'Nữ (○)';
    const phenoLabel = ind.affected ? '🔴 Bị bệnh' : '⚪ Bình thường';
    pill.textContent = `Cá thể ${ind.id}`;

    const pred = cs.genotypes[ind.id];

    let html = `
      <div class="ind-header">
        <span><strong>${ind.id}</strong> • ${sexLabel} • ${phenoLabel}</span>
      </div>
      <p class="helper-text">Chọn kiểu gene phù hợp nhất cho <strong>${ind.id}</strong>:</p>
      <div class="geno-grid">
        ${c.genotypeOptions.map(opt => {
          let cls = 'geno-btn';
          if (pred && pred.chosen === opt) {
            cls += pred.correct ? ' correct' : ' wrong';
          }
          return `<button type="button" class="${cls}" data-geno="${opt}">${opt}</button>`;
        }).join('')}
      </div>
    `;

    if (pred) {
      if (pred.correct) {
        html += `<div class="feedback-box success"><strong>✅ Chính xác!</strong> ${ind.hint}</div>`;
      } else {
        html += `<div class="feedback-box error"><strong>❌ Chưa hợp lý.</strong> Gợi ý: ${ind.hint}</div>`;
      }
    } else if (state.teacherMode || state.revealAll) {
      html += `<div class="feedback-box info"><strong>👩‍🏫 Đáp án tham khảo:</strong> <code>${ind.correct}</code> — ${ind.hint}</div>`;
    }

    box.innerHTML = html;
    box.querySelectorAll('.geno-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const chosen = btn.dataset.geno;
        const isOk = chosen === ind.correct;
        cs.genotypes[ind.id] = {
          chosen,
          correct: isOk
        };
        recordStudentOutcome('stepB', c, ind.id, isOk, box);
        updateProgress();
        renderPedigreeSVG();
        renderInspector();
      });
    });
  }

  function renderPunnettTab() {
    const c = getCase();
    const opts = ENGINE.getParentOptions(c);
    const presetSel = $('preset-couple-select');
    const fSel = $('father-geno');
    const mSel = $('mother-geno');

    $('punnett-sync-badge').classList.toggle('hidden', c.id !== 'custom');

    presetSel.innerHTML = c.couplePresets.map((p, idx) => `<option value="${idx}">${p.label}</option>`).join('');

    // Đảm bảo bất kỳ chuỗi phân bố tùy biến nào từ preset (VD: 1/3 AA : 2/3 Aa) đều có mặt trong select
    const fSet = new Set(opts.father);
    const mSet = new Set(opts.mother);
    c.couplePresets.forEach(p => {
      fSet.add(p.father);
      mSet.add(p.mother);
    });

    fSel.innerHTML = [...fSet].map(g => `<option value="${g}">${g}</option>`).join('');
    mSel.innerHTML = [...mSet].map(g => `<option value="${g}">${g}</option>`).join('');

    function getPairKey() {
      return `${c.id}::${fSel.value}::${mSel.value}`;
    }

    function getPairState() {
      const k = getPairKey();
      if (!state.tab2Answers[k]) {
        state.tab2Answers[k] = {
          items: {}, // field -> { input, checked, validFormat, isCorrect, showHint }
        };
      }
      return state.tab2Answers[k];
    }

    function buildPunnettTableHtml(res) {
      if (res.punnettGrid) {
        const g = res.punnettGrid;
        let tbl = `<table class="punnett-table"><thead><tr><th>Mẹ \\ Bố</th>${g.fatherGametes.map(fg => `<th>${fg}</th>`).join('')}</tr></thead><tbody>`;
        g.motherGametes.forEach((mg, rIdx) => {
          tbl += `<tr><th>${mg}</th>`;
          g.cells[rIdx].forEach(cell => {
            tbl += `<td class="${cell.affected ? 'punnett-cell-affected' : 'punnett-cell-normal'}">${cell.geno}</td>`;
          });
          tbl += `</tr>`;
        });
        tbl += `</tbody></table>`;
        return tbl;
      }
      return `<div class="feedback-box info" style="margin-bottom:10px"><strong>📊 Giao tử hai bên:</strong> Bố (${fSel.value}) → <code>${res.fGamText}</code> • Mẹ (${mSel.value}) → <code>${res.mGamText}</code></div>`;
    }

    function applyPreset() {
      const p = c.couplePresets[Number(presetSel.value) || 0];
      if (p) {
        fSel.value = p.father;
        mSel.value = p.mother;
      }
      drawPunnett();
    }

    function drawPunnett() {
      if (!fSel.value || !mSel.value) {
        $('punnett-result').innerHTML = '<div class="feedback-box info">Chưa có phép lai phù hợp với quy luật này.</div>';
        return;
      }
      const res = ENGINE.calculateCross(c, fSel.value, mSel.value);
      const container = $('punnett-result');
      const ps = getPairState();

      const tasks = [
        { key: 'affected', label: '1. Xác suất sinh con BỊ BỆNH', frac: res.affectedFrac, text: res.affectedText },
        { key: 'normal', label: '2. Xác suất sinh con BÌNH THƯỜNG', frac: res.normalFrac, text: res.normalText },
        { key: 'affectedSon', label: '3. Xác suất sinh con TRAI BỊ BỆNH', frac: res.affectedSonFrac, text: res.affectedSonText },
        { key: 'normalDaughter', label: '4. Xác suất sinh con GÁI BÌNH THƯỜNG', frac: res.normalDaughterFrac, text: res.normalDaughterText }
      ];

      const solvedCount = tasks.filter(t => ps.items[t.key] && ps.items[t.key].isCorrect).length;
      const isExam = Boolean(ANALYTICS.getAdminConfig().examMode);
      const isAnswerView = !isExam && state.tab2ViewMode === 'answer';

      let html = `
        <div class="punnett-mode-bar">
          <span class="pill ${solvedCount === 4 ? 'sync-pill' : ''}">Đã tính đúng: <strong>${solvedCount}/4</strong></span>
          <div class="punnett-mode-actions">
            <button type="button" id="btn-t2-practice" class="small-btn ${!isAnswerView ? 'primary-outline' : ''}">🎯 Thực hành</button>
            ${isExam ? '<span class="pill" style="background:#fef3c7;color:#92400e">📝 Chế độ Kiểm tra</span>' : `<button type="button" id="btn-t2-answer" class="small-btn ${isAnswerView ? 'primary-outline' : ''}">📊 Đáp án & Giải thích</button>`}
            <button type="button" id="btn-t2-reset" class="small-btn" title="Xóa câu trả lời của phép lai này">↺ Làm lại</button>
          </div>
        </div>
      `;

      if (!isAnswerView) {
        html += `
          ${isExam ? '' : `<div class="scaffold-toggle-row"><button type="button" id="btn-t2-scaffold" class="link-btn">${state.tab2ShowScaffold ? 'Ẩn bảng Punnett / Giao tử tham khảo ▲' : '🧩 Xem bảng Punnett / Giao tử gợi ý ▾'}</button></div>`}
          ${!isExam && state.tab2ShowScaffold ? buildPunnettTableHtml(res) : ''}
          <div class="practice-list">
            ${tasks.map(t => {
              const st = ps.items[t.key] || { input: '', checked: false, validFormat: true, isCorrect: false, showHint: false };
              let feedbackHtml = '';
              if (st.checked) {
                if (!st.validFormat) {
                  feedbackHtml = `<div class="feedback-box error">⚠️ Vui lòng nhập dạng phân số (VD: <code>1/4</code>, <code>2/9</code>), số thập phân (<code>0.25</code>) hoặc phần trăm (<code>25%</code>).</div>`;
                } else if (st.isCorrect) {
                  feedbackHtml = `<div class="feedback-box success"><strong>✅ Chính xác (${t.text})!</strong> ${res.explanations[t.key]}</div>`;
                } else {
                  feedbackHtml = `<div class="feedback-box error"><strong>❌ Chưa chính xác.</strong> ${res.hints[t.key]}</div>`;
                }
              } else if (st.showHint) {
                feedbackHtml = `<div class="feedback-box info">💡 ${res.hints[t.key]}</div>`;
              }

              return `
                <div class="practice-card ${st.isCorrect ? 'solved' : ''}">
                  <div class="practice-q-header">
                    <strong>${t.label}</strong>
                    ${st.isCorrect ? `<span class="pill sync-pill">${t.text}</span>` : ''}
                  </div>
                  <div class="practice-input-row">
                    <input type="text" class="practice-input" data-t2-input="${t.key}" value="${escapeHtml(st.input || '')}" placeholder="VD: 1/4 hoặc 25%" />
                    <button type="button" class="small-btn primary-outline" data-t2-check="${t.key}">Kiểm tra</button>
                    <button type="button" class="small-btn" data-t2-hint="${t.key}">💡 Gợi ý</button>
                  </div>
                  ${feedbackHtml}
                </div>
              `;
            }).join('')}
          </div>
        `;

        if (solvedCount === 4) {
          html += `
            <div class="section-box" style="margin-top:12px;background:#ffffff">
              <strong>🎉 Tuyệt vời! Tỉ lệ kiểu gene đời con của phép lai này:</strong>
              <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px">
                ${res.genoSummary.map(item => `<span class="pill" style="background:${item.affected ? '#fee2e2' : '#dcfce7'};color:${item.affected ? '#991b1b' : '#14532d'}">${item.geno}: ${item.text}</span>`).join('')}
              </div>
            </div>
          `;
        }
      } else {
        // Chế độ Đáp án & Bảng Punnett đầy đủ (dành cho giáo viên chiếu hoặc học sinh đối chiếu)
        html += buildPunnettTableHtml(res);
        html += `
          <div class="prob-cards">
            <div class="prob-card">
              <div class="prob-label">Xác suất con BỊ BỆNH</div>
              <div class="prob-val" style="color:#dc2626">${res.affectedText}</div>
            </div>
            <div class="prob-card">
              <div class="prob-label">Xác suất con BÌNH THƯỜNG</div>
              <div class="prob-val" style="color:#15803d">${res.normalText}</div>
            </div>
            <div class="prob-card">
              <div class="prob-label">Con TRAI bị bệnh</div>
              <div class="prob-val">${res.affectedSonText}</div>
            </div>
            <div class="prob-card">
              <div class="prob-label">Con GÁI bình thường</div>
              <div class="prob-val">${res.normalDaughterText}</div>
            </div>
          </div>
          <div class="section-box" style="margin-top:10px;background:#ffffff">
            <strong>📖 Giải thích từng bước:</strong>
            <ul class="walkthrough-list" style="margin-top:6px">
              <li><strong>Con bị bệnh:</strong> ${res.explanations.affected}</li>
              <li><strong>Con bình thường:</strong> ${res.explanations.normal}</li>
              <li><strong>Con trai bị bệnh:</strong> ${res.explanations.affectedSon}</li>
              <li><strong>Con gái bình thường:</strong> ${res.explanations.normalDaughter}</li>
            </ul>
            <strong style="display:block;margin-top:8px">Tỉ lệ kiểu gene đời con:</strong>
            <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px">
              ${res.genoSummary.map(item => `<span class="pill" style="background:${item.affected ? '#fee2e2' : '#dcfce7'};color:${item.affected ? '#991b1b' : '#14532d'}">${item.geno}: ${item.text}</span>`).join('')}
            </div>
          </div>
        `;
      }

      container.innerHTML = html;

      // Bind Tab 2 controls
      $('btn-t2-practice').onclick = () => { state.tab2ViewMode = 'practice'; drawPunnett(); };
      const ansBtn = $('btn-t2-answer');
      if (ansBtn) ansBtn.onclick = () => { state.tab2ViewMode = 'answer'; drawPunnett(); };
      $('btn-t2-reset').onclick = () => { delete state.tab2Answers[getPairKey()]; drawPunnett(); };

      const scafBtn = $('btn-t2-scaffold');
      if (scafBtn) {
        scafBtn.onclick = () => { state.tab2ShowScaffold = !state.tab2ShowScaffold; drawPunnett(); };
      }

      function submitField(key) {
        const inp = container.querySelector(`[data-t2-input="${key}"]`);
        const val = inp ? inp.value : '';
        const target = tasks.find(t => t.key === key).frac;
        const chk = ENGINE.checkProbabilityAnswer(val, target);
        ps.items[key] = {
          ...(ps.items[key] || {}),
          input: val,
          checked: true,
          validFormat: chk.validFormat,
          isCorrect: chk.isCorrect
        };
        if (chk.validFormat) recordStudentOutcome('tab2', c, `${getPairKey()}:${key}`, chk.isCorrect, container);
        drawPunnett();
      }

      container.querySelectorAll('[data-t2-input]').forEach(inp => {
        inp.addEventListener('input', () => {
          const k = inp.dataset.t2Input;
          ps.items[k] = { ...(ps.items[k] || {}), input: inp.value };
        });
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            submitField(inp.dataset.t2Input);
          }
        });
      });

      container.querySelectorAll('[data-t2-check]').forEach(btn => {
        btn.onclick = () => submitField(btn.dataset.t2Check);
      });

      container.querySelectorAll('[data-t2-hint]').forEach(btn => {
        btn.onclick = () => {
          const k = btn.dataset.t2Hint;
          ps.items[k] = { ...(ps.items[k] || {}), showHint: true, checked: false };
          drawPunnett();
        };
      });
    }

    presetSel.onchange = applyPreset;
    fSel.onchange = drawPunnett;
    mSel.onchange = drawPunnett;
    applyPreset();
  }

  function renderQuizzes() {
    const c = getCase();
    const cs = getCaseState();
    const container = $('quiz-container');
    $('quiz-score-pill').textContent = `Điểm: ${cs.score}`;
    $('quiz-subtitle').textContent = c.id === 'custom'
      ? '⚡ Bộ câu hỏi được tạo tự động & đồng bộ theo thời gian thực từ sơ đồ phả hệ SVG của thầy/cô.'
      : 'Thiết kế theo định hướng đánh giá năng lực (SGK Kết nối tri thức & cấu trúc đề TN THPT mới).';

    if (!c.quizzes || c.quizzes.length === 0) {
      container.innerHTML = '<div class="feedback-box info">Hãy tạo phả hệ hợp lệ ở Tab 1 để hệ thống tự sinh câu hỏi luyện tập đồng bộ.</div>';
      return;
    }

    container.innerHTML = c.quizzes.map((q, qIdx) => {
      if (q.type === 'mcq') {
        const key = `q_${qIdx}`;
        const ans = cs.quizAnswers[key];
        return `
          <div class="quiz-item">
            <p class="quiz-q">Câu ${qIdx + 1} (Trắc nghiệm): ${q.question}</p>
            <div class="quiz-options">
              ${q.options.map((opt, oIdx) => {
                let cls = 'choice-btn';
                if (ans && ans.chosen === oIdx) {
                  cls += ans.correct ? ' correct' : ' wrong';
                }
                return `<button type="button" class="${cls}" data-q="${qIdx}" data-o="${oIdx}">${String.fromCharCode(65 + oIdx)}. ${opt}</button>`;
              }).join('')}
            </div>
            ${ans ? `<div class="feedback-box ${ans.correct ? 'success' : 'error'}">${ans.correct ? '✅ Chính xác!' : '❌ Chưa đúng.'} ${q.explanation}</div>` : ''}
          </div>
        `;
      }

      return `
        <div class="quiz-item">
          <p class="quiz-q">Câu ${qIdx + 1} (Đúng / Sai — chuẩn TN THPT 2025): ${q.question}</p>
          ${q.statements.map((st, sIdx) => {
            const key = `tf_${qIdx}_${sIdx}`;
            const ans = cs.quizAnswers[key];
            return `
              <div class="tf-row">
                <div>${st.text}</div>
                <div class="tf-actions">
                  <button type="button" class="tf-btn ${ans && ans.chosen === true ? (ans.correct ? 'correct' : 'wrong') : ''}" data-tfq="${qIdx}" data-tfs="${sIdx}" data-val="true">Đúng</button>
                  <button type="button" class="tf-btn ${ans && ans.chosen === false ? (ans.correct ? 'correct' : 'wrong') : ''}" data-tfq="${qIdx}" data-tfs="${sIdx}" data-val="false">Sai</button>
                </div>
                ${ans ? `<div class="feedback-box ${ans.correct ? 'success' : 'error'}">${st.explain}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qIdx = Number(btn.dataset.q);
        const oIdx = Number(btn.dataset.o);
        const q = c.quizzes[qIdx];
        const key = `q_${qIdx}`;
        const prev = cs.quizAnswers[key];
        const isCorrect = oIdx === q.answer;
        if (!prev && isCorrect) cs.score += 1;
        recordStudentOutcome('tab3', c, key, isCorrect, btn);
        cs.quizAnswers[key] = { chosen: oIdx, correct: isCorrect };
        renderQuizzes();
      });
    });

    container.querySelectorAll('[data-tfq]').forEach(btn => {
      btn.addEventListener('click', () => {
        const qIdx = Number(btn.dataset.tfq);
        const sIdx = Number(btn.dataset.tfs);
        const val = btn.dataset.val === 'true';
        const st = c.quizzes[qIdx].statements[sIdx];
        const key = `tf_${qIdx}_${sIdx}`;
        const prev = cs.quizAnswers[key];
        const isCorrect = val === st.answer;
        if (!prev && isCorrect) cs.score += 1;
        recordStudentOutcome('tab3', c, key, isCorrect, btn);
        cs.quizAnswers[key] = { chosen: val, correct: isCorrect };
        renderQuizzes();
      });
    });
  }

  function renderMedicalInfo() {
    const c = getCase();
    const info = c.medicalInfo;
    $('disease-info-container').innerHTML = `
      <div class="info-block">
        <h4>🧬 Cơ chế & Đặc điểm di truyền</h4>
        <p>${info.mechanism}</p>
      </div>
      <div class="info-block">
        <h4>🏥 Thực tiễn & Sư phạm</h4>
        <p>${info.vietnamContext}</p>
      </div>
      <div class="info-block">
        <h4>🩺 Tư vấn di truyền & Gợi ý giảng dạy</h4>
        <p>${info.counseling}</p>
      </div>
    `;
  }

  function rerollExportVariantOrders() {
    state.exportVariantOrders = {};
    DATA.cases.forEach(base => {
      const len = base.variants ? base.variants.length : 1;
      const arr = Array.from({ length: len }, (_, i) => i).sort(() => Math.random() - 0.5);
      state.exportVariantOrders[base.id] = arr;
    });
  }

  function renderExportDiseaseList() {
    const box = $('exp-disease-list');
    const items = DATA.cases.map(c => ({ id: c.id, label: c.shortName, count: c.variants ? c.variants.length : 1 }));
    if (state.customTree) {
      items.push({ id: 'custom', label: '🛠️ Phả hệ tự tạo', count: 1 });
    }
    box.innerHTML = items.map(item => `
      <label class="exp-disease-item">
        <input type="checkbox" data-exp-disease="${item.id}" ${state.exportSelectedIds.includes(item.id) ? 'checked' : ''} />
        <span>${item.label}</span>
      </label>
    `).join('');

    box.querySelectorAll('[data-exp-disease]').forEach(chk => {
      chk.addEventListener('change', () => {
        const id = chk.dataset.expDisease;
        if (chk.checked) {
          if (!state.exportSelectedIds.includes(id)) state.exportSelectedIds.push(id);
        } else {
          state.exportSelectedIds = state.exportSelectedIds.filter(x => x !== id);
        }
        refreshExportPreview();
      });
    });
  }

  function openExportModal() {
    if (!state.exportSelectedIds || state.exportSelectedIds.length === 0) {
      state.exportSelectedIds = [state.caseId];
    }
    if (Object.keys(state.exportVariantOrders).length === 0) {
      rerollExportVariantOrders();
    }
    $('exp-variants-count').value = String(state.exportVariantsCount || 1);
    renderExportDiseaseList();
    $('export-modal').classList.remove('hidden');
    refreshExportPreview();
  }

  function buildCleanWorksheetSvg(c, includeAnswers, highlightId) {
    const HALF = 24;
    const parts = [];
    const gens = [...new Set(c.individuals.map(i => i.gen))].sort((a, b) => a - b);
    const romans = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

    gens.forEach(g => {
      const sample = c.individuals.find(i => i.gen === g);
      parts.push(`<text x="26" y="${sample.y + 6}" font-size="18" font-weight="700" fill="#0f172a">${romans[g] || g}</text>`);
    });

    const byId = Object.fromEntries(c.individuals.map(i => [i.id, i]));
    c.marriages.forEach(m => {
      const p1 = byId[m.p1];
      const p2 = byId[m.p2];
      if (!p1 || !p2) return;
      const left = p1.x < p2.x ? p1 : p2;
      const right = p1.x < p2.x ? p2 : p1;
      const midX = (left.x + right.x) / 2;

      parts.push(`<line x1="${left.x + HALF}" y1="${left.y}" x2="${right.x - HALF}" y2="${right.y}" stroke="#0f172a" stroke-width="2" />`);
      if (m.children && m.children.length > 0) {
        parts.push(`<line x1="${midX}" y1="${left.y}" x2="${midX}" y2="${m.sibY}" stroke="#0f172a" stroke-width="2" />`);
        const childNodes = m.children.map(cid => byId[cid]).filter(Boolean);
        const minX = Math.min(...childNodes.map(ch => ch.x));
        const maxX = Math.max(...childNodes.map(ch => ch.x));
        if (childNodes.length > 1) {
          parts.push(`<line x1="${minX}" y1="${m.sibY}" x2="${maxX}" y2="${m.sibY}" stroke="#0f172a" stroke-width="2" />`);
        } else if (minX !== midX) {
          parts.push(`<line x1="${midX}" y1="${m.sibY}" x2="${minX}" y2="${m.sibY}" stroke="#0f172a" stroke-width="2" />`);
        }
        childNodes.forEach(ch => {
          parts.push(`<line x1="${ch.x}" y1="${m.sibY}" x2="${ch.x}" y2="${ch.y - HALF}" stroke="#0f172a" stroke-width="2" />`);
        });
      }
    });

    c.individuals.forEach(ind => {
      const fill = ind.affected ? '#dc2626' : '#ffffff';
      const stroke = ind.affected ? '#991b1b' : '#0f172a';
      const isHi = highlightId && highlightId === ind.id;
      if (isHi) {
        if (ind.sex === 'M') {
          parts.push(`<rect x="${ind.x - HALF - 6}" y="${ind.y - HALF - 6}" width="${HALF * 2 + 12}" height="${HALF * 2 + 12}" rx="6" fill="none" stroke="#f59e0b" stroke-width="4" />`);
        } else {
          parts.push(`<circle cx="${ind.x}" cy="${ind.y}" r="${HALF + 6}" fill="none" stroke="#f59e0b" stroke-width="4" />`);
        }
      }
      if (ind.sex === 'M') {
        parts.push(`<rect x="${ind.x - HALF}" y="${ind.y - HALF}" width="${HALF * 2}" height="${HALF * 2}" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="2" />`);
      } else {
        parts.push(`<circle cx="${ind.x}" cy="${ind.y}" r="${HALF}" fill="${fill}" stroke="${stroke}" stroke-width="2" />`);
      }
      const hasAns = includeAnswers && ind.correct && ind.correct !== '?';
      if (includeAnswers && ind.carrier && !ind.affected) {
        if (hasAns) {
          const cx = ind.sex === 'M' ? ind.x + HALF - 8 : ind.x + 12;
          const cy = ind.sex === 'M' ? ind.y - HALF + 8 : ind.y - 12;
          parts.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="#d97706" />`);
        } else {
          parts.push(`<circle cx="${ind.x}" cy="${ind.y}" r="5" fill="#d97706" />`);
        }
      }
      if (hasAns) {
        parts.push(renderInsideGenotypeSvg(ind, ind.correct, HALF));
      }
      parts.push(`<text x="${ind.x}" y="${ind.y + HALF + 16}" text-anchor="middle" font-size="13" font-weight="700" fill="${isHi ? '#b45309' : '#0f172a'}">${ind.id}</text>`);
    });

    if (c.expectedChild) {
      parts.push(renderExpectedChildBranchSvg(c, byId, HALF, null, highlightId === '__EXPECTED__', false));
    }

    return `<svg viewBox="0 0 760 390" xmlns="http://www.w3.org/2000/svg">${parts.join('')}</svg>`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildSingleExerciseHtml(c, exerciseNumber, totalExercises, isTeacherKey, incGeno, incQuiz, incInfo) {
    const svgMarkup = buildCleanWorksheetSvg(c, isTeacherKey);
    const modeObj = DATA.inheritanceModes.find(m => m.id === c.mode);
    const headingTag = totalExercises > 1
      ? `<div style="font-size:1.02rem;font-weight:800;color:#0369a1;margin-bottom:4px">BÀI ${exerciseNumber}: ${escapeHtml(c.name)} ${c.variantLabel ? `(${escapeHtml(c.variantLabel)})` : ''}</div>`
      : '';

    let html = `
      <div class="ws-exercise-block">
        ${headingTag}
        <div class="ws-section" style="margin-top:4px">
          <p style="margin:0 0 6px"><strong>Đề bài:</strong> ${escapeHtml(c.context)}</p>
          <div class="ws-svg-box">
            ${svgMarkup}
            <div style="font-size:12px;color:#334155;margin-top:4px;text-align:center">
              Quy ước: □ Nam bình thường • ○ Nữ bình thường • Tô màu đỏ: Bị bệnh / mang tính trạng nghiên cứu • ◇ Con dự kiến
            </div>
          </div>
        </div>
    `;

    if (incGeno) {
      html += `
        <div class="ws-section">
          <h3>Phần 1: Xác định quy luật di truyền và kiểu gene từng cá thể</h3>
          ${isTeacherKey
            ? `<div class="ws-ans-box"><strong>Quy luật di truyền:</strong> ${escapeHtml(modeObj ? modeObj.label : c.mode)}<br/>${escapeHtml(c.modeExplanation)}</div>`
            : `<p style="margin:4px 0 8px"><em>1.1. Bệnh trên di truyền theo quy luật nào? Giải thích ngắn gọn:</em><br/>........................................................................................................................................<br/>........................................................................................................................................</p>`
          }
          <table class="ws-geno-table">
            <thead>
              <tr>
                <th>Cá thể</th>
                <th>Giới tính & Kiểu hình</th>
                <th>${isTeacherKey ? 'Kiểu gene (Đáp án)' : 'Dự đoán kiểu gene'}</th>
                <th>${isTeacherKey ? 'Giải thích suy luận' : 'Ghi chú suy luận'}</th>
              </tr>
            </thead>
            <tbody>
              ${c.individuals.map(ind => `
                <tr>
                  <td><strong>${ind.id}</strong></td>
                  <td>${ind.sex === 'M' ? 'Nam' : 'Nữ'} — ${ind.affected ? 'Bị bệnh' : 'Bình thường'}</td>
                  <td>${isTeacherKey ? `<strong>${escapeHtml(ind.correct)}</strong>` : '....................'}</td>
                  <td>${isTeacherKey ? escapeHtml(ind.hint) : ''}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${isTeacherKey && c.walkthrough ? `
            <div class="ws-ans-box">
              <strong>Các bước suy luận mẫu:</strong>
              <ol style="margin:4px 0 0;padding-left:18px">${c.walkthrough.map(w => `<li>${w}</li>`).join('')}</ol>
            </div>
          ` : ''}
        </div>
      `;
    }

    if (incQuiz && c.quizzes && c.quizzes.length > 0) {
      html += `<div class="ws-section"><h3>Phần 2: Câu hỏi luyện tập & Đánh giá Đúng/Sai</h3>`;
      c.quizzes.forEach((q, idx) => {
        if (q.type === 'mcq') {
          html += `
            <div class="ws-quiz-block">
              <p style="margin:0 0 4px"><strong>Câu ${idx + 1}:</strong> ${escapeHtml(q.question)}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 12px;padding-left:12px">
                ${q.options.map((o, oi) => `<div>☐ ${String.fromCharCode(65 + oi)}. ${escapeHtml(o)}</div>`).join('')}
              </div>
              ${isTeacherKey ? `<div class="ws-ans-box"><strong>Đáp án: ${String.fromCharCode(65 + q.answer)}.</strong> ${escapeHtml(q.explanation)}</div>` : ''}
            </div>
          `;
        } else {
          html += `
            <div class="ws-quiz-block">
              <p style="margin:0 0 4px"><strong>Câu ${idx + 1}:</strong> ${escapeHtml(q.question)}</p>
              <table class="ws-geno-table">
                <thead><tr><th>Mệnh đề</th><th style="width:90px;text-align:center">${isTeacherKey ? 'Đáp án' : 'Đúng / Sai'}</th></tr></thead>
                <tbody>
                  ${q.statements.map(st => `
                    <tr>
                      <td>${escapeHtml(st.text)}${isTeacherKey ? `<div style="font-size:12px;color:#14532d;margin-top:2px"><em>→ ${escapeHtml(st.explain)}</em></div>` : ''}</td>
                      <td style="text-align:center">${isTeacherKey ? `<strong>${st.answer ? 'Đúng' : 'Sai'}</strong>` : '☐ Đ  ☐ S'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
        }
      });
      html += `</div>`;
    }

    if (incInfo && c.medicalInfo) {
      html += `
        <div class="ws-section">
          <h3>Phần 3: Hồ sơ y học & Tư vấn di truyền thực tế</h3>
          <p style="margin:3px 0"><strong>• Cơ chế:</strong> ${escapeHtml(c.medicalInfo.mechanism)}</p>
          <p style="margin:3px 0"><strong>• Thực tiễn:</strong> ${escapeHtml(c.medicalInfo.vietnamContext)}</p>
          <p style="margin:3px 0"><strong>• Tư vấn di truyền:</strong> ${escapeHtml(c.medicalInfo.counseling)}</p>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  function buildWorksheetCasesList() {
    const countPerDisease = Math.max(1, Math.min(4, Number(state.exportVariantsCount) || 1));
    const list = [];
    state.exportSelectedIds.forEach(id => {
      if (id === 'custom') {
        if (!state.customSolvedCase) recomputeCustomCase(false);
        if (state.customSolvedCase) list.push(state.customSolvedCase);
        return;
      }
      const base = DATA.cases.find(x => x.id === id);
      if (!base) return;
      const order = state.exportVariantOrders[id] || [0, 1, 2, 3];
      const maxTake = Math.min(countPerDisease, base.variants ? base.variants.length : 1);
      for (let k = 0; k < maxTake; k++) {
        list.push(getMergedCase(base, order[k]));
      }
    });
    return list;
  }

  function buildWorksheetInnerHtml() {
    const casesList = buildWorksheetCasesList();
    const title = $('exp-title').value.trim() || 'PHIẾU HỌC TẬP SINH HỌC 12 — BÀI TẬP PHẢ HỆ';
    const roleEl = document.querySelector('input[name="exp-role"]:checked');
    const isTeacherKey = roleEl ? roleEl.value === 'teacher' : false;
    const incGeno = $('exp-inc-geno').checked;
    const incQuiz = $('exp-inc-quiz').checked;
    const incInfo = $('exp-inc-info').checked;

    const diseaseCount = state.exportSelectedIds.length;
    $('exp-summary-pill').textContent = `${diseaseCount} bệnh • Tổng ${casesList.length} sơ đồ bài tập`;

    if (casesList.length === 0) {
      return '<div class="feedback-box error">⚠️ Vui lòng chọn ít nhất 1 bệnh ở danh sách trên để xuất phiếu bài tập.</div>';
    }

    const topicText = casesList.length === 1
      ? escapeHtml(casesList[0].name)
      : `${diseaseCount} chủ đề (${casesList.length} sơ đồ phả hệ)`;

    const admCfg = ANALYTICS.getAdminConfig();
    const authorLine = [admCfg.teacherName, admCfg.schoolName].filter(Boolean).map(escapeHtml).join(' — ');

    let html = `
      <div class="ws-header">
        <div class="ws-title">${escapeHtml(title)} ${isTeacherKey ? '(BẢN ĐÁP ÁN GIÁO VIÊN)' : ''}</div>
        ${authorLine ? `<div style="text-align:center;font-size:12.5px;color:#475569;margin-bottom:6px">${authorLine}</div>` : ''}
        <div class="ws-meta">
          <span><strong>Chủ đề:</strong> ${topicText}</span>
          ${isTeacherKey ? '<span><strong>Phân loại:</strong> Tài liệu hướng dẫn chấm</span>' : '<span><strong>Họ và tên:</strong> ........................................ <strong>Lớp:</strong> ........</span>'}
        </div>
      </div>
    `;

    casesList.forEach((caseItem, idx) => {
      html += buildSingleExerciseHtml(caseItem, idx + 1, casesList.length, isTeacherKey, incGeno, incQuiz, incInfo);
    });

    return html;
  }

  function refreshExportPreview() {
    $('export-preview').innerHTML = buildWorksheetInnerHtml();
  }

  function downloadWorksheetHtml() {
    const casesList = buildWorksheetCasesList();
    if (casesList.length === 0) return;
    ANALYTICS.trackExport(casesList.length);
    const title = $('exp-title').value.trim() || 'Phieu-bai-tap-pha-he';
    const roleEl = document.querySelector('input[name="exp-role"]:checked');
    const suffix = roleEl && roleEl.value === 'teacher' ? 'giao-vien' : 'hoc-sinh';
    const inner = buildWorksheetInnerHtml();

    const docHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; background: #f8fafc; line-height: 1.45; }
    .sheet { max-width: 780px; margin: 0 auto; background: #fff; padding: 26px 30px; border: 1px solid #cbd5e1; border-radius: 8px; }
    .toolbar { max-width: 780px; margin: 0 auto 12px; display: flex; justify-content: flex-end; gap: 8px; }
    .btn { padding: 8px 14px; border-radius: 8px; border: 1px solid #0284c7; background: #0284c7; color: #fff; font-weight: 700; cursor: pointer; }
    .ws-header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 12px; }
    .ws-title { text-align: center; font-size: 18px; font-weight: 800; margin: 0 0 6px; text-transform: uppercase; }
    .ws-meta { display: flex; justify-content: space-between; gap: 10px; font-size: 13.5px; }
    .ws-exercise-block { padding-bottom: 14px; margin-bottom: 14px; border-bottom: 2px dashed #94a3b8; break-inside: avoid; }
    .ws-exercise-block:last-child { border-bottom: none; margin-bottom: 0; }
    .ws-section { margin-top: 14px; }
    .ws-section h3 { font-size: 15px; margin: 0 0 6px; }
    .ws-svg-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; margin: 8px 0; }
    .ws-svg-box svg { width: 100%; max-height: 300px; height: auto; display: block; }
    .ws-geno-table { width: 100%; border-collapse: collapse; font-size: 13.5px; margin-top: 6px; }
    .ws-geno-table th, .ws-geno-table td { border: 1px solid #64748b; padding: 6px 8px; text-align: left; }
    .ws-geno-table th { background: #f1f5f9; }
    .ws-quiz-block { margin-bottom: 10px; font-size: 13.5px; }
    .ws-ans-box { background: #f0fdf4; border: 1px solid #86efac; border-radius: 6px; padding: 8px 10px; margin-top: 6px; font-size: 13px; }
    @media print { .toolbar { display: none; } body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; max-width: 100%; } }
  </style>
</head>
<body>
  <div class="toolbar"><button class="btn" onclick="window.print()">🖨️ In phiếu / Lưu PDF</button></div>
  <div class="sheet">${inner}</div>
</body>
</html>`;

    const blob = new Blob([docHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const filePrefix = casesList.length === 1 ? casesList[0].id : `${casesList.length}-so-do`;
    a.download = `phieu-pha-he-${filePrefix}-${suffix}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function ensureTeacherGate(onVerified) {
    if (CLOUD) {
      if (!CLOUD.isReady()) {
        await CLOUD.init(ANALYTICS.getAdminConfig().firebaseConfigJson);
      }
      const user = CLOUD.isReady() ? CLOUD.getCurrentUser() : null;
      const teacherProf = user ? await CLOUD.getTeacherProfile(user) : null;
      if (!user || !teacherProf) {
        openTeacherAuthModal(() => ensureTeacherGate(onVerified));
        return;
      }
    }
    if (!ANALYTICS.isAdminAuthorized()) {
      openPinModal(onVerified);
      return;
    }
    if (typeof onVerified === 'function') onVerified();
  }

  function openTeacherAuthModal(onComplete) {
    const modal = $('teacher-auth-modal');
    const body = $('teacher-auth-body');
    const closeBtn = $('btn-close-teacher-auth');
    if (!modal || !body) return;

    const closeModal = () => modal.classList.add('hidden');
    if (closeBtn) closeBtn.onclick = closeModal;
    modal.onclick = e => { if (e.target === modal) closeModal(); };

    let authTab = 'google'; // 'google' | 'register'

    const renderBody = async () => {
      const cloudReady = Boolean(CLOUD && CLOUD.isReady());
      const curUser = cloudReady ? CLOUD.getCurrentUser() : null;

      if (!cloudReady) {
        body.innerHTML = `
          <div class="feedback-box error" style="margin-bottom:12px">
            ⚠️ Chức năng dành cho Giáo viên yêu cầu kết nối Internet để xác thực Tài khoản Google / Đăng ký tài khoản giáo viên qua Firebase.
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" id="btn-ta-retry" class="ctrl-btn export-primary">🔄 Thử kết nối lại</button>
            <button type="button" id="btn-ta-cancel" class="small-btn">Hủy</button>
          </div>
        `;
        $('btn-ta-retry').onclick = async () => {
          if (CLOUD) await CLOUD.init(ANALYTICS.getAdminConfig().firebaseConfigJson);
          renderBody();
        };
        $('btn-ta-cancel').onclick = closeModal;
        return;
      }

      // Đã đăng nhập nhưng chưa khai báo thông tin Giáo viên
      if (curUser) {
        body.innerHTML = `
          <div class="feedback-box success" style="margin-bottom:10px">
            ✅ Đã xác thực tài khoản: <strong>${escapeHtml(curUser.displayName || curUser.email)}</strong> (${escapeHtml(curUser.email || '')})
          </div>
          <p class="helper-text" style="margin-top:0">Vui lòng khai báo một số thông tin giáo viên lần đầu để hoàn tất quyền truy cập:</p>
          <div class="admin-form-grid" style="margin-bottom:10px">
            <label class="export-field">
              <span>Họ và tên Giáo viên (*):</span>
              <input type="text" id="ta-prof-name" value="${escapeHtml(curUser.displayName || '')}" placeholder="VD: Cô Nguyễn Thu Hà" />
            </label>
            <label class="export-field">
              <span>Trường / Đơn vị công tác (*):</span>
              <input type="text" id="ta-prof-school" placeholder="VD: Trường THPT Lê Quý Đôn" />
            </label>
            <label class="export-field">
              <span>Tỉnh / Thành phố (*):</span>
              <input type="text" id="ta-prof-province" placeholder="VD: TP. Hồ Chí Minh / Hà Nội..." />
            </label>
            <label class="export-field">
              <span>Bộ môn / Khối giảng dạy:</span>
              <input type="text" id="ta-prof-subject" value="Sinh học 12 — KNTT" />
            </label>
            <label class="export-field">
              <span>Số điện thoại / Zalo (tuỳ chọn):</span>
              <input type="text" id="ta-prof-phone" placeholder="Không bắt buộc" />
            </label>
          </div>
          <div id="ta-prof-err" class="feedback-box error hidden" style="margin-bottom:8px"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <button type="button" id="btn-ta-signout" class="small-btn">Đổi tài khoản khác</button>
            <button type="button" id="btn-ta-save-prof" class="ctrl-btn export-primary">💾 Hoàn tất & Nhập mã PIN</button>
          </div>
        `;

        $('btn-ta-signout').onclick = async () => {
          await CLOUD.signOut();
          renderBody();
        };
        $('btn-ta-save-prof').onclick = async () => {
          const res = await CLOUD.saveTeacherProfile({
            fullName: $('ta-prof-name').value,
            school: $('ta-prof-school').value,
            province: $('ta-prof-province').value,
            subject: $('ta-prof-subject').value,
            phone: $('ta-prof-phone').value
          });
          if (!res.ok) {
            const err = $('ta-prof-err');
            err.textContent = `❌ ${res.error}`;
            err.classList.remove('hidden');
            return;
          }
          const cfg = ANALYTICS.getAdminConfig();
          if (!cfg.teacherName) {
            await ANALYTICS.updateAdminConfig({
              teacherName: res.profile.fullName,
              schoolName: res.profile.school
            });
            renderFooter();
          }
          closeModal();
          if (typeof onComplete === 'function') onComplete();
        };
        return;
      }

      // Chưa đăng nhập: Hiển thị lựa chọn Đăng nhập Google hoặc Đăng ký tài khoản mới + Khai báo thông tin
      body.innerHTML = `
        <p class="helper-text" style="margin-top:0">
          Chức năng Giáo viên yêu cầu <strong>đăng nhập bằng Tài khoản Google</strong> (hoặc đăng ký tài khoản mới kèm thông tin giáo viên) và xác thực <strong>Mã PIN bảo vệ</strong>.
        </p>
        <div class="admin-subtabs" style="margin-bottom:12px">
          <button type="button" class="admin-tab ${authTab === 'google' ? 'active' : ''}" data-tatab="google">🌐 Đăng nhập Google</button>
          <button type="button" class="admin-tab ${authTab === 'register' ? 'active' : ''}" data-tatab="register">📝 Đăng ký mới & Khai báo</button>
        </div>

        ${authTab === 'google' ? `
          <div class="section-box">
            <button type="button" id="btn-ta-google" class="ctrl-btn export-primary" style="width:100%;justify-content:center;min-height:46px">
              🌐 Đăng nhập bằng Tài khoản Google
            </button>
            <p class="helper-text" style="margin:8px 0 0">Nếu chưa có tài khoản Google, hãy chuyển sang tab <strong>📝 Đăng ký mới & Khai báo</strong> bên cạnh.</p>
          </div>
        ` : `
          <div class="section-box">
            <div class="admin-form-grid" style="margin-bottom:8px">
              <label class="export-field">
                <span>Email đăng ký (*):</span>
                <input type="email" id="ta-reg-email" placeholder="giaovien@example.com" />
              </label>
              <label class="export-field">
                <span>Mật khẩu (*, >= 6 ký tự):</span>
                <input type="password" id="ta-reg-pass" placeholder="Nhập mật khẩu..." />
              </label>
              <label class="export-field">
                <span>Họ và tên Giáo viên (*):</span>
                <input type="text" id="ta-reg-name" placeholder="VD: Thầy Nguyễn Văn A" />
              </label>
              <label class="export-field">
                <span>Trường / Đơn vị công tác (*):</span>
                <input type="text" id="ta-reg-school" placeholder="VD: THPT Chuyên..." />
              </label>
              <label class="export-field">
                <span>Tỉnh / Thành phố (*):</span>
                <input type="text" id="ta-reg-province" placeholder="VD: Đà Nẵng..." />
              </label>
              <label class="export-field">
                <span>Bộ môn / Khối giảng dạy:</span>
                <input type="text" id="ta-reg-subject" value="Sinh học 12 — KNTT" />
              </label>
              <label class="export-field">
                <span>Số điện thoại / Zalo (tuỳ chọn):</span>
                <input type="text" id="ta-reg-phone" placeholder="Không bắt buộc" />
              </label>
            </div>
            <button type="button" id="btn-ta-register-submit" class="ctrl-btn export-primary" style="width:100%;justify-content:center">
              📝 Đăng ký tài khoản & Lưu thông tin
            </button>
          </div>
        `}
        <div id="ta-auth-err" class="feedback-box error hidden" style="margin-top:8px"></div>
      `;

      body.querySelectorAll('[data-tatab]').forEach(b => {
        b.onclick = () => {
          authTab = b.dataset.tatab;
          renderBody();
        };
      });

      if ($('btn-ta-google')) {
        $('btn-ta-google').onclick = async () => {
          const res = await CLOUD.signInWithGoogle();
          if (!res.ok) {
            const err = $('ta-auth-err');
            err.textContent = `❌ ${res.error}`;
            err.classList.remove('hidden');
            return;
          }
          if (res.user) {
            const prof = await CLOUD.getTeacherProfile(res.user);
            if (prof) {
              closeModal();
              if (typeof onComplete === 'function') onComplete();
            } else {
              renderBody();
            }
          }
        };
      }

      if ($('btn-ta-register-submit')) {
        $('btn-ta-register-submit').onclick = async () => {
          const email = $('ta-reg-email').value.trim();
          const pass = $('ta-reg-pass').value;
          const fullName = $('ta-reg-name').value.trim();
          const school = $('ta-reg-school').value.trim();
          const province = $('ta-reg-province').value.trim();
          const subject = $('ta-reg-subject').value.trim();
          const phone = $('ta-reg-phone').value.trim();
          const err = $('ta-auth-err');

          if (!email || !pass || !fullName || !school || !province) {
            err.textContent = '❌ Vui lòng điền đầy đủ các trường bắt buộc (*).';
            err.classList.remove('hidden');
            return;
          }

          const regRes = await CLOUD.registerWithEmail(email, pass, fullName);
          if (!regRes.ok) {
            err.textContent = `❌ ${regRes.error}`;
            err.classList.remove('hidden');
            return;
          }

          const profRes = await CLOUD.saveTeacherProfile({ fullName, school, province, subject, phone });
          if (!profRes.ok) {
            err.textContent = `❌ ${profRes.error}`;
            err.classList.remove('hidden');
            return;
          }
          const cfg = ANALYTICS.getAdminConfig();
          if (!cfg.teacherName) {
            await ANALYTICS.updateAdminConfig({ teacherName: fullName, schoolName: school });
            renderFooter();
          }
          closeModal();
          if (typeof onComplete === 'function') onComplete();
        };
      }
    };

    modal.classList.remove('hidden');
    renderBody();
  }

  let pendingPinCallback = null;

  function openPinModal(onUnlocked) {
    pendingPinCallback = onUnlocked;
    $('pin-verify-input').value = '';
    $('pin-error-box').classList.add('hidden');
    $('pin-modal').classList.remove('hidden');
    setTimeout(() => $('pin-verify-input').focus(), 50);
  }

  function openAdminModal() {
    renderAdminStats();
    loadAdminForms();
    $('admin-modal').classList.remove('hidden');
  }

  function loadAdminForms() {
    const cfg = ANALYTICS.getAdminConfig();
    $('adm-pin-enabled').checked = Boolean(cfg.pinEnabled);
    $('adm-new-pin').value = '';
    $('adm-pin-feedback').classList.add('hidden');
    $('adm-exam-mode').checked = Boolean(cfg.examMode);
    $('adm-teacher-name').value = cfg.teacherName || '';
    $('adm-school-name').value = cfg.schoolName || '';
    $('adm-footer-note').value = cfg.footerNote || '';
    $('adm-ga4-id').value = cfg.ga4Id || '';
    $('adm-webhook-url').value = cfg.webhookUrl || '';
    if ($('adm-teacher-email')) $('adm-teacher-email').value = cfg.teacherEmail || '';
    if ($('adm-require-auth')) $('adm-require-auth').checked = Boolean(cfg.requireAuth);
    if ($('adm-firebase-config')) $('adm-firebase-config').value = cfg.firebaseConfigJson || '';
    if ($('adm-firebase-feedback')) $('adm-firebase-feedback').classList.add('hidden');
    $('adm-cfg-saved').classList.add('hidden');
    $('adm-cloud-saved').classList.add('hidden');
  }

  function renderAdminStats() {
    const st = ANALYTICS.getStats();
    const t = st.totals;
    const pctNum = (ok, tot) => (tot > 0 ? Math.round((ok / tot) * 100) : 0);
    const mins = Math.max(1, Math.round((st.totalSeconds || 0) / 60));

    const predOk = t.stepACorrect + t.stepBCorrect + t.expectedCorrect + t.tab2Correct;
    const predTot = t.stepAAttempts + t.stepBAttempts + t.expectedAttempts + t.tab2Attempts;
    const predPct = pctNum(predOk, predTot);
    const quizPct = pctNum(t.tab3Correct, t.tab3Attempts);

    const skillRows = [
      { label: 'Bước A (Quy luật di truyền)', ok: t.stepACorrect, tot: t.stepAAttempts },
      { label: 'Bước B (Kiểu gene cá thể)', ok: t.stepBCorrect, tot: t.stepBAttempts },
      { label: 'Con dự kiến (Kiểu gene & XS)', ok: t.expectedCorrect, tot: t.expectedAttempts },
      { label: 'Tab 2 (Lai & Xác suất)', ok: t.tab2Correct, tot: t.tab2Attempts },
      { label: 'Tab 3 (Trắc nghiệm & Đúng/Sai)', ok: t.tab3Correct, tot: t.tab3Attempts }
    ];

    $('admin-stats-content').innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Lượt truy cập (Phiên)</div>
          <div class="kpi-val">${st.sessions}</div>
          <div class="kpi-sub">Thời gian học: ~${mins} phút • ${Object.entries(st.byDevice || {}).map(([k, v]) => `${escapeHtml(k)}: ${v}`).join(', ') || 'Cục bộ'}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Sơ đồ đã khám phá</div>
          <div class="kpi-val">${st.viewedVariants.length}/40</div>
          <div class="kpi-sub">Xuất phiếu: ${t.exportCount} • Tự tạo: ${t.customEditCount} • Chia sẻ: ${t.shareCount || 0}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Độ chính xác Dự đoán</div>
          <div class="kpi-val">${predPct}%</div>
          <div class="kpi-sub">${predOk}/${predTot} lượt đúng (Tab 1 & 2)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Điểm Trắc nghiệm (Tab 3)</div>
          <div class="kpi-val">${quizPct}%</div>
          <div class="kpi-sub">${t.tab3Correct}/${t.tab3Attempts} câu đúng</div>
        </div>
      </div>

      <div class="section-box">
        <h3>📈 Tỉ lệ làm đúng theo từng kỹ năng</h3>
        <div class="skill-bars">
          ${skillRows.map(r => {
            const p = pctNum(r.ok, r.tot);
            return `
              <div class="skill-bar-row">
                <span>${r.label}</span>
                <div class="bar-track"><div class="bar-fill" style="width:${p}%"></div></div>
                <span><strong>${p}%</strong> (${r.ok}/${r.tot})</span>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="section-box">
        <div class="section-title-row">
          <h3>📋 Thống kê chi tiết theo từng bệnh</h3>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" id="btn-adm-export-csv" class="small-btn primary-outline">📥 Xuất Excel (.csv)</button>
            <button type="button" id="btn-adm-refresh-stats" class="small-btn">🔄 Làm mới</button>
            <button type="button" id="btn-adm-reset-stats" class="small-btn danger-outline">🗑️ Xóa số liệu</button>
          </div>
        </div>
        <div class="admin-table-wrap">
          <table class="ws-geno-table">
            <thead>
              <tr>
                <th>Bệnh / Chuyên đề</th>
                <th>Lượt mở</th>
                <th>Bước A</th>
                <th>Bước B (Kiểu gene)</th>
                <th>Tab 2 (Xác suất)</th>
                <th>Tab 3 (Trắc nghiệm)</th>
              </tr>
            </thead>
            <tbody>
              ${DATA.cases.map(c => {
                const b = st.byCase[c.id] || { views: 0, stepAAttempts: 0, stepACorrect: 0, stepBAttempts: 0, stepBCorrect: 0, tab2Attempts: 0, tab2Correct: 0, tab3Attempts: 0, tab3Correct: 0 };
                return `
                  <tr>
                    <td><strong>${escapeHtml(c.shortName)}</strong></td>
                    <td>${b.views}</td>
                    <td>${b.stepACorrect}/${b.stepAAttempts}</td>
                    <td>${b.stepBCorrect}/${b.stepBAttempts}</td>
                    <td>${b.tab2Correct}/${b.tab2Attempts}</td>
                    <td>${b.tab3Correct}/${b.tab3Attempts}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="section-box">
        <div class="section-title-row">
          <h3>🏆 Hồ sơ & Bảng thành tích Học sinh trên thiết bị</h3>
          <button type="button" id="btn-adm-clear-profiles" class="small-btn danger-outline">🗑️ Xóa DS học sinh</button>
        </div>
        ${renderStudentLeaderboardHtml(false)}
      </div>
    `;

    $('btn-adm-export-csv').onclick = () => ANALYTICS.buildCsvReport(DATA.cases);
    $('btn-adm-refresh-stats').onclick = renderAdminStats;
    $('btn-adm-reset-stats').onclick = () => {
      ANALYTICS.resetStats();
      renderFooter();
      renderAdminStats();
    };
    $('btn-adm-clear-profiles').onclick = () => {
      if (STUDENT) STUDENT.clearAllProfiles();
      renderStudentPill();
      renderAdminStats();
    };
  }

  function renderStudentLeaderboardHtml(interactive) {
    if (!STUDENT) return '<p class="helper-text">Chưa có dữ liệu hồ sơ học sinh.</p>';
    const list = STUDENT.getAllProfiles();
    const active = STUDENT.getActiveProfile();
    if (!list.length) {
      return '<p class="helper-text">Chưa có học sinh nào lưu Nickname trên thiết bị này.</p>';
    }
    return `
      <div class="admin-table-wrap">
        <table class="ws-geno-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Nickname</th>
              <th>Cấp & Danh hiệu</th>
              <th>Điểm XP</th>
              <th>Sơ đồ đạt 100%</th>
              ${interactive ? '<th>Thao tác</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${list.map((p, idx) => {
              const isCur = p.id === active.id;
              return `
                <tr ${isCur ? 'style="background:#eff6ff;font-weight:700"' : ''}>
                  <td>${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : (idx + 1)}</td>
                  <td>${escapeHtml(p.displayName)} ${isCur ? '<span class="pill sync-pill">Đang chọn</span>' : ''}</td>
                  <td>${p.rank.icon} Lv.${p.rank.level} • ${escapeHtml(p.rank.title)}</td>
                  <td><strong>${p.xp} XP</strong></td>
                  <td>${(p.completedVariants || []).length}</td>
                  ${interactive ? `
                    <td>
                      ${!isCur ? `<button type="button" class="small-btn primary-outline" data-stu-switch="${escapeHtml(p.id)}">Chọn</button>` : ''}
                      <button type="button" class="small-btn danger-outline" data-stu-del="${escapeHtml(p.id)}" title="Xóa hồ sơ">✕</button>
                    </td>
                  ` : ''}
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderStudentModal() {
    if (!STUDENT) return;
    const p = STUDENT.getActiveProfile();
    const r = p.rank;
    const nextText = r.next
      ? `Còn <strong>${r.xpToNext} XP</strong> nữa lên <strong>Lv.${r.next.level} — ${r.next.icon} ${escapeHtml(r.next.title)}</strong>`
      : '🏆 Bạn đã đạt cấp độ cao nhất!';

    $('student-rank-hero').innerHTML = `
      <div class="student-hero-top">
        <div class="student-hero-identity">
          <div class="student-hero-avatar">${r.icon}</div>
          <div>
            <div class="student-hero-name">${escapeHtml(p.displayName)}</div>
            <div class="student-hero-title">Lv.${r.level} • ${escapeHtml(r.title)}</div>
          </div>
        </div>
        <div class="student-hero-xp-badge">
          <strong>${p.xp} XP</strong>
          <span>Chuỗi đúng: ${p.streak || 0} (Kỷ lục: ${p.bestStreak || 0})</span>
        </div>
      </div>
      <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${r.progressPct}%"></div></div>
      <div class="student-hero-meta">
        <span>${nextText}</span>
        <span>Sơ đồ hoàn thành: <strong>${(p.completedVariants || []).length}</strong> • Lượt đúng: <strong>${p.correctActions || 0}/${p.totalActions || 0}</strong></span>
      </div>
    `;

    $('stu-nickname-input').value = p.nickname || '';

    $('student-ranks-grid').innerHTML = STUDENT.RANKS.map(rank => {
      const unlocked = p.xp >= rank.minXp;
      const isCurrent = r.level === rank.level;
      return `
        <div class="rank-card ${isCurrent ? 'current' : (unlocked ? 'unlocked' : 'locked')}">
          <div class="rank-card-head">
            <span>${rank.icon} Lv.${rank.level}: ${escapeHtml(rank.title)}</span>
            <span>${unlocked ? '✅' : `🔒 ${rank.minXp}`}</span>
          </div>
          <div class="rank-card-desc">${escapeHtml(rank.desc)}</div>
          <div style="font-size:0.75rem;font-weight:700;color:${unlocked ? '#15803d' : '#64748b'}">Mốc: ${rank.minXp} XP</div>
        </div>
      `;
    }).join('');

    const allProfiles = STUDENT.getAllProfiles();
    $('stu-count-pill').textContent = `${allProfiles.length} hồ sơ`;
    const lbWrap = $('student-leaderboard-wrap');
    lbWrap.innerHTML = renderStudentLeaderboardHtml(true);

    lbWrap.querySelectorAll('[data-stu-switch]').forEach(btn => {
      btn.addEventListener('click', () => {
        STUDENT.selectProfileById(btn.dataset.stuSwitch);
        renderStudentPill();
        renderStudentModal();
      });
    });

    lbWrap.querySelectorAll('[data-stu-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        STUDENT.deleteProfileById(btn.dataset.stuDel);
        renderStudentPill();
        renderStudentModal();
      });
    });
  }

  function bindStudentModal() {
    const btnOpen = $('btn-student-profile');
    const modal = $('student-modal');
    if (!btnOpen || !modal) return;

    btnOpen.addEventListener('click', () => {
      $('stu-name-feedback').classList.add('hidden');
      renderStudentModal();
      modal.classList.remove('hidden');
      setTimeout(() => $('stu-nickname-input').focus(), 40);
    });

    $('btn-close-student').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.add('hidden');
    });

    const handleSave = isNew => {
      const val = $('stu-nickname-input').value;
      const fb = $('stu-name-feedback');
      const res = isNew ? STUDENT.switchOrCreateStudent(val) : STUDENT.saveNickname(val);
      if (!res.ok) {
        fb.className = 'feedback-box error';
        fb.textContent = `❌ ${res.error}`;
        fb.classList.remove('hidden');
        return;
      }
      fb.className = 'feedback-box success';
      if (isNew) {
        fb.textContent = res.existed
          ? `✅ Đã chuyển sang hồ sơ "${res.profile.nickname}" (${res.profile.xp} XP)!`
          : `✅ Đã tạo hồ sơ mới cho "${res.profile.nickname}"!`;
      } else {
        fb.textContent = res.switched
          ? `✅ Đã chuyển sang và gộp điểm vào hồ sơ "${res.profile.nickname}"!`
          : `✅ Đã lưu Nickname "${res.profile.nickname}"!`;
      }
      fb.classList.remove('hidden');
      renderStudentPill();
      renderStudentModal();
      if (CLOUD && CLOUD.isReady()) CLOUD.syncUserSnapshot();
    };

    $('btn-stu-save-name').addEventListener('click', () => handleSave(false));
    $('btn-stu-new-profile').addEventListener('click', () => handleSave(true));
    if ($('btn-stu-share')) {
      $('btn-stu-share').addEventListener('click', () => {
        modal.classList.add('hidden');
        openShareModal();
      });
    }
    $('stu-nickname-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSave(false);
      }
    });
  }

  function bindAdminAndPinModals() {
    // PIN modal
    $('btn-close-pin').onclick = () => $('pin-modal').classList.add('hidden');
    $('pin-modal').addEventListener('click', e => {
      if (e.target === $('pin-modal')) $('pin-modal').classList.add('hidden');
    });

    async function handlePinSubmit() {
      const val = $('pin-verify-input').value;
      const ok = await ANALYTICS.verifyPin(val);
      if (ok) {
        $('pin-modal').classList.add('hidden');
        if (typeof pendingPinCallback === 'function') {
          const cb = pendingPinCallback;
          pendingPinCallback = null;
          cb();
        }
      } else {
        $('pin-error-box').classList.remove('hidden');
      }
    }

    $('btn-pin-submit').onclick = handlePinSubmit;
    $('pin-verify-input').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handlePinSubmit();
      }
    });

    // Admin modal
    $('btn-close-admin').onclick = () => $('admin-modal').classList.add('hidden');
    $('admin-modal').addEventListener('click', e => {
      if (e.target === $('admin-modal')) $('admin-modal').classList.add('hidden');
    });

    document.querySelectorAll('.admin-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.admin-tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        $(`admin-tab-${btn.dataset.admintab}`).classList.add('active');
        if (btn.dataset.admintab === 'stats') renderAdminStats();
      });
    });

    $('adm-pin-enabled').addEventListener('change', async () => {
      const cfg = ANALYTICS.getAdminConfig();
      const wantOn = $('adm-pin-enabled').checked;
      const fb = $('adm-pin-feedback');
      if (wantOn && !cfg.pinHash) {
        $('adm-pin-enabled').checked = false;
        fb.className = 'feedback-box error';
        fb.textContent = '⚠️ Vui lòng nhập mã PIN (4–12 ký tự) và bấm "Lưu mã PIN" trước khi bật khóa.';
        fb.classList.remove('hidden');
        return;
      }
      await ANALYTICS.updateAdminConfig({ pinEnabled: wantOn });
      fb.className = 'feedback-box success';
      fb.textContent = wantOn ? '✅ Đã bật khóa mã PIN cho Chế độ Giáo viên & Quản trị.' : 'ℹ️ Đã tắt khóa mã PIN.';
      fb.classList.remove('hidden');
    });

    $('btn-adm-save-pin').onclick = async () => {
      const pin = $('adm-new-pin').value.trim();
      const fb = $('adm-pin-feedback');
      if (pin.length < 4) {
        fb.className = 'feedback-box error';
        fb.textContent = '⚠️ Mã PIN cần có tối thiểu 4 ký tự.';
        fb.classList.remove('hidden');
        return;
      }
      await ANALYTICS.setPin(pin);
      $('adm-pin-enabled').checked = true;
      $('adm-new-pin').value = '';
      fb.className = 'feedback-box success';
      fb.textContent = '✅ Đã lưu mã PIN mới (SHA-256) và kích hoạt bảo vệ!';
      fb.classList.remove('hidden');
    };

    $('btn-adm-lock-now').onclick = () => {
      ANALYTICS.lockAdminSession();
      if (state.teacherMode) {
        state.teacherMode = false;
        state.showCarriers = false;
        state.revealAll = false;
        $('btn-teacher').classList.remove('active');
        $('teacher-toolbar').classList.add('hidden');
        updateWalkthroughVisibility();
        renderPedigreeSVG();
        renderInspector();
      }
      $('admin-modal').classList.add('hidden');
    };

    $('btn-adm-save-cfg').onclick = async () => {
      await ANALYTICS.updateAdminConfig({
        examMode: $('adm-exam-mode').checked,
        teacherName: $('adm-teacher-name').value.trim(),
        schoolName: $('adm-school-name').value.trim(),
        footerNote: $('adm-footer-note').value.trim()
      });
      renderFooter();
      loadCase(state.caseId);
      $('adm-cfg-saved').classList.remove('hidden');
    };

    $('btn-adm-save-cloud').onclick = async () => {
      await ANALYTICS.updateAdminConfig({
        ga4Id: $('adm-ga4-id').value.trim(),
        webhookUrl: $('adm-webhook-url').value.trim()
      });
      $('adm-cloud-saved').classList.remove('hidden');
    };

    if ($('btn-adm-save-firebase')) {
      $('btn-adm-save-firebase').onclick = async () => {
        const fb = $('adm-firebase-feedback');
        const raw = $('adm-firebase-config').value.trim();
        await ANALYTICS.updateAdminConfig({
          teacherEmail: $('adm-teacher-email').value.trim(),
          requireAuth: $('adm-require-auth').checked,
          firebaseConfigJson: raw
        });
        const res = CLOUD ? await CLOUD.init(raw) : { enabled: false, reason: 'Thiếu module Cloud' };
        fb.classList.remove('hidden');
        if (res.enabled) {
          fb.className = 'feedback-box success';
          fb.textContent = '✅ Đã kết nối Firebase Authentication & Firestore thành công!';
        } else {
          fb.className = 'feedback-box error';
          fb.textContent = `⚠️ ${res.reason || 'Cấu hình Firebase chưa hợp lệ.'}`;
        }
      };
    }

    if ($('btn-adm-google-signin')) {
      $('btn-adm-google-signin').onclick = async () => {
        const fb = $('adm-firebase-feedback');
        if (!CLOUD || !CLOUD.isReady()) {
          fb.className = 'feedback-box error';
          fb.textContent = '⚠️ Vui lòng dán và Lưu Firebase Config hợp lệ trước khi đăng nhập Google.';
          fb.classList.remove('hidden');
          return;
        }
        const res = await CLOUD.signInWithGoogle();
        fb.classList.remove('hidden');
        if (res.ok && res.user) {
          fb.className = 'feedback-box success';
          fb.textContent = `✅ Đã đăng nhập Google: ${res.user.displayName || ''} (${res.user.email || ''})`;
        } else if (!res.ok) {
          fb.className = 'feedback-box error';
          fb.textContent = `❌ ${res.error}`;
        }
      };
    }

    if ($('btn-adm-load-cloud-report')) {
      $('btn-adm-load-cloud-report').onclick = async () => {
        const wrap = $('adm-cloud-report-wrap');
        if (!CLOUD || !CLOUD.isReady()) {
          wrap.innerHTML = '<div class="feedback-box error">⚠️ Chưa kết nối Firebase Config. Hãy dán Firebase Config ở trên để bật thống kê đa thiết bị.</div>';
          return;
        }
        wrap.innerHTML = '<p class="helper-text">⏳ Đang tải số liệu từ tất cả thiết bị...</p>';
        const rep = await CLOUD.fetchCrossDeviceReport();
        if (!rep.ok) {
          wrap.innerHTML = `<div class="feedback-box error">❌ ${escapeHtml(rep.error)}</div>`;
          return;
        }
        const devSummary = Object.entries(rep.deviceCounts).map(([k, v]) => `${k}: <strong>${v}</strong>`).join(' • ') || 'Chưa có';
        const osSummary = Object.entries(rep.osCounts).map(([k, v]) => `${k}: <strong>${v}</strong>`).join(' • ') || 'Chưa có';
        wrap.innerHTML = `
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
            <button type="button" id="btn-adm-export-cloud-csv" class="small-btn primary-outline">📥 Xuất Excel Báo cáo Đa thiết bị (.csv)</button>
          </div>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Tổng lượt truy cập (Cloud)</div>
              <div class="kpi-val">${rep.totalVisits}</div>
              <div class="kpi-sub">${devSummary}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Thiết bị / Tài khoản ghi nhận</div>
              <div class="kpi-val">${rep.uniqueUsers}</div>
              <div class="kpi-sub">${osSummary}</div>
            </div>
          </div>
          <div class="admin-table-wrap">
            <table class="ws-geno-table">
              <thead>
                <tr>
                  <th>Họ tên / Nickname</th>
                  <th>Email Google</th>
                  <th>Cấp & XP</th>
                  <th>Thiết bị gần nhất</th>
                </tr>
              </thead>
              <tbody>
                ${rep.users.map(u => `
                  <tr>
                    <td><strong>${escapeHtml(u.displayName || '')}</strong></td>
                    <td>${escapeHtml(u.email || 'Ẩn danh / Không đăng nhập')}</td>
                    <td>Lv.${u.level || 1} (${u.xp || 0} XP)</td>
                    <td>${escapeHtml(u.lastDevice || '')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        if ($('btn-adm-export-cloud-csv')) {
          $('btn-adm-export-cloud-csv').onclick = () => CLOUD.exportCloudReportCsv(rep);
        }
      };
    }
  }

  /* ================= ENTRY WELCOME MODAL ================= */
  function openEntryModal() {
    const modal = $('entry-modal');
    const body = $('entry-modal-body');
    if (!modal || !body || !STUDENT) return;

    const lastNamed = STUDENT.getLastNamedProfile();
    const allNamed = STUDENT.getAllProfiles().filter(p => !p.isGuest);
    const admCfg = ANALYTICS.getAdminConfig();
    const cloudReady = Boolean(CLOUD && CLOUD.isReady());
    const cloudUser = cloudReady ? CLOUD.getCurrentUser() : null;
    const mustLogin = Boolean(admCfg.requireAuth && cloudReady && !cloudUser);
    const incomingDuel = state.pendingDuel;
    let chosenStartMode = incomingDuel ? 'challenge' : (state.appMode || 'practice');

    const renderEntryBody = () => {
      const curCloudUser = cloudReady ? CLOUD.getCurrentUser() : null;
      body.innerHTML = `
        ${incomingDuel ? `
          <div class="duel-banner">
            <div style="font-weight:800;color:#9a3412;font-size:0.96rem">⚔️ LỜI THÁCH ĐẤU TỪ ${escapeHtml(incomingDuel.creatorName || 'MỘT BẠN HỌC')}!</div>
            <div style="font-size:0.84rem;color:#7c2d12;margin-top:4px">
              Đề mã <strong>#${escapeHtml(incomingDuel.seed)}</strong> • <strong>${incomingDuel.count} câu</strong>
              ${incomingDuel.creatorScore !== null ? ` • Mục tiêu vượt qua: <strong>${incomingDuel.creatorScore}/${incomingDuel.creatorTotal || incomingDuel.count}</strong> (${formatClock(incomingDuel.creatorSec || 0)})` : ''}
            </div>
          </div>
        ` : ''}
        ${cloudReady && (admCfg.requireAuth || curCloudUser) ? `
          <div class="section-box" style="background:#eff6ff;border-color:#93c5fd;margin-bottom:10px">
            ${curCloudUser ? `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
                <div>✅ Đã đăng nhập: <strong>${escapeHtml(curCloudUser.displayName || curCloudUser.email)}</strong></div>
                <button type="button" id="btn-entry-signout" class="small-btn">Đăng xuất</button>
              </div>
            ` : `
              <strong style="display:block;margin-bottom:6px">🔑 Đăng nhập / Đăng ký tài khoản (đồng bộ thống kê)</strong>
              <button type="button" id="btn-entry-google" class="ctrl-btn export-primary" style="width:100%;justify-content:center;margin-bottom:8px">
                🌐 Đăng nhập bằng Tài khoản Google
              </button>
              <div style="display:grid;gap:6px">
                <input id="entry-auth-name" type="text" class="practice-input" placeholder="Họ tên / Nickname (khi đăng ký mới)..." />
                <div class="practice-input-row">
                  <input id="entry-auth-email" type="email" class="practice-input" placeholder="Email..." />
                  <input id="entry-auth-pass" type="password" class="practice-input" placeholder="Mật khẩu (>=6 ký tự)..." />
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" id="btn-entry-email-login" class="small-btn primary-outline">Đăng nhập Email</button>
                  <button type="button" id="btn-entry-email-reg" class="small-btn">Đăng ký tài khoản mới</button>
                </div>
              </div>
              <div id="entry-cloud-err" class="feedback-box error hidden" style="margin-top:6px"></div>
            `}
          </div>
        ` : ''}

        ${lastNamed && !mustLogin ? `
          <div class="entry-returning-card">
            <div style="font-size:0.98rem;font-weight:800;color:#14532d">👋 Chào mừng <strong>${escapeHtml(lastNamed.displayName)}</strong> quay trở lại!</div>
            <div style="font-size:0.86rem;color:#166534;margin:4px 0 10px">
              Hồ sơ trước đây: ${lastNamed.rank.icon} <strong>Lv.${lastNamed.rank.level} • ${escapeHtml(lastNamed.rank.title)}</strong> (${lastNamed.xp} XP)
            </div>
            <button type="button" id="btn-entry-continue" class="ctrl-btn export-primary" style="width:100%;justify-content:center">
              🚀 Tiếp tục với tên "${escapeHtml(lastNamed.displayName)}"
            </button>
            ${allNamed.length > 1 ? `
              <div style="font-size:0.8rem;color:#475569;margin-top:10px">Hoặc chọn nhanh tên khác đã lưu trên máy:</div>
              <div class="entry-saved-chips">
                ${allNamed.filter(p => p.id !== lastNamed.id).slice(0, 6).map(p => `
                  <button type="button" class="small-btn" data-entry-pick="${escapeHtml(p.id)}">${p.rank.icon} ${escapeHtml(p.displayName)} (${p.xp} XP)</button>
                `).join('')}
              </div>
            ` : ''}
          </div>
        ` : `
          <div class="section-box" style="margin-bottom:12px">
            <h3 style="margin-top:0">🏷️ Lần đầu truy cập — Đặt tên / Nickname</h3>
            <p class="helper-text" style="margin-top:0">Nhập tên hoặc Nickname (VD: <em>Minh Anh 12A1</em>) để tích lũy điểm XP và mở khóa các danh hiệu Sinh học 12.</p>
          </div>
        `}

        <div class="section-box">
          <strong>${lastNamed ? 'Hoặc đăng nhập bằng tên học sinh mới:' : 'Tên / Nickname học sinh:'}</strong>
          <div class="practice-input-row" style="margin-top:8px">
            <input id="entry-name-input" type="text" class="practice-input" maxlength="32" placeholder="Nhập Tên / Nickname + Lớp..." autocomplete="off" />
            <button type="button" id="btn-entry-start-new" class="small-btn primary-outline">💾 Lưu & Vào học</button>
          </div>
          <div id="entry-err-box" class="feedback-box error hidden" style="margin-top:8px"></div>
        </div>

        <div style="margin-top:12px">
          <strong style="font-size:0.88rem">Chọn chế độ bắt đầu (dành cho Học sinh):</strong>
          <div class="entry-mode-grid">
            <button type="button" class="entry-mode-card ${chosenStartMode === 'practice' ? 'active' : ''}" data-entry-mode="practice">
              <div style="font-weight:800">📘 Chế độ Luyện tập</div>
              <div style="font-size:0.78rem;color:#475569;margin-top:2px">Tự phân tích từng bước, gợi ý và bảng xác suất đầy đủ.</div>
            </button>
            <button type="button" class="entry-mode-card ${chosenStartMode === 'challenge' ? 'active' : ''}" data-entry-mode="challenge">
              <div style="font-weight:800">⏱️ Chế độ Thử thách</div>
              <div style="font-size:0.78rem;color:#475569;margin-top:2px">Bài test giới hạn thời gian từng câu, chấm điểm & giải thích cuối bài.</div>
            </button>
          </div>
        </div>

        <div style="margin:10px 0 12px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px">
          <label class="toggle-chip" style="color:#0f172a">
            <input type="checkbox" id="chk-entry-tour" />
            <span>🧭 <strong>Xem hướng dẫn làm quen nhanh (4 bước)</strong> dành cho người mới</span>
          </label>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding-top:8px;border-top:1px solid var(--border)">
          ${mustLogin ? '<span style="font-size:0.8rem;color:#b45309">⚠️ Giáo viên yêu cầu đăng nhập tài khoản Google / Email để bắt đầu.</span>' : '<button type="button" id="btn-entry-guest" class="link-btn">Vào nhanh với tư cách Khách</button>'}
          <button type="button" id="btn-entry-teacher" class="small-btn accent-outline">👩‍🏫 Tôi là Giáo viên</button>
        </div>
      `;

      const finishAsStudent = () => {
        const wantTour = $('chk-entry-tour') && $('chk-entry-tour').checked;
        renderStudentPill();
        setUserRole('student');
        if (incomingDuel && !state.challenge.duel) {
          applyIncomingDuel(incomingDuel);
          state.pendingDuel = null;
        }
        setAppMode(chosenStartMode);
        modal.classList.add('hidden');
        syncLeaderboardSilent();
        if (wantTour) {
          setTimeout(() => openOnboardingTour(), 180);
        }
      };

      if ($('btn-entry-google') && CLOUD) {
        $('btn-entry-google').onclick = async () => {
          const res = await CLOUD.signInWithGoogle();
          if (res.ok && res.user) {
            STUDENT.saveNickname(res.user.displayName || res.user.email.split('@')[0]);
            finishAsStudent();
          } else if (!res.ok) {
            const err = $('entry-cloud-err');
            err.textContent = `❌ ${res.error}`;
            err.classList.remove('hidden');
          }
        };
      }
      if ($('btn-entry-email-reg') && CLOUD) {
        $('btn-entry-email-reg').onclick = async () => {
          const nm = $('entry-auth-name').value.trim();
          const em = $('entry-auth-email').value.trim();
          const pw = $('entry-auth-pass').value;
          const res = await CLOUD.registerWithEmail(em, pw, nm);
          if (res.ok && res.user) {
            STUDENT.saveNickname(nm || em.split('@')[0]);
            finishAsStudent();
          } else {
            const err = $('entry-cloud-err');
            err.textContent = `❌ ${res.error}`;
            err.classList.remove('hidden');
          }
        };
      }
      if ($('btn-entry-email-login') && CLOUD) {
        $('btn-entry-email-login').onclick = async () => {
          const em = $('entry-auth-email').value.trim();
          const pw = $('entry-auth-pass').value;
          const res = await CLOUD.signInWithEmail(em, pw);
          if (res.ok && res.user) {
            STUDENT.saveNickname(res.user.displayName || em.split('@')[0]);
            finishAsStudent();
          } else {
            const err = $('entry-cloud-err');
            err.textContent = `❌ ${res.error}`;
            err.classList.remove('hidden');
          }
        };
      }
      if ($('btn-entry-signout') && CLOUD) {
        $('btn-entry-signout').onclick = async () => {
          await CLOUD.signOut();
          renderEntryBody();
        };
      }

      body.querySelectorAll('[data-entry-mode]').forEach(btn => {
        btn.onclick = () => {
          chosenStartMode = btn.dataset.entryMode;
          body.querySelectorAll('[data-entry-mode]').forEach(b => b.classList.toggle('active', b === btn));
        };
      });

      if ($('btn-entry-continue') && lastNamed) {
        $('btn-entry-continue').onclick = () => {
          STUDENT.selectProfileById(lastNamed.id);
          finishAsStudent();
        };
      }

      body.querySelectorAll('[data-entry-pick]').forEach(btn => {
        btn.onclick = () => {
          STUDENT.selectProfileById(btn.dataset.entryPick);
          finishAsStudent();
        };
      });

      const submitNewName = () => {
        const val = $('entry-name-input').value;
        const res = STUDENT.switchOrCreateStudent(val);
        if (!res.ok) {
          const err = $('entry-err-box');
          err.textContent = `❌ ${res.error}`;
          err.classList.remove('hidden');
          return;
        }
        finishAsStudent();
      };

      $('btn-entry-start-new').onclick = submitNewName;
      $('entry-name-input').addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNewName();
        }
      });

      if ($('btn-entry-guest')) {
        $('btn-entry-guest').onclick = () => {
          finishAsStudent();
        };
      }

      $('btn-entry-teacher').onclick = () => {
        modal.classList.add('hidden');
        ensureTeacherGate(() => setUserRole('teacher'));
      };
    };

    renderEntryBody();
    modal.classList.remove('hidden');
  }

  /* ================= QUICK SHARE MODAL ================= */
  function getShareUrl() {
    if (window.location.protocol === 'https:' && !/localhost|127\.0\.0\.1/i.test(window.location.hostname)) {
      return window.location.origin + window.location.pathname;
    }
    return 'https://thanhthanh1990d.github.io/pha-he-sinh-hoc-12/';
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (e) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function openShareModal(duelMeta) {
    const isDuelShare = Boolean(duelMeta && (duelMeta.duelId || duelMeta.seed));
    const modal = $('share-modal');
    const titleEl = $('share-modal-title');
    const body = $('share-modal-body');
    const closeBtn = $('btn-close-share');
    if (!modal || !body) return;

    const closeModal = () => modal.classList.add('hidden');
    if (closeBtn) closeBtn.onclick = closeModal;
    modal.onclick = e => { if (e.target === modal) closeModal(); };

    const baseUrl = getShareUrl();
    const stu = STUDENT ? STUDENT.getActiveProfile() : null;
    const myName = stu && !stu.isGuest ? stu.displayName : 'Bạn cùng lớp';

    let url = baseUrl;
    let inviteText = '';
    if (isDuelShare) {
      if (titleEl) titleEl.textContent = '⚔️ Gửi Kèo Thách Đấu Sinh Học 12';
      const normalizedDuel = {
        duelId: duelMeta.duelId || duelMeta.seed,
        seed: duelMeta.seed || duelMeta.duelId,
        count: duelMeta.count || 6,
        scopeCaseId: duelMeta.scopeCaseId || 'all',
        creatorName: duelMeta.creatorName || myName,
        creatorScore: typeof duelMeta.creatorScore === 'number' ? duelMeta.creatorScore : undefined,
        creatorTotal: typeof duelMeta.creatorTotal === 'number' ? duelMeta.creatorTotal : undefined,
        creatorSec: typeof duelMeta.creatorSec === 'number' ? duelMeta.creatorSec : undefined
      };
      url = CLOUD && CLOUD.encodeDuelUrl ? CLOUD.encodeDuelUrl(baseUrl, normalizedDuel) : baseUrl;
      const scorePart = typeof normalizedDuel.creatorScore === 'number'
        ? `Mình vừa đạt ${normalizedDuel.creatorScore}/${normalizedDuel.creatorTotal || normalizedDuel.count} câu (${formatClock(normalizedDuel.creatorSec || 0)}) ở đề #${normalizedDuel.seed}! `
        : `Mình tạo kèo ${normalizedDuel.count} câu hỏi Phả hệ Sinh học 12 (mã #${normalizedDuel.seed})! `;
      inviteText = `⚔️ THÁCH ĐẤU SINH HỌC 12 từ ${normalizedDuel.creatorName}: ${scorePart}Bấm vào link để làm CÙNG ĐỀ và so tài ngay: ${url}`;
    } else {
      if (titleEl) titleEl.textContent = '📤 Chia sẻ Phả Hệ Sinh Học 12';
      const hasXp = Boolean(stu && stu.xp > 0);
      inviteText = hasXp
        ? `🧬 Mình đang đạt ${stu.rank.icon} Lv.${stu.rank.level} (${stu.rank.title} • ${stu.xp} XP) trên Phả Hệ Sinh Học 12! Cùng vào luyện tập & thi thử thách ngay tại: ${url}`
        : `🧬 Mời bạn cùng luyện tập & giải mã 40 sơ đồ phả hệ Sinh học 12 (Kết nối tri thức với cuộc sống) ngay tại: ${url}`;
    }

    const qrSvg = window.APP_QR
      ? window.APP_QR.toSvg(url, 144)
      : '';
    const fbShareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    const mailUrl = `mailto:?subject=${encodeURIComponent(isDuelShare ? 'Thách đấu Phả Hệ Sinh Học 12' : 'Phả Hệ Sinh Học 12 — Mô hình tương tác')}&body=${encodeURIComponent(inviteText)}`;

    body.innerHTML = `
      ${isDuelShare ? `
        <div class="duel-banner" style="margin-bottom:10px">
          <strong>⚔️ Mã đề đối kháng: #${escapeHtml(duelMeta.seed)}</strong>
          <div style="font-size:0.82rem;color:#7c2d12;margin-top:3px">
            Bạn bè mở link hoặc quét QR này sẽ làm <strong>chính xác bộ ${duelMeta.count || 6} câu hỏi giống hệt bạn</strong> để so điểm và thời gian!
          </div>
        </div>
      ` : '<p class="helper-text" style="margin-top:0;margin-bottom:8px">Gửi nhanh đường dẫn hoặc mã QR để bạn bè, học sinh cùng mở luyện tập:</p>'}

      <button type="button" id="btn-share-native" class="ctrl-btn export-primary" style="width:100%;justify-content:center;margin-bottom:10px">
        📲 Chia sẻ nhanh qua Zalo / Messenger / Thiết bị...
      </button>

      <div class="section-box" style="margin-bottom:10px">
        <strong style="display:block;margin-bottom:6px">${isDuelShare ? '🔗 Link phòng Thách đấu:' : '🔗 Đường dẫn trang web:'}</strong>
        <div class="practice-input-row">
          <input id="share-url-input" type="text" class="practice-input" value="${escapeHtml(url)}" readonly />
          <button type="button" id="btn-share-copy-url" class="small-btn primary-outline">📋 Sao chép link</button>
        </div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" id="btn-share-copy-invite" class="small-btn accent-outline">💬 Sao chép lời mời${isDuelShare ? ' thách đấu' : (stu && stu.xp > 0 ? ' kèm thành tích' : '')}</button>
          <a href="${fbShareUrl}" target="_blank" rel="noopener noreferrer" id="btn-share-fb" class="small-btn share-link-btn">📘 Facebook</a>
          <a href="${mailUrl}" id="btn-share-email" class="small-btn share-link-btn">📧 Email</a>
        </div>
        <div id="share-feedback" class="feedback-box success hidden" style="margin-top:8px"></div>
      </div>

      ${qrSvg ? `
        <div class="share-qr-card">
          <div id="share-qr-svg-wrap" class="share-qr-svg-wrap">${qrSvg}</div>
          <div>
            <strong>📱 Quét mã QR bằng Camera</strong>
            <p class="helper-text" style="margin:4px 0 0">${isDuelShare ? 'Bạn bè ngồi cạnh chỉ cần giơ camera quét mã QR là vào ngay đúng kèo thách đấu này!' : 'Đưa điện thoại quét trực tiếp mã QR này để mở ngay không cần gõ địa chỉ web.'}</p>
          </div>
        </div>
      ` : ''}
    `;

    const showShareFeedback = msg => {
      const fb = $('share-feedback');
      if (!fb) return;
      fb.textContent = msg;
      fb.classList.remove('hidden');
    };

    $('btn-share-native').onclick = async () => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: isDuelShare ? 'Thách đấu Phả Hệ Sinh Học 12' : 'Phả Hệ Sinh Học 12 — Kết nối tri thức với cuộc sống',
            text: inviteText,
            url
          });
          ANALYTICS.trackShare(isDuelShare ? 'duel_web_share' : 'web_share_api');
          showShareFeedback('✅ Đã mở bảng chia sẻ hệ thống!');
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      const ok = await copyTextToClipboard(inviteText);
      ANALYTICS.trackShare(isDuelShare ? 'duel_clipboard' : 'clipboard_fallback');
      showShareFeedback(ok
        ? '✅ Trình duyệt chưa hỗ trợ chia sẻ trực tiếp — đã sao chép sẵn lời mời & link để bạn dán vào Zalo/Messenger!'
        : '⚠️ Vui lòng nhấn giữ ô link phía trên để sao chép.');
    };

    $('btn-share-copy-url').onclick = async () => {
      const inp = $('share-url-input');
      if (inp) inp.select();
      const ok = await copyTextToClipboard(url);
      ANALYTICS.trackShare(isDuelShare ? 'duel_copy_url' : 'copy_url');
      showShareFeedback(ok ? '✅ Đã sao chép đường dẫn!' : '⚠️ Vui lòng sao chép thủ công từ ô phía trên.');
    };

    $('btn-share-copy-invite').onclick = async () => {
      const ok = await copyTextToClipboard(inviteText);
      ANALYTICS.trackShare(isDuelShare ? 'duel_copy_invite' : 'copy_invite');
      showShareFeedback(ok ? '✅ Đã sao chép lời mời kèm link — bạn chỉ cần dán gửi bạn bè!' : '⚠️ Không thể tự sao chép, vui lòng sao chép link phía trên.');
    };

    $('btn-share-fb').onclick = () => ANALYTICS.trackShare('facebook');
    $('btn-share-email').onclick = () => ANALYTICS.trackShare('email');

    modal.classList.remove('hidden');
  }

  /* ================= TOP 10 LEADERBOARD & DUEL ARENA ================= */
  async function fetchMergedTop10() {
    const active = STUDENT ? STUDENT.getActiveProfile() : null;
    if (CLOUD && CLOUD.isReady()) {
      await CLOUD.syncLeaderboardEntry({ skipIfZero: true });
    }
    const cloudRes = (CLOUD && CLOUD.isReady())
      ? await CLOUD.fetchTop10Leaderboard()
      : { ok: false, items: [], isPermissionError: false };

    const map = new Map();
    const putItem = item => {
      const nameKey = String(item.nickname || '').trim().toLowerCase();
      if (!nameKey) return;
      const existing = map.get(nameKey);
      if (!existing || (item.xp || 0) > (existing.xp || 0)) {
        map.set(nameKey, item);
      }
    };

    if (cloudRes.ok && Array.isArray(cloudRes.items)) {
      cloudRes.items.forEach(d => putItem({
        docId: d.docId || d.nickname,
        nickname: d.nickname || 'Học sinh',
        xp: Number(d.xp) || 0,
        level: Number(d.level) || 1,
        rankTitle: d.rankTitle || 'Tập sự Di truyền',
        rankBadge: d.rankBadge || '🌱',
        completedVariants: Number(d.completedVariants) || 0,
        duelWins: Number(d.duelWins) || 0,
        bestChallengeScore: typeof d.bestChallengeScore === 'number' ? d.bestChallengeScore : null,
        bestChallengeTotal: typeof d.bestChallengeTotal === 'number' ? d.bestChallengeTotal : null,
        bestChallengeSec: typeof d.bestChallengeSec === 'number' ? d.bestChallengeSec : null,
        updatedDate: d.updatedDate || '',
        updatedMs: Number(d.updatedMs) || 0,
        isCloud: true
      }));
    }

    if (STUDENT) {
      STUDENT.getAllProfiles().forEach(p => {
        if (p.isGuest && !(p.xp > 0)) return;
        putItem({
          docId: `local_${p.id}`,
          nickname: p.displayName,
          xp: Number(p.xp) || 0,
          level: p.rank ? p.rank.level : 1,
          rankTitle: p.rank ? p.rank.title : 'Tập sự Di truyền',
          rankBadge: p.rank ? (p.rank.icon || p.rank.badge || '🌱') : '🌱',
          completedVariants: Array.isArray(p.completedVariants) ? p.completedVariants.length : 0,
          duelWins: Number(p.duelWins) || 0,
          bestChallengeScore: typeof p.bestChallengeScore === 'number' ? p.bestChallengeScore : null,
          bestChallengeTotal: typeof p.bestChallengeTotal === 'number' ? p.bestChallengeTotal : null,
          bestChallengeSec: typeof p.bestChallengeSec === 'number' ? p.bestChallengeSec : null,
          updatedDate: (p.updatedAt || '').slice(0, 10),
          updatedMs: p.updatedAt ? new Date(p.updatedAt).getTime() : 0,
          isCloud: false
        });
      });
    }

    const activeName = active && !active.isGuest ? String(active.displayName || '').trim().toLowerCase() : '';
    const items = Array.from(map.values())
      .map(it => ({
        ...it,
        isMe: Boolean(activeName && String(it.nickname || '').trim().toLowerCase() === activeName)
      }))
      .sort((a, b) => (b.xp - a.xp) || (b.duelWins - a.duelWins) || (b.updatedMs - a.updatedMs))
      .slice(0, 10);

    return {
      items,
      source: cloudRes.ok ? 'cloud' : 'local',
      isPermissionError: Boolean(cloudRes.isPermissionError),
      todayLabel: new Date().toLocaleDateString('vi-VN')
    };
  }

  function renderTop10PanelInto(containerEl, data, { compact = false, onDuelStarted = null } = {}) {
    if (!containerEl) return;
    const { items, source, isPermissionError, todayLabel } = data;
    const medals = ['🥇', '🥈', '🥉'];

    const sourceBadge = source === 'cloud'
      ? `<span class="badge green">☁️ Toàn cầu • Cập nhật hằng ngày (${escapeHtml(todayLabel)})</span>`
      : `<span class="badge amber">${isPermissionError ? '📱 Trên thiết bị (chờ GV bật Rules Cloud)' : '📱 Trên thiết bị • Cập nhật hằng ngày'}</span>`;

    containerEl.innerHTML = `
      <div class="top10-panel" ${compact ? '' : 'style="margin-top:0;border:none;padding:0;box-shadow:none"'}>
        <div class="top10-head">
          <h3>🏆 Top 10 Thành Tích Cao Nhất</h3>
          <div class="top10-meta">
            ${sourceBadge}
            <button type="button" class="small-btn" data-top10-refresh="1">🔄 Làm mới</button>
          </div>
        </div>
        ${items.length ? `
          <div class="top10-list">
            ${items.map((item, idx) => {
              const posHtml = idx < 3 ? medals[idx] : `#${idx + 1}`;
              const bestTxt = item.bestChallengeScore !== null && item.bestChallengeTotal
                ? ` • Kỷ lục: ${item.bestChallengeScore}/${item.bestChallengeTotal}`
                : '';
              const duelTxt = item.duelWins > 0 ? ` • ⚔️ ${item.duelWins} thắng` : '';
              return `
                <div class="top10-row ${idx < 3 ? `rank-${idx + 1}` : ''} ${item.isMe ? 'is-me' : ''}">
                  <div class="top10-pos">${posHtml}</div>
                  <div class="top10-user">
                    <div class="top10-name">
                      ${escapeHtml(item.nickname)} ${item.isMe ? '<span class="badge blue">Bạn</span>' : ''}
                    </div>
                    <div class="top10-sub">
                      <span>${escapeHtml(item.rankBadge || '🧬')} Lv.${item.level} ${escapeHtml(item.rankTitle)}</span>
                      <span>${escapeHtml(bestTxt)}${escapeHtml(duelTxt)}</span>
                    </div>
                  </div>
                  <div class="top10-xp">${item.xp} XP</div>
                  ${!item.isMe ? `
                    <button type="button" class="duel-btn" data-duel-idx="${idx}" title="Thi Thử thách để phá kỷ lục của ${escapeHtml(item.nickname)}">
                      ⚔️ Thách đấu
                    </button>
                  ` : '<span class="pill top10-me-pill">Hạng của bạn</span>'}
                </div>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="section-box" style="text-align:center;color:#475569">
            Chưa có học sinh nào ghi điểm XP. Hãy bắt đầu giải mã sơ đồ hoặc thi ⏱️ Thử thách để ghi danh lên Top 10 hôm nay!
          </div>
        `}
      </div>
    `;

    const refreshBtn = containerEl.querySelector('[data-top10-refresh]');
    if (refreshBtn) {
      refreshBtn.onclick = async () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = '⏳ Đang tải...';
        const fresh = await fetchMergedTop10();
        renderTop10PanelInto(containerEl, fresh, { compact, onDuelStarted });
      };
    }

    containerEl.querySelectorAll('[data-duel-idx]').forEach(btn => {
      btn.onclick = () => {
        const target = items[Number(btn.dataset.duelIdx)];
        if (!target) return;
        if (onDuelStarted) onDuelStarted();
        startTop10Duel(target);
      };
    });
  }

  async function openLeaderboardModal() {
    const modal = $('leaderboard-modal');
    const body = $('leaderboard-modal-body');
    const closeBtn = $('btn-close-leaderboard');
    if (!modal || !body) return;

    const closeModal = () => modal.classList.add('hidden');
    if (closeBtn) closeBtn.onclick = closeModal;
    modal.onclick = e => { if (e.target === modal) closeModal(); };

    body.innerHTML = '<div class="section-box" style="text-align:center">⏳ Đang đồng bộ Bảng xếp hạng Top 10...</div>';
    modal.classList.remove('hidden');

    const data = await fetchMergedTop10();
    renderTop10PanelInto(body, data, {
      compact: false,
      onDuelStarted: closeModal
    });
  }

  function applyIncomingDuel(duelInfo) {
    if (!duelInfo || !duelInfo.seed) return;
    const ch = state.challenge;
    ch.phase = 'setup';
    ch.count = duelInfo.count || 6;
    ch.scopeCaseId = duelInfo.scopeCaseId || 'all';
    ch.seed = duelInfo.seed;
    ch.duel = {
      type: 'link',
      duelId: duelInfo.duelId || duelInfo.seed,
      seed: duelInfo.seed,
      count: ch.count,
      scopeCaseId: ch.scopeCaseId,
      targetName: duelInfo.creatorName || 'Người thách đấu',
      creatorScore: duelInfo.creatorScore,
      creatorTotal: duelInfo.creatorTotal,
      creatorSec: duelInfo.creatorSec,
      roomEntries: null
    };
    if (CLOUD && CLOUD.isReady() && duelInfo.duelId) {
      CLOUD.fetchDuelRoom(duelInfo.duelId).then(res => {
        if (res.ok && res.room && ch.duel && ch.duel.duelId === duelInfo.duelId) {
          ch.duel.roomEntries = res.room.entries || [];
          if (state.appMode === 'challenge' && ch.phase === 'setup') {
            renderChallengeView();
          }
        }
      });
    }
  }

  function startTop10Duel(target) {
    const ch = state.challenge;
    const seed = CHALLENGE ? CHALLENGE.makeDuelSeed() : `SH12-${Date.now().toString(36)}`;
    const count = ch.count || 6;
    const targetPct = target.bestChallengeScore !== null && target.bestChallengeTotal
      ? Math.round((target.bestChallengeScore / target.bestChallengeTotal) * 100)
      : Math.min(85, Math.max(67, 60 + Math.floor((target.level || 1) * 4)));
    ch.seed = seed;
    ch.duel = {
      type: 'top10',
      duelId: seed,
      seed,
      count,
      scopeCaseId: ch.scopeCaseId || 'all',
      targetName: target.nickname,
      targetXp: target.xp,
      targetLevel: target.level,
      targetBadge: target.rankBadge || '🧬',
      targetRankTitle: target.rankTitle || '',
      targetPct,
      creatorScore: target.bestChallengeScore,
      creatorTotal: target.bestChallengeTotal,
      creatorSec: target.bestChallengeSec
    };
    setAppMode('challenge');
    startChallengeRun();
  }

  /* ================= CHALLENGE TIMED TEST MODE ================= */
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function startChallengeRun() {
    if (!CHALLENGE) return;
    const ch = state.challenge;
    if (!ch.seed) {
      ch.seed = CHALLENGE.makeDuelSeed();
    }
    ch.duelOutcome = null;
    ch.questions = CHALLENGE.generateChallengeSet({
      DATA,
      ENGINE,
      count: ch.count,
      scopeCaseId: ch.scopeCaseId,
      seed: ch.seed
    });
    ch.currentIndex = 0;
    ch.answers = {};
    ch.results = [];
    ch.phase = 'running';
    ch.startedAt = Date.now();
    startChallengeQuestionTimer();
    renderChallengeView();
  }

  function startChallengeQuestionTimer() {
    stopChallengeTimer();
    const ch = state.challenge;
    const q = ch.questions[ch.currentIndex];
    if (!q) return;
    ch.timeLeft = q.timeLimit || 45;
    ch.timerId = setInterval(() => {
      ch.timeLeft -= 1;
      const clockEl = $('ch-timer-pill');
      const fillEl = $('ch-timer-fill');
      if (clockEl) {
        clockEl.textContent = `⏱️ ${formatClock(ch.timeLeft)}`;
        clockEl.classList.toggle('warning', ch.timeLeft <= 15 && ch.timeLeft > 8);
        clockEl.classList.toggle('danger', ch.timeLeft <= 8);
      }
      if (fillEl) {
        const pct = Math.max(0, Math.round((ch.timeLeft / (q.timeLimit || 45)) * 100));
        fillEl.style.width = `${pct}%`;
        fillEl.classList.toggle('danger', ch.timeLeft <= 8);
      }
      if (ch.timeLeft <= 0) {
        advanceChallengeQuestion();
      }
    }, 1000);
  }

  function advanceChallengeQuestion() {
    stopChallengeTimer();
    const ch = state.challenge;
    if (ch.currentIndex < ch.questions.length - 1) {
      ch.currentIndex += 1;
      startChallengeQuestionTimer();
      renderChallengeView();
    } else {
      finishChallengeRun();
    }
  }

  async function finishChallengeRun() {
    stopChallengeTimer();
    const ch = state.challenge;
    ch.finishedAt = Date.now();
    ch.phase = 'finished';
    ch.results = ch.questions.map((q, idx) => {
      const graded = CHALLENGE.gradeQuestion(ENGINE, q, ch.answers[idx]);
      return { q, ...graded };
    });

    const correctCount = ch.results.filter(r => r.isCorrect).length;
    const total = ch.results.length || 1;
    const pct = Math.round((correctCount / total) * 100);
    const secsUsed = Math.max(1, Math.round((ch.finishedAt - ch.startedAt) / 1000));
    ch.secsUsed = secsUsed;

    let duelBonus = 0;
    let duelOutcome = null;
    if (ch.duel) {
      if (ch.duel.type === 'top10') {
        const targetPct = ch.duel.targetPct || 70;
        const won = pct > targetPct || (pct === targetPct && (!ch.duel.creatorSec || secsUsed <= ch.duel.creatorSec));
        const tied = !won && pct === targetPct;
        duelBonus = won ? 30 : (tied ? 15 : 0);
        duelOutcome = {
          won,
          tied,
          targetPct,
          label: won
            ? `🏆 CHIẾN THẮNG! Bạn vượt qua kèo của ${ch.duel.targetName} (+30 XP)`
            : (tied ? `🤝 HÒA KÈO với ${ch.duel.targetName} (+15 XP)` : `💪 Chưa vượt mốc ${targetPct}% của ${ch.duel.targetName} — hãy thử lại!`)
        };
      } else if (ch.duel.type === 'link') {
        if (typeof ch.duel.creatorScore === 'number') {
          const oppTotal = ch.duel.creatorTotal || total;
          const oppPct = Math.round((ch.duel.creatorScore / oppTotal) * 100);
          const oppSec = ch.duel.creatorSec || 9999;
          const won = pct > oppPct || (pct === oppPct && secsUsed < oppSec);
          const tied = pct === oppPct && secsUsed === oppSec;
          duelBonus = won ? 30 : (tied ? 15 : 0);
          duelOutcome = {
            won,
            tied,
            targetPct: oppPct,
            label: won
              ? `🏆 CHIẾN THẮNG! Bạn đánh bại ${ch.duel.targetName} (${correctCount}/${total} vs ${ch.duel.creatorScore}/${oppTotal}) (+30 XP)`
              : (tied ? `🤝 HÒA CHÍNH XÁC với ${ch.duel.targetName} (+15 XP)` : `💪 ${ch.duel.targetName} đang dẫn trước (${ch.duel.creatorScore}/${oppTotal} • ${formatClock(oppSec)}) — thử lại nhé!`)
          };
        } else {
          duelBonus = 10;
          duelOutcome = {
            won: true,
            tied: false,
            targetPct: pct,
            label: `⚔️ Đã lập kỷ lục phòng #${ch.duel.seed}: ${correctCount}/${total} (${formatClock(secsUsed)}) — gửi link cho bạn bè cùng phá!`
          };
        }
      }
    }

    const xpGain = correctCount * 12 + (pct >= 80 ? 25 : 0) + duelBonus;
    ch.xpEarned = xpGain;
    ch.duelOutcome = duelOutcome;

    playAnswerEffect(pct >= 50, $('challenge-container'));
    ANALYTICS.trackChallengeResult(correctCount, total, ch.scopeCaseId);

    let updatedProfile = null;
    if (STUDENT) {
      const res = STUDENT.recordChallengeBonus(
        xpGain,
        ch.duel ? `Hoàn thành Thách đấu ${correctCount}/${total} câu` : `Hoàn thành Thử thách ${correctCount}/${total} câu (${pct}%)`,
        {
          score: correctCount,
          total,
          secsUsed,
          duelWon: Boolean(duelOutcome && duelOutcome.won && ch.duel && (ch.duel.type === 'top10' || typeof ch.duel.creatorScore === 'number'))
        }
      );
      updatedProfile = res.profile;
      renderStudentPill();
      if (res.awarded) showXpToast(res);
    }

    if (CLOUD && CLOUD.isReady()) {
      syncLeaderboardSilent({
        duelWins: updatedProfile ? (updatedProfile.duelWins || 0) : 0,
        bestChallengeScore: updatedProfile && typeof updatedProfile.bestChallengeScore === 'number' ? updatedProfile.bestChallengeScore : correctCount,
        bestChallengeTotal: updatedProfile && typeof updatedProfile.bestChallengeTotal === 'number' ? updatedProfile.bestChallengeTotal : total,
        bestChallengeSec: updatedProfile && typeof updatedProfile.bestChallengeSec === 'number' ? updatedProfile.bestChallengeSec : secsUsed
      });
      if (ch.duel && ch.duel.type === 'link' && ch.duel.duelId) {
        const nick = updatedProfile ? updatedProfile.displayName : 'Khách';
        const roomRes = await CLOUD.submitDuelEntry(ch.duel, {
          playerKey: updatedProfile ? updatedProfile.id : `guest_${nick}`,
          nickname: nick,
          score: correctCount,
          total,
          pct,
          elapsedSec: secsUsed,
          finishedMs: Date.now()
        });
        if (roomRes.ok && Array.isArray(roomRes.entries)) {
          ch.duel.roomEntries = roomRes.entries;
        }
      }
    }
    renderChallengeView();
  }

  function renderChallengeView() {
    const container = $('challenge-container');
    if (!container || !CHALLENGE) return;
    const ch = state.challenge;

    if (ch.phase === 'setup') {
      const activeDuel = ch.duel;
      container.innerHTML = `
        <div class="ch-setup-card" style="max-width:920px">
          ${activeDuel ? `
            <div class="duel-banner">
              <div class="duel-banner-head">
                <div>
                  <div style="font-weight:800;color:#9a3412;font-size:1rem">⚔️ Sẵn sàng Thách Đấu: Đối thủ ${escapeHtml(activeDuel.targetName)}</div>
                  <div style="font-size:0.84rem;color:#7c2d12;margin-top:3px">
                    Mã đề đồng bộ: <strong>#${escapeHtml(activeDuel.seed)}</strong> • <strong>${ch.count} câu hỏi</strong>
                    ${activeDuel.creatorScore !== null && activeDuel.creatorScore !== undefined ? ` • Thành tích đối thủ: <strong>${activeDuel.creatorScore}/${activeDuel.creatorTotal || ch.count}</strong> (${formatClock(activeDuel.creatorSec || 0)})` : ''}
                  </div>
                </div>
                <button type="button" id="btn-ch-cancel-duel" class="small-btn">✕ Đổi chế độ thường</button>
              </div>
            </div>
          ` : ''}
          <div class="title-row" style="margin-bottom:8px">
            <h2 style="margin:0">⏱️ Chế độ Thử thách — Kiểm tra & Thách đấu</h2>
            <span class="badge purple">Không hiện đáp án trước khi nộp bài</span>
          </div>
          <p class="helper-text">Mỗi câu hỏi có giới hạn thời gian riêng (<strong>45–75 giây</strong> tùy độ khó). Hoàn thành hết bài test để xem toàn bộ đáp án đúng, nhận điểm XP và so tài với Top 10 hoặc gửi kèo Thách đấu cho bạn bè!</p>

          <div class="ch-setup-grid">
            <label class="export-field">
              <span>Số lượng câu hỏi:</span>
              <select id="ch-count-sel" class="compact-select" ${activeDuel && activeDuel.type === 'link' ? 'disabled' : ''}>
                <option value="5" ${ch.count === 5 ? 'selected' : ''}>5 câu (Nhanh ~4 phút)</option>
                <option value="6" ${ch.count === 6 ? 'selected' : ''}>6 câu (Tiêu chuẩn ~5 phút)</option>
                <option value="8" ${ch.count === 8 ? 'selected' : ''}>8 câu (Nâng cao ~7 phút)</option>
                <option value="10" ${ch.count === 10 ? 'selected' : ''}>10 câu (Tổng ôn ~9 phút)</option>
              </select>
            </label>
            <label class="export-field">
              <span>Phạm vi chuyên đề:</span>
              <select id="ch-scope-sel" class="compact-select" ${activeDuel && activeDuel.type === 'link' ? 'disabled' : ''}>
                <option value="all" ${ch.scopeCaseId === 'all' ? 'selected' : ''}>🎲 Tổng hợp ngẫu nhiên cả 10 bệnh</option>
                ${DATA.cases.map(c => `<option value="${c.id}" ${ch.scopeCaseId === c.id ? 'selected' : ''}>${escapeHtml(c.shortName)}</option>`).join('')}
              </select>
            </label>
          </div>

          <div class="section-box" style="margin-bottom:14px">
            <strong>📋 Quy tắc Thử thách & Thách đấu:</strong>
            <ul style="margin:6px 0 0;padding-left:20px;font-size:0.88rem;color:#334155">
              <li>Khi chọn đáp án, hệ thống chỉ ghi nhận lựa chọn (chưa báo Đúng/Sai ngay).</li>
              <li><strong>+12 XP</strong> mỗi câu đúng (+<strong>25 XP</strong> thưởng khi đạt ≥80% • +<strong>30 XP</strong> khi thắng kèo ⚔️ Thách đấu!).</li>
              <li>Bấm <strong>⚔️ Tạo kèo gửi bạn</strong> để tạo link/QR cùng bộ câu hỏi giống hệt nhau và so tài với bạn bè.</li>
            </ul>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" id="btn-ch-start" class="ctrl-btn export-primary">${activeDuel ? '⚔️ Bắt đầu trận Thách đấu ngay' : '🚀 Bắt đầu làm bài Thử thách'}</button>
            <button type="button" id="btn-ch-create-duel" class="small-btn accent-outline">⚔️ Tạo kèo gửi bạn</button>
            <button type="button" id="btn-ch-back-practice" class="small-btn">📘 Quay lại Luyện tập</button>
          </div>

          <div id="ch-top10-wrap">
            <div class="top10-panel" style="text-align:center;color:#475569">⏳ Đang tải Bảng xếp hạng Top 10...</div>
          </div>
        </div>
      `;

      $('ch-count-sel').onchange = e => { ch.count = Number(e.target.value) || 6; };
      $('ch-scope-sel').onchange = e => { ch.scopeCaseId = e.target.value; };
      if ($('btn-ch-cancel-duel')) {
        $('btn-ch-cancel-duel').onclick = () => {
          ch.duel = null;
          ch.seed = '';
          renderChallengeView();
        };
      }
      $('btn-ch-start').onclick = () => {
        if (!ch.duel) ch.seed = CHALLENGE ? CHALLENGE.makeDuelSeed() : '';
        startChallengeRun();
      };
      $('btn-ch-create-duel').onclick = () => {
        const seed = CHALLENGE ? CHALLENGE.makeDuelSeed() : `SH12-${Date.now().toString(36)}`;
        const stu = STUDENT ? STUDENT.getActiveProfile() : null;
        const duelMeta = {
          duelId: seed,
          seed,
          count: ch.count || 6,
          scopeCaseId: ch.scopeCaseId || 'all',
          creatorName: stu && !stu.isGuest ? stu.displayName : 'Bạn cùng lớp'
        };
        if (CLOUD && CLOUD.isReady()) {
          CLOUD.saveDuelRoom(duelMeta);
        }
        ch.seed = seed;
        ch.duel = { type: 'link', ...duelMeta, targetName: 'Phòng bạn tạo' };
        openShareModal(duelMeta);
      };
      $('btn-ch-back-practice').onclick = () => setAppMode('practice');

      const top10Wrap = $('ch-top10-wrap');
      fetchMergedTop10().then(data => {
        if (document.body.contains(top10Wrap)) {
          renderTop10PanelInto(top10Wrap, data, { compact: true });
        }
      });
      return;
    }

    if (ch.phase === 'running') {
      const q = ch.questions[ch.currentIndex];
      const curAns = ch.answers[ch.currentIndex];
      const pct = Math.max(0, Math.round((ch.timeLeft / (q.timeLimit || 45)) * 100));
      const isLast = ch.currentIndex === ch.questions.length - 1;

      container.innerHTML = `
        ${ch.duel ? `
          <div class="duel-banner" style="margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <strong>⚔️ Đang thách đấu: ${escapeHtml(ch.duel.targetName)}</strong>
              <span class="pill">Mã đề #${escapeHtml(ch.seed)}</span>
            </div>
          </div>
        ` : ''}
        <div class="ch-header-bar">
          <div class="ch-header-top">
            <div class="title-row">
              <span class="badge purple">Câu ${ch.currentIndex + 1}/${ch.questions.length}</span>
              <span class="pill">${escapeHtml(q.kindLabel)}</span>
            </div>
            <div id="ch-timer-pill" class="ch-timer-pill ${ch.timeLeft <= 8 ? 'danger' : (ch.timeLeft <= 15 ? 'warning' : '')}">
              ⏱️ ${formatClock(ch.timeLeft)}
            </div>
          </div>
          <div class="ch-timer-track">
            <div id="ch-timer-fill" class="ch-timer-fill ${ch.timeLeft <= 8 ? 'danger' : ''}" style="width:${pct}%"></div>
          </div>
        </div>

        <div class="ch-stage-grid">
          <div class="ch-svg-card">
            <div class="section-title-row" style="margin-bottom:8px">
              <strong>Sơ đồ phả hệ tham chiếu</strong>
              <span class="pill">Mẫu #${q.variantIndex + 1}</span>
            </div>
            <div class="svg-wrapper">
              ${buildCleanWorksheetSvg(q.variantCase, false, q.highlightId)}
            </div>
          </div>

          <div class="ch-qa-card">
            <div style="font-size:0.98rem;font-weight:700;margin-bottom:12px;line-height:1.5">${q.prompt}</div>
            ${q.inputType === 'prob' ? `
              <div class="practice-input-row" style="margin-bottom:12px">
                <input type="text" id="ch-prob-input" class="practice-input ${String(curAns || '').trim() ? 'selected-pending' : ''}" value="${escapeHtml(curAns || '')}" placeholder="Nhập phân số (VD: 1/4) hoặc % (VD: 25%)" autocomplete="off" />
              </div>
              <p class="helper-text">Đáp án của bạn được lưu tự động và sẽ chấm điểm khi nộp bài.</p>
            ` : `
              <div>
                ${q.options.map(opt => `
                  <button type="button" class="ch-option-btn ${String(curAns) === String(opt.value) ? 'selected-pending' : ''}" data-ch-opt="${escapeHtml(opt.value)}">
                    ${escapeHtml(opt.label)}
                  </button>
                `).join('')}
              </div>
            `}
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
              <button type="button" id="btn-ch-quit" class="small-btn danger-outline">✕ Hủy bài</button>
              <button type="button" id="btn-ch-next" class="ctrl-btn export-primary">
                ${isLast ? '🏁 Nộp bài & Xem đáp án' : 'Câu tiếp theo →'}
              </button>
            </div>
          </div>
        </div>
      `;

      if (q.inputType === 'prob') {
        const inp = $('ch-prob-input');
        inp.addEventListener('input', () => {
          ch.answers[ch.currentIndex] = inp.value;
          inp.classList.toggle('selected-pending', Boolean(inp.value.trim()));
        });
        inp.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); advanceChallengeQuestion(); }
        });
        setTimeout(() => inp.focus(), 40);
      } else {
        container.querySelectorAll('[data-ch-opt]').forEach(btn => {
          btn.onclick = () => {
            ch.answers[ch.currentIndex] = btn.dataset.chOpt;
            container.querySelectorAll('[data-ch-opt]').forEach(b => b.classList.toggle('selected-pending', b === btn));
          };
        });
      }

      $('btn-ch-next').onclick = advanceChallengeQuestion;
      $('btn-ch-quit').onclick = () => {
        stopChallengeTimer();
        ch.phase = 'setup';
        renderChallengeView();
      };
      return;
    }

    // Finished Phase: Show Score + Duel VS Card + All Correct Answers & Explanations
    const correctCount = ch.results.filter(r => r.isCorrect).length;
    const total = ch.results.length || 1;
    const pct = Math.round((correctCount / total) * 100);
    const secsUsed = ch.secsUsed || Math.max(1, Math.round((ch.finishedAt - ch.startedAt) / 1000));
    const stuActive = STUDENT ? STUDENT.getActiveProfile() : null;
    const myNick = stuActive && !stuActive.isGuest ? stuActive.displayName : 'Bạn';
    const hasOppScore = Boolean(ch.duel && typeof ch.duel.creatorScore === 'number');
    const oppTotal = ch.duel ? (ch.duel.creatorTotal || total) : total;
    const roomEntries = (ch.duel && Array.isArray(ch.duel.roomEntries)) ? ch.duel.roomEntries : [];

    container.innerHTML = `
      <div class="ch-setup-card" style="max-width:920px">
        <div class="student-rank-hero" style="margin-bottom:16px">
          <div class="student-hero-top">
            <div>
              <div style="font-size:1.25rem;font-weight:800">🏁 Kết quả Thử thách: ${correctCount}/${total} câu đúng (${pct}%)</div>
              <div style="font-size:0.88rem;color:#bae6fd;margin-top:4px">Thời gian làm bài: ${formatClock(secsUsed)} • Thưởng: <strong>+${ch.xpEarned} XP</strong></div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" id="btn-ch-share-duel" class="ctrl-btn" style="background:linear-gradient(135deg,#f97316,#dc2626)">⚔️ Thách bạn thi lại đề này</button>
              <button type="button" id="btn-ch-retry" class="ctrl-btn export-primary">🔄 Thử thách mới</button>
              <button type="button" id="btn-ch-to-practice" class="ctrl-btn" style="background:rgba(255,255,255,0.2)">📘 Về Luyện tập</button>
            </div>
          </div>
        </div>

        ${ch.duelOutcome ? `
          <div class="duel-banner">
            <div style="font-weight:800;font-size:1rem;color:#9a3412">${escapeHtml(ch.duelOutcome.label)}</div>
            <div class="duel-vs-grid">
              <div class="duel-side-card ${ch.duelOutcome.won ? 'winner' : ''}">
                <div style="font-size:0.8rem;color:#475569">Người chơi hiện tại</div>
                <div style="font-weight:800;font-size:1rem;margin:2px 0">${escapeHtml(myNick)}</div>
                <div style="font-weight:800;color:#1d4ed8;font-size:1.1rem">${correctCount}/${total} (${pct}%)</div>
                <div style="font-size:0.8rem;color:#475569">⏱️ ${formatClock(secsUsed)}</div>
              </div>
              <div class="duel-vs-badge">VS</div>
              <div class="duel-side-card ${!ch.duelOutcome.won && !ch.duelOutcome.tied ? 'winner' : ''}">
                <div style="font-size:0.8rem;color:#475569">Đối thủ thách đấu</div>
                <div style="font-weight:800;font-size:1rem;margin:2px 0">${escapeHtml(ch.duel.targetName)}</div>
                <div style="font-weight:800;color:#dc2626;font-size:1.1rem">${hasOppScore ? `${ch.duel.creatorScore}/${oppTotal} (${Math.round((ch.duel.creatorScore / oppTotal) * 100)}%)` : `Mốc ${ch.duelOutcome.targetPct}%`}</div>
                <div style="font-size:0.8rem;color:#475569">${ch.duel.creatorSec ? `⏱️ ${formatClock(ch.duel.creatorSec)}` : `🏆 ${ch.duel.targetXp || 0} XP`}</div>
              </div>
            </div>
            ${roomEntries.length > 1 ? `
              <div class="section-box" style="margin-top:8px;background:#fff">
                <strong style="font-size:0.86rem">📊 Bảng xếp hạng Phòng Thách đấu #${escapeHtml(ch.duel.seed)}:</strong>
                <div style="margin-top:6px;display:grid;gap:4px">
                  ${roomEntries.slice(0, 6).map((e, idx) => `
                    <div style="display:flex;justify-content:space-between;font-size:0.84rem;padding:4px 8px;background:#f8fafc;border-radius:6px">
                      <span><strong>#${idx + 1} ${escapeHtml(e.nickname)}</strong></span>
                      <span>${e.score}/${e.total} (${e.pct}%) • ⏱️ ${formatClock(e.elapsedSec)}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <h3 style="margin:0 0 12px">🔑 Đáp án đúng & Giải thích chi tiết từng câu</h3>
        ${ch.results.map((r, idx) => `
          <div class="ch-review-item ${r.isCorrect ? 'ok' : 'bad'}">
            <div class="section-title-row" style="margin-bottom:6px">
              <strong>Câu ${idx + 1}: ${escapeHtml(r.q.kindLabel)} (${escapeHtml(r.q.caseName)})</strong>
              <span class="badge ${r.isCorrect ? 'green' : 'amber'}">${r.isCorrect ? '✅ Chính xác' : (r.timedOutOrEmpty ? '⌛ Chưa trả lời / Hết giờ' : '❌ Chưa đúng')}</span>
            </div>
            <div style="font-size:0.9rem;margin-bottom:6px">${r.q.prompt}</div>
            <div style="font-size:0.86rem;margin-bottom:4px">
              • Bạn chọn: <strong>${escapeHtml(r.userDisplay)}</strong> &nbsp;|&nbsp; Đáp án đúng: <strong style="color:#15803d">${escapeHtml(r.q.correctLabel)}</strong>
            </div>
            <div style="font-size:0.85rem;color:#334155"><strong>💡 Giải thích:</strong> ${r.q.explain}</div>
          </div>
        `).join('')}
      </div>
    `;

    $('btn-ch-share-duel').onclick = () => {
      const seed = ch.seed || (CHALLENGE ? CHALLENGE.makeDuelSeed() : `SH12-${Date.now().toString(36)}`);
      const duelMeta = {
        duelId: seed,
        seed,
        count: total,
        scopeCaseId: ch.scopeCaseId || 'all',
        creatorName: myNick,
        creatorScore: correctCount,
        creatorTotal: total,
        creatorSec: secsUsed
      };
      if (CLOUD && CLOUD.isReady()) {
        CLOUD.saveDuelRoom(duelMeta, {
          playerKey: stuActive ? stuActive.id : `guest_${myNick}`,
          nickname: myNick,
          score: correctCount,
          total,
          pct,
          elapsedSec: secsUsed,
          finishedMs: Date.now()
        });
      }
      openShareModal(duelMeta);
    };
    $('btn-ch-retry').onclick = () => {
      ch.phase = 'setup';
      ch.duel = null;
      ch.seed = '';
      renderChallengeView();
    };
    $('btn-ch-to-practice').onclick = () => {
      ch.phase = 'setup';
      ch.duel = null;
      ch.seed = '';
      setAppMode('practice');
    };
  }

  /* ================= ONBOARDING GUIDED TOUR ================= */
  function clearTourFocus() {
    document.querySelectorAll('.tour-focus').forEach(el => el.classList.remove('tour-focus'));
  }

  function openOnboardingTour() {
    const overlay = $('tour-modal');
    const card = $('tour-card');
    if (!overlay || !card) return;

    if (state.appMode !== 'practice') {
      setAppMode('practice');
    }

    const steps = [
      {
        title: '1. Chọn bệnh & Đổi ngẫu nhiên sơ đồ',
        desc: 'Thanh phía trên chứa 10 bệnh/tính trạng phổ biến (mỗi bệnh có 4 sơ đồ khác nhau). Bấm nút <strong>🎲 Đổi sơ đồ</strong> bất kỳ lúc nào để luyện phả hệ mới.',
        selector: '#disease-bar'
      },
      {
        title: '2. Giải mã Phả hệ trên sơ đồ SVG',
        desc: 'Trước hết xác định <strong>Bước A (Quy luật di truyền)</strong>. Sau đó chạm trực tiếp vào từng hình vuông (□ Nam), hình tròn (○ Nữ) hoặc <strong>◆ Con dự kiến</strong> trên sơ đồ để dự đoán kiểu gene.',
        selector: '#pedigree-svg'
      },
      {
        title: '3. Chuyển tab & Làm bài Thử thách tính giờ',
        desc: 'Sau khi giải mã xong sơ đồ ở Tab 1, bấm nút chuyển sang <strong>Tab 2 (Lai & Xác suất)</strong>, <strong>Tab 3 (Trắc nghiệm)</strong>, hoặc bật chế độ <strong>⏱️ Thử thách</strong> trên thanh đầu trang để thi tính giờ.',
        selector: '.subtabs'
      },
      {
        title: '4. Tích lũy điểm XP & Thăng cấp Danh hiệu',
        desc: 'Mỗi câu trả lời đúng sẽ cộng điểm XP giúp bạn thăng cấp qua 8 danh hiệu Di truyền học! Nhấp vào thẻ Nickname trên đầu trang để xem lộ trình danh hiệu và bảng xếp hạng.',
        selector: '#btn-student-profile'
      }
    ];

    let stepIdx = 0;

    const renderStep = () => {
      clearTourFocus();
      const s = steps[stepIdx];
      const target = document.querySelector(s.selector);
      if (target) {
        target.classList.add('tour-focus');
        try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      }

      card.innerHTML = `
        <div class="section-title-row" style="margin-bottom:8px">
          <span class="badge purple">Hướng dẫn ${stepIdx + 1}/${steps.length}</span>
          <button type="button" id="btn-tour-skip" class="link-btn">✕ Đóng</button>
        </div>
        <h3 id="tour-step-title" style="margin:0 0 8px;font-size:1.08rem">${s.title}</h3>
        <p style="margin:0 0 14px;font-size:0.92rem;color:#334155;line-height:1.5">${s.desc}</p>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div class="tour-dots">
            ${steps.map((_, i) => `<span class="tour-dot ${i === stepIdx ? 'active' : ''}"></span>`).join('')}
          </div>
          <div style="display:flex;gap:8px">
            ${stepIdx > 0 ? '<button type="button" id="btn-tour-prev" class="small-btn">← Trước</button>' : ''}
            <button type="button" id="btn-tour-next" class="ctrl-btn export-primary" style="min-height:36px">
              ${stepIdx === steps.length - 1 ? '✅ Hoàn tất & Bắt đầu' : 'Tiếp theo →'}
            </button>
          </div>
        </div>
      `;

      const closeTour = () => {
        clearTourFocus();
        overlay.classList.add('hidden');
      };

      $('btn-tour-skip').onclick = closeTour;
      if ($('btn-tour-prev')) {
        $('btn-tour-prev').onclick = () => { stepIdx -= 1; renderStep(); };
      }
      $('btn-tour-next').onclick = () => {
        if (stepIdx < steps.length - 1) {
          stepIdx += 1;
          renderStep();
        } else {
          closeTour();
        }
      };
    };

    overlay.classList.remove('hidden');
    renderStep();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
