/**
 * Tạo thêm 3 biến thể phả hệ độc lập (Sơ đồ #2, #3, #4) cho mỗi bệnh trong 10 bệnh
 * và tự động tính toán, kiểm chứng kiểu gene + câu hỏi đồng bộ qua GENETICS_ENGINE.
 */
(function () {
  const DATA = window.PEDIGREE_DATA;
  const ENGINE = window.GENETICS_ENGINE;

  function buildSolvedVariant(baseCase, rawVariant, variantIndex) {
    const mode = baseCase.mode;
    const alleles = baseCase.alleles || ENGINE.getDefaultAlleles(mode);
    const solve = ENGINE.solvePedigreeForMode(rawVariant.individuals, rawVariant.marriages, mode, alleles);
    if (!solve || !solve.valid) {
      throw new Error(`Invalid variant #${variantIndex + 1} for ${baseCase.id}: ${solve ? solve.reason : 'unknown'}`);
    }

    const solvedIndividuals = rawVariant.individuals.map(ind => {
      const sol = solve.solvedById[ind.id];
      return {
        ...ind,
        correct: sol.correct,
        punnettStr: sol.punnettStr,
        carrier: sol.isCarrier,
        hint: sol.hint
      };
    });

    const byId = Object.fromEntries(solvedIndividuals.map(i => [i.id, i]));
    const couplePresets = [];
    rawVariant.marriages.forEach(m => {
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
    });

    // Cập nhật fatherGeno / motherGeno chính xác từ bộ giải cho expectedChild
    let expectedChild = null;
    if (rawVariant.expectedChild) {
      const ec = rawVariant.expectedChild;
      const p1 = byId[ec.p1];
      const p2 = byId[ec.p2];
      const f = p1.sex === 'M' ? p1 : p2;
      const mo = p1.sex === 'F' ? p1 : p2;
      expectedChild = {
        ...ec,
        fatherGeno: f.punnettStr,
        motherGeno: mo.punnettStr
      };
    }

    const modeEval = ENGINE.evaluateAllModes(solvedIndividuals, rawVariant.marriages, mode, alleles);
    const quizzes = ENGINE.generateDynamicQuizzes(solvedIndividuals, rawVariant.marriages, modeEval, mode);

    return {
      variantIndex,
      variantLabel: `Sơ đồ #${variantIndex + 1}`,
      context: rawVariant.context || baseCase.context,
      clueNodes: rawVariant.clueNodes,
      modeHint: rawVariant.modeHint,
      modeExplanation: rawVariant.modeExplanation,
      walkthrough: solve.walkthrough,
      individuals: solvedIndividuals,
      marriages: rawVariant.marriages,
      expectedChild,
      couplePresets,
      quizzes
    };
  }

  function makeAutosomalRecessiveVariants(baseCase) {
    const d = baseCase.alleles.dom;
    const r = baseCase.alleles.rec;
    return [
      // Sơ đồ #2: Bố I.1 bị bệnh, cặp II.3 × II.4 bình thường sinh con gái III.2 bị bệnh
      {
        clueNodes: ['II.3', 'II.4', 'III.2'],
        modeHint: 'Quan sát cặp bố mẹ bình thường II.3 × II.4 ở nhánh phải nhưng sinh ra con gái III.2 bị bệnh!',
        modeExplanation: `Cặp II.3 × II.4 bình thường sinh con gái III.2 bị bệnh → Bệnh do allele lặn (${r}) trên NST thường quy định.`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 220, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 340, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 140, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 270, y: 195 },
          { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 405, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 535, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: false, x: 395, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 505, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
          { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 615, y: 325 }
      },
      // Sơ đồ #3: Nhánh trái II.1 × II.2 bình thường sinh con gái III.1 bị bệnh; nhánh phải II.5 bị bệnh
      {
        clueNodes: ['II.1', 'II.2', 'III.1'],
        modeHint: 'Chú ý nhánh bên trái: II.1 × II.2 đều bình thường nhưng sinh con gái III.1 bị bệnh!',
        modeExplanation: `Cặp II.1 × II.2 bình thường sinh con gái III.1 bị bệnh → Bệnh do allele lặn (${r}) trên NST thường.`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 280, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 400, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 100, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 215, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 345, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 470, y: 195 },
          { id: 'II.5', gen: 2, sex: 'F', affected: true, x: 585, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 105, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: false, x: 210, y: 325 },
          { id: 'III.3', gen: 3, sex: 'F', affected: true, x: 475, y: 325 },
          { id: 'III.4', gen: 3, sex: 'M', affected: false, x: 580, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3', 'II.4'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
          { p1: 'II.4', p2: 'II.5', children: ['III.3', 'III.4'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 315, y: 325 }
      },
      // Sơ đồ #4: Hai gia đình độc lập kết hôn ở thế hệ II (II.2 [1/3:2/3] × II.3 [dị hợp chắc chắn])
      {
        clueNodes: ['I.1', 'I.2', 'II.1', 'I.3', 'II.3'],
        modeHint: 'Gia đình bên trái có bố mẹ bình thường I.1 × I.2 sinh con gái II.1 bị bệnh; gia đình bên phải có bố I.3 bị bệnh.',
        modeExplanation: `I.1 × I.2 bình thường sinh con gái II.1 bị bệnh → Lặn trên NST thường. Người II.3 bình thường có bố I.3 bị bệnh (${r}${r}) nên chắc chắn dị hợp ${d}${r}.`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 115, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 225, y: 70 },
          { id: 'I.3', gen: 1, sex: 'M', affected: true, x: 515, y: 70 },
          { id: 'I.4', gen: 1, sex: 'F', affected: false, x: 630, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: true, x: 105, y: 205 },
          { id: 'II.2', gen: 2, sex: 'M', affected: false, x: 245, y: 205 },
          { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 505, y: 205 },
          { id: 'II.4', gen: 2, sex: 'M', affected: true, x: 640, y: 205 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2'], sibY: 138 },
          { p1: 'I.3', p2: 'I.4', children: ['II.3', 'II.4'], sibY: 138 },
          { p1: 'II.2', p2: 'II.3', children: [], sibY: 270 }
        ],
        expectedChild: { p1: 'II.2', p2: 'II.3', sibY: 205, x: 375, y: 295, isCenteredBelow: true }
      }
    ];
  }

  function makeAutosomalDominantVariants(baseCase) {
    const d = baseCase.alleles.dom;
    return [
      // Sơ đồ #2: Mẹ I.2 bị bệnh, nhánh trái II.1 × II.2 cùng bị bệnh sinh con gái III.1 bình thường
      {
        clueNodes: ['II.1', 'II.2', 'III.1'],
        modeHint: 'Cặp bố mẹ II.1 × II.2 ở nhánh trái đều biểu hiện tính trạng nhưng sinh con gái III.1 bình thường!',
        modeExplanation: `II.1 × II.2 đều bị bệnh sinh con gái III.1 bình thường → Bệnh do gene trội (${d}) trên NST thường (loại trừ trội trên X vì bố II.1 bị bệnh mà con gái III.1 bình thường).`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 280, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 400, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 115, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 230, y: 195 },
          { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 365, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: true, x: 495, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: false, x: 115, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 225, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.3', 'II.4'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 335, y: 325 }
      },
      // Sơ đồ #3: Hai gia đình kết hôn ở thế hệ II (II.2 [1/3:2/3] × II.3 [dị hợp])
      {
        clueNodes: ['I.1', 'I.2', 'II.1'],
        modeHint: 'Gia đình bên trái: bố mẹ I.1 × I.2 đều biểu hiện bệnh nhưng sinh con gái II.1 bình thường.',
        modeExplanation: `I.1 × I.2 đều bị bệnh sinh con gái II.1 bình thường → Bệnh do gene trội (${d}) trên NST thường.`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 115, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 225, y: 70 },
          { id: 'I.3', gen: 1, sex: 'M', affected: true, x: 515, y: 70 },
          { id: 'I.4', gen: 1, sex: 'F', affected: false, x: 630, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 105, y: 205 },
          { id: 'II.2', gen: 2, sex: 'M', affected: true, x: 245, y: 205 },
          { id: 'II.3', gen: 2, sex: 'F', affected: true, x: 505, y: 205 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 640, y: 205 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2'], sibY: 138 },
          { p1: 'I.3', p2: 'I.4', children: ['II.3', 'II.4'], sibY: 138 },
          { p1: 'II.2', p2: 'II.3', children: [], sibY: 270 }
        ],
        expectedChild: { p1: 'II.2', p2: 'II.3', sibY: 205, x: 375, y: 295, isCenteredBelow: true }
      },
      // Sơ đồ #4: Bố I.1 bị bệnh có con gái II.1 bình thường; II.3 × II.4 bị bệnh sinh con trai III.1 bình thường
      {
        clueNodes: ['I.1', 'II.1', 'II.3', 'II.4', 'III.1'],
        modeHint: 'II.3 × II.4 đều bị bệnh sinh con III.1 bình thường; đồng thời bố I.1 bị bệnh sinh con gái II.1 bình thường!',
        modeExplanation: `II.3 × II.4 đều bị bệnh sinh con bình thường → Gene trội. Bố I.1 bị bệnh sinh con gái II.1 bình thường → Không nằm trên X, suy ra trội trên NST thường.`,
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 140, y: 195 },
          { id: 'II.2', gen: 2, sex: 'M', affected: true, x: 265, y: 195 },
          { id: 'II.3', gen: 2, sex: 'F', affected: true, x: 395, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: true, x: 525, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: false, x: 400, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 520, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
          { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 635, y: 325 }
      }
    ];
  }

  function makeXRecessiveVariants(baseCase) {
    return [
      // Sơ đồ #2: Ông I.1 bị bệnh → con gái II.2 bình thường mang gene → cháu trai III.1 bị bệnh
      {
        context: `${baseCase.name}: Không phát sinh đột biến mới; biết gene quy định nằm trên NST giới tính và người đàn ông II.3 không mang allele bệnh.`,
        clueNodes: ['I.1', 'II.2', 'II.3', 'III.1'],
        modeHint: 'II.2 × II.3 đều bình thường (II.3 không mang gene bệnh) nhưng sinh con trai III.1 bị bệnh giống ông ngoại I.1!',
        modeExplanation: 'Di truyền chéo từ ông ngoại I.1 qua mẹ bình thường II.2 tới cháu trai III.1, trong khi bố II.3 không mang allele bệnh → Bệnh do gene lặn liên kết NST X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 150, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 280, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 410, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 550, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 280, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 390, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 500, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.4'], sibY: 132 },
          { p1: 'II.2', p2: 'II.3', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.2', p2: 'II.3', sibY: 260, x: 615, y: 325 }
      },
      // Sơ đồ #3: Nhánh trái II.2 (mẹ dị hợp) × II.1 (bố bệnh) sinh con gái III.1 bị bệnh
      {
        context: `${baseCase.name}: Biết gene gây bệnh nằm trên NST giới tính, không phát sinh đột biến mới.`,
        clueNodes: ['I.1', 'I.2', 'II.1', 'II.2', 'III.1'],
        modeHint: 'Bố mẹ I.1 × I.2 bình thường sinh con trai II.3 bị bệnh; ở nhánh trái bố II.1 bị bệnh × mẹ II.2 bình thường sinh con gái III.1 bị bệnh!',
        modeExplanation: 'I.1 × I.2 bình thường sinh con trai II.3 bị bệnh → Gene lặn. Vì gene nằm trên NST giới tính (và có nữ III.1 bị bệnh nên không thể trên Y) → Lặn liên kết X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 260, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 380, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 110, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 225, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 365, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 495, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 110, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: false, x: 220, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3', 'II.4'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 330, y: 325 }
      },
      // Sơ đồ #4: Bố mẹ I.1 × I.2 bình thường sinh II.3 bị bệnh và II.1 bình thường; II.1 × II.2 sinh III.1 bị bệnh
      {
        context: `${baseCase.name}: Không có đột biến mới; người đàn ông II.2 đến từ gia đình không mang gene bệnh.`,
        clueNodes: ['I.1', 'I.2', 'II.1', 'II.2', 'III.1'],
        modeHint: 'Mẹ II.1 và bố II.2 (không mang allele bệnh) đều bình thường nhưng sinh con trai III.1 bị bệnh!',
        modeExplanation: 'Bố II.2 không mang gene bệnh nhưng sinh con trai III.1 bị bệnh → Con trai nhận allele lặn gây bệnh từ mẹ II.1 qua NST X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 260, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 380, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 150, y: 195 },
          { id: 'II.2', gen: 2, sex: 'M', affected: false, x: 275, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 425, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 550, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 155, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 265, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.3', 'II.4'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 375, y: 325 }
      }
    ];
  }

  function makeXDominantVariants(baseCase) {
    return [
      // Sơ đồ #2: Mẹ I.2 bị bệnh, con trai II.3 bị bệnh truyền cho TẤT CẢ con gái III.1, III.2
      {
        context: `${baseCase.name}: Biết gene quy định nằm trên vùng không tương đồng của NST giới tính X, không phát sinh đột biến mới.`,
        clueNodes: ['II.3', 'II.4', 'III.1', 'III.2', 'III.3'],
        modeHint: 'Quan sát gia đình II.3 (bố bị bệnh) × II.4 (mẹ bình thường): 100% con gái III.1, III.2 bị bệnh, con trai III.3 bình thường!',
        modeExplanation: 'Bố II.3 bị bệnh truyền NST X mang allele trội Xᴰ cho toàn bộ con gái (III.1, III.2 đều bệnh) và truyền Y cho con trai (III.3 bình thường) → Trội liên kết X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 145, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 270, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 405, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 530, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 395, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 495, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 595, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
          { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 285, y: 325 }
      },
      // Sơ đồ #3: Bố mẹ II.1 × II.2 cùng bị bệnh sinh con trai III.2 bình thường
      {
        context: `${baseCase.name}: Biết gene quy định nằm trên NST giới tính, không có đột biến mới.`,
        clueNodes: ['II.1', 'II.2', 'III.2'],
        modeHint: 'Cặp II.1 × II.2 đều bị bệnh nhưng sinh ra con trai III.2 bình thường!',
        modeExplanation: 'Bố mẹ đều bị bệnh sinh con bình thường → Gene trội. Vì nằm trên NST giới tính và có nữ bị bệnh → Trội liên kết NST X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 145, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 275, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 415, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 540, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 150, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: false, x: 265, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.3', 'II.4'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 380, y: 325 }
      },
      // Sơ đồ #4: Bố I.1 bị bệnh truyền cho con gái II.2, II.4; II.2 × II.3 (đều bệnh) sinh con trai III.3 bình thường
      {
        clueNodes: ['I.1', 'II.1', 'II.2', 'II.3', 'III.3'],
        modeHint: 'Bố I.1 bị bệnh sinh mọi con gái (II.2, II.4) đều bệnh và con trai II.1 bình thường; đồng thời II.2 × II.3 đều bệnh sinh con III.3 bình thường!',
        modeExplanation: 'II.2 × II.3 đều bệnh sinh con bình thường → Gene trội. Bố I.1 bị bệnh chỉ truyền cho toàn bộ con gái → Gene trội trên NST X.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 150, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 290, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 420, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: true, x: 560, y: 195 },
          { id: 'III.1', gen: 3, sex: 'F', affected: true, x: 285, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 395, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 505, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.4'], sibY: 132 },
          { p1: 'II.2', p2: 'II.3', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.2', p2: 'II.3', sibY: 260, x: 615, y: 325 }
      }
    ];
  }

  function makeMitochondrialVariants() {
    return [
      // Sơ đồ #2: Nhánh trái bố bệnh II.2 × mẹ lành II.1 → con bình thường; nhánh phải mẹ bệnh II.3 × bố lành II.4 → con đều bệnh
      {
        clueNodes: ['I.2', 'II.2', 'II.3', 'III.1', 'III.2', 'III.3', 'III.4'],
        modeHint: 'So sánh hai gia đình ở thế hệ III: con của bố bệnh II.2 đều bình thường, còn con của mẹ bệnh II.3 đều bị bệnh!',
        modeExplanation: 'Tính trạng luôn di truyền theo dòng mẹ: mẹ bị bệnh sinh 100% con bị bệnh; bố bị bệnh lấy mẹ bình thường sinh 100% con bình thường → Di truyền ngoài nhân (ty thể).',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 105, y: 195 },
          { id: 'II.2', gen: 2, sex: 'M', affected: true, x: 225, y: 195 },
          { id: 'II.3', gen: 2, sex: 'F', affected: true, x: 425, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 545, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: false, x: 115, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 215, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: true, x: 425, y: 325 },
          { id: 'III.4', gen: 3, sex: 'F', affected: true, x: 525, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
          { p1: 'II.3', p2: 'II.4', children: ['III.3', 'III.4'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 635, y: 325 }
      },
      // Sơ đồ #3: Bố I.1 bị bệnh × mẹ I.2 bình thường → mọi con II.2, II.3 đều bình thường; II.3 lấy vợ bệnh II.4 → mọi con đều bệnh
      {
        clueNodes: ['I.1', 'I.2', 'II.2', 'II.3', 'II.4', 'III.1', 'III.2'],
        modeHint: 'Bố I.1 bị bệnh không truyền được cho bất kỳ con nào (II.2, II.3 đều lành); nhưng mẹ II.4 bị bệnh truyền cho cả hai con III.1, III.2!',
        modeExplanation: 'Tinh trùng không truyền tế bào chất (ty thể) nên bố bị bệnh có 100% con bình thường; trứng truyền ty thể nên mẹ bị bệnh có 100% con bị bệnh → Di truyền ngoài nhân.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 145, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 265, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 405, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: true, x: 530, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 395, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 505, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
          { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 615, y: 325 }
      },
      // Sơ đồ #4: Mẹ I.2 bị bệnh sinh 2 con bệnh; II.2 (mẹ bệnh) có 3 con đều bệnh, II.3 (bố bệnh) có con bình thường
      {
        clueNodes: ['I.2', 'II.2', 'II.3', 'III.1', 'III.2', 'III.3', 'III.4'],
        modeHint: 'Cả 3 người con của mẹ II.2 đều bị bệnh, trong khi con của bố bệnh II.3 lại hoàn toàn bình thường!',
        modeExplanation: 'Di truyền 100% theo dòng mẹ qua tế bào chất của trứng → Di truyền ngoài nhân (gene ty thể).',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: true, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: false, x: 105, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: true, x: 225, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 430, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 550, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 95, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: true, x: 190, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: true, x: 285, y: 325 },
          { id: 'III.4', gen: 3, sex: 'M', affected: false, x: 490, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2', 'III.3'], sibY: 260 },
          { p1: 'II.3', p2: 'II.4', children: ['III.4'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 605, y: 325 }
      }
    ];
  }

  function makeYLinkedVariants() {
    return [
      // Sơ đồ #2: Bố I.1 truyền cho cả 2 con trai II.2, II.3; con gái II.1 bình thường; II.3 truyền cho cả 2 cháu trai III.1, III.2
      {
        clueNodes: ['I.1', 'II.1', 'II.2', 'II.3', 'III.1', 'III.2', 'III.3'],
        modeHint: '100% con trai và cháu trai theo dòng bố đều mang tật, trong khi toàn bộ nữ giới đều bình thường!',
        modeExplanation: 'Tính trạng chỉ xuất hiện ở nam giới và truyền thẳng từ bố sang tất cả con trai (I.1 → II.2, II.3 → III.1, III.2) → Gene trên vùng không tương đồng của NST Y.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'F', affected: false, x: 145, y: 195 },
          { id: 'II.2', gen: 2, sex: 'M', affected: true, x: 270, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: true, x: 405, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 530, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 300, y: 325 },
          { id: 'III.2', gen: 3, sex: 'M', affected: true, x: 405, y: 325 },
          { id: 'III.3', gen: 3, sex: 'F', affected: false, x: 510, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.2', 'II.3'], sibY: 132 },
          { p1: 'II.3', p2: 'II.4', children: ['III.1', 'III.2', 'III.3'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 620, y: 325 }
      },
      // Sơ đồ #3: Nhánh trái con trai II.1 bị tật truyền cho III.1; nhánh phải con gái II.3 bình thường → con III.3 bình thường
      {
        clueNodes: ['I.1', 'II.1', 'II.3', 'III.1', 'III.3'],
        modeHint: 'Bố I.1 truyền trực tiếp sang con trai II.1 → cháu nội trai III.1; còn con gái II.3 không truyền cho cháu ngoại trai III.3!',
        modeExplanation: 'Di truyền thẳng theo dòng bố qua NST giới tính Y (nữ giới không mang NST Y nên không truyền cho con).',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: true, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 110, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 225, y: 195 },
          { id: 'II.3', gen: 2, sex: 'F', affected: false, x: 390, y: 195 },
          { id: 'II.4', gen: 2, sex: 'M', affected: false, x: 510, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 115, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 220, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 395, y: 325 },
          { id: 'III.4', gen: 3, sex: 'F', affected: false, x: 505, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.1', 'II.3'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
          { p1: 'II.3', p2: 'II.4', children: ['III.3', 'III.4'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.3', p2: 'II.4', sibY: 260, x: 615, y: 325 }
      },
      // Sơ đồ #4: Bố mẹ I.1 × I.2 bình thường; con gái II.2 lấy chồng II.1 mang tật → con trai III.1 mang tật, con gái III.2 bình thường
      {
        clueNodes: ['II.1', 'II.2', 'III.1', 'III.2'],
        modeHint: 'Tật chỉ truyền trực tiếp từ người chồng II.1 sang con trai III.1, không truyền cho con gái III.2!',
        modeExplanation: 'Bố II.1 mang tính trạng di truyền thẳng sang con trai III.1 qua NST Y; con gái III.2 nhận NST X nên không mang tật.',
        individuals: [
          { id: 'I.1', gen: 1, sex: 'M', affected: false, x: 240, y: 70 },
          { id: 'I.2', gen: 1, sex: 'F', affected: false, x: 360, y: 70 },
          { id: 'II.1', gen: 2, sex: 'M', affected: true, x: 110, y: 195 },
          { id: 'II.2', gen: 2, sex: 'F', affected: false, x: 225, y: 195 },
          { id: 'II.3', gen: 2, sex: 'M', affected: false, x: 390, y: 195 },
          { id: 'II.4', gen: 2, sex: 'F', affected: false, x: 510, y: 195 },
          { id: 'III.1', gen: 3, sex: 'M', affected: true, x: 115, y: 325 },
          { id: 'III.2', gen: 3, sex: 'F', affected: false, x: 220, y: 325 },
          { id: 'III.3', gen: 3, sex: 'M', affected: false, x: 395, y: 325 },
          { id: 'III.4', gen: 3, sex: 'F', affected: false, x: 505, y: 325 }
        ],
        marriages: [
          { p1: 'I.1', p2: 'I.2', children: ['II.2', 'II.3'], sibY: 132 },
          { p1: 'II.1', p2: 'II.2', children: ['III.1', 'III.2'], sibY: 260 },
          { p1: 'II.3', p2: 'II.4', children: ['III.3', 'III.4'], sibY: 260 }
        ],
        expectedChild: { p1: 'II.1', p2: 'II.2', sibY: 260, x: 310, y: 325 }
      }
    ];
  }

  // Gắn 4 biến thể (1 gốc + 3 mới) cho từng bệnh trong PEDIGREE_DATA.cases
  DATA.cases.forEach(baseCase => {
    const v1 = {
      variantIndex: 0,
      variantLabel: 'Sơ đồ #1',
      context: baseCase.context,
      clueNodes: baseCase.clueNodes,
      modeHint: baseCase.modeHint,
      modeExplanation: baseCase.modeExplanation,
      walkthrough: baseCase.walkthrough,
      individuals: baseCase.individuals,
      marriages: baseCase.marriages,
      expectedChild: baseCase.expectedChild,
      couplePresets: baseCase.couplePresets,
      quizzes: baseCase.quizzes
    };

    let rawExtras = [];
    if (baseCase.mode === 'autosomal_recessive') rawExtras = makeAutosomalRecessiveVariants(baseCase);
    else if (baseCase.mode === 'autosomal_dominant') rawExtras = makeAutosomalDominantVariants(baseCase);
    else if (baseCase.mode === 'x_recessive') rawExtras = makeXRecessiveVariants(baseCase);
    else if (baseCase.mode === 'x_dominant') rawExtras = makeXDominantVariants(baseCase);
    else if (baseCase.mode === 'mitochondrial') rawExtras = makeMitochondrialVariants(baseCase);
    else if (baseCase.mode === 'y_linked') rawExtras = makeYLinkedVariants(baseCase);

    const solvedExtras = rawExtras.map((rv, idx) => buildSolvedVariant(baseCase, rv, idx + 1));
    baseCase.variants = [v1, ...solvedExtras];
  });
})();
