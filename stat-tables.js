/* Statistical Critical Value Tables (t, F, Chi2, DW) + Stata `reg` Anatomy Cheat Sheet */
window.KTEE_STAT_TABLES = (function () {
  const tRows = [
    [1,  "3.078", "6.314", "12.706", "31.821", "63.657"],
    [5,  "1.476", "2.015", "2.571",  "3.365",  "4.032"],
    [10, "1.372", "1.812", "2.228",  "2.764",  "3.169"],
    [13, "1.350", "1.771", "2.160",  "2.650",  "3.012"],
    [15, "1.341", "1.753", "2.131",  "2.602",  "2.947"],
    [20, "1.325", "1.725", "2.086",  "2.528",  "2.845"],
    [25, "1.316", "1.708", "2.060",  "2.485",  "2.787"],
    [30, "1.310", "1.697", "2.042",  "2.457",  "2.750"],
    [40, "1.303", "1.684", "2.021",  "2.423",  "2.704"],
    [47, "1.300", "1.678", "2.012",  "2.408",  "2.685"],
    [50, "1.299", "1.676", "2.009",  "2.403",  "2.678"],
    [54, "1.297", "1.674", "2.005",  "2.397",  "2.670"],
    [60, "1.296", "1.671", "2.000",  "2.390",  "2.660"],
    [77, "1.293", "1.665", "1.991",  "2.376",  "2.641"],
    [116,"1.289", "1.658", "1.981",  "2.359",  "2.619"],
    [120,"1.289", "1.658", "1.980",  "2.358",  "2.617"],
    [196,"1.286", "1.653", "1.972",  "2.345",  "2.601"],
    [238,"1.285", "1.651", "1.970",  "2.342",  "2.597"],
    ["∞ (Z)","1.282","1.645","1.960", "2.326",  "2.576"],
  ];

  const f05Rows = [
    [13,  "4.67", "3.81", "3.41", "3.18", "3.03"],
    [15,  "4.54", "3.68", "3.29", "3.06", "2.90"],
    [30,  "4.17", "3.32", "2.92", "2.69", "2.53"],
    [35,  "4.12", "3.27", "2.87", "2.64", "2.49"],
    [40,  "4.08", "3.23", "2.84", "2.61", "2.45"],
    [41,  "4.08", "3.23", "2.83", "2.60", "2.44"],
    [45,  "4.06", "3.20", "2.81", "2.58", "2.42"],
    [47,  "4.05", "3.20", "2.80", "2.57", "2.41"],
    [54,  "4.02", "3.17", "2.78", "2.54", "2.39"],
    [60,  "4.00", "3.15", "2.76", "2.53", "2.37"],
    [74,  "3.97", "3.12", "2.73", "2.50", "2.34"],
    [77,  "3.96", "3.12", "2.72", "2.49", "2.33"],
    [116, "3.92", "3.07", "2.68", "2.45", "2.29"],
    [120, "3.92", "3.07", "2.68", "2.45", "2.29"],
    [196, "3.89", "3.04", "2.65", "2.42", "2.26"],
    [238, "3.88", "3.03", "2.64", "2.41", "2.25"],
    ["∞", "3.84", "3.00", "2.60", "2.37", "2.21"],
  ];

  const f01Rows = [
    [13, "9.07", "6.70", "5.74", "5.21", "4.86"],
    [15, "8.68", "6.36", "5.42", "4.89", "4.56"],
    [35, "7.42", "5.27", "4.40", "3.91", "3.59"],
    [47, "7.21", "5.09", "4.23", "3.75", "3.43"],
    [54, "7.13", "5.02", "4.17", "3.69", "3.38"],
    [74, "6.99", "4.90", "4.06", "3.58", "3.27"],
    [116,"6.86", "4.79", "3.96", "3.48", "3.17"],
    [120,"6.85", "4.79", "3.95", "3.48", "3.17"],
  ];

  const chi2Rows = [
    [1, "2.706", "3.841", "5.024", "6.635"],
    [2, "4.605", "5.991", "7.378", "9.210"],
    [3, "6.251", "7.815", "9.348", "11.345"],
    [4, "7.779", "9.488", "11.143","13.277"],
    [5, "9.236", "11.070","12.833","15.086"],
    [6, "10.645","12.592","14.449","16.812"],
  ];

  const dwRows = [
    [20, "1.20", "1.41", "1.10", "1.54", "1.00", "1.68"],
    [30, "1.35", "1.49", "1.28", "1.57", "1.21", "1.65"],
    [40, "1.44", "1.54", "1.39", "1.60", "1.34", "1.66"],
    [48, "1.50", "1.59", "1.45", "1.62", "1.41", "1.67"],
    [60, "1.55", "1.62", "1.51", "1.65", "1.48", "1.69"],
    [100,"1.65", "1.69", "1.63", "1.72", "1.61", "1.74"],
  ];

  function renderHTML() {
    return `
      <div class="stat-tabs">
        <button class="stat-tab-btn active" data-stab="tab-t">1. Bảng t (Student)</button>
        <button class="stat-tab-btn" data-stab="tab-f">2. Bảng F (Fisher)</button>
        <button class="stat-tab-btn" data-stab="tab-chi">3. Bảng χ² &amp; DW</button>
        <button class="stat-tab-btn" data-stab="tab-stata">4. Giải phẫu bảng Stata <code>reg</code></button>
      </div>

      <div id="tab-t" class="stat-pane active">
        <p class="stat-note"><strong>Quy tắc tra t<sub>α; df</sub> (1 phía) và t<sub>α/2; df</sub> (2 phía)</strong> với <code>df = n - k - 1</code>:</p>
        <table class="stat-grid">
          <thead>
            <tr>
              <th>df \\ 1-tail (α)</th><th>0.10</th><th>0.05</th><th>0.025</th><th>0.01</th><th>0.005</th>
            </tr>
            <tr class="sub-th">
              <th>df \\ 2-tail (α)</th><th>0.20</th><th>0.10</th><th>0.05 (95% CI)</th><th>0.02</th><th>0.01 (99% CI)</th>
            </tr>
          </thead>
          <tbody>
            ${tRows.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td class="hl">${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join("")}
          </tbody>
        </table>
      </div>

      <div id="tab-f" class="stat-pane">
        <p class="stat-note"><strong>Bảng giá trị tới hạn F<sub>α</sub>(df₁, df₂)</strong> với <code>df₁ = q</code> (hoặc <code>k</code>) và <code>df₂ = n - k - 1</code>:</p>
        <h4 class="mini-h4">Mức ý nghĩa α = 5% (F<sub>0.05</sub>)</h4>
        <table class="stat-grid">
          <thead><tr><th>df₂ \\ df₁</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead>
          <tbody>${f05Rows.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join("")}</tbody>
        </table>
        <h4 class="mini-h4" style="margin-top:14px;">Mức ý nghĩa α = 1% (F<sub>0.01</sub>)</h4>
        <table class="stat-grid">
          <thead><tr><th>df₂ \\ df₁</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead>
          <tbody>${f01Rows.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join("")}</tbody>
        </table>
      </div>

      <div id="tab-chi" class="stat-pane">
        <h4 class="mini-h4">Phân phối Chi-bình phương χ²<sub>α</sub>(df) (Dùng cho Breusch–Pagan, White, BG LM, Jarque–Bera)</h4>
        <table class="stat-grid">
          <thead><tr><th>df</th><th>α = 0.10</th><th>α = 0.05</th><th>α = 0.025</th><th>α = 0.01</th></tr></thead>
          <tbody>${chi2Rows.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td class="hl">${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join("")}</tbody>
        </table>
        <h4 class="mini-h4" style="margin-top:16px;">Bảng Durbin–Watson d<sub>L</sub> &amp; d<sub>U</sub> (α = 5%, k = số biến X)</h4>
        <div class="dw-bar">
          <span class="dw-pos">0 .. d<sub>L</sub><br>TTQ Dương (ρ&gt;0)</span>
          <span class="dw-ind">d<sub>L</sub> .. d<sub>U</sub><br>Không kết luận</span>
          <span class="dw-ok">d<sub>U</sub> .. 2 .. 4-d<sub>U</sub><br>Không TTQ (ρ=0)</span>
          <span class="dw-ind">4-d<sub>U</sub> .. 4-d<sub>L</sub><br>Không kết luận</span>
          <span class="dw-neg">4-d<sub>L</sub> .. 4<br>TTQ Âm (ρ&lt;0)</span>
        </div>
        <table class="stat-grid">
          <thead><tr><th>n</th><th>k=1 d<sub>L</sub></th><th>k=1 d<sub>U</sub></th><th>k=2 d<sub>L</sub></th><th>k=2 d<sub>U</sub></th><th>k=3 d<sub>L</sub></th><th>k=3 d<sub>U</sub></th></tr></thead>
          <tbody>${dwRows.map(r => `<tr><td><strong>${r[0]}</strong></td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td></tr>`).join("")}</tbody>
        </table>
      </div>

      <div id="tab-stata" class="stat-pane">
        <h4 class="mini-h4">Cách đọc TOÀN BỘ bảng Stata <code>reg y x1 x2</code> (Ghi nhớ đi thi Tự luận!)</h4>
        <table class="stat-grid text-left">
          <thead><tr><th>Thông số trên Stata</th><th>Công thức</th><th>Ý nghĩa thống kê &amp; Kinh tế</th></tr></thead>
          <tbody>
            <tr><td><code>Model SS / df / MS</code></td><td><code>ESS = ∑(Ŷᵢ - Ȳ)²</code>; <code>df = k</code>; <code>MS = ESS/k</code></td><td>Tổng bình phương giải thích được bởi mô hình.</td></tr>
            <tr><td><code>Residual SS / df / MS</code></td><td><code>RSS = ∑ûᵢ²</code>; <code>df = n-k-1</code>; <code>MS = RSS/(n-k-1) = σ̂²</code></td><td>Tổng bình phương phần dư; <code>MS_Residual</code> là ước lượng không chệch của <code>σ²</code>.</td></tr>
            <tr><td><code>Total SS / df</code></td><td><code>TSS = ESS + RSS = ∑(Yᵢ - Ȳ)²</code>; <code>df = n-1</code></td><td>Tổng biến thiên của Y quanh giá trị trung bình mẫu.</td></tr>
            <tr><td><code>F(k, n-k-1) &amp; Prob &gt; F</code></td><td><code>F = MS_Model / MS_Residual = [R²/k]/[(1-R²)/(n-k-1)]</code></td><td>Kiểm định sự phù hợp tổng thể <code>H₀: β₁=...=βₖ=0</code> (hay <code>R²=0</code>). <code>Prob&gt;F &lt; α</code> ⇒ mô hình có ý nghĩa tổng thể.</td></tr>
            <tr><td><code>R-squared</code></td><td><code>R² = ESS / TSS = 1 - RSS / TSS</code></td><td>Tỷ lệ % biến thiên của Y được các biến X giải thích đồng thời. Nhược điểm: không giảm khi thêm biến.</td></tr>
            <tr><td><code>Adj R-squared</code></td><td><code>R̄² = 1 - (1-R²)(n-1)/(n-k-1)</code></td><td>Hệ số xác định hiệu chỉnh (phạt bậc tự do); dùng so sánh các mô hình cùng Y và cùng n.</td></tr>
            <tr><td><code>Root MSE</code></td><td><code>√(MS_Residual) = σ̂</code></td><td>Độ lệch chuẩn của phần dư (ước lượng σ của sai số uᵢ).</td></tr>
            <tr><td><code>Coef. (β̂ⱼ) &amp; Std. Err.</code></td><td>OLS estimators &amp; <code>SE(β̂ⱼ)</code></td><td>Tác động cận biên kỳ vọng của Xⱼ lên Y (<em>ceteris paribus</em>) &amp; độ chính xác của ước lượng.</td></tr>
            <tr><td><code>t &amp; P&gt;|t|</code></td><td><code>t = (β̂ⱼ - 0) / SE(β̂ⱼ)</code></td><td><strong>Luôn</strong> là kiểm định 2 phía cho <code>H₀: βⱼ = 0</code>! Nếu kiểm định 1 phía: chia đôi <code>P&gt;|t|</code> (khi cùng dấu H₁). Nếu <code>β* ≠ 0</code>: phải tự tính lại <code>t = (β̂ⱼ - β*)/SE</code>!</td></tr>
            <tr><td><code>[95% Conf. Interval]</code></td><td><code>β̂ⱼ ± t_{0.025; n-k-1} · SE(β̂ⱼ)</code></td><td>Khoảng tin cậy 95% của βⱼ. Nếu chứa 0 ⇒ chưa bác bỏ H₀: βⱼ = 0 ở mức 5%.</td></tr>
          </tbody>
        </table>
        <h4 class="mini-h4" style="margin-top:12px;">Các lệnh chẩn đoán &amp; khắc phục Stata hay gặp:</h4>
        <ul class="stata-cmd-list">
          <li><code>estat vif</code> — Đa cộng tuyến (<code>VIF &gt; 10</code> là nghiêm trọng; kiểm tra <code>1/VIF = 1 - Rⱼ²</code>).</li>
          <li><code>estat hettest</code> — Kiểm định Breusch–Pagan (mặc định dùng <code>Ŷ</code> nên <code>chi2(1)</code>; <code>H₀:</code> đồng nhất phương sai).</li>
          <li><code>estat imtest, white</code> — Kiểm định White (gồm X, X², XᵢXⱼ; <code>H₀:</code> đồng nhất phương sai).</li>
          <li><code>reg y x1 x2, robust</code> — Sửa sai số chuẩn bằng White Robust SE (giữ nguyên <code>Coef.</code> &amp; <code>R²</code>).</li>
          <li><code>estat dwatson</code> &amp; <code>estat bgodfrey, lags(p)</code> — Kiểm định Tự tương quan DW &amp; Breusch–Godfrey LM.</li>
          <li><code>newey y x1 x2, lag(3)</code> — Sửa sai số chuẩn bằng Newey–West HAC cho tự tương quan.</li>
          <li><code>estat ovtest</code> — Kiểm định Ramsey RESET (thêm <code>Ŷ², Ŷ³, Ŷ⁴</code> kiểm tra sai dạng hàm).</li>
        </ul>
      </div>
    `;
  }

  return { renderHTML };
})();
