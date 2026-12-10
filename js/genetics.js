/**
 * Bộ xử lý logic di truyền tổng quát:
 * - Giải phả hệ bất kỳ 1–3 thế hệ bằng duyệt ràng buộc + xác suất Mendel chính xác (phân số tối giản)
 * - Tính bảng Punnett & xác suất có điều kiện (1/3 AA : 2/3 Aa, 1/2 XᴴXᴴ : 1/2 XᴴXʰ...)
 * - Sinh câu hỏi trắc nghiệm & Đúng/Sai động đồng bộ với sơ đồ SVG
 */
window.GENETICS_ENGINE = (function () {
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    return b === 0 ? a : gcd(b, a % b);
  }

  function frac(n, d = 1) {
    if (n === 0) return { n: 0, d: 1 };
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  }

  function fracAdd(a, b) {
    return frac(a.n * b.d + b.n * a.d, a.d * b.d);
  }

  function fracMul(a, b) {
    return frac(a.n * b.n, a.d * b.d);
  }

  function fracDiv(a, b) {
    return frac(a.n * b.d, a.d * b.n);
  }

  function formatFracObj(f) {
    if (f.n === 0) return '0%';
    if (f.n === f.d) return '100% (1)';
    const pct = ((f.n / f.d) * 100).toFixed(1).replace(/\.0$/, '');
    return `${f.n}/${f.d} (${pct}%)`;
  }

  function formatFracRatio(f) {
    return `${f.n}/${f.d}`;
  }

  function formatFrac(num, den) {
    return formatFracObj(frac(num, den));
  }

  function toSupX(letter) {
    const map = {
      H: 'ᴴ', h: 'ʰ',
      D: 'ᴰ', d: 'ᵈ',
      A: 'ᴬ', a: 'ᵃ',
      M: 'ᴹ', m: 'ᵐ',
      B: 'ᴮ', b: 'ᵇ'
    };
    return 'X' + (map[letter] || letter);
  }

  function getDefaultAlleles(mode) {
    if (mode === 'autosomal_recessive') return { dom: 'A', rec: 'a' };
    if (mode === 'autosomal_dominant') return { dom: 'H', rec: 'h' };
    if (mode === 'x_recessive') return { dom: 'X^H', rec: 'X^h' };
    if (mode === 'x_dominant') return { dom: 'X^D', rec: 'X^d' };
    if (mode === 'y_linked') return { dom: 'Y', rec: 'Yᵃ' };
    if (mode === 'mitochondrial') return { dom: 'mtDNA lành', rec: 'mtDNA đột biến' };
    return { dom: 'A', rec: 'a' };
  }

  function getGenotypeOptionsForMode(mode, alleles) {
    const al = alleles || getDefaultAlleles(mode);
    if (mode === 'autosomal_recessive') {
      return [`${al.dom}${al.dom}`, `${al.dom}${al.rec}`, `${al.rec}${al.rec}`, `${al.dom}${al.dom} hoặc ${al.dom}${al.rec}`];
    }
    if (mode === 'autosomal_dominant') {
      return [`${al.dom}${al.dom}`, `${al.dom}${al.rec}`, `${al.rec}${al.rec}`, `${al.dom}${al.dom} hoặc ${al.dom}${al.rec}`];
    }
    if (mode === 'x_recessive' || mode === 'x_dominant') {
      const xD = toSupX(al.dom.replace('^', '').replace('X', ''));
      const xR = toSupX(al.rec.replace('^', '').replace('X', ''));
      return [`${xD}${xD}`, `${xD}${xR}`, `${xR}${xR}`, `${xD}${xD} hoặc ${xD}${xR}`, `${xD}Y`, `${xR}Y`];
    }
    if (mode === 'y_linked') {
      return ['XX', 'XY', 'XYᵃ'];
    }
    if (mode === 'mitochondrial') {
      return ['mtDNA bình thường', 'mtDNA đột biến'];
    }
    return [];
  }

  function getParentOptions(caseObj) {
    const mode = caseObj.mode;
    const { dom, rec } = caseObj.alleles || getDefaultAlleles(mode);

    if (mode === 'autosomal_recessive' || mode === 'autosomal_dominant') {
      const opts = [
        `${dom}${dom}`,
        `${dom}${rec}`,
        `${rec}${rec}`,
        `1/3 ${dom}${dom} : 2/3 ${dom}${rec}`,
        `1/2 ${dom}${dom} : 1/2 ${dom}${rec}`
      ];
      return { father: opts, mother: opts };
    }

    if (mode === 'x_recessive' || mode === 'x_dominant') {
      const xD = toSupX(dom.replace('^', '').replace('X', ''));
      const xR = toSupX(rec.replace('^', '').replace('X', ''));
      return {
        father: [`${xD}Y`, `${xR}Y`],
        mother: [
          `${xD}${xD}`,
          `${xD}${xR}`,
          `${xR}${xR}`,
          `1/2 ${xD}${xD} : 1/2 ${xD}${xR}`,
          `1/3 ${xD}${xD} : 2/3 ${xD}${xR}`
        ]
      };
    }

    if (mode === 'y_linked') {
      return { father: ['XY', 'XYᵃ'], mother: ['XX'] };
    }

    if (mode === 'mitochondrial') {
      return {
        father: ['mtDNA bình thường', 'mtDNA đột biến'],
        mother: ['mtDNA bình thường', 'mtDNA đột biến']
      };
    }

    return { father: [], mother: [] };
  }

  function parseParentDist(genoStr, mode) {
    if (mode === 'mitochondrial' || mode === 'y_linked') {
      return [{ label: genoStr, weightNum: 1, weightDen: 1, gametes: splitGametes(genoStr, mode) }];
    }

    if (genoStr.includes(':')) {
      const parts = genoStr.split(':').map(s => s.trim());
      return parts.map(part => {
        const idx = part.indexOf(' ');
        const fracPart = part.slice(0, idx);
        const geno = part.slice(idx + 1).trim();
        const [wn, wd] = fracPart.split('/').map(Number);
        return {
          label: geno,
          weightNum: wn,
          weightDen: wd,
          gametes: splitGametes(geno, mode)
        };
      });
    }

    return [{
      label: genoStr,
      weightNum: 1,
      weightDen: 1,
      gametes: splitGametes(genoStr, mode)
    }];
  }

  function splitGametes(geno, mode) {
    if (mode === 'mitochondrial') {
      return [{ g: geno, num: 1, den: 1 }];
    }
    if (mode === 'y_linked') {
      if (geno === 'XX') return [{ g: 'X', num: 1, den: 1 }];
      const yPart = geno.slice(1); // 'Y' or 'Yᵃ'
      return [{ g: 'X', num: 1, den: 2 }, { g: yPart, num: 1, den: 2 }];
    }
    if (mode === 'autosomal_recessive' || mode === 'autosomal_dominant') {
      const a1 = geno[0];
      const a2 = geno[1];
      if (a1 === a2) return [{ g: a1, num: 1, den: 1 }];
      return [{ g: a1, num: 1, den: 2 }, { g: a2, num: 1, den: 2 }];
    }
    if (geno.endsWith('Y')) {
      const xPart = geno.slice(0, geno.length - 1);
      return [{ g: xPart, num: 1, den: 2 }, { g: 'Y', num: 1, den: 2 }];
    }
    const g1 = geno.slice(0, 2);
    const g2 = geno.slice(2, 4);
    if (g1 === g2) return [{ g: g1, num: 1, den: 1 }];
    return [{ g: g1, num: 1, den: 2 }, { g: g2, num: 1, den: 2 }];
  }

  function combineGametes(gFather, gMother, mode, alleles) {
    if (mode === 'mitochondrial') return gMother;
    if (mode === 'y_linked') {
      return gFather === 'X' ? 'XX' : 'X' + gFather;
    }
    if (mode === 'autosomal_recessive' || mode === 'autosomal_dominant') {
      const arr = [gFather, gMother];
      arr.sort((x, y) => (x === alleles.dom ? -1 : y === alleles.dom ? 1 : 0));
      return arr.join('');
    }
    if (gFather === 'Y') return gMother + 'Y';
    const domChar = alleles.dom.replace('^', '').replace('X', '');
    const fIsDom = gFather.includes(toSupX(domChar).slice(1));
    const mIsDom = gMother.includes(toSupX(domChar).slice(1));
    if (fIsDom && !mIsDom) return gFather + gMother;
    if (!fIsDom && mIsDom) return gMother + gFather;
    return gFather + gMother;
  }

  function isAffected(offspringGeno, mode, alleles) {
    if (mode === 'mitochondrial') return offspringGeno === 'mtDNA đột biến';
    if (mode === 'y_linked') return offspringGeno === 'XYᵃ';
    if (mode === 'autosomal_recessive') return offspringGeno === `${alleles.rec}${alleles.rec}`;
    if (mode === 'autosomal_dominant') return offspringGeno.includes(alleles.dom);
    if (mode === 'x_recessive') {
      const xRec = toSupX(alleles.rec.replace('^', '').replace('X', ''));
      return offspringGeno === `${xRec}${xRec}` || offspringGeno === `${xRec}Y`;
    }
    if (mode === 'x_dominant') {
      const xDom = toSupX(alleles.dom.replace('^', '').replace('X', ''));
      return offspringGeno.includes(xDom);
    }
    return false;
  }

  function calculateCross(caseObj, fatherStr, motherStr) {
    const mode = caseObj.mode;
    const alleles = caseObj.alleles || getDefaultAlleles(mode);
    const fDist = parseParentDist(fatherStr, mode);
    const mDist = parseParentDist(motherStr, mode);

    const genoMap = {};
    let affectedProb = frac(0, 1);
    let normalProb = frac(0, 1);
    let affectedSonProb = frac(0, 1);
    let normalSonProb = frac(0, 1);
    let affectedDaughterProb = frac(0, 1);
    let normalDaughterProb = frac(0, 1);

    fDist.forEach(fCase => {
      mDist.forEach(mCase => {
        const parentW = fracMul(frac(fCase.weightNum, fCase.weightDen), frac(mCase.weightNum, mCase.weightDen));
        fCase.gametes.forEach(fg => {
          mCase.gametes.forEach(mg => {
            const w = fracMul(parentW, fracMul(frac(fg.num, fg.den), frac(mg.num, mg.den)));
            const child = combineGametes(fg.g, mg.g, mode, alleles);
            genoMap[child] = genoMap[child] ? fracAdd(genoMap[child], w) : w;

            const aff = isAffected(child, mode, alleles);
            if (aff) affectedProb = fracAdd(affectedProb, w);
            else normalProb = fracAdd(normalProb, w);

            if (mode === 'x_recessive' || mode === 'x_dominant' || mode === 'y_linked') {
              if (child.includes('Y')) {
                if (aff) affectedSonProb = fracAdd(affectedSonProb, w);
                else normalSonProb = fracAdd(normalSonProb, w);
              } else {
                if (aff) affectedDaughterProb = fracAdd(affectedDaughterProb, w);
                else normalDaughterProb = fracAdd(normalDaughterProb, w);
              }
            } else {
              const halfW = fracMul(w, frac(1, 2));
              if (aff) {
                affectedSonProb = fracAdd(affectedSonProb, halfW);
                affectedDaughterProb = fracAdd(affectedDaughterProb, halfW);
              } else {
                normalSonProb = fracAdd(normalSonProb, halfW);
                normalDaughterProb = fracAdd(normalDaughterProb, halfW);
              }
            }
          });
        });
      });
    });

    let punnettGrid = null;
    if (fDist.length === 1 && mDist.length === 1) {
      const fG = fDist[0].gametes;
      const mG = mDist[0].gametes;
      punnettGrid = {
        fatherGametes: fG.map(x => `${x.g} (${formatFracRatio(frac(x.num, x.den))})`),
        motherGametes: mG.map(x => `${x.g} (${formatFracRatio(frac(x.num, x.den))})`),
        cells: mG.map(mg =>
          fG.map(fg => {
            const child = combineGametes(fg.g, mg.g, mode, alleles);
            return { geno: child, affected: isAffected(child, mode, alleles) };
          })
        )
      };
    }

    const genoSummary = Object.entries(genoMap).map(([geno, f]) => ({
      geno,
      affected: isAffected(geno, mode, alleles),
      frac: f,
      text: formatFracObj(f)
    }));

    // Tính phân bố giao tử của Bố và Mẹ để giải thích chi tiết từng bước
    function getGameteSummaryMap(dist) {
      const map = {};
      dist.forEach(item => {
        const w = frac(item.weightNum, item.weightDen);
        item.gametes.forEach(g => {
          const gw = fracMul(w, frac(g.num, g.den));
          map[g.g] = map[g.g] ? fracAdd(map[g.g], gw) : gw;
        });
      });
      return Object.entries(map).map(([g, f]) => `${formatFracRatio(f)} ${g}`).join(', ');
    }

    const fGamText = getGameteSummaryMap(fDist);
    const mGamText = getGameteSummaryMap(mDist);
    const isSexLinked = mode === 'x_recessive' || mode === 'x_dominant' || mode === 'y_linked';
    const affGenos = genoSummary.filter(x => x.affected).map(x => `${x.geno} (${formatFracRatio(x.frac)})`);
    const affSonGenos = genoSummary.filter(x => x.affected && x.geno.includes('Y')).map(x => `${x.geno} (${formatFracRatio(x.frac)})`);
    const normDauGenos = genoSummary.filter(x => !x.affected && !x.geno.includes('Y')).map(x => `${x.geno} (${formatFracRatio(x.frac)})`);

    const explanations = {
      affected: mode === 'mitochondrial'
        ? `Di truyền ngoài nhân theo dòng mẹ: hợp tử nhận toàn bộ tế bào chất (ty thể) từ mẹ (${motherStr}) → P(bị bệnh) = ${formatFracObj(affectedProb)}.`
        : `Bố (${fatherStr}) cho giao tử: ${fGamText}; Mẹ (${motherStr}) cho giao tử: ${mGamText}. ${affGenos.length > 0 ? `Tổ hợp kiểu gene bị bệnh gồm: ${affGenos.join(' + ')} = ${formatFracObj(affectedProb)}.` : 'Không tạo được tổ hợp kiểu gene gây bệnh → P = 0%.'}`,
      normal: `Vì kiểu hình chỉ gồm bị bệnh hoặc bình thường nên P(bình thường) = 1 − P(bị bệnh) = 1 − ${formatFracRatio(affectedProb)} = ${formatFracObj(normalProb)}.`,
      affectedSon: isSexLinked
        ? `Xét riêng các tổ hợp nhận NST Y từ bố và biểu hiện bệnh (${affSonGenos.length > 0 ? affSonGenos.join(' + ') : 'không có'}) → P(con trai bị bệnh) = ${formatFracObj(affectedSonProb)}.`
        : `Giới tính (trai/gái = 1/2) di truyền độc lập với tính trạng bệnh → P(trai bị bệnh) = 1/2 × ${formatFracRatio(affectedProb)} = ${formatFracObj(affectedSonProb)}.`,
      normalDaughter: isSexLinked
        ? `Xét riêng các tổ hợp con gái (nhận NST X từ bố) và bình thường (${normDauGenos.length > 0 ? normDauGenos.join(' + ') : 'không có'}) → P(con gái bình thường) = ${formatFracObj(normalDaughterProb)}.`
        : `Giới tính (trai/gái = 1/2) di truyền độc lập với tính trạng bệnh → P(gái bình thường) = 1/2 × ${formatFracRatio(normalProb)} = ${formatFracObj(normalDaughterProb)}.`
    };

    const hints = {
      affected: mode === 'mitochondrial'
        ? `Gợi ý: Di truyền ngoài nhân luôn theo dòng mẹ — hãy nhìn vào kiểu hình/kiểu gene của người Mẹ (${motherStr}).`
        : `Gợi ý: Bố cho giao tử [${fGamText}]; Mẹ cho giao tử [${mGamText}]. Hãy nhân tỉ lệ các giao tử kết hợp tạo kiểu gene bị bệnh.`,
      normal: 'Gợi ý: Lấy 1 trừ đi xác suất sinh con bị bệnh.',
      affectedSon: isSexLinked
        ? 'Gợi ý: Xác suất bố truyền Y là 1/2; nhân với tỉ lệ giao tử của mẹ tạo con trai bị bệnh.'
        : 'Gợi ý: Lấy xác suất sinh con trai (1/2) nhân với xác suất sinh con bị bệnh.',
      normalDaughter: isSexLinked
        ? 'Gợi ý: Xác suất bố truyền X là 1/2; xét xem người con gái nhận X đó và X từ mẹ có bình thường không.'
        : 'Gợi ý: Lấy xác suất sinh con gái (1/2) nhân với xác suất sinh con bình thường.'
    };

    return {
      isUncertainParent: fDist.length > 1 || mDist.length > 1,
      punnettGrid,
      genoSummary,
      fGamText,
      mGamText,
      explanations,
      hints,
      affectedFrac: affectedProb,
      normalFrac: normalProb,
      affectedSonFrac: affectedSonProb,
      normalSonFrac: normalSonProb,
      affectedDaughterFrac: affectedDaughterProb,
      normalDaughterFrac: normalDaughterProb,
      affectedText: formatFracObj(affectedProb),
      normalText: formatFracObj(normalProb),
      affectedSonText: formatFracObj(affectedSonProb),
      normalSonText: formatFracObj(normalSonProb),
      affectedDaughterText: formatFracObj(affectedDaughterProb),
      normalDaughterText: formatFracObj(normalDaughterProb)
    };
  }

  /**
   * Phân tích "Con dự kiến" theo kiểu hình mong muốn:
   * desiredType: 'son_normal' | 'daughter_normal' | 'son_affected' | 'daughter_affected' | 'any_normal' | 'any_affected'
   */
  function analyzeExpectedChild(caseObj, fatherStr, motherStr, desiredType) {
    const res = calculateCross(caseObj, fatherStr, motherStr);
    const mode = caseObj.mode;
    const isSexLinked = mode === 'x_recessive' || mode === 'x_dominant' || mode === 'y_linked';

    let targetSex = null; // 'M' | 'F' | null
    let targetAffected = false;
    let targetFrac = res.normalFrac;
    let phenoTitle = 'Bình thường';

    if (desiredType === 'son_normal') {
      targetSex = 'M'; targetAffected = false; targetFrac = res.normalSonFrac; phenoTitle = 'Nam bình thường';
    } else if (desiredType === 'daughter_normal') {
      targetSex = 'F'; targetAffected = false; targetFrac = res.normalDaughterFrac; phenoTitle = 'Nữ bình thường';
    } else if (desiredType === 'son_affected') {
      targetSex = 'M'; targetAffected = true; targetFrac = res.affectedSonFrac; phenoTitle = 'Nam bị bệnh';
    } else if (desiredType === 'daughter_affected') {
      targetSex = 'F'; targetAffected = true; targetFrac = res.affectedDaughterFrac; phenoTitle = 'Nữ bị bệnh';
    } else if (desiredType === 'any_normal') {
      targetSex = null; targetAffected = false; targetFrac = res.normalFrac; phenoTitle = 'Con bình thường (chung)';
    } else if (desiredType === 'any_affected') {
      targetSex = null; targetAffected = true; targetFrac = res.affectedFrac; phenoTitle = 'Con bị bệnh (chung)';
    }

    const matchingGenos = res.genoSummary.filter(item => {
      if (item.affected !== targetAffected) return false;
      if (isSexLinked && targetSex) {
        const isMaleGeno = item.geno.includes('Y');
        if (targetSex === 'M' && !isMaleGeno) return false;
        if (targetSex === 'F' && isMaleGeno) return false;
      }
      return item.frac.n > 0;
    });

    const genoNames = matchingGenos.map(x => x.geno);
    let expectedGenoLabel = 'Không thể xảy ra';
    if (genoNames.length === 1) {
      expectedGenoLabel = genoNames[0];
    } else if (genoNames.length > 1) {
      expectedGenoLabel = genoNames.join(' hoặc ');
    }

    // Gợi ý & Giải thích cho phần dự đoán kiểu gene và xác suất Con dự kiến
    let genoExplain = '';
    if (genoNames.length === 0) {
      genoExplain = `Từ bố (${fatherStr}) và mẹ (${motherStr}) không thể tạo ra tổ hợp có kiểu hình "${phenoTitle}".`;
    } else {
      genoExplain = `Các kiểu gene có thể của "${phenoTitle}" từ phép lai ${fatherStr} × ${motherStr} là: ${expectedGenoLabel}.`;
    }

    let probExplain = '';
    let probHint = '';
    if (targetFrac.n === 0) {
      probExplain = `Không có tổ hợp giao tử nào của ${fatherStr} × ${motherStr} tạo ra "${phenoTitle}" → Xác suất = 0%.`;
      probHint = 'Gợi ý: Kiểm tra xem bố và mẹ có thể truyền các allele/NST tạo ra giới tính và kiểu hình này không.';
    } else if (!isSexLinked && targetSex) {
      const baseFrac = targetAffected ? res.affectedFrac : res.normalFrac;
      probExplain = `Xác suất sinh con ${targetAffected ? 'bị bệnh' : 'bình thường'} là ${formatFracRatio(baseFrac)}; nhân với xác suất giới tính (${targetSex === 'M' ? 'nam' : 'nữ'} = 1/2) → (${formatFracRatio(baseFrac)}) × 1/2 = ${formatFracObj(targetFrac)}.`;
      probHint = `Gợi ý: Tính xác suất sinh con ${targetAffected ? 'bị bệnh' : 'bình thường'} trước, sau đó nhân với 1/2 (${targetSex === 'M' ? 'con trai' : 'con gái'}).`;
    } else {
      const partsText = matchingGenos.map(x => `${x.geno} (${formatFracRatio(x.frac)})`).join(' + ');
      probExplain = `Từ giao tử bố [${res.fGamText}] × mẹ [${res.mGamText}], tổ hợp tạo "${phenoTitle}" gồm ${partsText} → Tổng xác suất = ${formatFracObj(targetFrac)}.`;
      probHint = `Gợi ý: Bố cho giao tử [${res.fGamText}]; Mẹ cho giao tử [${res.mGamText}]. Cộng tỉ lệ các tổ hợp tạo kiểu hình "${phenoTitle}".`;
    }

    return {
      desiredType,
      phenoTitle,
      targetSex,
      targetAffected,
      matchingGenos,
      expectedGenoLabel,
      targetFrac,
      targetFracText: formatFracObj(targetFrac),
      genoExplain,
      probExplain,
      probHint,
      cross: res
    };
  }

  /**
   * Kiểm tra giá trị xác suất học sinh nhập (chấp nhận phân số 1/4, số thập phân 0.25 / 0,25 hoặc phần trăm 25%).
   */
  function checkProbabilityAnswer(rawInput, targetFrac) {
    const clean = String(rawInput || '').trim().replace(/\s+/g, '').replace(/,/g, '.');
    if (!clean) return { validFormat: false, isCorrect: false };

    const targetVal = targetFrac.n / targetFrac.d;
    let parsed = NaN;

    if (clean.endsWith('%')) {
      const num = Number(clean.slice(0, -1));
      if (!Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= 100) {
        parsed = num / 100;
      }
    } else if (clean.includes('/')) {
      const parts = clean.split('/');
      if (parts.length === 2) {
        const a = Number(parts[0]);
        const b = Number(parts[1]);
        if (!Number.isNaN(a) && !Number.isNaN(b) && b > 0 && a >= 0 && a <= b) {
          parsed = a / b;
        }
      }
    } else {
      const num = Number(clean);
      if (!Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= 1) {
        parsed = num;
      }
    }

    if (Number.isNaN(parsed)) {
      return { validFormat: false, isCorrect: false };
    }

    // Dung sai 0.006 cho phép làm tròn % như 11.1% (=1/9) hoặc 33.3% (=1/3) nhưng không lẫn với phân số khác
    const isCorrect = targetVal === 0 || targetVal === 1
      ? Math.abs(parsed - targetVal) < 1e-6
      : Math.abs(parsed - targetVal) <= 0.006;

    return { validFormat: true, isCorrect };
  }

  /**
   * Trả về danh sách kiểu gene hợp lệ theo kiểu hình của 1 cá thể
   */
  function getPhenotypeCompatibleGenos(ind, mode, alleles) {
    if (mode === 'mitochondrial') {
      return ind.affected ? ['mtDNA đột biến'] : ['mtDNA bình thường'];
    }
    if (mode === 'y_linked') {
      if (ind.sex === 'F') return ind.affected ? [] : ['XX'];
      return ind.affected ? ['XYᵃ'] : ['XY'];
    }
    if (mode === 'autosomal_recessive') {
      return ind.affected ? [`${alleles.rec}${alleles.rec}`] : [`${alleles.dom}${alleles.dom}`, `${alleles.dom}${alleles.rec}`];
    }
    if (mode === 'autosomal_dominant') {
      return ind.affected ? [`${alleles.dom}${alleles.dom}`, `${alleles.dom}${alleles.rec}`] : [`${alleles.rec}${alleles.rec}`];
    }
    const xD = toSupX(alleles.dom.replace('^', '').replace('X', ''));
    const xR = toSupX(alleles.rec.replace('^', '').replace('X', ''));
    if (mode === 'x_recessive') {
      if (ind.sex === 'M') return ind.affected ? [`${xR}Y`] : [`${xD}Y`];
      return ind.affected ? [`${xR}${xR}`] : [`${xD}${xD}`, `${xD}${xR}`];
    }
    if (mode === 'x_dominant') {
      if (ind.sex === 'M') return ind.affected ? [`${xD}Y`] : [`${xR}Y`];
      return ind.affected ? [`${xD}${xD}`, `${xD}${xR}`] : [`${xR}${xR}`];
    }
    return [];
  }

  /**
   * Tính phân bố xác suất kiểu gene con sinh ra từ bố (fg) và mẹ (mg), lọc theo giới tính childSex.
   */
  function getChildTransitionProb(fg, mg, childSex, mode, alleles) {
    const fGam = splitGametes(fg, mode);
    const mGam = splitGametes(mg, mode);
    const dist = {};

    fGam.forEach(f => {
      mGam.forEach(m => {
        if (mode === 'x_recessive' || mode === 'x_dominant') {
          const isMale = f.g === 'Y';
          if ((childSex === 'M' && !isMale) || (childSex === 'F' && isMale)) return;
        }
        if (mode === 'y_linked') {
          const isMale = f.g !== 'X';
          if ((childSex === 'M' && !isMale) || (childSex === 'F' && isMale)) return;
        }
        const child = combineGametes(f.g, m.g, mode, alleles);
        // Normalize conditional on child sex (multiply by 2 for sex-linked since sex is observed)
        let w = fracMul(frac(f.num, f.den), frac(m.num, m.den));
        if (mode === 'x_recessive' || mode === 'x_dominant' || mode === 'y_linked') {
          w = fracMul(w, frac(2, 1));
        }
        dist[child] = dist[child] ? fracAdd(dist[child], w) : w;
      });
    });

    return dist;
  }

  /**
   * Giải chính xác toàn bộ phả hệ theo 1 quy luật di truyền cho trước.
   */
  function solvePedigreeForMode(individuals, marriages, mode, customAlleles) {
    const alleles = customAlleles || getDefaultAlleles(mode);
    const byId = Object.fromEntries(individuals.map(i => [i.id, i]));
    const parentOf = {}; // childId -> { fatherId, motherId }

    for (const m of marriages) {
      const p1 = byId[m.p1];
      const p2 = byId[m.p2];
      if (!p1 || !p2) continue;
      if (p1.sex === p2.sex) {
        return { valid: false, reason: `Cặp ${p1.id} × ${p2.id} phải gồm 1 nam và 1 nữ.` };
      }
      const fatherId = p1.sex === 'M' ? p1.id : p2.id;
      const motherId = p1.sex === 'F' ? p1.id : p2.id;
      (m.children || []).forEach(cid => {
        parentOf[cid] = { fatherId, motherId };
      });
    }

    // Sort top-down by generation
    const ordered = [...individuals].sort((a, b) => a.gen - b.gen);
    const compat = {};
    for (const ind of ordered) {
      const opts = getPhenotypeCompatibleGenos(ind, mode, alleles);
      if (opts.length === 0) {
        return {
          valid: false,
          reason: explainContradiction(individuals, marriages, mode, byId)
        };
      }
      compat[ind.id] = opts;
    }

    const solutions = [];
    const current = {};

    function backtrack(idx, weight) {
      if (idx === ordered.length) {
        solutions.push({ assign: { ...current }, weight });
        return;
      }
      const ind = ordered[idx];
      const par = parentOf[ind.id];

      if (!par) {
        // Founder
        for (const g of compat[ind.id]) {
          current[ind.id] = g;
          backtrack(idx + 1, weight);
        }
      } else {
        const fg = current[par.fatherId];
        const mg = current[par.motherId];
        const childDist = getChildTransitionProb(fg, mg, ind.sex, mode, alleles);
        for (const g of compat[ind.id]) {
          const p = childDist[g];
          if (p && p.n > 0) {
            current[ind.id] = g;
            backtrack(idx + 1, fracMul(weight, p));
          }
        }
      }
    }

    backtrack(0, frac(1, 1));

    if (solutions.length === 0) {
      return {
        valid: false,
        reason: explainContradiction(individuals, marriages, mode, byId)
      };
    }

    // Aggregate per-individual weights
    let totalW = frac(0, 1);
    solutions.forEach(s => { totalW = fracAdd(totalW, s.weight); });

    const solvedById = {};
    let exactCount = 0;

    ordered.forEach(ind => {
      const distMap = {};
      solutions.forEach(s => {
        const g = s.assign[ind.id];
        distMap[g] = distMap[g] ? fracAdd(distMap[g], s.weight) : s.weight;
      });
      const entries = Object.entries(distMap).map(([geno, w]) => ({
        geno,
        prob: fracDiv(w, totalW)
      }));

      const isFounder = !parentOf[ind.id];
      let displayStr = '';
      let punnettStr = '';
      let hint = '';

      if (entries.length === 1) {
        exactCount += 1;
        displayStr = entries[0].geno;
        punnettStr = entries[0].geno;
        hint = buildIndividualHint(ind, displayStr, isFounder, parentOf[ind.id], byId, marriages, mode, true);
      } else {
        displayStr = entries.map(e => e.geno).join(' hoặc ');
        if (isFounder) {
          // Người từ ngoài kết hôn vào chưa đủ dữ kiện đời con: không gán tỉ lệ giả định 2/3 : 1/3, dùng kiểu gene đồng hợp lành mặc định cho bảng Punnett
          punnettStr = entries[0].geno;
        } else {
          punnettStr = entries.map(e => `${formatFracRatio(e.prob)} ${e.geno}`).join(' : ');
        }
        hint = buildIndividualHint(ind, displayStr, isFounder, parentOf[ind.id], byId, marriages, mode, false, entries);
      }

      const isCarrier = !ind.affected && (
        (mode === 'autosomal_recessive' && displayStr === `${alleles.dom}${alleles.rec}`) ||
        (mode === 'x_recessive' && ind.sex === 'F' && displayStr.includes(toSupX(alleles.rec.replace('^', '').replace('X', ''))))
      );

      solvedById[ind.id] = {
        id: ind.id,
        correct: displayStr,
        punnettStr,
        entries,
        isExact: entries.length === 1,
        isFounder,
        isCarrier,
        hint
      };
    });

    return {
      valid: true,
      mode,
      alleles,
      exactCount,
      totalCount: individuals.length,
      solvedById,
      walkthrough: buildWalkthrough(individuals, marriages, solvedById, mode, byId)
    };
  }

  function explainContradiction(individuals, marriages, mode, byId) {
    if (mode === 'y_linked') {
      const affFem = individuals.find(i => i.sex === 'F' && i.affected);
      if (affFem) return `Nữ giới (${affFem.id}) bị bệnh → Loại trừ di truyền trên Y (vì nữ không có NST Y).`;
    }
    for (const m of marriages) {
      const p1 = byId[m.p1];
      const p2 = byId[m.p2];
      if (!p1 || !p2) continue;
      const f = p1.sex === 'M' ? p1 : p2;
      const mo = p1.sex === 'F' ? p1 : p2;
      const children = (m.children || []).map(cid => byId[cid]).filter(Boolean);

      if (mode === 'autosomal_recessive') {
        if (f.affected && mo.affected && children.some(c => !c.affected)) {
          return `Cặp ${f.id} × ${mo.id} đều bị bệnh nhưng sinh con bình thường → Loại trừ lặn NST thường.`;
        }
      }
      if (mode === 'autosomal_dominant') {
        if (!f.affected && !mo.affected && children.some(c => c.affected)) {
          return `Cặp ${f.id} × ${mo.id} đều bình thường nhưng sinh con bị bệnh → Loại trừ trội NST thường.`;
        }
      }
      if (mode === 'x_recessive') {
        if (f.affected && mo.affected && children.some(c => !c.affected)) {
          return `Cặp ${f.id} × ${mo.id} đều bị bệnh nhưng sinh con bình thường → Loại trừ lặn liên kết X.`;
        }
        const affD = children.find(c => c.sex === 'F' && c.affected);
        if (!f.affected && affD) {
          return `Bố ${f.id} bình thường (XᴬY) sinh con gái ${affD.id} bị bệnh → Loại trừ lặn liên kết X.`;
        }
        const normS = children.find(c => c.sex === 'M' && !c.affected);
        if (mo.affected && normS) {
          return `Mẹ ${mo.id} bị bệnh (XᵃXᵃ) sinh con trai ${normS.id} bình thường → Loại trừ lặn liên kết X.`;
        }
      }
      if (mode === 'x_dominant') {
        if (!f.affected && !mo.affected && children.some(c => c.affected)) {
          return `Cặp ${f.id} × ${mo.id} đều bình thường nhưng sinh con bị bệnh → Loại trừ trội liên kết X.`;
        }
        const normD = children.find(c => c.sex === 'F' && !c.affected);
        if (f.affected && normD) {
          return `Bố ${f.id} bị bệnh (XᴰY) sinh con gái ${normD.id} bình thường → Loại trừ trội liên kết X.`;
        }
        const affS = children.find(c => c.sex === 'M' && c.affected);
        if (!mo.affected && affS) {
          return `Mẹ ${mo.id} bình thường (XᵈXᵈ) sinh con trai ${affS.id} bị bệnh → Loại trừ trội liên kết X.`;
        }
      }
      if (mode === 'y_linked') {
        const normS = children.find(c => c.sex === 'M' && !c.affected);
        if (f.affected && normS) {
          return `Bố ${f.id} bị bệnh sinh con trai ${normS.id} bình thường → Loại trừ liên kết Y.`;
        }
        const affS = children.find(c => c.sex === 'M' && c.affected);
        if (!f.affected && affS) {
          return `Bố ${f.id} bình thường sinh con trai ${affS.id} bị bệnh → Loại trừ liên kết Y.`;
        }
      }
      if (mode === 'mitochondrial') {
        if (mo.affected && children.some(c => !c.affected)) {
          return `Mẹ ${mo.id} bị bệnh nhưng sinh con bình thường → Loại trừ di truyền ngoài nhân (dòng mẹ).`;
        }
        if (!mo.affected && children.some(c => c.affected)) {
          return `Mẹ ${mo.id} bình thường nhưng sinh con bị bệnh → Loại trừ di truyền ngoài nhân (dòng mẹ).`;
        }
      }
    }
    return 'Không có tổ hợp kiểu gene nào thỏa mãn toàn bộ các thế hệ trong phả hệ theo quy luật này.';
  }

  function buildIndividualHint(ind, geno, isFounder, par, byId, marriages, mode, isExact, entries) {
    if (mode === 'mitochondrial') {
      if (par) {
        return `Nhận DNA ty thể trực tiếp qua tế bào chất trứng của mẹ ${par.motherId}.`;
      }
      return ind.affected ? 'Mang mtDNA đột biến.' : 'Mang mtDNA bình thường.';
    }
    if (mode === 'y_linked') {
      return ind.sex === 'F' ? 'Nữ giới có cặp NST XX.' : (ind.affected ? 'Nam giới mang allele bệnh trên Y.' : 'Nam giới không mang allele bệnh trên Y.');
    }
    if (isExact) {
      if (par) {
        return `Suy ra duy nhất kiểu gene ${geno} từ kiểu hình của ${ind.id} và bố mẹ ${par.fatherId} × ${par.motherId}.`;
      }
      // Check if they have a marriage constraining them
      const ownM = marriages.find(m => m.p1 === ind.id || m.p2 === ind.id);
      if (ownM && ownM.children && ownM.children.length > 0) {
        return `Kiểu hình của ${ind.id} kết hợp với đời con giúp xác định chắc chắn kiểu gene ${geno}.`;
      }
      return `Xác định duy nhất kiểu gene ${geno} dựa vào kiểu hình và giới tính.`;
    }
    if (par) {
      const probText = entries.map(e => `${formatFracRatio(e.prob)} ${e.geno}`).join(' : ');
      return `Chưa xác định duy nhất từ bố mẹ ${par.fatherId} × ${par.motherId}; phân bố xác suất theo Mendel: ${probText}.`;
    }
    return `Là cá thể từ ngoài kết hôn vào chưa đủ dữ kiện để chốt chắc chắn (${geno}); có thể tự chọn giả thiết ở Tab 2.`;
  }

  function buildWalkthrough(individuals, marriages, solvedById, mode, byId) {
    const steps = [];
    const modeNames = {
      autosomal_recessive: 'Gene lặn trên NST thường',
      autosomal_dominant: 'Gene trội trên NST thường',
      x_recessive: 'Gene lặn liên kết NST X',
      x_dominant: 'Gene trội liên kết NST X',
      y_linked: 'Gene trên NST Y (di truyền thẳng)',
      mitochondrial: 'Di truyền ngoài nhân (ty thể)'
    };
    steps.push(`Đang phân tích theo giả thiết: <strong>${modeNames[mode]}</strong>.`);

    const exactList = individuals.filter(i => solvedById[i.id].isExact).map(i => `${i.id} (${solvedById[i.id].correct})`);
    const uncertainList = individuals.filter(i => !solvedById[i.id].isExact).map(i => `${i.id} (${solvedById[i.id].punnettStr})`);

    if (exactList.length > 0) {
      steps.push(`Các cá thể xác định chắc chắn kiểu gene (${exactList.length}/${individuals.length}): ${exactList.join(', ')}.`);
    }
    if (uncertainList.length > 0) {
      steps.push(`Các cá thể có nhiều khả năng kiểu gene: ${uncertainList.join('; ')}.`);
    }
    return steps;
  }

  /**
   * Kiểm tra cả 6 quy luật trên 1 phả hệ.
   */
  function evaluateAllModes(individuals, marriages, activeMode, customAlleles) {
    const modes = [
      'autosomal_recessive',
      'autosomal_dominant',
      'x_recessive',
      'x_dominant',
      'y_linked',
      'mitochondrial'
    ];
    const results = {};
    modes.forEach(m => {
      results[m] = solvePedigreeForMode(individuals, marriages, m, m === activeMode ? customAlleles : null);
    });
    return results;
  }

  /**
   * Sinh bộ câu hỏi trắc nghiệm + Đúng/Sai động đồng bộ với sơ đồ SVG tự tạo.
   */
  function generateDynamicQuizzes(individuals, marriages, modeEval, activeMode) {
    const activeSolve = modeEval[activeMode];
    if (!activeSolve || !activeSolve.valid) return [];

    const byId = Object.fromEntries(individuals.map(i => [i.id, i]));
    const modeLabels = {
      autosomal_recessive: 'Gene lặn trên NST thường',
      autosomal_dominant: 'Gene trội trên NST thường',
      x_recessive: 'Gene lặn liên kết NST X',
      x_dominant: 'Gene trội liên kết NST X',
      y_linked: 'Gene trên NST Y',
      mitochondrial: 'Di truyền ngoài nhân (ty thể)'
    };

    const validModes = Object.keys(modeEval).filter(m => modeEval[m].valid);
    const invalidModes = Object.keys(modeEval).filter(m => !modeEval[m].valid);

    const quizzes = [];
    const rotSeed = individuals.length + marriages.length;

    function placeAtAnswerSlot(correctItem, distractors, slotOffset = 0) {
      const pool = [correctItem];
      for (const d of distractors) {
        if (pool.length >= 4) break;
        if (!pool.includes(d)) pool.push(d);
      }
      const ansIdx = (rotSeed + slotOffset) % pool.length;
      if (ansIdx > 0) {
        const tmp = pool[0];
        pool[0] = pool[ansIdx];
        pool[ansIdx] = tmp;
      }
      return { options: pool, answer: ansIdx };
    }

    // Câu 1: Quy luật di truyền
    if (validModes.length === 1) {
      const target = validModes[0];
      const placed = placeAtAnswerSlot(target, invalidModes, 1);
      quizzes.push({
        type: 'mcq',
        question: 'Dựa vào sơ đồ phả hệ đang hiển thị, bệnh di truyền theo quy luật duy nhất nào dưới đây?',
        options: placed.options.map(m => modeLabels[m]),
        answer: placed.answer,
        explanation: `${modeLabels[target]} là quy luật duy nhất phù hợp. ${invalidModes.map(m => modeEval[m].reason).slice(0, 2).join(' ')}`
      });
    } else if (invalidModes.length > 0) {
      const targetInvalid = invalidModes[0];
      const placed = placeAtAnswerSlot(targetInvalid, [...validModes, ...invalidModes.slice(1)], 2);
      quizzes.push({
        type: 'mcq',
        question: 'Từ dữ kiện trên sơ đồ phả hệ, quy luật di truyền nào sau đây BỊ LOẠI TRỪ (không thể xảy ra)?',
        options: placed.options.map(m => modeLabels[m]),
        answer: placed.answer,
        explanation: modeEval[targetInvalid].reason
      });
    }

    // Câu 2 & Câu 3: Xác suất từ các cặp vợ chồng trên phả hệ
    const targetMarriage = marriages[marriages.length - 1] || marriages[0];
    const firstMarriage = marriages[0];
    const probPool = ['0%', '1/18 (5.6%)', '1/12 (8.3%)', '1/9 (11.1%)', '1/8 (12.5%)', '1/6 (16.7%)', '1/4 (25%)', '1/3 (33.3%)', '3/8 (37.5%)', '4/9 (44.4%)', '1/2 (50%)', '3/4 (75%)', '8/9 (88.9%)', '100% (1)'];

    if (targetMarriage) {
      const p1 = byId[targetMarriage.p1];
      const p2 = byId[targetMarriage.p2];
      if (p1 && p2) {
        const fNode = p1.sex === 'M' ? p1 : p2;
        const mNode = p1.sex === 'F' ? p1 : p2;
        const fStr = activeSolve.solvedById[fNode.id].punnettStr;
        const mStr = activeSolve.solvedById[mNode.id].punnettStr;
        const cross = calculateCross({ mode: activeMode, alleles: activeSolve.alleles }, fStr, mStr);

        const ansText = formatFracObj(cross.affectedFrac);
        const placed = placeAtAnswerSlot(ansText, probPool, 1);

        quizzes.push({
          type: 'mcq',
          question: `Xét theo quy luật ${modeLabels[activeMode]}, nếu cặp vợ chồng ${fNode.id} (${fStr}) × ${mNode.id} (${mStr}) sinh thêm một người con, xác suất đứa con này BỊ BỆNH là bao nhiêu?`,
          options: placed.options,
          answer: placed.answer,
          explanation: cross.explanations.affected
        });

        // Câu 3: Xác suất kèm giới tính (Con GÁI bình thường hoặc Con TRAI bình thường)
        const askSon = (rotSeed % 2 === 1);
        const targetText = askSon ? cross.affectedSonText : cross.normalDaughterText;
        const targetDesc = askSon ? 'CON TRAI BỊ BỆNH' : 'CON GÁI BÌNH THƯỜNG';
        const targetExp = askSon ? cross.explanations.affectedSon : cross.explanations.normalDaughter;
        const placed3 = placeAtAnswerSlot(targetText, probPool, 2);

        quizzes.push({
          type: 'mcq',
          question: `Với cặp vợ chồng ${fNode.id} × ${mNode.id} ở trên, xác suất sinh thêm một người ${targetDesc} là bao nhiêu?`,
          options: placed3.options,
          answer: placed3.answer,
          explanation: targetExp
        });
      }
    }

    // Câu 4: Đúng / Sai (4 mệnh đề về kiểu gene & xác suất của phả hệ)
    const statements = [];
    const exactC = activeSolve.exactCount;
    const totalC = activeSolve.totalCount;
    const isAllExact = exactC === totalC;

    statements.push({
      text: `a) Theo quy luật ${modeLabels[activeMode]}, có thể xác định chính xác tuyệt đối kiểu gene của ${exactC}/${totalC} người trong phả hệ.`,
      answer: true,
      explain: `Đúng. Hệ thống xác định duy nhất kiểu gene cho ${exactC}/${totalC} cá thể.`
    });

    if (isAllExact) {
      statements.push({
        text: `b) Vẫn còn ít nhất một cá thể trong phả hệ chưa thể xác định được chính xác kiểu gene.`,
        answer: false,
        explain: `Sai. Cả ${totalC}/${totalC} cá thể đều xác định được kiểu gene duy nhất.`
      });
    } else {
      const unc = individuals.find(i => !activeSolve.solvedById[i.id].isExact);
      statements.push({
        text: `b) Cá thể ${unc.id} hiện có thể mang kiểu gene: ${activeSolve.solvedById[unc.id].correct}.`,
        answer: true,
        explain: `Đúng. ${activeSolve.solvedById[unc.id].hint}`
      });
    }

    if (firstMarriage) {
      const p1 = byId[firstMarriage.p1];
      const p2 = byId[firstMarriage.p2];
      const fNode = p1.sex === 'M' ? p1 : p2;
      const mNode = p1.sex === 'F' ? p1 : p2;
      const cross1 = calculateCross(
        { mode: activeMode, alleles: activeSolve.alleles },
        activeSolve.solvedById[fNode.id].punnettStr,
        activeSolve.solvedById[mNode.id].punnettStr
      );
      statements.push({
        text: `c) Cặp ${fNode.id} × ${mNode.id} có xác suất sinh con BÌNH THƯỜNG là ${cross1.normalText}.`,
        answer: true,
        explain: `Đúng. ${cross1.explanations.normal}`
      });
    }

    if (invalidModes.length > 0) {
      const exMode = invalidModes[0];
      statements.push({
        text: `d) Phả hệ này hoàn toàn phù hợp với quy luật ${modeLabels[exMode]}.`,
        answer: false,
        explain: `Sai. ${modeEval[exMode].reason}`
      });
    } else {
      statements.push({
        text: `d) Nếu mở rộng thêm dữ kiện về con cái ở thế hệ sau, số quy luật bị loại trừ có thể tăng lên.`,
        answer: true,
        explain: 'Đúng. Càng nhiều cá thể và cặp hôn nhân đặc trưng, phạm vi quy luật phù hợp càng thu hẹp.'
      });
    }

    quizzes.push({
      type: 'tf',
      question: `Đánh giá các nhận định sau về kiểu gene và xác suất trong phả hệ (giả thiết ${modeLabels[activeMode]}):`,
      statements
    });

    // Câu 5: Đúng / Sai (4 mệnh đề về bản chất di truyền & nhận diện quy luật)
    const carriers = individuals.filter(i => activeSolve.solvedById[i.id].isCarrier);
    const affectedList = individuals.filter(i => i.affected);
    const st2 = [];

    if (activeMode === 'autosomal_recessive' || activeMode === 'autosomal_dominant') {
      st2.push({
        text: 'a) Vì gene nằm trên NST thường nên khả năng biểu hiện bệnh ở nam và nữ là ngang nhau.',
        answer: true,
        explain: 'Đúng. Gene trên NST thường di truyền độc lập với giới tính.'
      });
    } else if (activeMode === 'x_recessive' || activeMode === 'x_dominant') {
      st2.push({
        text: 'a) Người bố luôn truyền NST X cho con gái và truyền NST Y cho con trai.',
        answer: true,
        explain: 'Đúng. Đây là cơ chế tạo ra sự di truyền chéo ở các gene liên kết NST X.'
      });
    } else if (activeMode === 'mitochondrial') {
      st2.push({
        text: 'a) Hợp tử nhận gần như toàn bộ DNA ty thể từ tế bào trứng của mẹ.',
        answer: true,
        explain: 'Đúng. Tinh trùng hầu như không truyền tế bào chất chứa ty thể cho hợp tử.'
      });
    } else {
      st2.push({
        text: 'a) Tính trạng do gene trên NST Y chỉ truyền trực tiếp từ bố cho các con trai.',
        answer: true,
        explain: 'Đúng. Con gái chỉ nhận X từ bố nên không nhận allele trên Y.'
      });
    }

    st2.push({
      text: `b) Trong phả hệ có tổng cộng ${affectedList.length} cá thể biểu hiện kiểu hình bệnh.`,
      answer: true,
      explain: `Đúng. Đếm trực tiếp các ô màu đỏ trên phả hệ gồm ${affectedList.length} cá thể.`
    });

    if (carriers.length > 0) {
      st2.push({
        text: `c) Cá thể ${carriers[0].id} bình thường nhưng chắc chắn mang allele lặn gây bệnh.`,
        answer: true,
        explain: `Đúng. ${activeSolve.solvedById[carriers[0].id].hint}`
      });
    } else {
      st2.push({
        text: 'c) Tỉ lệ phân li kiểu hình của quy luật này luôn giống hệt nhau ở phép lai thuận và phép lai nghịch đối với mọi giới tính.',
        answer: activeMode === 'autosomal_recessive' || activeMode === 'autosomal_dominant',
        explain: (activeMode === 'autosomal_recessive' || activeMode === 'autosomal_dominant')
          ? 'Đúng, vì gene nằm trên NST thường.'
          : 'Sai. Với di truyền liên kết giới tính hoặc ngoài nhân, kết quả lai thuận và lai nghịch thường khác nhau.'
      });
    }

    st2.push({
      text: 'd) Việc phân tích phả hệ giúp bác sĩ tư vấn di truyền dự đoán nguy cơ mắc bệnh cho thế hệ sau trước khi kết hôn hoặc sinh con.',
      answer: true,
      explain: 'Đúng. Đây là ứng dụng cốt lõi của Di truyền học người trong Y học.'
    });

    quizzes.push({
      type: 'tf',
      question: `Đánh giá các nhận định tổng hợp về quy luật ${modeLabels[activeMode]}:`,
      statements: st2
    });

    return quizzes;
  }

  return {
    getDefaultAlleles,
    getGenotypeOptionsForMode,
    getParentOptions,
    calculateCross,
    analyzeExpectedChild,
    checkProbabilityAnswer,
    solvePedigreeForMode,
    evaluateAllModes,
    generateDynamicQuizzes
  };
})();
