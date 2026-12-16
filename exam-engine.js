/* Client-side Exam & Grading Engine for 100% Static GitHub Pages Deployment */
window.KTEE_STATIC_ENGINE = (function () {
  let bankPromise = null;
  let bankCache = null;

  const MCQ_QUOTAS = {
    ch1_2_concepts: 2,
    ch2_ols_theory: 2,
    ch3_mlr: 3,
    ch4_testing: 4,
    ch5_multicollinearity: 3,
    ch6_heteroskedasticity: 2,
    ch7_autocorrelation: 2,
    ch7_spec_norm_stata: 2,
  };

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function pickN(arr, n) {
    return shuffle(arr).slice(0, n);
  }

  async function ensureBank() {
    if (bankCache) return bankCache;
    if (!bankPromise) {
      bankPromise = fetch("./question_bank.json")
        .then(r => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then(data => {
          const mcqByCode = {};
          data.mcqs.forEach(q => { mcqByCode[q.code] = q; });
          const calcByCode = {};
          data.calcs.forEach(c => { calcByCode[c.code] = c; });
          const essayByCode = {};
          data.essays.forEach(e => { essayByCode[e.code] = e; });
          bankCache = {
            mcqs: data.mcqs,
            calcs: data.calcs,
            essays: data.essays,
            mcqByCode,
            calcByCode,
            essayByCode,
          };
          return bankCache;
        });
    }
    return bankPromise;
  }

  async function sampleExam() {
    const bank = await ensureBank();
    let selectedMcqs = [];
    Object.entries(MCQ_QUOTAS).forEach(([bucket, quota]) => {
      const pool = bank.mcqs.filter(q => q.bucket === bucket);
      selectedMcqs = selectedMcqs.concat(pickN(pool, quota));
    });
    selectedMcqs = shuffle(selectedMcqs);

    const ch2Calcs = bank.calcs.filter(c => c.group_name === "calc_ch2_slr");
    const tCalcs = bank.calcs.filter(c => c.group_name === "calc_t_ci_stata");
    const fCalcs = bank.calcs.filter(c => c.group_name === "calc_f_diag");

    let selectedCalcs;
    if (Math.random() < 0.40 && ch2Calcs.length > 0) {
      const c1 = pickN(ch2Calcs, 1)[0];
      const otherPool = Math.random() < 0.5 ? tCalcs : fCalcs;
      const c2 = pickN(otherPool, 1)[0];
      selectedCalcs = Math.random() < 0.5 ? [c1, c2] : [c2, c1];
    } else {
      selectedCalcs = [pickN(tCalcs, 1)[0], pickN(fCalcs, 1)[0]];
    }

    const selectedEssays = [1, 2, 3, 4, 5].map(slot => {
      const pool = bank.essays.filter(e => e.slot === slot);
      return pickN(pool, 1)[0];
    });

    return {
      meta: {
        course: "KTEE309 — Econometrics (FTU)",
        scope: "Ch.3–Ch.7 (80%) & Ch.1–Ch.2 (20%)",
        duration_minutes: 60,
        bank_total: bank.mcqs.length + bank.calcs.length + bank.essays.length,
        mcq_count: selectedMcqs.length,
        calc_count: selectedCalcs.length,
        essay_count: selectedEssays.length,
        total_points: 10.0,
      },
      mcqs: selectedMcqs.map((q, idx) => ({
        number: idx + 1,
        code: q.code,
        chapter: q.chapter,
        ch_group: q.ch_group,
        bucket: q.bucket,
        prompt: q.prompt,
        options: q.options,
      })),
      calcs: selectedCalcs.map((c, idx) => ({
        number: idx + 1,
        code: c.code,
        group_name: c.group_name,
        chapter: c.chapter,
        ch_group: c.ch_group,
        title: c.title,
        stata_table: c.stata_table,
        prompt_html: c.prompt_html,
        inputs: c.inputs.map(inp => {
          const copy = Object.assign({}, inp);
          delete copy.answer;
          return copy;
        }),
      })),
      essays: selectedEssays.map((e, idx) => ({
        number: idx + 1,
        code: e.code,
        slot: e.slot,
        slot_label: e.slot_label,
        chapter: e.chapter,
        ch_group: e.ch_group,
        title: e.title,
        stata_table: e.stata_table,
        prompt_html: e.prompt_html,
        rubric: e.rubric,
      })),
    };
  }

  function parseNum(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
    const s = String(raw).trim().replace(/\s+/g, "").replace(/,/g, "");
    if (!s) return null;
    const val = Number(s);
    return Number.isFinite(val) ? val : null;
  }

  function gradeMcqSync(bank, code, selectedIndex) {
    const q = bank.mcqByCode[code];
    if (!q) return { error: `Unknown MCQ ${code}` };
    const sel = selectedIndex === null || selectedIndex === undefined ? -1 : Number(selectedIndex);
    const isCorrect = sel === q.correct_index;
    return {
      code,
      selected_index: sel,
      correct_index: q.correct_index,
      is_correct: isCorrect,
      earned: isCorrect ? 0.25 : 0.0,
      max_points: 0.25,
      explanation: q.explanation,
    };
  }

  function gradeCalcSync(bank, code, userInputs) {
    const c = bank.calcByCode[code];
    if (!c) return { error: `Unknown Calc ${code}` };
    const vals = userInputs || {};
    let correctCount = 0;
    const details = c.inputs.map(inp => {
      const raw = vals[inp.id];
      if (inp.type === "select") {
        const got = raw === null || raw === undefined || raw === "" ? null : Number(raw);
        const ok = got === inp.answer;
        if (ok) correctCount++;
        return {
          id: inp.id,
          label: inp.label,
          type: "select",
          got,
          expected: inp.answer,
          expected_text: inp.options[inp.answer],
          is_correct: ok,
        };
      }
      const gotNum = parseNum(raw);
      const tol = Number(inp.tolerance ?? 0.01);
      const ok = gotNum !== null && Math.abs(gotNum - Number(inp.answer)) <= tol;
      if (ok) correctCount++;
      return {
        id: inp.id,
        label: inp.label,
        type: "number",
        got: gotNum,
        expected: inp.answer,
        tolerance: tol,
        is_correct: ok,
      };
    });
    const total = c.inputs.length;
    const earned = total ? Math.round(1.25 * (correctCount / total) * 10000) / 10000 : 0;
    return {
      code,
      correct_count: correctCount,
      total_inputs: total,
      earned,
      max_points: 1.25,
      details,
      solution_html: c.solution_html,
    };
  }

  function gradeEssaySync(bank, code, text, checkedIds) {
    const e = bank.essayByCode[code];
    if (!e) return { error: `Unknown Essay ${code}` };
    const textLow = String(text || "").toLowerCase();
    const checkedSet = new Set(checkedIds || []);
    let earned = 0;
    const rubricResults = e.rubric.map(item => {
      const kws = item.keywords || [];
      const matched = kws.filter(kw => textLow.includes(kw.toLowerCase()));
      const autoHit = matched.length >= Math.max(1, Math.min(2, kws.length));
      const manualHit = checkedSet.has(item.id);
      const credited = manualHit || autoHit;
      if (credited) earned += Number(item.points);
      return {
        id: item.id,
        label: item.label,
        points: item.points,
        keywords: kws,
        matched_keywords: matched,
        auto_hit: autoHit,
        manual_hit: manualHit,
        credited,
      };
    });
    const wc = String(text || "").trim() ? String(text || "").trim().split(/\s+/).length : 0;
    return {
      code,
      earned: Math.min(0.50, Math.round(earned * 10000) / 10000),
      max_points: 0.50,
      word_count: wc,
      rubric_results: rubricResults,
      model_answer_html: e.model_answer_html,
    };
  }

  function ftuLetter(score) {
    if (score >= 8.5) return "A (Xuất sắc)";
    if (score >= 7.0) return "B (Khá)";
    if (score >= 5.5) return "C (Trung bình)";
    if (score >= 4.0) return "D (Đạt)";
    return "F (Cần ôn kỹ lại)";
  }

  return {
    sampleExam,
    async checkMcq({ code, selected_index }) {
      const bank = await ensureBank();
      return gradeMcqSync(bank, code, selected_index);
    },
    async checkCalc({ code, inputs }) {
      const bank = await ensureBank();
      return gradeCalcSync(bank, code, inputs);
    },
    async checkEssay({ code, text, checked_ids }) {
      const bank = await ensureBank();
      return gradeEssaySync(bank, code, text, checked_ids);
    },
    async gradeExam(payload) {
      const bank = await ensureBank();
      const mcqCodes = payload.mcq_codes || [];
      const calcCodes = payload.calc_codes || [];
      const essayCodes = payload.essay_codes || [];

      const mcqs = {};
      mcqCodes.forEach(c => { mcqs[c] = gradeMcqSync(bank, c, (payload.mcqs || {})[c]); });
      const calcs = {};
      calcCodes.forEach(c => { calcs[c] = gradeCalcSync(bank, c, (payload.calcs || {})[c]); });
      const essays = {};
      essayCodes.forEach(c => {
        const ea = (payload.essays || {})[c] || {};
        essays[c] = gradeEssaySync(bank, c, ea.text, ea.checked_ids);
      });

      const mcqScore = Object.values(mcqs).reduce((s, r) => s + (r.earned || 0), 0);
      const calcScore = Object.values(calcs).reduce((s, r) => s + (r.earned || 0), 0);
      const essayScore = Object.values(essays).reduce((s, r) => s + (r.earned || 0), 0);
      const totalScore = Math.round((mcqScore + calcScore + essayScore) * 100) / 100;

      return {
        summary: {
          mcq_score: Math.round(mcqScore * 100) / 100,
          mcq_max: Math.round(mcqCodes.length * 0.25 * 100) / 100,
          mcq_correct: Object.values(mcqs).filter(r => r.is_correct).length,
          calc_score: Math.round(calcScore * 100) / 100,
          calc_max: Math.round(calcCodes.length * 1.25 * 100) / 100,
          essay_score: Math.round(essayScore * 100) / 100,
          essay_max: Math.round(essayCodes.length * 0.50 * 100) / 100,
          total_score: totalScore,
          total_max: 10.0,
          letter_grade: ftuLetter(totalScore),
        },
        mcqs,
        calcs,
        essays,
      };
    },
    async getCoreEssays() {
      const bank = await ensureBank();
      const core = bank.essays.filter(e => e.is_core === 1);
      return { count: core.length, total_essays: bank.essays.length, essays: core };
    },
  };
})();
