/**
 * Mô-đun Chế độ Thử thách (Bài kiểm tra giới hạn thời gian từng câu).
 * Chỉ hiển thị đáp án đúng và giải thích sau khi hoàn thành toàn bộ bài test.
 */
window.APP_CHALLENGE = (function () {
  let activeRng = Math.random;

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashString(seedStr) || 1;
    return function() {
      let t = (a += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeDuelSeed() {
    const num = Math.floor(Math.random() * 0xFFFFFF).toString(36).toUpperCase();
    const ts = Date.now().toString(36).slice(-4).toUpperCase();
    return `SH12-${ts}${num}`;
  }

  function pickRandom(arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(activeRng() * arr.length)];
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(activeRng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function cloneVariantForCase(baseCase, vIdx) {
    if (!baseCase.variants || !baseCase.variants.length) return baseCase;
    const v = baseCase.variants[vIdx % baseCase.variants.length];
    return {
      ...baseCase,
      individuals: v.individuals,
      marriages: v.marriages,
      clueNodes: v.clueNodes,
      expectedChild: v.expectedChild,
      quizzes: v.quizzes || baseCase.quizzes
    };
  }

  function getModeLabel(DATA, modeId) {
    const found = DATA.inheritanceModes.find(m => m.id === modeId);
    return found ? found.label : modeId;
  }

  function buildQuestionFromVariant(DATA, ENGINE, baseCase, vIdx, qKind) {
    const variantCase = cloneVariantForCase(baseCase, vIdx);
    const modeLabel = getModeLabel(DATA, variantCase.mode);

    if (qKind === 'mode') {
      return {
        qKind: 'mode',
        kindLabel: 'Xác định quy luật di truyền',
        timeLimit: 45,
        caseId: baseCase.id,
        caseName: variantCase.name,
        variantIndex: vIdx,
        variantCase,
        highlightId: null,
        prompt: `Quan sát sơ đồ phả hệ của gia đình sau (mẫu #${vIdx + 1}). Quy luật di truyền phù hợp nhất của bệnh/tính trạng này là gì?`,
        inputType: 'choices',
        options: DATA.inheritanceModes.map(m => ({ value: m.id, label: m.short })),
        correctValue: variantCase.mode,
        correctLabel: modeLabel,
        explain: variantCase.modeExplanation
      };
    }

    if (qKind === 'geno') {
      const candidates = variantCase.individuals.filter(ind => !ind.affected) || variantCase.individuals;
      const ind = pickRandom(candidates.length ? candidates : variantCase.individuals);
      const sexLabel = ind.sex === 'M' ? 'Nam (□)' : 'Nữ (○)';
      const phenoLabel = ind.affected ? 'bị bệnh' : 'bình thường';
      return {
        qKind: 'geno',
        kindLabel: 'Dự đoán kiểu gene cá thể',
        timeLimit: 60,
        caseId: baseCase.id,
        caseName: variantCase.name,
        variantIndex: vIdx,
        variantCase,
        highlightId: ind.id,
        prompt: `Biết bệnh do <strong>${modeLabel}</strong> chi phối. Hãy xác định kiểu gene phù hợp nhất của cá thể <strong>${ind.id}</strong> (${sexLabel}, ${phenoLabel}):`,
        inputType: 'choices',
        options: variantCase.genotypeOptions.map(opt => ({ value: opt, label: opt })),
        correctValue: ind.correct,
        correctLabel: ind.correct,
        explain: `Cá thể ${ind.id}: ${ind.hint}`
      };
    }

    if (qKind === 'prob' && variantCase.expectedChild) {
      const ec = variantCase.expectedChild;
      const desiredTypes = ['son_normal', 'daughter_normal', 'son_affected', 'daughter_affected', 'any_affected', 'any_normal'];
      const chosenType = pickRandom(desiredTypes);
      const analysis = ENGINE.analyzeExpectedChild(variantCase, ec.fatherGeno, ec.motherGeno, chosenType);
      if (analysis) {
        return {
          qKind: 'prob',
          kindLabel: 'Tính xác suất Con dự kiến',
          timeLimit: 75,
          caseId: baseCase.id,
          caseName: variantCase.name,
          variantIndex: vIdx,
          variantCase,
          highlightId: '__EXPECTED__',
          expectedDesiredType: chosenType,
          targetFrac: analysis.targetFrac,
          prompt: `Biết bệnh do <strong>${modeLabel}</strong> quy định. Cặp <strong>${ec.p1} × ${ec.p2}</strong> dự kiến sinh thêm con. Hãy tính xác suất sinh được <strong>"${analysis.phenoTitle}"</strong> (nhập phân số VD <code>1/4</code> hoặc <code>25%</code>):`,
          inputType: 'prob',
          correctValue: analysis.targetFracText,
          correctLabel: analysis.targetFracText,
          explain: `${analysis.genoExplain} • ${analysis.probExplain}`
        };
      }
    }

    if (qKind === 'mcq') {
      const mcqs = (variantCase.quizzes || []).filter(q => q.type === 'mcq');
      const q = pickRandom(mcqs);
      if (q) {
        return {
          qKind: 'mcq',
          kindLabel: 'Trắc nghiệm phân tích phả hệ',
          timeLimit: 50,
          caseId: baseCase.id,
          caseName: variantCase.name,
          variantIndex: vIdx,
          variantCase,
          highlightId: null,
          prompt: q.question,
          inputType: 'choices',
          options: q.options.map((opt, idx) => ({ value: String(idx), label: opt })),
          correctValue: String(q.answer),
          correctLabel: q.options[q.answer],
          explain: q.explanation || q.explain || 'Đối chiếu lại kiểu gene bố mẹ và quy luật di truyền của phả hệ.'
        };
      }
    }

    // Fallback or 'tf'
    const tfs = (variantCase.quizzes || []).filter(q => q.type === 'tf');
    const tfBlock = pickRandom(tfs);
    if (tfBlock && tfBlock.statements && tfBlock.statements.length) {
      const st = pickRandom(tfBlock.statements);
      return {
        qKind: 'tf',
        kindLabel: 'Nhận định Đúng / Sai (TN THPT)',
        timeLimit: 45,
        caseId: baseCase.id,
        caseName: variantCase.name,
        variantIndex: vIdx,
        variantCase,
        highlightId: null,
        prompt: `${tfBlock.question}<br><div class="ch-tf-statement">${st.text}</div>`,
        inputType: 'choices',
        options: [
          { value: 'true', label: '✅ Đúng' },
          { value: 'false', label: '❌ Sai' }
        ],
        correctValue: st.answer ? 'true' : 'false',
        correctLabel: st.answer ? 'Đúng' : 'Sai',
        explain: st.explain
      };
    }

    // Safety fallback to mode question
    return buildQuestionFromVariant(DATA, ENGINE, baseCase, vIdx, 'mode');
  }

  /**
   * Tạo bộ câu hỏi Thử thách hoàn chỉnh.
   * @param {Object} opts { DATA, ENGINE, count, scopeCaseId }
   */
  function generateChallengeSet({ DATA, ENGINE, count = 6, scopeCaseId = 'all', seed = '' }) {
    activeRng = seed ? createSeededRng(seed) : Math.random;
    try {
      const pool = scopeCaseId && scopeCaseId !== 'all'
        ? DATA.cases.filter(c => c.id === scopeCaseId)
        : DATA.cases.slice();

      const activePool = pool.length ? pool : DATA.cases;
      const kindsCycle = ['mode', 'geno', 'prob', 'mcq', 'tf', 'geno', 'prob', 'mcq', 'mode', 'tf'];
      const shuffledCases = shuffle(activePool);

      const questions = [];
      for (let i = 0; i < count; i++) {
        const c = shuffledCases[i % shuffledCases.length];
        const maxV = (c.variants && c.variants.length) || 1;
        const vIdx = Math.floor(activeRng() * maxV);
        const qKind = kindsCycle[i % kindsCycle.length];
        questions.push(buildQuestionFromVariant(DATA, ENGINE, c, vIdx, qKind));
      }
      return questions;
    } finally {
      activeRng = Math.random;
    }
  }

  function gradeQuestion(ENGINE, q, userAnswer) {
    if (userAnswer === null || userAnswer === undefined || String(userAnswer).trim() === '') {
      return { isCorrect: false, timedOutOrEmpty: true, userDisplay: 'Chưa trả lời' };
    }
    if (q.inputType === 'prob') {
      const chk = ENGINE.checkProbabilityAnswer(String(userAnswer), q.targetFrac);
      return {
        isCorrect: chk.validFormat && chk.isCorrect,
        timedOutOrEmpty: false,
        userDisplay: String(userAnswer).trim()
      };
    }
    const chosenStr = String(userAnswer);
    const opt = (q.options || []).find(o => o.value === chosenStr);
    return {
      isCorrect: chosenStr === q.correctValue,
      timedOutOrEmpty: false,
      userDisplay: opt ? opt.label : chosenStr
    };
  }

  return {
    generateChallengeSet,
    gradeQuestion,
    makeDuelSeed
  };
})();
