/* KTEE309 Econometrics Exam Trainer — Client Application */
(function () {
  const EXAM_SECONDS = 60 * 60;
  let useStatic = !(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  async function backendCall(action, endpoint, method, payload) {
    if (!useStatic) {
      try {
        const opts = method === "POST"
          ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload || {}) }
          : { method: "GET" };
        const resp = await fetch(endpoint, opts);
        if (resp.ok) return await resp.json();
        useStatic = true;
      } catch (_err) {
        useStatic = true;
      }
    }
    const eng = window.KTEE_STATIC_ENGINE;
    if (action === "exam") return eng.sampleExam();
    if (action === "check-mcq") return eng.checkMcq(payload);
    if (action === "check-calc") return eng.checkCalc(payload);
    if (action === "check-essay") return eng.checkEssay(payload);
    if (action === "grade") return eng.gradeExam(payload);
    if (action === "essays") return eng.getCoreEssays();
    throw new Error(`Unknown action: ${action}`);
  }

  let examData = null;
  let state = {
    mcqs: {},       // code -> selected_index
    calcs: {},      // code -> { input_id: value }
    essays: {},     // code -> { text: "", checked_ids: [] }
    mcqResults: {},
    calcResults: {},
    essayResults: {},
    submitted: false,
    secondsLeft: EXAM_SECONDS,
    timerId: null,
    activeFilter: "all",
  };

  const els = {
    scoreDisplay: document.getElementById("scoreDisplay"),
    timerDisplay: document.getElementById("timerDisplay"),
    timerPill: document.querySelector(".timer-pill"),
    navPills: document.getElementById("navPills"),
    summaryBanner: document.getElementById("summaryBanner"),
    mcqContainer: document.getElementById("mcqContainer"),
    calcContainer: document.getElementById("calcContainer"),
    essayContainer: document.getElementById("essayContainer"),
    secMcq: document.getElementById("secMcq"),
    secCalc: document.getElementById("secCalc"),
    secEssay: document.getElementById("secEssay"),
    btnTables: document.getElementById("btnTables"),
    btnEssayBank: document.getElementById("btnEssayBank"),
    btnNewExam: document.getElementById("btnNewExam"),
    btnSubmit: document.getElementById("btnSubmit"),
    tablesModal: document.getElementById("tablesModal"),
    tablesModalBody: document.getElementById("tablesModalBody"),
    essayBankModal: document.getElementById("essayBankModal"),
    essayBankBody: document.getElementById("essayBankBody"),
    submitModal: document.getElementById("submitModal"),
    submitConfirmText: document.getElementById("submitConfirmText"),
    btnConfirmSubmit: document.getElementById("btnConfirmSubmit"),
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function startTimer() {
    if (state.timerId) clearInterval(state.timerId);
    state.secondsLeft = EXAM_SECONDS;
    els.timerDisplay.textContent = formatTime(state.secondsLeft);
    els.timerPill.classList.remove("danger");

    state.timerId = setInterval(() => {
      if (state.submitted) return;
      state.secondsLeft = Math.max(0, state.secondsLeft - 1);
      els.timerDisplay.textContent = formatTime(state.secondsLeft);
      if (state.secondsLeft <= 600) {
        els.timerPill.classList.add("danger");
      }
      if (state.secondsLeft === 0) {
        clearInterval(state.timerId);
        submitExam();
      }
    }, 1000);
  }

  function computeLiveScore() {
    let total = 0;
    Object.values(state.mcqResults).forEach(r => { total += r.earned || 0; });
    Object.values(state.calcResults).forEach(r => { total += r.earned || 0; });
    Object.values(state.essayResults).forEach(r => { total += r.earned || 0; });
    els.scoreDisplay.textContent = `${total.toFixed(2)} / 10.00`;
  }

  function buildNavPills() {
    if (!examData) return;
    const pills = [];
    examData.mcqs.forEach(q => {
      pills.push(`<button class="nav-pill" data-target="card-${q.code}" data-kind="mcq" data-code="${q.code}" type="button">${q.number}</button>`);
    });
    examData.calcs.forEach(c => {
      pills.push(`<button class="nav-pill" data-target="card-${c.code}" data-kind="calc" data-code="${c.code}" type="button">T${c.number}</button>`);
    });
    examData.essays.forEach(e => {
      pills.push(`<button class="nav-pill" data-target="card-${e.code}" data-kind="essay" data-code="${e.code}" type="button">TL${e.number}</button>`);
    });
    els.navPills.innerHTML = pills.join("");
    els.navPills.querySelectorAll(".nav-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.kind;
        if (state.activeFilter !== "all" && state.activeFilter !== kind) {
          setSectionFilter("all");
        }
        const el = document.getElementById(btn.dataset.target);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    refreshNavStates();
  }

  function refreshNavStates() {
    els.navPills.querySelectorAll(".nav-pill").forEach(btn => {
      const kind = btn.dataset.kind;
      const code = btn.dataset.code;
      btn.classList.remove("answered", "correct", "wrong", "partial");

      if (kind === "mcq") {
        const res = state.mcqResults[code];
        if (res) {
          btn.classList.add(res.is_correct ? "correct" : "wrong");
        } else if (state.mcqs[code] !== undefined) {
          btn.classList.add("answered");
        }
      } else if (kind === "calc") {
        const res = state.calcResults[code];
        if (res) {
          if (res.correct_count === res.total_inputs) btn.classList.add("correct");
          else if (res.correct_count === 0) btn.classList.add("wrong");
          else btn.classList.add("partial");
        } else {
          const vals = Object.values(state.calcs[code] || {});
          if (vals.some(v => String(v || "").trim() !== "")) btn.classList.add("answered");
        }
      } else if (kind === "essay") {
        const res = state.essayResults[code];
        const ea = state.essays[code] || {};
        if (res) {
          btn.classList.add(res.earned >= 0.4 ? "correct" : "partial");
        } else if ((ea.text || "").trim().length > 0) {
          btn.classList.add("answered");
        }
      }
    });
  }

  function renderMcqs() {
    const letters = ["A", "B", "C", "D"];
    els.mcqContainer.innerHTML = examData.mcqs.map(q => `
      <article class="q-card" id="card-${q.code}">
        <div class="q-head">
          <div class="q-title-wrap">
            <span class="q-num">Câu ${q.number}</span>
            <span class="tag tag-ch">${escapeHtml(q.chapter)}</span>
            <span class="tag">${escapeHtml(q.code)}</span>
          </div>
          <span class="q-pts">0.25 điểm</span>
        </div>
        <div class="q-prompt">${escapeHtml(q.prompt)}</div>
        <div class="mcq-options">
          ${q.options.map((opt, idx) => `
            <label class="mcq-opt" data-code="${q.code}" data-idx="${idx}">
              <input type="radio" name="mcq-${q.code}" value="${idx}" />
              <span class="mcq-letter">${letters[idx]}.</span>
              <span>${escapeHtml(opt)}</span>
            </label>
          `).join("")}
        </div>
        <div class="card-actions">
          <button class="btn btn-check btn-check-mcq" data-code="${q.code}" type="button">Kiểm tra câu ${q.number}</button>
        </div>
        <div id="fb-${q.code}" class="feedback-box hidden"></div>
      </article>
    `).join("");

    els.mcqContainer.querySelectorAll('input[type="radio"]').forEach(radio => {
      radio.addEventListener("change", (e) => {
        const code = e.target.name.replace("mcq-", "");
        state.mcqs[code] = Number(e.target.value);
        refreshNavStates();
      });
    });

    els.mcqContainer.querySelectorAll(".btn-check-mcq").forEach(btn => {
      btn.addEventListener("click", () => checkSingleMcq(btn.dataset.code));
    });
  }

  async function checkSingleMcq(code) {
    const res = await backendCall("check-mcq", "/api/check-mcq", "POST", { code, selected_index: state.mcqs[code] ?? null });
    applyMcqResult(code, res);
    computeLiveScore();
    refreshNavStates();
  }

  function applyMcqResult(code, res) {
    state.mcqResults[code] = res;
    const card = document.getElementById(`card-${code}`);
    if (!card) return;
    card.querySelectorAll(".mcq-opt").forEach(lbl => {
      lbl.classList.remove("opt-correct", "opt-wrong");
      const idx = Number(lbl.dataset.idx);
      if (idx === res.correct_index) lbl.classList.add("opt-correct");
      else if (idx === res.selected_index && !res.is_correct) lbl.classList.add("opt-wrong");
    });
    const fb = document.getElementById(`fb-${code}`);
    const letters = ["A", "B", "C", "D"];
    fb.className = `feedback-box ${res.is_correct ? "ok" : "bad"}`;
    fb.innerHTML = `
      <strong>${res.is_correct ? "✓ Chính xác (+0.25đ)" : `✗ Chưa đúng — Đáp án đúng là ${letters[res.correct_index]}`}</strong>
      <div style="margin-top:4px;">${escapeHtml(res.explanation)}</div>
    `;
  }

  function renderCalcs() {
    els.calcContainer.innerHTML = examData.calcs.map(c => `
      <article class="q-card" id="card-${c.code}">
        <div class="q-head">
          <div class="q-title-wrap">
            <span class="q-num">Bài Tính toán ${c.number}: ${escapeHtml(c.title)}</span>
            <span class="tag tag-ch">${escapeHtml(c.chapter)}</span>
            <span class="tag">${escapeHtml(c.code)}</span>
          </div>
          <span class="q-pts">1.25 điểm</span>
        </div>
        ${c.stata_table ? `
          <div class="stata-block">
            <div class="stata-label">Stata Output / Số liệu đề bài</div>
            <pre class="stata-pre">${escapeHtml(c.stata_table)}</pre>
          </div>
        ` : ""}
        <div class="q-prompt">${c.prompt_html}</div>
        <div class="calc-grid">
          ${c.inputs.map(inp => `
            <div class="calc-field" id="cf-${c.code}-${inp.id}">
              <label for="in-${c.code}-${inp.id}">${escapeHtml(inp.label)}</label>
              ${inp.type === "select" ? `
                <select id="in-${c.code}-${inp.id}" data-code="${c.code}" data-id="${inp.id}">
                  <option value="">-- Chọn kết luận --</option>
                  ${inp.options.map((o, idx) => `<option value="${idx}">${escapeHtml(o)}</option>`).join("")}
                </select>
              ` : `
                <input type="text" id="in-${c.code}-${inp.id}" data-code="${c.code}" data-id="${inp.id}" placeholder="Nhập số (vd: 1.991 hoặc -3.89)" />
              `}
              <div class="calc-field-feedback" id="cfb-${c.code}-${inp.id}"></div>
            </div>
          `).join("")}
        </div>
        <div class="card-actions">
          <button class="btn btn-check btn-check-calc" data-code="${c.code}" type="button">Kiểm tra &amp; Xem lời giải chi tiết</button>
        </div>
        <div id="fb-${c.code}" class="feedback-box hidden"></div>
      </article>
    `).join("");

    els.calcContainer.querySelectorAll("input, select").forEach(el => {
      const evt = el.tagName === "SELECT" ? "change" : "input";
      el.addEventListener(evt, () => {
        const { code, id } = el.dataset;
        if (!state.calcs[code]) state.calcs[code] = {};
        state.calcs[code][id] = el.value;
        refreshNavStates();
      });
    });

    els.calcContainer.querySelectorAll(".btn-check-calc").forEach(btn => {
      btn.addEventListener("click", () => checkSingleCalc(btn.dataset.code));
    });
  }

  async function checkSingleCalc(code) {
    const res = await backendCall("check-calc", "/api/check-calc", "POST", { code, inputs: state.calcs[code] || {} });
    applyCalcResult(code, res);
    computeLiveScore();
    refreshNavStates();
  }

  function applyCalcResult(code, res) {
    state.calcResults[code] = res;
    (res.details || []).forEach(d => {
      const box = document.getElementById(`cf-${code}-${d.id}`);
      const cfb = document.getElementById(`cfb-${code}-${d.id}`);
      if (!box || !cfb) return;
      box.classList.remove("field-ok", "field-bad");
      box.classList.add(d.is_correct ? "field-ok" : "field-bad");
      if (d.is_correct) {
        cfb.style.color = "#157347";
        cfb.textContent = "✓ Chính xác";
      } else {
        cfb.style.color = "#b02a37";
        cfb.textContent = d.type === "select"
          ? `✗ Đáp án đúng: ${d.expected_text}`
          : `✗ Đáp án chuẩn: ${d.expected} (±${d.tolerance})`;
      }
    });

    const fb = document.getElementById(`fb-${code}`);
    fb.className = `feedback-box ${res.correct_count === res.total_inputs ? "ok" : "info"}`;
    fb.innerHTML = `
      <div style="margin-bottom:8px;"><strong>Kết quả: ${res.correct_count}/${res.total_inputs} ý đúng → ${res.earned.toFixed(2)} / 1.25 điểm</strong></div>
      ${res.solution_html}
    `;
  }

  function renderEssays() {
    els.essayContainer.innerHTML = examData.essays.map(e => `
      <article class="q-card" id="card-${e.code}">
        <div class="q-head">
          <div class="q-title-wrap">
            <span class="q-num">Tự luận ${e.number}: ${escapeHtml(e.title)}</span>
            <span class="tag tag-slot">${escapeHtml(e.slot_label)}</span>
            <span class="tag">${escapeHtml(e.code)}</span>
          </div>
          <span class="q-pts">0.50 điểm</span>
        </div>
        ${e.stata_table ? `
          <div class="stata-block">
            <div class="stata-label">Stata Output</div>
            <pre class="stata-pre">${escapeHtml(e.stata_table)}</pre>
          </div>
        ` : ""}
        <div class="q-prompt">${e.prompt_html}</div>
        <textarea class="essay-textarea" id="ta-${e.code}" data-code="${e.code}"
          placeholder="Nhập bài làm tự luận của bạn (gợi ý: trình bày theo cấu trúc Definition -> Examples (Satisfy & Violate) -> Consequences -> Why -> Stata/Remedies để nhận trọn điểm)..."></textarea>
        <div class="essay-meta-row">
          <span class="word-counter" id="wc-${e.code}">Số từ: 0</span>
          <div class="card-actions" style="margin-top:0;">
            <button class="btn btn-check btn-check-essay" data-code="${e.code}" type="button">Chấm từ khóa &amp; Xem đáp án mẫu A+</button>
          </div>
        </div>
        <div id="fb-${e.code}" class="feedback-box hidden"></div>
      </article>
    `).join("");

    els.essayContainer.querySelectorAll(".essay-textarea").forEach(ta => {
      ta.addEventListener("input", () => {
        const code = ta.dataset.code;
        if (!state.essays[code]) state.essays[code] = { text: "", checked_ids: [] };
        state.essays[code].text = ta.value;
        const wc = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
        const wcEl = document.getElementById(`wc-${code}`);
        if (wcEl) wcEl.textContent = `Số từ: ${wc}`;
        refreshNavStates();
      });
    });

    els.essayContainer.querySelectorAll(".btn-check-essay").forEach(btn => {
      btn.addEventListener("click", () => checkSingleEssay(btn.dataset.code));
    });
  }

  async function checkSingleEssay(code) {
    const ea = state.essays[code] || { text: "", checked_ids: [] };
    const res = await backendCall("check-essay", "/api/check-essay", "POST", { code, text: ea.text, checked_ids: ea.checked_ids });
    applyEssayResult(code, res);
    computeLiveScore();
    refreshNavStates();
  }

  function applyEssayResult(code, res) {
    state.essayResults[code] = res;
    if (!state.essays[code]) state.essays[code] = { text: "", checked_ids: [] };

    const fb = document.getElementById(`fb-${code}`);
    fb.className = "feedback-box info";
    fb.innerHTML = `
      <div><strong>Điểm tự luận câu ${code}: ${res.earned.toFixed(2)} / 0.50 điểm</strong> (${res.word_count} từ — tích thêm vào bảng tiêu chí bên dưới nếu bài viết tay/trình bày của bạn đã đủ ý)</div>
      <div class="rubric-box">
        <div class="rubric-title">Thang điểm chấm ý (Rubric — tự động phát hiện từ khóa hoặc tự tick đánh giá):</div>
        ${(res.rubric_results || []).map(r => `
          <label class="rubric-item">
            <input type="checkbox" class="rubric-chk" data-code="${code}" data-rid="${r.id}" ${r.credited ? "checked" : ""} />
            <div>
              <div><strong>[${r.points.toFixed(2)}đ]</strong> ${escapeHtml(r.label)}</div>
              <div class="kw-chips">
                ${r.keywords.map(k => `<span class="kw-chip ${r.matched_keywords.includes(k) ? "hit" : ""}">${escapeHtml(k)}</span>`).join("")}
              </div>
            </div>
          </label>
        `).join("")}
      </div>
      <details class="model-answer-details" open>
        <summary>📖 Xem Bài mẫu A+ chi tiết (như cô chấm full điểm)</summary>
        <div class="model-answer-content">${res.model_answer_html}</div>
      </details>
    `;

    fb.querySelectorAll(".rubric-chk").forEach(chk => {
      chk.addEventListener("change", () => {
        const ea = state.essays[code];
        const set = new Set(ea.checked_ids || []);
        if (chk.checked) set.add(chk.dataset.rid);
        else set.delete(chk.dataset.rid);
        ea.checked_ids = Array.from(set);
        // Recompute rubric points directly for instant responsive feedback
        let sum = 0;
        res.rubric_results.forEach(item => {
          const el = fb.querySelector(`.rubric-chk[data-rid="${item.id}"]`);
          if (el && el.checked) sum += item.points;
        });
        res.earned = Math.min(0.50, Math.round(sum * 100) / 100);
        fb.querySelector("div > strong").textContent = `Điểm tự luận câu ${code}: ${res.earned.toFixed(2)} / 0.50 điểm`;
        computeLiveScore();
        refreshNavStates();
      });
    });
  }

  function setSectionFilter(filter) {
    state.activeFilter = filter;
    document.querySelectorAll(".sec-tab").forEach(b => {
      b.classList.toggle("active", b.dataset.filter === filter);
    });
    els.secMcq.classList.toggle("hidden", filter !== "all" && filter !== "mcq");
    els.secCalc.classList.toggle("hidden", filter !== "all" && filter !== "calc");
    els.secEssay.classList.toggle("hidden", filter !== "all" && filter !== "essay");
  }

  async function submitExam() {
    if (!examData) return;
    closeModal("submitModal");
    state.submitted = true;
    if (state.timerId) clearInterval(state.timerId);

    const payload = {
      mcq_codes: examData.mcqs.map(q => q.code),
      calc_codes: examData.calcs.map(c => c.code),
      essay_codes: examData.essays.map(e => e.code),
      mcqs: state.mcqs,
      calcs: state.calcs,
      essays: state.essays,
    };

    const res = await backendCall("grade", "/api/grade", "POST", payload);

    Object.entries(res.mcqs || {}).forEach(([code, r]) => applyMcqResult(code, r));
    Object.entries(res.calcs || {}).forEach(([code, r]) => applyCalcResult(code, r));
    Object.entries(res.essays || {}).forEach(([code, r]) => applyEssayResult(code, r));

    computeLiveScore();
    refreshNavStates();

    const elapsed = EXAM_SECONDS - state.secondsLeft;
    const s = res.summary;
    els.summaryBanner.classList.remove("hidden");
    els.summaryBanner.innerHTML = `
      <h2 style="margin:0 0 6px; color: var(--navy);">📊 Kết quả bài thi thử KTEE309 — Econometrics</h2>
      <p style="margin:0 0 10px; color: var(--muted);">Thời gian làm bài: <strong>${formatTime(elapsed)}</strong> • Lưu ý: Với 5 câu Tự luận, bạn có thể tick thêm vào bảng Rubric từng câu sau khi tự đối chiếu với Đáp án mẫu A+.</p>
      <div class="summary-grid">
        <div class="sum-box">
          <div class="sum-val">${s.mcq_score.toFixed(2)} / ${s.mcq_max.toFixed(2)}</div>
          <div class="sum-lbl">Phần I: MCQ (${s.mcq_correct}/20 đúng)</div>
        </div>
        <div class="sum-box">
          <div class="sum-val">${s.calc_score.toFixed(2)} / ${s.calc_max.toFixed(2)}</div>
          <div class="sum-lbl">Phần II: Tính toán (2 câu)</div>
        </div>
        <div class="sum-box">
          <div class="sum-val">${s.essay_score.toFixed(2)} / ${s.essay_max.toFixed(2)}</div>
          <div class="sum-lbl">Phần III: Tự luận (5 câu)</div>
        </div>
        <div class="sum-box total">
          <div class="sum-val">${s.total_score.toFixed(2)} / 10.00</div>
          <div class="sum-lbl">Tổng điểm • Xếp loại ${escapeHtml(s.letter_grade)}</div>
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-primary" id="btnRetryFromSummary" type="button">↻ Tạo đề mới (27 câu ngẫu nhiên khác)</button>
      </div>
    `;
    document.getElementById("btnRetryFromSummary").addEventListener("click", loadNewExam);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function loadNewExam() {
    state = {
      mcqs: {},
      calcs: {},
      essays: {},
      mcqResults: {},
      calcResults: {},
      essayResults: {},
      submitted: false,
      secondsLeft: EXAM_SECONDS,
      timerId: state.timerId,
      activeFilter: "all",
    };
    els.summaryBanner.classList.add("hidden");
    els.scoreDisplay.textContent = "0.00 / 10.00";
    setSectionFilter("all");

    examData = await backendCall("exam", "/api/exam", "GET");
    renderMcqs();
    renderCalcs();
    renderEssays();
    buildNavPills();
    startTimer();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openModal(id) {
    document.getElementById(id).classList.remove("hidden");
  }

  function closeModal(id) {
    document.getElementById(id).classList.add("hidden");
  }

  function initTablesModal() {
    els.tablesModalBody.innerHTML = window.KTEE_STAT_TABLES.renderHTML();
    els.tablesModalBody.querySelectorAll(".stat-tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        els.tablesModalBody.querySelectorAll(".stat-tab-btn").forEach(b => b.classList.remove("active"));
        els.tablesModalBody.querySelectorAll(".stat-pane").forEach(p => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.stab).classList.add("active");
      });
    });
  }

  async function openEssayBankModal() {
    openModal("essayBankModal");
    if (els.essayBankBody.dataset.loaded === "1") return;
    const data = await backendCall("essays", "/api/bank/essays", "GET");
    els.essayBankBody.innerHTML = data.essays.map((e, idx) => `
      <details class="model-answer-details" style="margin-bottom:10px;" ${idx >= 8 ? "" : ""}>
        <summary><strong>[${escapeHtml(e.code)}]</strong> (${escapeHtml(e.chapter)}) ${escapeHtml(e.title)}</summary>
        <div class="model-answer-content">
          ${e.stata_table ? `<div class="stata-block"><pre class="stata-pre">${escapeHtml(e.stata_table)}</pre></div>` : ""}
          <div style="margin-bottom:10px; padding:8px 10px; background:#f8fafc; border-radius:6px;">${e.prompt_html}</div>
          ${e.model_answer_html}
        </div>
      </details>
    `).join("");
    els.essayBankBody.dataset.loaded = "1";
  }

  function bindEvents() {
    document.querySelectorAll(".sec-tab").forEach(btn => {
      btn.addEventListener("click", () => setSectionFilter(btn.dataset.filter));
    });
    document.querySelectorAll("[data-close]").forEach(el => {
      el.addEventListener("click", () => closeModal(el.dataset.close));
    });
    els.btnTables.addEventListener("click", () => openModal("tablesModal"));
    els.btnEssayBank.addEventListener("click", openEssayBankModal);
    els.btnNewExam.addEventListener("click", loadNewExam);
    els.btnSubmit.addEventListener("click", () => {
      const mcqDone = Object.keys(state.mcqs).length;
      const calcDone = Object.values(state.calcs).filter(obj => Object.values(obj).some(v => String(v || "").trim() !== "")).length;
      const essayDone = Object.values(state.essays).filter(ea => (ea.text || "").trim().length > 0).length;
      els.submitConfirmText.innerHTML = `
        Bạn đã hoàn thành:<br>
        • <strong>Phần I (MCQ):</strong> ${mcqDone} / 20 câu<br>
        • <strong>Phần II (Tính toán):</strong> ${calcDone} / 2 câu<br>
        • <strong>Phần III (Tự luận):</strong> ${essayDone} / 5 câu<br><br>
        Xác nhận nộp bài để chấm điểm và xem toàn bộ Đáp án mẫu A+?
      `;
      openModal("submitModal");
    });
    els.btnConfirmSubmit.addEventListener("click", submitExam);
  }

  initTablesModal();
  bindEvents();
  loadNewExam();
})();
