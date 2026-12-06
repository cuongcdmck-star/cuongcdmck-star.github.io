/* =========================================================
   STEM Studio 11 — Main Application Controller
   ========================================================= */
window.STEM_APP = (function () {
  const STORAGE_KEY = "stem11_state_v2";
  let state = null;
  let currentView = "dashboard";
  let currentPracticeTab = "mcq";
  let practiceSubject = "all";
  let kbSubject = "all";
  let kbStatus = "all";
  let kbSearch = "";
  let instantMode = true;
  let uploadedImages = []; // Array of { id, name, mimeType, base64, previewUrl, isPdf }
  let uploadedTextDocs = []; // Array of { id, title, textContent, sizeLabel }
  let progressChart = null;
  let currentAnswers = {}; // Temporary answers for current practice session
  let lastSelectedText = "";
  let practiceFilterMode = "all"; // "all" | "unanswered" | "latest"
  let latestGeneratedIds = new Set();
  let lastSessionResult = null; // { type, score, summaryText }
  let questionKbState = {}; // { [ansKey]: { open, loading, text, isAi, kbId, kbTitle } }
  let questionRefMap = {}; // { [ansKey]: { item, subject, topic, stem, details } }

  // ---------- Binary Blob Storage (IndexedDB + Memory fallback) ----------
  const STEM_BLOBS = (function () {
    const DB_NAME = "stem11_blobs_v1";
    const STORE_NAME = "doc_blobs";
    const mem = new Map();

    function openDb() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }

    async function set(key, value) {
      mem.set(key, value);
      try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).put(value, key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch (_) {}
    }

    async function get(key) {
      if (mem.has(key)) return mem.get(key);
      try {
        const db = await openDb();
        const val = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readonly");
          const req = tx.objectStore(STORE_NAME).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
        if (val) mem.set(key, val);
        return val;
      } catch (_) {
        return null;
      }
    }

    async function remove(key) {
      mem.delete(key);
      try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, "readwrite");
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch (_) {}
    }

    return { set, get, remove };
  })();

  // ---------- Persistence ----------
  function defaultState() {
    return {
      knowledge: JSON.parse(JSON.stringify(window.STEM_DATA.DEFAULT_KNOWLEDGE)),
      questions: JSON.parse(JSON.stringify(window.STEM_DATA.DEFAULT_QUESTIONS)),
      documents: [],
      notes: [
        {
          id: "note-1",
          term: "Quy tắc pha loãng H₂SO₄ đặc",
          content: "Luôn rót từ từ acid đặc vào nước và khuấy đều (không làm ngược lại để tránh sôi bắn gây bỏng)."
        },
        {
          id: "note-2",
          term: "Thụ động hóa trong H₂SO₄ đặc, nguội",
          content: "Gồm 3 kim loại: $\\text{Al}, \\text{Fe}, \\text{Cr}$. Khi đun nóng vẫn phản ứng mạnh tạo muối hóa trị cao nhất và khí $\\text{SO}_2$."
        }
      ],
      history: [],
      mistakes: []
    };
  }

  function normalizeState(parsed) {
    if (!Array.isArray(parsed.documents)) parsed.documents = [];
    if (!Array.isArray(parsed.notes)) parsed.notes = [];
    if (!Array.isArray(parsed.history)) parsed.history = [];
    if (!Array.isArray(parsed.mistakes)) parsed.mistakes = [];
    if (!parsed.questions.mcq) parsed.questions.mcq = [];
    if (!parsed.questions.tf) parsed.questions.tf = [];
    if (!parsed.questions.short) parsed.questions.short = [];
    if (!parsed.questions.exams) parsed.questions.exams = [];
    return parsed;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.knowledge && parsed.questions) {
          state = normalizeState(parsed);
          return;
        }
      }
    } catch (e) {
      console.warn("Lỗi đọc localStorage, dùng dữ liệu mặc định:", e);
    }
    state = defaultState();
    saveState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn("Không thể lưu localStorage:", e);
    }
  }

  // ---------- Helpers ----------
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderMath(container) {
    const target = container || document.body;
    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(target, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch (_) {}
    }
  }

  function updateApiStatusUI() {
    const { apiKey, model } = window.STEM_AI.getConfig();
    const dot = document.getElementById("apiStatusDot");
    const txt = document.getElementById("apiStatusText");
    if (apiKey) {
      dot.classList.add("connected");
      txt.textContent = "Đã nối " + model.replace("gemini-", "");
    } else {
      dot.classList.remove("connected");
      txt.textContent = "Chưa có API Key";
    }
    const keyInput = document.getElementById("apiKeyInput");
    const modelSel = document.getElementById("modelSelect");
    const customInput = document.getElementById("customModelInput");
    if (keyInput) keyInput.value = apiKey;
    if (modelSel) {
      const presetValues = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.5-pro"];
      if (presetValues.includes(model)) {
        modelSel.value = model;
        if (customInput) customInput.classList.add("hidden");
      } else {
        modelSel.value = "custom";
        if (customInput) {
          customInput.value = model;
          customInput.classList.remove("hidden");
        }
      }
    }
  }

  // ---------- Navigation ----------
  function navigate(viewId) {
    currentView = viewId;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    const target = document.getElementById("view-" + viewId);
    if (target) target.classList.add("active");

    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.view === viewId);
    });

    closeMobileSidebar();

    if (viewId === "dashboard") renderDashboard();
    if (viewId === "knowledge") renderKnowledge();
    if (viewId === "practice") renderPractice();
    if (viewId === "ai-studio") renderAiSavedDocs();
    if (viewId === "notebook") renderNotebook();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebarOverlay").classList.remove("open");
  }

  // ---------- VIEW 1: DASHBOARD ----------
  function renderDashboard() {
    const totalQ =
      state.questions.mcq.length +
      state.questions.tf.length +
      state.questions.short.length +
      state.questions.exams.length;
    const masteredKb = state.knowledge.filter((k) => k.status === "mastered").length;
    const avgScore = state.history.length
      ? (state.history.reduce((s, h) => s + h.score, 0) / state.history.length).toFixed(1)
      : "—";

    document.getElementById("dashboardStats").innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Bài Kiến thức cơ bản</div>
        <div class="stat-value">${state.knowledge.length}</div>
        <div class="stat-sub">Đã nắm vững: ${masteredKb}/${state.knowledge.length}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Ngân hàng câu hỏi</div>
        <div class="stat-value">${totalQ}</div>
        <div class="stat-sub">${state.questions.mcq.length} TN · ${state.questions.tf.length} Đ/S · ${state.questions.short.length} TLN</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Điểm trung bình</div>
        <div class="stat-value">${avgScore}</div>
        <div class="stat-sub">
          Thang điểm 10 (${state.history.length} lượt)
          ${state.mistakes.length ? `· <a href="#" onclick="event.preventDefault(); STEM_APP.openWeaknessModal();" style="color:var(--primary); font-weight:600;">🎯 ${state.mistakes.length} câu yếu</a>` : ""}
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Sổ tay ghi chú</div>
        <div class="stat-value">${state.notes.length}</div>
        <div class="stat-sub">Bôi đen văn bản để lưu nhanh</div>
      </div>
    `;

    // Focus topics
    const focusEl = document.getElementById("focusTopicsList");
    focusEl.innerHTML = window.STEM_DATA.FOCUS_TOPICS.map(
      (f) => `
      <div class="focus-item">
        <div>
          <div class="focus-title">${esc(f.title)}</div>
          <div class="focus-meta">${esc(f.tag)}</div>
        </div>
        <button class="btn btn-secondary btn-xs" onclick="STEM_APP.openKnowledgeById('${f.id}')">Học ngay</button>
      </div>
    `
    ).join("");

    // Recent History
    const histEl = document.getElementById("recentHistoryList");
    if (!state.history.length) {
      histEl.innerHTML = `<div class="hint-small">Chưa có lượt làm bài nào. Hãy vào mục "Luyện tập theo dạng" để bắt đầu nhé!</div>`;
    } else {
      histEl.innerHTML = state.history
        .slice(0, 8)
        .map(
          (h) => `
        <div class="history-item">
          <div>
            <strong>${esc(h.title)}</strong>
            <div class="hint-small">${esc(h.date)} · ${esc(h.detail)}</div>
          </div>
          <span class="badge ${h.score >= 8 ? "badge-success" : h.score >= 5 ? "badge-primary" : "badge-warning"}">${h.score.toFixed(1)} / 10</span>
        </div>
      `
        )
        .join("");
    }

    renderProgressChart();
  }

  function renderProgressChart() {
    const canvas = document.getElementById("progressChart");
    if (!canvas || typeof window.Chart === "undefined") return;
    if (progressChart) progressChart.destroy();

    const items = state.history.slice(0, 10).reverse();
    const labels = items.length ? items.map((h, i) => "Lượt " + (i + 1)) : ["Chưa có dữ liệu"];
    const values = items.length ? items.map((h) => h.score) : [0];

    progressChart = new window.Chart(canvas, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Điểm số (thang 10)",
            data: values,
            borderColor: "#2563eb",
            backgroundColor: "rgba(37, 99, 235, 0.12)",
            fill: true,
            tension: 0.35,
            pointRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { min: 0, max: 10 }
        }
      }
    });
  }

  function openKnowledgeById(kbId) {
    kbSubject = "all";
    kbStatus = "all";
    kbSearch = "";
    navigate("knowledge");
    setTimeout(() => {
      const card = document.querySelector(`.kb-card[data-id="${kbId}"]`);
      if (card) {
        card.classList.add("open");
        card.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 80);
  }

  // ---------- VIEW 2: KNOWLEDGE BASE ----------
  function renderKnowledge() {
    const grid = document.getElementById("knowledgeGrid");
    const q = kbSearch.trim().toLowerCase();
    const list = state.knowledge.filter((item) => {
      if (kbSubject !== "all" && item.subject !== kbSubject) return false;
      if (kbStatus !== "all" && item.status !== kbStatus) return false;
      if (q) {
        const blob = `${item.title} ${item.chapter} ${item.summary} ${(item.formulas || []).join(" ")}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });

    if (!list.length) {
      grid.innerHTML = `<div class="card"><p class="subtitle">Không tìm thấy bài kiến thức phù hợp. Bạn có thể bấm <strong>"Tạo từ nhiều ảnh"</strong> để AI tổng hợp từ vở ghi/sách giáo khoa!</p></div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (item, idx) => `
      <article class="kb-card ${idx === 0 ? "open" : ""}" data-id="${esc(item.id)}">
        <div class="kb-card-header" onclick="this.parentElement.classList.toggle('open')">
          <div>
            <div class="kb-badges">
              <span class="badge badge-primary">${esc(window.STEM_DATA.SUBJECT_LABELS[item.subject] || item.subject)}</span>
              <span class="badge badge-muted">${esc(item.chapter)}</span>
              <span class="badge ${item.status === "mastered" ? "badge-success" : "badge-warning"}">
                ${item.status === "mastered" ? "✓ Đã nắm vững" : "● Cần ôn lại"}
              </span>
            </div>
            <div class="kb-title">${esc(item.title)}</div>
          </div>
          <span class="hint-small">▼</span>
        </div>

        <div class="kb-body">
          <div class="kb-section">
            <h4>📌 Trọng tâm cốt lõi</h4>
            <p>${esc(item.summary)}</p>
          </div>

          ${
            item.formulas && item.formulas.length
              ? `<div class="kb-section">
                  <h4>⚗️ Công thức & Phương trình cần nhớ</h4>
                  <ul>${item.formulas.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
                </div>`
              : ""
          }

          ${
            item.traps && item.traps.length
              ? `<div class="kb-section trap">
                  <h4>⚠️ Lưu ý & Bẫy đề thi hay gặp</h4>
                  <ul>${item.traps.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
                </div>`
              : ""
          }

          ${
            item.example
              ? `<div class="kb-section example">
                  <h4>💡 Ví dụ áp dụng</h4>
                  <p>${esc(item.example)}</p>
                </div>`
              : ""
          }

          ${
            Array.isArray(item.sources) && item.sources.length
              ? `<div class="kb-section">
                  <h4>🌐 Nguồn tham khảo SGK</h4>
                  <ul>${item.sources
                    .filter((s) => s && s.url && /^https?:\/\//i.test(s.url))
                    .map(
                      (s) =>
                        `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)}</a></li>`
                    )
                    .join("")}</ul>
                </div>`
              : ""
          }

          <div class="kb-actions">
            <button class="btn btn-secondary btn-sm" onclick="STEM_APP.toggleKnowledgeStatus('${esc(item.id)}')">
              ${item.status === "mastered" ? "↩️ Đánh dấu cần ôn lại" : "✅ Đánh dấu đã nắm vững"}
            </button>
            <button class="btn btn-primary btn-sm" onclick="STEM_APP.practiceSubjectFromKb('${esc(item.subject)}')">
              ✍️ Luyện tập môn này
            </button>
            <button class="btn btn-danger-outline btn-sm" onclick="STEM_APP.deleteKnowledge('${esc(item.id)}')">
              🗑️ Xóa
            </button>
          </div>
        </div>
      </article>
    `
      )
      .join("");

    renderMath(grid);
  }

  function toggleKnowledgeStatus(id) {
    const item = state.knowledge.find((k) => k.id === id);
    if (!item) return;
    item.status = item.status === "mastered" ? "review" : "mastered";
    saveState();
    renderKnowledge();
  }

  function deleteKnowledge(id) {
    if (!confirm("Bạn có chắc muốn xóa bài kiến thức này?")) return;
    state.knowledge = state.knowledge.filter((k) => k.id !== id);
    saveState();
    renderKnowledge();
  }

  function practiceSubjectFromKb(subj) {
    practiceSubject = subj;
    document.querySelectorAll("#practiceSubjectFilter .pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.subject === subj);
    });
    navigate("practice");
  }

  function openAddKnowledgeModal() {
    openModal(
      "Thêm bài Kiến thức cơ bản",
      `
      <div class="form-group">
        <label class="form-label">Môn học</label>
        <select id="newKbSubject" class="input-select full-width">
          <option value="chem">🧪 Hóa học 11</option>
          <option value="phys">⚡ Vật lý 11</option>
          <option value="bio">🧬 Sinh học 11</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Chương / Chủ đề</label>
        <input id="newKbChapter" class="input-text full-width" placeholder="Ví dụ: Chương 2: Nitrogen – Sulfur" />
      </div>
      <div class="form-group">
        <label class="form-label">Tiêu đề bài</label>
        <input id="newKbTitle" class="input-text full-width" placeholder="Ví dụ: Cân bằng hóa học & pH" />
      </div>
      <div class="form-group">
        <label class="form-label">Tóm tắt cốt lõi</label>
        <textarea id="newKbSummary" class="input-textarea full-width" rows="2"></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Công thức / Phương trình (mỗi dòng 1 ý, hỗ trợ LaTeX $...$)</label>
        <textarea id="newKbFormulas" class="input-textarea full-width" rows="3"></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Lưu ý / Bẫy hay gặp (mỗi dòng 1 ý)</label>
        <textarea id="newKbTraps" class="input-textarea full-width" rows="2"></textarea>
      </div>
      <button class="btn btn-primary full-width" onclick="STEM_APP.saveManualKnowledge()">💾 Lưu vào Hệ thống Kiến thức</button>
    `
    );
  }

  function saveManualKnowledge() {
    const title = document.getElementById("newKbTitle").value.trim();
    if (!title) return alert("Vui lòng nhập tiêu đề bài!");
    const newItem = {
      id: "kb-user-" + Date.now(),
      subject: document.getElementById("newKbSubject").value,
      chapter: document.getElementById("newKbChapter").value.trim() || "Ghi chép cá nhân",
      title,
      status: "review",
      summary: document.getElementById("newKbSummary").value.trim(),
      formulas: document.getElementById("newKbFormulas").value.split("\n").map((s) => s.trim()).filter(Boolean),
      traps: document.getElementById("newKbTraps").value.split("\n").map((s) => s.trim()).filter(Boolean),
      example: ""
    };
    state.knowledge.unshift(newItem);
    saveState();
    closeModal();
    renderKnowledge();
  }

  function openAiStudioForKnowledge() {
    navigate("ai-studio");
    selectAiMode("knowledge");
  }

  // ---------- VIEW 3: PRACTICE (4 TABS) ----------
  function getSubjectQuestions(type) {
    const key = type === "exam" ? "exams" : type;
    const arr = state.questions[key] || [];
    if (practiceSubject === "all") return arr;
    return arr.filter((q) => q.subject === practiceSubject);
  }

  function isQuestionAnswered(type, q) {
    if (type === "mcq") return currentAnswers[q.id] !== undefined;
    if (type === "tf") {
      const ans = currentAnswers[q.id] || {};
      return Object.keys(ans).length >= (q.statements || []).length;
    }
    if (type === "short") return String(currentAnswers[q.id] || "").trim() !== "";
    if (type === "exam") return Boolean(currentAnswers["__done_" + q.id]);
    return false;
  }

  function getFilteredQuestions(type) {
    const subjectItems = getSubjectQuestions(type);
    if (practiceFilterMode === "latest") {
      const latest = subjectItems.filter((q) => latestGeneratedIds.has(q.id));
      if (latest.length) return latest;
      practiceFilterMode = "all";
    }
    if (practiceFilterMode === "unanswered") {
      return subjectItems.filter((q) => !isQuestionAnswered(type, q));
    }
    return subjectItems;
  }

  function setPracticeFilterMode(mode) {
    practiceFilterMode = mode;
    renderPractice();
  }

  function updateDocsButtonCount() {
    const btn = document.getElementById("practiceDocsBtn");
    if (btn) btn.textContent = `📂 Kho tài liệu (${state.documents.length})`;
  }

  function renderPracticeSubBar(subjectItems) {
    updateDocsButtonCount();
    const subBar = document.getElementById("practiceSubBar");
    if (!subBar) return;
    const type = currentPracticeTab;
    const unansweredCount = subjectItems.filter((q) => !isQuestionAnswered(type, q)).length;
    const latestCount = subjectItems.filter((q) => latestGeneratedIds.has(q.id)).length;
    const weakCount = getMistakesForSubject(practiceSubject).length;
    if (practiceFilterMode === "latest" && latestCount === 0) practiceFilterMode = "all";

    subBar.innerHTML = `
      <div class="pill-group">
        <button class="pill ${practiceFilterMode === "all" ? "active" : ""}" onclick="STEM_APP.setPracticeFilterMode('all')">
          Tất cả (${subjectItems.length})
        </button>
        <button class="pill ${practiceFilterMode === "unanswered" ? "active" : ""}" onclick="STEM_APP.setPracticeFilterMode('unanswered')">
          Chưa làm (${unansweredCount})
        </button>
        ${
          latestCount > 0
            ? `<button class="pill ${practiceFilterMode === "latest" ? "active" : ""}" onclick="STEM_APP.setPracticeFilterMode('latest')">
                ✨ Vừa tạo (${latestCount})
              </button>`
            : ""
        }
        <button class="pill pill-weak" onclick="STEM_APP.openWeaknessModal()" title="Xem các câu hay sai và tạo câu tương tự để luyện điểm yếu">
          🎯 Điểm yếu (${weakCount})
        </button>
      </div>
      <div class="hint-small">
        ${practiceFilterMode === "latest" ? "Đang hiển thị bộ câu hỏi mới tạo" : practiceFilterMode === "unanswered" ? "Đang lọc các câu bạn chưa hoàn thành" : ""}
      </div>
    `;
  }

  function renderSessionResultBanner(type) {
    const submitted = currentAnswers["__submitted_" + type];
    if (!submitted || !lastSessionResult || lastSessionResult.type !== type) return "";
    const wrongCount = lastSessionResult.wrongCount || 0;
    return `
      <div class="session-result-banner" id="sessionResultBanner">
        <div>
          <div class="result-score">🎉 Kết quả: ${lastSessionResult.score.toFixed(1)} / 10</div>
          <div class="subtitle">${esc(lastSessionResult.summaryText)}${wrongCount > 0 ? ` · Có ${wrongCount} câu sai cần củng cố` : " — Muốn luyện tiếp câu hỏi mới?"}</div>
        </div>
        <div class="session-result-actions">
          ${
            wrongCount > 0
              ? `<button class="btn btn-primary btn-sm" onclick="STEM_APP.openWeaknessModal()">🎯 Tạo câu tương tự ${wrongCount} câu sai</button>`
              : `<button class="btn btn-primary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('existing')">✨ Tạo thêm từ bài sẵn có</button>`
          }
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('documents')">📄 Tạo thêm từ tài liệu</button>
          <button class="btn btn-ghost btn-sm" onclick="STEM_APP.resetPracticeAnswers('${type}')">🔄 Làm lại</button>
        </div>
      </div>`;
  }

  function renderPractice() {
    questionRefMap = {};
    const container = document.getElementById("practiceContainer");
    const subjectItems = getSubjectQuestions(currentPracticeTab);
    renderPracticeSubBar(subjectItems);
    const items = getFilteredQuestions(currentPracticeTab);

    if (!items.length) {
      const emptyMsg =
        subjectItems.length > 0 && practiceFilterMode === "unanswered"
          ? "Bạn đã hoàn thành hết các câu hỏi ở mục này rồi! Hãy tạo thêm câu hỏi mới hoặc xem lại toàn bộ."
          : "Chưa có câu hỏi dạng này cho môn đang chọn. Hãy tạo thêm câu hỏi từ các bài sẵn có hoặc từ tài liệu của bạn!";
      container.innerHTML = `
        <div class="card">
          <h3 style="margin-bottom:6px;">${subjectItems.length > 0 && practiceFilterMode === "unanswered" ? "🎉 Đã xong phần câu hỏi hiện tại!" : "Chưa có câu hỏi"}</h3>
          <p class="subtitle" style="margin-bottom:14px;">${emptyMsg}</p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('existing')">✨ Tạo thêm từ bài sẵn có</button>
            <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('documents')">📄 Tạo thêm từ tài liệu</button>
            ${
              subjectItems.length > 0 && practiceFilterMode !== "all"
                ? `<button class="btn btn-ghost btn-sm" onclick="STEM_APP.setPracticeFilterMode('all')">Xem lại tất cả (${subjectItems.length})</button>`
                : ""
            }
          </div>
        </div>`;
      return;
    }

    if (currentPracticeTab === "mcq") renderMcqList(container, items);
    else if (currentPracticeTab === "tf") renderTfList(container, items);
    else if (currentPracticeTab === "short") renderShortList(container, items);
    else renderExamList(container, items);

    renderMath(container);
  }

  function safeDomId(key) {
    return String(key || "").replace(/[^a-zA-Z0-9_-]/g, "_");
  }

  function normalizeTextForMatch(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function findMatchingKnowledge(subject, queryText) {
    const words = normalizeTextForMatch(queryText)
      .split(" ")
      .filter((w) => w.length >= 2);
    if (!words.length) return null;

    let best = null;
    let bestScore = 0;
    (state.knowledge || []).forEach((k) => {
      if (subject && k.subject && k.subject !== subject) return;
      const hay = normalizeTextForMatch(`${k.title || ""} ${k.chapter || ""} ${k.summary || ""} ${(k.formulas || []).join(" ")}`);
      let score = 0;
      words.forEach((w) => {
        if (hay.includes(w)) score += w.length >= 4 ? 2 : 1;
      });
      if (score > bestScore) {
        bestScore = score;
        best = k;
      }
    });
    return bestScore >= 2 ? best : null;
  }

  function buildOfflineKnowledgeSummary(ref, kbMatch, fallbackReason) {
    if (kbMatch) {
      const lines = [`**Chuyên đề:** ${kbMatch.title}`];
      if (kbMatch.summary) lines.push(`**Tóm tắt:** ${kbMatch.summary}`);
      if (kbMatch.formulas && kbMatch.formulas.length) {
        lines.push(`**Công thức / Ý chính:** ${kbMatch.formulas.slice(0, 2).join(" · ")}`);
      }
      if (kbMatch.traps && kbMatch.traps.length) {
        lines.push(`**Lưu ý:** ${kbMatch.traps[0]}`);
      }
      if (fallbackReason) lines.push(`*(Đang dùng tóm tắt từ Kho kiến thức do AI bận: ${fallbackReason})*`);
      return lines.join("\n");
    }
    return `**Chuyên đề:** ${ref.topic || "Tổng hợp"}\nChưa có bài kiến thức khớp trực tiếp câu này trong Kho kiến thức. Hãy nhập Gemini API Key trong 'Cài đặt & Sao lưu' để AI tóm tắt nhanh kiến thức cho câu này.`;
  }

  function formatSummaryHtml(rawText) {
    return esc(rawText)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br/>");
  }

  function renderQuestionKbInner(ansKey, ref) {
    const st = questionKbState[ansKey] || { open: false };
    const cachedText = st.text || (ref && ref.item && ref.item._kbSummary) || "";
    const isOpen = Boolean(st.open);
    const hasApiKey = Boolean(window.STEM_AI && window.STEM_AI.getConfig().apiKey);

    let bodyHtml = "";
    if (isOpen) {
      if (st.loading) {
        bodyHtml = `<div class="q-kb-box">⏳ Đang tóm tắt ngắn gọn kiến thức có trong câu hỏi...</div>`;
      } else {
        const footerBtns = [];
        if (st.kbId) {
          footerBtns.push(
            `<button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.openKnowledgeById('${esc(st.kbId)}')">📖 Xem bài: ${esc(st.kbTitle || "Kiến thức")}</button>`
          );
        }
        if (hasApiKey && !st.isAi) {
          footerBtns.push(
            `<button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.toggleQuestionKnowledge('${esc(ansKey)}', true)">✨ Tóm tắt sâu bằng AI</button>`
          );
        }
        bodyHtml = `
          <div class="q-kb-box">
            <div class="q-kb-box-head">
              <strong>📘 Kiến thức tóm tắt có trong câu hỏi</strong>
              <span>${st.isAi ? "AI tóm tắt" : "Tóm tắt nhanh"}</span>
            </div>
            <div>${formatSummaryHtml(cachedText)}</div>
            ${footerBtns.length ? `<div class="q-kb-box-footer">${footerBtns.join("")}</div>` : ""}
          </div>`;
      }
    }

    return `
      <div class="q-kb-bar">
        <button type="button" class="btn btn-ghost btn-xs q-kb-btn ${isOpen ? "active" : ""}" onclick="STEM_APP.toggleQuestionKnowledge('${esc(ansKey)}')">
          📘 ${isOpen ? "Ẩn kiến thức tóm tắt" : "Tóm tắt kiến thức"}
        </button>
      </div>
      ${bodyHtml}`;
  }

  function renderQuestionKbBlock(ansKey, refData) {
    questionRefMap[ansKey] = refData;
    return `<div id="qkb-wrap-${esc(safeDomId(ansKey))}">${renderQuestionKbInner(ansKey, refData)}</div>`;
  }

  function updateQuestionKbDom(ansKey) {
    const wrap = document.getElementById("qkb-wrap-" + safeDomId(ansKey));
    const ref = questionRefMap[ansKey];
    if (!wrap || !ref) return;
    wrap.innerHTML = renderQuestionKbInner(ansKey, ref);
    renderMath(wrap);
  }

  async function toggleQuestionKnowledge(ansKey, forceAi = false) {
    const ref = questionRefMap[ansKey];
    if (!ref) return;
    const prev = questionKbState[ansKey] || { open: false };

    if (!forceAi && prev.open) {
      questionKbState[ansKey] = { ...prev, open: false };
      updateQuestionKbDom(ansKey);
      return;
    }

    const kbMatch = findMatchingKnowledge(ref.subject, `${ref.topic || ""} ${ref.stem || ""}`);
    const existingText = !forceAi ? (prev.text || (ref.item && ref.item._kbSummary) || "") : "";
    if (existingText) {
      questionKbState[ansKey] = {
        ...prev,
        open: true,
        loading: false,
        text: existingText,
        isAi: prev.isAi ?? Boolean(ref.item && ref.item._kbSummary),
        kbId: prev.kbId || (kbMatch ? kbMatch.id : ""),
        kbTitle: prev.kbTitle || (kbMatch ? kbMatch.title : "")
      };
      updateQuestionKbDom(ansKey);
      return;
    }

    const hasApiKey = Boolean(window.STEM_AI && window.STEM_AI.getConfig().apiKey);
    if (!hasApiKey) {
      questionKbState[ansKey] = {
        open: true,
        loading: false,
        text: buildOfflineKnowledgeSummary(ref, kbMatch),
        isAi: false,
        kbId: kbMatch ? kbMatch.id : "",
        kbTitle: kbMatch ? kbMatch.title : ""
      };
      updateQuestionKbDom(ansKey);
      return;
    }

    questionKbState[ansKey] = {
      open: true,
      loading: true,
      kbId: kbMatch ? kbMatch.id : "",
      kbTitle: kbMatch ? kbMatch.title : ""
    };
    updateQuestionKbDom(ansKey);

    try {
      const summary = await window.STEM_AI.summarizeQuestionKnowledge({
        subject: ref.subject,
        topic: ref.topic,
        stem: ref.stem,
        details: ref.details
      });
      if (ref.item) {
        ref.item._kbSummary = summary;
        saveState();
      }
      questionKbState[ansKey] = {
        open: true,
        loading: false,
        text: summary,
        isAi: true,
        kbId: kbMatch ? kbMatch.id : "",
        kbTitle: kbMatch ? kbMatch.title : ""
      };
    } catch (err) {
      questionKbState[ansKey] = {
        open: true,
        loading: false,
        text: buildOfflineKnowledgeSummary(ref, kbMatch, err.message),
        isAi: false,
        kbId: kbMatch ? kbMatch.id : "",
        kbTitle: kbMatch ? kbMatch.title : ""
      };
    }
    updateQuestionKbDom(ansKey);
  }

  // ---------- MISTAKE TRACKING & WEAKNESS DRILL ----------
  function getMistakesForSubject(subj) {
    const list = state.mistakes || [];
    if (!subj || subj === "all") return list;
    return list.filter((m) => m.subject === subj);
  }

  function recordMistake({ questionId, bucket, subject, topic, stem, details = "", explanation = "" }) {
    if (!stem) return;
    if (!Array.isArray(state.mistakes)) state.mistakes = [];
    const normStem = normalizeTextForMatch(stem).slice(0, 120);
    const idx = state.mistakes.findIndex(
      (m) => (questionId && m.questionId === questionId) || normalizeTextForMatch(m.stem).slice(0, 120) === normStem
    );
    if (idx !== -1) {
      const existing = state.mistakes[idx];
      existing.wrongCount = (existing.wrongCount || 1) + 1;
      existing.lastWrongAt = Date.now();
      if (details && !existing.details) existing.details = details;
      if (explanation && !existing.explanation) existing.explanation = explanation;
      state.mistakes.splice(idx, 1);
      state.mistakes.unshift(existing);
    } else {
      state.mistakes.unshift({
        id: "err-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
        questionId: questionId || "",
        bucket: bucket || "mcq",
        subject: subject || "chem",
        topic: topic || "Tổng hợp",
        stem,
        details,
        explanation,
        wrongCount: 1,
        lastWrongAt: Date.now()
      });
      if (state.mistakes.length > 60) state.mistakes.pop();
    }
    saveState();
    renderDashboard();
  }

  function resolveMistake(id) {
    state.mistakes = (state.mistakes || []).filter((m) => m.id !== id);
    saveState();
    renderDashboard();
    renderPractice();
    const listEl = document.getElementById("weaknessMistakesList");
    if (listEl) renderWeaknessMistakeList();
  }

  function clearMistakes() {
    if (!state.mistakes || !state.mistakes.length) return;
    if (!confirm("Xóa toàn bộ danh sách câu đã sai?")) return;
    state.mistakes = [];
    saveState();
    renderDashboard();
    renderPractice();
    closeModal();
  }

  function renderWeaknessMistakeList() {
    const listEl = document.getElementById("weaknessMistakesList");
    const summaryEl = document.getElementById("weaknessTopicSummary");
    const subjSel = document.getElementById("weakSubjSelect");
    if (!listEl) return;

    const subj = subjSel ? subjSel.value : "all";
    const items = getMistakesForSubject(subj);

    if (summaryEl) {
      const topicCounts = new Map();
      items.forEach((m) => {
        const key = `${window.STEM_DATA.SUBJECT_LABELS[m.subject] || m.subject} · ${m.topic || "Tổng hợp"}`;
        topicCounts.set(key, (topicCounts.get(key) || 0) + (m.wrongCount || 1));
      });
      const topTopics = Array.from(topicCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);
      summaryEl.innerHTML = topTopics.length
        ? topTopics
            .map(([label, cnt]) => `<span class="badge badge-warning">${esc(label)} (${cnt} lần sai)</span>`)
            .join(" ")
        : `<span class="hint-small">Chưa có câu sai nào được ghi nhận ở bộ lọc này.</span>`;
    }

    if (!items.length) {
      listEl.innerHTML = `<div class="hint-small" style="padding:10px;">Bạn chưa làm sai câu nào trong mục này! Khi làm bài trắc nghiệm, đúng/sai hoặc trả lời ngắn bị sai, hệ thống sẽ tự động lưu lại đây để bạn luyện thêm.</div>`;
      return;
    }

    listEl.innerHTML = items
      .map(
        (m, idx) => `
      <div class="check-item" style="justify-content:space-between;">
        <label style="display:flex; align-items:flex-start; gap:8px; flex:1; cursor:pointer;">
          <input type="checkbox" class="weak-mistake-chk" value="${esc(m.id)}" ${idx < 5 ? "checked" : ""} />
          <span>
            <strong>[${esc(window.STEM_DATA.SUBJECT_LABELS[m.subject] || m.subject)} · ${esc(m.topic || "Tổng hợp")}]</strong>
            <span class="badge badge-warning" style="margin-left:4px;">Sai ${m.wrongCount || 1} lần</span>
            <br/>
            <span style="color:var(--muted);">${esc(String(m.stem || "").replace(/\s+/g, " ").slice(0, 120))}</span>
          </span>
        </label>
        <button type="button" class="btn btn-ghost btn-xs" title="Đánh dấu đã vững và bỏ khỏi danh sách" onclick="STEM_APP.resolveMistake('${esc(m.id)}')">✓ Vững</button>
      </div>`
      )
      .join("");
  }

  function openWeaknessModal(defaultSubj) {
    const initSubj = defaultSubj || (practiceSubject !== "all" ? practiceSubject : "all");
    const initType = currentPracticeTab && currentPracticeTab !== "exam" ? currentPracticeTab : "mcq";

    openModal(
      "🎯 Luyện điểm yếu & Câu tương tự câu sai",
      `
      <div style="margin-bottom:12px;">
        <div class="hint-small" style="margin-bottom:6px;">Các chuyên đề bạn hay sai nhất:</div>
        <div id="weaknessTopicSummary" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
      </div>

      <div class="gen-grid-3">
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Lọc môn học</label>
          <select id="weakSubjSelect" class="input-select full-width" onchange="STEM_APP.renderWeaknessMistakeList()">
            <option value="all" ${initSubj === "all" ? "selected" : ""}>Tất cả môn</option>
            <option value="chem" ${initSubj === "chem" ? "selected" : ""}>🧪 Hóa học 11</option>
            <option value="phys" ${initSubj === "phys" ? "selected" : ""}>⚡ Vật lý 11</option>
            <option value="bio" ${initSubj === "bio" ? "selected" : ""}>🧬 Sinh học 11</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Dạng câu muốn tạo</label>
          <select id="weakTypeSelect" class="input-select full-width">
            <option value="mcq" ${initType === "mcq" ? "selected" : ""}>🅰️ Trắc nghiệm A/B/C/D</option>
            <option value="tf" ${initType === "tf" ? "selected" : ""}>✅ Đúng / Sai (4 ý)</option>
            <option value="short" ${initType === "short" ? "selected" : ""}>🔢 Trả lời ngắn</option>
            <option value="exam">📝 Đề tổng hợp 4 phần</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Số câu tương tự</label>
          <select id="weakCountSelect" class="input-select full-width">
            <option value="3">3 câu luyện nhanh</option>
            <option value="5" selected>5 câu (Khuyên dùng)</option>
            <option value="8">8 câu chuyên sâu</option>
          </select>
        </div>
      </div>

      <div class="section-mini-head" style="margin-top:14px;">
        <label>Chọn các câu bạn đã làm sai để tạo câu tương tự</label>
        <div style="display:flex; gap:6px;">
          <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('weaknessMistakesList', true)">Chọn hết</button>
          <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('weaknessMistakesList', false)">Bỏ chọn</button>
          <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.clearMistakes()">🗑️ Xóa hết</button>
        </div>
      </div>
      <div id="weaknessMistakesList" class="check-list-box" style="max-height:220px;"></div>

      <div class="form-group" style="margin-top:12px;">
        <label class="form-label">Yêu cầu thêm (Tùy chọn)</label>
        <input type="text" id="weakPromptInput" class="input-text full-width" placeholder="Ví dụ: Cho thêm câu đổi số liệu và giải thích rõ bẫy hay nhầm..." />
      </div>

      <div class="ai-submit-row">
        <button type="button" class="btn btn-primary" id="weakGenBtn" onclick="STEM_APP.runWeaknessGeneration()">🎯 Tạo câu tương tự để luyện ngay</button>
        <span id="weakGenStatus" class="ai-status-msg"></span>
      </div>
      `,
      true
    );

    renderWeaknessMistakeList();
  }

  async function runWeaknessGeneration(overrideMistakes, overrideType, overrideCount) {
    const selectedIds = overrideMistakes
      ? new Set(overrideMistakes.map((m) => m.id))
      : new Set(Array.from(document.querySelectorAll(".weak-mistake-chk:checked")).map((c) => c.value));

    const chosenMistakes = overrideMistakes || (state.mistakes || []).filter((m) => selectedIds.has(m.id));
    if (!chosenMistakes.length) {
      const status = document.getElementById("weakGenStatus");
      if (status) status.textContent = "❌ Hãy chọn ít nhất 1 câu đã sai!";
      return;
    }

    const subjVal = document.getElementById("weakSubjSelect")?.value;
    const subject =
      subjVal && subjVal !== "all"
        ? subjVal
        : chosenMistakes[0].subject || (practiceSubject !== "all" ? practiceSubject : "chem");
    const practiceType = overrideType || document.getElementById("weakTypeSelect")?.value || "mcq";
    const count = overrideCount || Number(document.getElementById("weakCountSelect")?.value || 5);
    const promptText = document.getElementById("weakPromptInput")?.value.trim() || "";

    const btn = document.getElementById("weakGenBtn");
    const status = document.getElementById("weakGenStatus");
    if (btn) btn.disabled = true;
    if (status) status.textContent = `⏳ Gemini AI đang phân tích ${chosenMistakes.length} câu sai và tạo bộ câu tương tự...`;

    try {
      const avoidStems = [
        ...state.questions.mcq.map((q) => q.stem),
        ...state.questions.tf.map((q) => q.stem),
        ...state.questions.short.map((q) => q.stem),
        ...chosenMistakes.map((m) => m.stem)
      ];

      const res = await window.STEM_AI.generateSimilarFromMistakes({
        subject,
        practiceType,
        count,
        mistakes: chosenMistakes.filter((m) => m.subject === subject).length
          ? chosenMistakes.filter((m) => m.subject === subject)
          : chosenMistakes,
        avoidStems,
        promptText
      });

      const { targetTab, newIds } = addGeneratedPracticeResult({ res, subject, practiceType });
      latestGeneratedIds = new Set(newIds);
      delete currentAnswers["__submitted_" + targetTab];
      if (lastSessionResult && lastSessionResult.type === targetTab) lastSessionResult = null;
      practiceFilterMode = "latest";

      closeModal();
      const targetSubjectFilter = practiceSubject !== "all" && practiceSubject !== subject ? subject : practiceSubject;
      jumpToPracticeTab(targetTab, targetSubjectFilter);
    } catch (err) {
      if (status) status.textContent = "❌ " + err.message;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function generateSimilarForSingleQuestion(ansKey) {
    const ref = questionRefMap[ansKey];
    if (!ref) return;
    const mistakeItem = {
      id: "single-" + Date.now(),
      questionId: ref.item?.id || ansKey,
      bucket: ref.bucket || currentPracticeTab,
      subject: ref.subject || "chem",
      topic: ref.topic || "Tổng hợp",
      stem: ref.stem || "",
      details: ref.details || "",
      explanation: ref.explanation || "",
      wrongCount: 1
    };

    const hasApiKey = Boolean(window.STEM_AI && window.STEM_AI.getConfig().apiKey);
    if (!hasApiKey) {
      openWeaknessModal(mistakeItem.subject);
      const status = document.getElementById("weakGenStatus");
      if (status) {
        status.textContent = "⚠️ Cần nhập Gemini API Key trong 'Cài đặt & Sao lưu' để AI sinh câu mới tương tự câu sai.";
      }
      return;
    }

    openModal(
      "🎯 Đang tạo câu tương tự câu sai",
      `<p class="subtitle">Hệ thống đang phân tích điểm dễ nhầm của câu vừa sai và tạo <strong>3 câu mới tương tự</strong> để bạn luyện lại ngay...</p>
       <div id="weakGenStatus" class="ai-status-msg" style="margin-top:12px;">⏳ Đang tạo câu hỏi bằng Gemini AI...</div>`
    );

    await runWeaknessGeneration([mistakeItem], ref.bucket || "mcq", 3);
  }

  function renderMcqCard(q, idx, ansKey, submittedFlag, showDelete = true, fallbackSubject = "") {
    const letters = ["A", "B", "C", "D"];
    const chosen = currentAnswers[ansKey];
    const showResult = chosen !== undefined && (instantMode || currentAnswers[submittedFlag]);
    const isNew = latestGeneratedIds.has(q.id);
    const subj = q.subject || fallbackSubject;
    const kbHtml = renderQuestionKbBlock(ansKey, {
      item: q,
      bucket: "mcq",
      subject: subj,
      topic: q.topic || "",
      stem: q.stem || "",
      details: (q.options || []).map((o, i) => `${letters[i] || i + 1}. ${o}`).join(" | "),
      explanation: q.explanation || ""
    });
    return `
      <div class="q-card" data-qid="${esc(q.id)}">
        <div class="q-header">
          <div>
            <strong>Câu ${idx + 1}</strong>
            ${isNew ? `<span class="badge badge-success" style="margin-left:6px;">Mới</span>` : ""}
            ${q.subject ? `<span class="badge badge-primary" style="margin-left:6px;">${esc(window.STEM_DATA.SUBJECT_LABELS[q.subject] || q.subject)}</span>` : ""}
            <span class="badge badge-muted">${esc(q.topic || "Tổng hợp")}</span>
          </div>
          ${showDelete ? `<button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteQuestion('mcq', '${esc(q.id)}')">✕</button>` : ""}
        </div>
        <div class="q-stem">${esc(q.stem)}</div>
        <div class="mcq-options">
          ${(q.options || [])
            .map((opt, oi) => {
              let cls = "mcq-opt";
              if (chosen === oi) cls += " selected";
              if (showResult) {
                if (oi === q.answer) cls += " correct";
                else if (chosen === oi) cls += " wrong";
              }
              return `<button class="${cls}" onclick="STEM_APP.answerMcq('${esc(ansKey)}', ${oi})">
                <strong>${letters[oi] || oi + 1}.</strong> <span>${esc(opt)}</span>
              </button>`;
            })
            .join("")}
        </div>
        ${
          showResult
            ? `<div class="explain-box ${chosen === q.answer ? "correct" : "wrong"}">
                <strong>${chosen === q.answer ? "✅ Chính xác!" : "❌ Chưa đúng (Đáp án: " + (letters[q.answer] || "?") + ")"}</strong><br/>
                ${esc(q.explanation || "")}
                ${
                  chosen !== q.answer
                    ? `<div style="margin-top:8px;"><button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.generateSimilarForSingleQuestion('${esc(ansKey)}')">🎯 Tạo 3 câu tương tự câu sai này</button></div>`
                    : ""
                }
              </div>`
            : ""
        }
        ${kbHtml}
      </div>`;
  }

  function renderTfCard(q, idx, ansKey, submittedFlag, showDelete = true, fallbackSubject = "") {
    const ansObj = currentAnswers[ansKey] || {};
    const submitted = currentAnswers[submittedFlag];
    const isNew = latestGeneratedIds.has(q.id);
    const subj = q.subject || fallbackSubject;
    const wrongStmts = (q.statements || []).filter((st, si) => {
      const userVal = ansObj[si];
      return userVal !== undefined && (instantMode || submitted) && userVal !== st.answer;
    });
    const kbHtml = renderQuestionKbBlock(ansKey, {
      item: q,
      bucket: "tf",
      subject: subj,
      topic: q.topic || "",
      stem: q.stem || "",
      details: (q.statements || []).map((st) => st.text).join("\n"),
      explanation: (q.statements || []).map((st) => `${st.text} (${st.answer ? "Đúng" : "Sai"}: ${st.explain || ""})`).join("\n")
    });
    return `
      <div class="q-card">
        <div class="q-header">
          <div>
            <strong>Bài ${idx + 1} (Đúng / Sai)</strong>
            ${isNew ? `<span class="badge badge-success" style="margin-left:6px;">Mới</span>` : ""}
            ${q.subject ? `<span class="badge badge-primary" style="margin-left:6px;">${esc(window.STEM_DATA.SUBJECT_LABELS[q.subject] || q.subject)}</span>` : ""}
            <span class="badge badge-muted">${esc(q.topic || "")}</span>
          </div>
          ${showDelete ? `<button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteQuestion('tf', '${esc(q.id)}')">✕</button>` : ""}
        </div>
        <div class="q-stem">${esc(q.stem)}</div>
        ${(q.statements || [])
          .map((st, si) => {
            const userVal = ansObj[si];
            const show = userVal !== undefined && (instantMode || submitted);
            const isCorrect = userVal === st.answer;
            return `
            <div class="tf-row ${show ? (isCorrect ? "correct" : "wrong") : ""}">
              <div class="tf-stmt">
                <div>${esc(st.text)}</div>
                ${show ? `<div class="hint-small" style="margin-top:4px; color:#0f172a;">→ ${esc(st.explain || "")}</div>` : ""}
              </div>
              <div class="tf-btns">
                <button class="tf-btn ${userVal === true ? "active" : ""}" onclick="STEM_APP.answerTf('${esc(ansKey)}', ${si}, true)">Đúng</button>
                <button class="tf-btn ${userVal === false ? "active" : ""}" onclick="STEM_APP.answerTf('${esc(ansKey)}', ${si}, false)">Sai</button>
              </div>
            </div>`;
          })
          .join("")}
        ${
          wrongStmts.length
            ? `<div style="margin-top:8px;"><button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.generateSimilarForSingleQuestion('${esc(ansKey)}')">🎯 Tạo bài Đúng/Sai tương tự câu sai này</button></div>`
            : ""
        }
        ${kbHtml}
      </div>`;
  }

  function renderShortCard(q, idx, ansKey, submittedFlag, showDelete = true, fallbackSubject = "") {
    const val = currentAnswers[ansKey] || "";
    const checked = currentAnswers["__chk_" + ansKey] || currentAnswers[submittedFlag];
    const normUser = val.trim().replace(",", ".");
    const normAns = String(q.answer).trim().replace(",", ".");
    const isCorrect = normUser !== "" && normUser === normAns;
    const isNew = latestGeneratedIds.has(q.id);
    const subj = q.subject || fallbackSubject;
    const kbHtml = renderQuestionKbBlock(ansKey, {
      item: q,
      bucket: "short",
      subject: subj,
      topic: q.topic || "",
      stem: q.stem || "",
      details: `Đáp án đúng: ${q.answer}`,
      explanation: q.explanation || ""
    });
    return `
      <div class="q-card">
        <div class="q-header">
          <div>
            <strong>Câu ${idx + 1} (Trả lời ngắn)</strong>
            ${isNew ? `<span class="badge badge-success" style="margin-left:6px;">Mới</span>` : ""}
            ${q.subject ? `<span class="badge badge-primary" style="margin-left:6px;">${esc(window.STEM_DATA.SUBJECT_LABELS[q.subject] || q.subject)}</span>` : ""}
            <span class="badge badge-muted">${esc(q.topic || "")}</span>
          </div>
          ${showDelete ? `<button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteQuestion('short', '${esc(q.id)}')">✕</button>` : ""}
        </div>
        <div class="q-stem">${esc(q.stem)}</div>
        <div class="short-row">
          <input type="text" class="input-text short-input" placeholder="Nhập đáp số..." value="${esc(val)}"
            oninput="STEM_APP.setShortAnswer('${esc(ansKey)}', this.value)" />
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.checkSingleShort('${esc(ansKey)}')">Kiểm tra câu này</button>
        </div>
        ${
          checked
            ? `<div class="explain-box ${isCorrect ? "correct" : "wrong"}">
                <strong>${isCorrect ? "✅ Chính xác!" : "❌ Chưa khớp — Đáp án đúng: " + esc(q.answer)}</strong><br/>
                ${esc(q.explanation || "")}
                ${
                  !isCorrect
                    ? `<div style="margin-top:8px;"><button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.generateSimilarForSingleQuestion('${esc(ansKey)}')">🎯 Tạo 3 câu tương tự câu sai này</button></div>`
                    : ""
                }
              </div>`
            : ""
        }
        ${kbHtml}
      </div>`;
  }

  function renderMcqList(container, items) {
    let html = items.map((q, idx) => renderMcqCard(q, idx, q.id, "__submitted_mcq", true)).join("");
    html += renderSessionResultBanner("mcq");
    html += `
      <div class="submit-bar">
        <div class="hint-small">Đang hiển thị ${items.length} câu Trắc nghiệm</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.resetPracticeAnswers('mcq')">🔄 Làm lại</button>
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal()">✨ Tạo thêm câu hỏi</button>
          <button class="btn btn-primary btn-sm" onclick="STEM_APP.gradeMcqSession()">📊 Chấm điểm & Lưu tiến độ</button>
        </div>
      </div>`;
    container.innerHTML = html;
  }

  function answerMcq(ansKey, optIndex) {
    currentAnswers[ansKey] = optIndex;
    const ref = questionRefMap[ansKey];
    if (instantMode && ref && ref.item && optIndex !== ref.item.answer) {
      recordMistake({
        questionId: ref.item.id || ansKey,
        bucket: "mcq",
        subject: ref.subject,
        topic: ref.topic,
        stem: ref.stem,
        details: ref.details,
        explanation: ref.explanation
      });
    }
    renderPractice();
  }

  function gradeMcqSession() {
    const items = getFilteredQuestions("mcq");
    if (!items.length) return;
    currentAnswers.__submitted_mcq = true;
    let correct = 0;
    let wrongCount = 0;
    const letters = ["A", "B", "C", "D"];
    items.forEach((q) => {
      if (currentAnswers[q.id] === q.answer) {
        correct++;
      } else {
        wrongCount++;
        recordMistake({
          questionId: q.id,
          bucket: "mcq",
          subject: q.subject,
          topic: q.topic,
          stem: q.stem,
          details: (q.options || []).map((o, i) => `${letters[i] || i + 1}. ${o}`).join(" | "),
          explanation: q.explanation || ""
        });
      }
    });
    const score = (correct / items.length) * 10;
    const summaryText = `Đúng ${correct}/${items.length} câu`;
    lastSessionResult = { type: "mcq", score, summaryText, wrongCount };
    recordHistory("Trắc nghiệm A/B/C/D", score, summaryText);
    renderPractice();
    const banner = document.getElementById("sessionResultBanner");
    if (banner) banner.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderTfList(container, items) {
    let html = items.map((q, idx) => renderTfCard(q, idx, q.id, "__submitted_tf", true)).join("");
    html += renderSessionResultBanner("tf");
    html += `
      <div class="submit-bar">
        <div class="hint-small">Thang điểm bậc thang Bộ GD&ĐT: 1 ý (0,1đ) · 2 ý (0,25đ) · 3 ý (0,5đ) · 4 ý (1,0đ)</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.resetPracticeAnswers('tf')">🔄 Làm lại</button>
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal()">✨ Tạo thêm bài Đúng/Sai</button>
          <button class="btn btn-primary btn-sm" onclick="STEM_APP.gradeTfSession()">📊 Chấm điểm & Lưu tiến độ</button>
        </div>
      </div>`;
    container.innerHTML = html;
  }

  function answerTf(ansKey, si, val) {
    if (!currentAnswers[ansKey]) currentAnswers[ansKey] = {};
    currentAnswers[ansKey][si] = val;
    const ref = questionRefMap[ansKey];
    const st = ref && ref.item && ref.item.statements && ref.item.statements[si];
    if (instantMode && st && val !== st.answer) {
      recordMistake({
        questionId: ref.item.id || ansKey,
        bucket: "tf",
        subject: ref.subject,
        topic: ref.topic,
        stem: ref.stem,
        details: `${st.text} (Đáp án đúng: ${st.answer ? "Đúng" : "Sai"})`,
        explanation: st.explain || ref.explanation || ""
      });
    }
    renderPractice();
  }

  function gradeTfSession() {
    const items = getFilteredQuestions("tf");
    if (!items.length) return;
    currentAnswers.__submitted_tf = true;
    const stepPts = [0, 0.1, 0.25, 0.5, 1.0];
    let earned = 0;
    let wrongCount = 0;
    items.forEach((q) => {
      const ans = currentAnswers[q.id] || {};
      let c = 0;
      const wrongStmts = [];
      q.statements.forEach((st, si) => {
        if (ans[si] === st.answer) {
          c++;
        } else {
          wrongStmts.push(`${st.text} (${st.answer ? "Đúng" : "Sai"}: ${st.explain || ""})`);
        }
      });
      if (wrongStmts.length) {
        wrongCount++;
        recordMistake({
          questionId: q.id,
          bucket: "tf",
          subject: q.subject,
          topic: q.topic,
          stem: q.stem,
          details: wrongStmts.join("\n"),
          explanation: ""
        });
      }
      earned += stepPts[c];
    });
    const score = (earned / items.length) * 10;
    const summaryText = `Đạt ${earned.toFixed(2)}/${items.length} điểm chuẩn`;
    lastSessionResult = { type: "tf", score, summaryText, wrongCount };
    recordHistory("Trắc nghiệm Đúng / Sai", score, summaryText);
    renderPractice();
    const banner = document.getElementById("sessionResultBanner");
    if (banner) banner.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderShortList(container, items) {
    let html = items.map((q, idx) => renderShortCard(q, idx, q.id, "__submitted_short", true)).join("");
    html += renderSessionResultBanner("short");
    html += `
      <div class="submit-bar">
        <div class="hint-small">Mẹo: Dùng dấu chấm hoặc phẩy cho số thập phân đều được chấp nhận (ví dụ 0.08 hoặc 0,08).</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.resetPracticeAnswers('short')">🔄 Làm lại</button>
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal()">✨ Tạo thêm câu trả lời ngắn</button>
          <button class="btn btn-primary btn-sm" onclick="STEM_APP.gradeShortSession()">📊 Chấm toàn bộ & Lưu tiến độ</button>
        </div>
      </div>`;
    container.innerHTML = html;
  }

  function setShortAnswer(ansKey, val) {
    currentAnswers[ansKey] = val;
  }

  function checkSingleShort(ansKey) {
    currentAnswers["__chk_" + ansKey] = true;
    const ref = questionRefMap[ansKey];
    if (ref && ref.item) {
      const u = (currentAnswers[ansKey] || "").trim().replace(",", ".");
      const a = String(ref.item.answer).trim().replace(",", ".");
      if (u !== a) {
        recordMistake({
          questionId: ref.item.id || ansKey,
          bucket: "short",
          subject: ref.subject,
          topic: ref.topic,
          stem: ref.stem,
          details: `Đáp án đúng: ${ref.item.answer}`,
          explanation: ref.explanation || ""
        });
      }
    }
    renderPractice();
  }

  function gradeShortSession() {
    const items = getFilteredQuestions("short");
    if (!items.length) return;
    currentAnswers.__submitted_short = true;
    let correct = 0;
    let wrongCount = 0;
    items.forEach((q) => {
      const u = (currentAnswers[q.id] || "").trim().replace(",", ".");
      const a = String(q.answer).trim().replace(",", ".");
      if (u && u === a) {
        correct++;
      } else {
        wrongCount++;
        recordMistake({
          questionId: q.id,
          bucket: "short",
          subject: q.subject,
          topic: q.topic,
          stem: q.stem,
          details: `Đáp án đúng: ${q.answer}`,
          explanation: q.explanation || ""
        });
      }
    });
    const score = (correct / items.length) * 10;
    const summaryText = `Đúng ${correct}/${items.length} câu`;
    lastSessionResult = { type: "short", score, summaryText, wrongCount };
    recordHistory("Trả lời ngắn", score, summaryText);
    renderPractice();
    const banner = document.getElementById("sessionResultBanner");
    if (banner) banner.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function renderExamList(container, items) {
    let html = items
      .map((ex) => {
        const hasObjective =
          (ex.mcq && ex.mcq.length) || (ex.tf && ex.tf.length) || (ex.short && ex.short.length);
        const subFlag = "__submitted_exam_" + ex.id;
        const examGradeResult = currentAnswers["__exam_res_" + ex.id];
        const isNew = latestGeneratedIds.has(ex.id);
        return `
        <div class="card">
          <div class="q-header">
            <div>
              <span class="badge badge-primary">${esc(window.STEM_DATA.SUBJECT_LABELS[ex.subject] || ex.subject)}</span>
              <span class="badge badge-muted">${hasObjective ? "Đề tổng hợp 4 phần" : "Bài mẫu Tự luận"}</span>
              ${isNew ? `<span class="badge badge-success">Mới</span>` : ""}
              <h3 style="margin-top:6px;">${esc(ex.title)}</h3>
              <p class="subtitle">${esc(ex.description || "")}</p>
            </div>
            <button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteQuestion('exams', '${esc(ex.id)}')">🗑️ Xóa</button>
          </div>

          ${
            ex.mcq && ex.mcq.length
              ? `<div class="exam-part-title">Phần I. Trắc nghiệm nhiều lựa chọn (${ex.mcq.length} câu)</div>` +
                ex.mcq.map((q, i) => renderMcqCard(q, i, `${ex.id}_mcq_${i}`, subFlag, false, ex.subject)).join("")
              : ""
          }
          ${
            ex.tf && ex.tf.length
              ? `<div class="exam-part-title">Phần II. Trắc nghiệm Đúng / Sai (${ex.tf.length} bài)</div>` +
                ex.tf.map((q, i) => renderTfCard(q, i, `${ex.id}_tf_${i}`, subFlag, false, ex.subject)).join("")
              : ""
          }
          ${
            ex.short && ex.short.length
              ? `<div class="exam-part-title">Phần III. Trả lời ngắn (${ex.short.length} câu)</div>` +
                ex.short.map((q, i) => renderShortCard(q, i, `${ex.id}_short_${i}`, subFlag, false, ex.subject)).join("")
              : ""
          }
          ${
            ex.essays && ex.essays.length
              ? `<div class="exam-part-title">${hasObjective ? "Phần IV. Tự luận" : "Bài tập Tự luận"} (${ex.essays.length} bài)</div>` +
                ex.essays
                  .map(
                    (es, ei) => `
                  <div class="q-card" style="box-shadow:none; background:var(--surface-2); margin-top:10px;">
                    <div class="q-stem"><strong>Bài ${ei + 1}:</strong>\n${esc(es.prompt)}</div>
                    <textarea id="essay-ans-${esc(ex.id)}-${ei}" class="input-textarea full-width" rows="4" placeholder="Nhập bài làm tự luận hoặc dàn ý của bạn để Gemini AI chấm..."></textarea>
                    <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
                      <button class="btn btn-primary btn-sm" onclick="STEM_APP.gradeEssayWithAi('${esc(ex.id)}', ${ei})">✨ Chấm bài bằng AI</button>
                      <button class="btn btn-secondary btn-sm" onclick="document.getElementById('sample-${esc(ex.id)}-${ei}').classList.toggle('hidden')">👁️ Xem / Ẩn lời giải mẫu</button>
                    </div>
                    <div id="ai-grade-${esc(ex.id)}-${ei}" class="explain-box hidden"></div>
                    <div id="sample-${esc(ex.id)}-${ei}" class="explain-box correct hidden" style="white-space:pre-line;">
                      <strong>📘 Lời giải mẫu chi tiết:</strong>\n${esc(es.sampleAnswer)}
                    </div>
                    ${renderQuestionKbBlock(`${ex.id}_essay_${ei}`, {
                      item: es,
                      subject: ex.subject,
                      topic: ex.title || "",
                      stem: es.prompt || "",
                      details: ""
                    })}
                  </div>`
                  )
                  .join("")
              : ""
          }

          ${
            hasObjective
              ? `
              ${
                examGradeResult
                  ? `<div class="session-result-banner" style="margin-top:12px;">
                      <div>
                        <div class="result-score">📊 Điểm Phần I–III: ${examGradeResult.score.toFixed(1)} / 10</div>
                        <div class="subtitle">${esc(examGradeResult.detail)}</div>
                      </div>
                      <div class="session-result-actions">
                        ${
                          examGradeResult.wrongCount > 0
                            ? `<button class="btn btn-primary btn-sm" onclick="STEM_APP.openWeaknessModal('${esc(ex.subject)}')">🎯 Tạo câu tương tự ${examGradeResult.wrongCount} câu sai</button>`
                            : `<button class="btn btn-primary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('existing', 'exam')">✨ Tạo đề khác</button>`
                        }
                        <button class="btn btn-secondary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal('documents', 'exam')">📄 Tạo đề từ tài liệu</button>
                      </div>
                    </div>`
                  : ""
              }
              <div class="submit-bar">
                <div class="hint-small">Hoàn thành các phần I–III và bấm chấm điểm (Phần IV tự luận chấm riêng bằng AI).</div>
                <div style="display:flex; gap:8px; flex-wrap:wrap;">
                  <button class="btn btn-secondary btn-sm" onclick="STEM_APP.resetExamAnswers('${esc(ex.id)}')">🔄 Làm lại đề này</button>
                  <button class="btn btn-primary btn-sm" onclick="STEM_APP.gradeExamObjective('${esc(ex.id)}')">📊 Chấm điểm đề này</button>
                </div>
              </div>`
              : ""
          }
        </div>`;
      })
      .join("");

    html += `
      <div class="submit-bar">
        <div class="hint-small">Đang hiển thị ${items.length} đề tổng hợp / bài mẫu</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" onclick="STEM_APP.createOfflineMixedExam()">🎲 Ghép đề từ ngân hàng có sẵn</button>
          <button class="btn btn-primary btn-sm" onclick="STEM_APP.openPracticeGeneratorModal()">✨ Tạo thêm đề / bài mẫu bằng AI</button>
        </div>
      </div>`;
    container.innerHTML = html;
  }

  function gradeExamObjective(examId) {
    const ex = state.questions.exams.find((e) => e.id === examId);
    if (!ex) return;
    currentAnswers["__submitted_exam_" + examId] = true;
    currentAnswers["__done_" + examId] = true;

    let totalUnits = 0;
    let earnedUnits = 0;
    let wrongCount = 0;
    const partsDetail = [];
    const letters = ["A", "B", "C", "D"];

    if (ex.mcq && ex.mcq.length) {
      let c = 0;
      ex.mcq.forEach((q, i) => {
        if (currentAnswers[`${examId}_mcq_${i}`] === q.answer) {
          c++;
        } else {
          wrongCount++;
          recordMistake({
            questionId: q.id || `${examId}_mcq_${i}`,
            bucket: "mcq",
            subject: q.subject || ex.subject,
            topic: q.topic,
            stem: q.stem,
            details: (q.options || []).map((o, oi) => `${letters[oi] || oi + 1}. ${o}`).join(" | "),
            explanation: q.explanation || ""
          });
        }
      });
      totalUnits += ex.mcq.length;
      earnedUnits += c;
      partsDetail.push(`TN: ${c}/${ex.mcq.length}`);
    }
    if (ex.tf && ex.tf.length) {
      const stepPts = [0, 0.1, 0.25, 0.5, 1.0];
      let pts = 0;
      ex.tf.forEach((q, i) => {
        const ans = currentAnswers[`${examId}_tf_${i}`] || {};
        let c = 0;
        const wrongStmts = [];
        (q.statements || []).forEach((st, si) => {
          if (ans[si] === st.answer) c++;
          else wrongStmts.push(`${st.text} (${st.answer ? "Đúng" : "Sai"}: ${st.explain || ""})`);
        });
        if (wrongStmts.length) {
          wrongCount++;
          recordMistake({
            questionId: q.id || `${examId}_tf_${i}`,
            bucket: "tf",
            subject: q.subject || ex.subject,
            topic: q.topic,
            stem: q.stem,
            details: wrongStmts.join("\n"),
            explanation: ""
          });
        }
        pts += stepPts[c];
      });
      totalUnits += ex.tf.length;
      earnedUnits += pts;
      partsDetail.push(`Đ/S: ${pts.toFixed(2)}/${ex.tf.length}`);
    }
    if (ex.short && ex.short.length) {
      let c = 0;
      ex.short.forEach((q, i) => {
        const u = (currentAnswers[`${examId}_short_${i}`] || "").trim().replace(",", ".");
        const a = String(q.answer).trim().replace(",", ".");
        if (u && u === a) {
          c++;
        } else {
          wrongCount++;
          recordMistake({
            questionId: q.id || `${examId}_short_${i}`,
            bucket: "short",
            subject: q.subject || ex.subject,
            topic: q.topic,
            stem: q.stem,
            details: `Đáp án đúng: ${q.answer}`,
            explanation: q.explanation || ""
          });
        }
      });
      totalUnits += ex.short.length;
      earnedUnits += c;
      partsDetail.push(`TLN: ${c}/${ex.short.length}`);
    }

    const score = totalUnits > 0 ? (earnedUnits / totalUnits) * 10 : 0;
    const detail = partsDetail.join(" · ");
    currentAnswers["__exam_res_" + examId] = { score, detail, wrongCount };
    recordHistory(ex.title || "Đề tổng hợp", score, detail);
    renderPractice();
  }

  function resetExamAnswers(examId) {
    Object.keys(currentAnswers).forEach((k) => {
      if (k.startsWith(examId + "_") || k === "__submitted_exam_" + examId || k === "__exam_res_" + examId || k === "__done_" + examId || k.startsWith("__chk_" + examId + "_")) {
        delete currentAnswers[k];
      }
    });
    renderPractice();
  }

  async function gradeEssayWithAi(examId, essayIdx) {
    const ex = state.questions.exams.find((e) => e.id === examId);
    if (!ex || !ex.essays[essayIdx]) return;
    const studentAnswer = document.getElementById(`essay-ans-${examId}-${essayIdx}`).value.trim();
    if (!studentAnswer) return alert("Bạn hãy nhập bài làm trước khi nhờ AI chấm nhé!");

    const box = document.getElementById(`ai-grade-${examId}-${essayIdx}`);
    box.classList.remove("hidden");
    box.innerHTML = "⏳ Gemini AI đang chấm bài tự luận của bạn...";
    try {
      const feedback = await window.STEM_AI.gradeEssay({
        prompt: ex.essays[essayIdx].prompt,
        sampleAnswer: ex.essays[essayIdx].sampleAnswer,
        studentAnswer
      });
      box.innerHTML = `<strong>🤖 Nhận xét & Điểm từ AI:</strong><div style="white-space:pre-line; margin-top:6px;">${esc(feedback)}</div>`;
      renderMath(box);
    } catch (err) {
      box.innerHTML = `<span style="color:var(--danger);">${esc(err.message)}</span>`;
    }
  }

  function resetPracticeAnswers(type) {
    const bucket = type === "exam" ? "exams" : type;
    delete currentAnswers["__submitted_" + type];
    if (lastSessionResult && lastSessionResult.type === type) lastSessionResult = null;
    (state.questions[bucket] || []).forEach((q) => {
      delete currentAnswers[q.id];
      delete currentAnswers["__chk_" + q.id];
      if (type === "exam") resetExamAnswers(q.id);
    });
    renderPractice();
  }

  function shuffleCurrentPractice() {
    const key = currentPracticeTab === "exam" ? "exams" : currentPracticeTab;
    const arr = state.questions[key];
    if (!arr || arr.length < 2) return;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    resetPracticeAnswers(currentPracticeTab);
  }

  function deleteQuestion(bucket, id) {
    if (!confirm("Xóa câu hỏi / bài mẫu này khỏi ngân hàng?")) return;
    state.questions[bucket] = state.questions[bucket].filter((q) => q.id !== id);
    latestGeneratedIds.delete(id);
    saveState();
    renderPractice();
  }

  function createOfflineMixedExam(targetSubject) {
    const subj = targetSubject || (practiceSubject !== "all" ? practiceSubject : "all");
    const pick = (arr, n) => {
      const pool = subj === "all" ? [...arr] : arr.filter((q) => q.subject === subj);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool.slice(0, n);
    };

    const mcq = pick(state.questions.mcq, 5);
    const tf = pick(state.questions.tf, 2);
    const short = pick(state.questions.short, 3);
    const essayPool = [];
    const examPool = subj === "all" ? state.questions.exams : state.questions.exams.filter((e) => e.subject === subj);
    examPool.forEach((ex) => (ex.essays || []).forEach((es) => essayPool.push(es)));
    const essays = essayPool.length ? [essayPool[Math.floor(Math.random() * essayPool.length)]] : [];

    if (!mcq.length && !tf.length && !short.length && !essays.length) {
      return alert("Chưa đủ câu hỏi trong ngân hàng cho môn đã chọn để ghép đề.");
    }

    const finalSubject = subj === "all" ? (mcq[0]?.subject || tf[0]?.subject || short[0]?.subject || "chem") : subj;
    const newExam = {
      id: "exam-mix-" + Date.now(),
      subject: finalSubject,
      type: "full_exam",
      title: `Đề tổng hợp từ ngân hàng (${new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })})`,
      description: `Ghép ngẫu nhiên từ các bài sẵn có: ${mcq.length} TN · ${tf.length} Đ/S · ${short.length} TLN · ${essays.length} Tự luận`,
      mcq,
      tf,
      short,
      essays
    };
    state.questions.exams.unshift(newExam);
    latestGeneratedIds = new Set([newExam.id]);
    practiceFilterMode = "latest";
    saveState();
    closeModal();
    jumpToPracticeTab("exam", subj);
  }

  function addGeneratedPracticeResult({ res, subject, practiceType }) {
    const stamp = Date.now();
    const newIds = [];
    let targetTab = practiceType;
    let countMsg = "";

    if (practiceType === "mcq" && Array.isArray(res)) {
      const added = res.map((q, i) => ({ ...q, id: `mcq-ai-${stamp}-${i}`, subject }));
      state.questions.mcq = [...added, ...state.questions.mcq];
      added.forEach((q) => newIds.push(q.id));
      countMsg = `${added.length} câu Trắc nghiệm`;
    } else if (practiceType === "tf" && Array.isArray(res)) {
      const added = res.map((q, i) => ({ ...q, id: `tf-ai-${stamp}-${i}`, subject }));
      state.questions.tf = [...added, ...state.questions.tf];
      added.forEach((q) => newIds.push(q.id));
      countMsg = `${added.length} bài Đúng / Sai`;
    } else if (practiceType === "short" && Array.isArray(res)) {
      const added = res.map((q, i) => ({ ...q, id: `sh-ai-${stamp}-${i}`, subject }));
      state.questions.short = [...added, ...state.questions.short];
      added.forEach((q) => newIds.push(q.id));
      countMsg = `${added.length} câu Trả lời ngắn`;
    } else {
      targetTab = "exam";
      const isFull = practiceType === "exam" || (res && (Array.isArray(res.mcq) || Array.isArray(res.tf) || Array.isArray(res.short)));
      const newExam = {
        id: `exam-ai-${stamp}`,
        subject,
        type: isFull ? "full_exam" : "essay_sample",
        title: res?.title || (isFull ? "Đề tổng hợp 4 phần (AI tạo)" : "Bài mẫu Tự luận (AI tạo)"),
        description: res?.description || "",
        mcq: Array.isArray(res?.mcq) ? res.mcq.map((q, i) => ({ ...q, id: `exmcq-${stamp}-${i}`, subject })) : [],
        tf: Array.isArray(res?.tf) ? res.tf.map((q, i) => ({ ...q, id: `extf-${stamp}-${i}`, subject })) : [],
        short: Array.isArray(res?.short) ? res.short.map((q, i) => ({ ...q, id: `exsh-${stamp}-${i}`, subject })) : [],
        essays: Array.isArray(res?.essays) ? res.essays : []
      };
      state.questions.exams.unshift(newExam);
      newIds.push(newExam.id);
      countMsg = isFull
        ? `1 Đề tổng hợp (${newExam.mcq.length} TN · ${newExam.tf.length} Đ/S · ${newExam.short.length} TLN · ${newExam.essays.length} Tự luận)`
        : `1 bộ Bài mẫu Tự luận (${newExam.essays.length} bài)`;
    }

    saveState();
    return { targetTab, newIds, countMsg };
  }

  // ---------- DOCUMENTS LIBRARY & HELPERS ----------
  function formatBytes(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function readFileAsText(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không đọc được file: " + file.name));
      reader.onload = (e) => resolve(String(e.target.result || ""));
      reader.readAsText(file, "UTF-8");
    });
  }

  function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không đọc được file: " + file.name));
      reader.onload = (e) => {
        const res = String(e.target.result || "");
        const base64 = res.includes(",") ? res.split(",")[1] : res;
        resolve(base64);
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveFilesAsDocuments(fileList, subject = "all") {
    const files = Array.from(fileList || []);
    if (!files.length) return [];
    const createdIds = [];
    const imageBatch = [];

    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (file.type.startsWith("image/")) {
        const compressed = await window.STEM_AI.compressImage(file);
        imageBatch.push({ ...compressed, isPdf: false });
      } else if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
        if (file.size > 15 * 1024 * 1024) {
          alert(`File PDF "${file.name}" lớn hơn 15 MB, vượt giới hạn gửi Gemini API.`);
          continue;
        }
        const base64 = await readFileAsBase64(file);
        const docId = "doc-pdf-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
        await STEM_BLOBS.set(docId, {
          attachments: [{ name: file.name, mimeType: "application/pdf", base64 }]
        });
        state.documents.unshift({
          id: docId,
          title: file.name,
          subject,
          kind: "pdf",
          sizeLabel: formatBytes(file.size),
          createdAt: new Date().toLocaleDateString("vi-VN"),
          hasBlob: true
        });
        createdIds.push(docId);
      } else if (/\.(txt|md|csv|json)$/i.test(lower) || file.type.startsWith("text/")) {
        const textContent = await readFileAsText(file);
        if (!textContent.trim()) continue;
        const docId = "doc-txt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
        state.documents.unshift({
          id: docId,
          title: file.name,
          subject,
          kind: "text",
          sizeLabel: formatBytes(file.size),
          createdAt: new Date().toLocaleDateString("vi-VN"),
          textContent: textContent.slice(0, 50000),
          previewSnippet: textContent.trim().slice(0, 120)
        });
        createdIds.push(docId);
      } else {
        alert(`Chưa hỗ trợ định dạng file "${file.name}". Hãy dùng Ảnh, PDF, TXT, MD hoặc dán văn bản.`);
      }
    }

    if (imageBatch.length) {
      const docId = "doc-img-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
      const title =
        imageBatch.length === 1
          ? imageBatch[0].name
          : `Bộ ${imageBatch.length} ảnh (${imageBatch[0].name}...)`;
      await STEM_BLOBS.set(docId, { attachments: imageBatch });
      state.documents.unshift({
        id: docId,
        title,
        subject,
        kind: "images",
        pageCount: imageBatch.length,
        sizeLabel: `${imageBatch.length} ảnh`,
        createdAt: new Date().toLocaleDateString("vi-VN"),
        hasBlob: true
      });
      createdIds.push(docId);
    }

    saveState();
    updateDocsButtonCount();
    renderAiSavedDocs();
    return createdIds;
  }

  async function savePastedDoc({ title, subject, textContent }) {
    const cleanText = String(textContent || "").trim();
    if (!cleanText) return null;
    const docId = "doc-note-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
    state.documents.unshift({
      id: docId,
      title: (title || "").trim() || "Tài liệu ghi chú " + new Date().toLocaleDateString("vi-VN"),
      subject: subject || "all",
      kind: "text",
      sizeLabel: formatBytes(cleanText.length),
      createdAt: new Date().toLocaleDateString("vi-VN"),
      textContent: cleanText.slice(0, 50000),
      previewSnippet: cleanText.slice(0, 120)
    });
    saveState();
    updateDocsButtonCount();
    renderAiSavedDocs();
    return docId;
  }

  async function deleteDocument(docId, refreshTarget) {
    if (!confirm("Xóa tài liệu này khỏi Kho tài liệu?")) return;
    state.documents = state.documents.filter((d) => d.id !== docId);
    await STEM_BLOBS.remove(docId);
    saveState();
    updateDocsButtonCount();
    renderAiSavedDocs();
    if (refreshTarget === "manager") openDocumentsManagerModal();
    if (refreshTarget === "generator") refreshGenDocumentsChecklist();
  }

  async function gatherDocumentPayloads(docIds) {
    const textDocs = [];
    const attachments = [];
    for (const id of docIds) {
      if (id === "__ai_studio_current__") {
        uploadedImages.forEach((img) => attachments.push(img));
        uploadedTextDocs.forEach((td) => textDocs.push(td));
        continue;
      }
      const doc = state.documents.find((d) => d.id === id);
      if (!doc) continue;
      if (doc.kind === "text" && doc.textContent) {
        textDocs.push({ title: doc.title, textContent: doc.textContent });
      } else if (doc.hasBlob) {
        const blob = await STEM_BLOBS.get(doc.id);
        if (blob && Array.isArray(blob.attachments)) {
          blob.attachments.forEach((att) => attachments.push(att));
        }
      }
    }
    return { textDocs, attachments };
  }

  function renderDocIcon(kind) {
    if (kind === "pdf") return "📕";
    if (kind === "images") return "🖼️";
    return "📄";
  }

  function renderAiSavedDocs() {
    const el = document.getElementById("aiSavedDocsList");
    if (!el) return;
    if (!state.documents.length) {
      el.innerHTML = `<div class="hint-small">Chưa có tài liệu nào được lưu. Khi bạn tải ảnh/PDF/TXT hoặc nhập nội dung ở trên, tài liệu sẽ tự lưu tại đây để tái sử dụng ở mục Luyện tập theo dạng.</div>`;
      return;
    }
    el.innerHTML = state.documents
      .slice(0, 8)
      .map(
        (d) => `
      <div class="doc-item-card">
        <div style="min-width:0;">
          <div class="check-row-title">${renderDocIcon(d.kind)} ${esc(d.title)}</div>
          <div class="doc-item-meta">${esc(d.sizeLabel || "")} · ${esc(d.createdAt || "")}</div>
        </div>
        <button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteDocument('${esc(d.id)}', 'ai-studio')">✕</button>
      </div>`
      )
      .join("");
  }

  function openDocumentsManagerModal() {
    const docsHtml = state.documents.length
      ? state.documents
          .map(
            (d) => `
          <div class="doc-item-card" style="margin-bottom:8px;">
            <div style="min-width:0;">
              <div class="check-row-title">${renderDocIcon(d.kind)} ${esc(d.title)}</div>
              <div class="doc-item-meta">
                ${d.subject && d.subject !== "all" ? esc(window.STEM_DATA.SUBJECT_LABELS[d.subject] || d.subject) + " · " : ""}
                ${esc(d.sizeLabel || "")} · ${esc(d.createdAt || "")}
              </div>
              ${d.previewSnippet ? `<div class="hint-small" style="margin-top:4px;">${esc(d.previewSnippet)}...</div>` : ""}
            </div>
            <button class="btn btn-danger-outline btn-xs" onclick="STEM_APP.deleteDocument('${esc(d.id)}', 'manager')">Xóa</button>
          </div>`
          )
          .join("")
      : `<p class="subtitle">Chưa có tài liệu nào. Hãy tải file PDF, Ảnh chụp đề cương, file TXT/MD hoặc dán văn bản bên dưới.</p>`;

    openModal(
      "📂 Kho tài liệu của tôi",
      `
      <div style="margin-bottom:14px;">
        <div class="section-mini-head">
          <label>Danh sách tài liệu đã lưu (${state.documents.length})</label>
          ${state.documents.length ? `<button class="btn btn-primary btn-xs" onclick="STEM_APP.openPracticeGeneratorModal('documents')">✨ Tạo đề từ tài liệu →</button>` : ""}
        </div>
        <div style="max-height:240px; overflow-y:auto;">${docsHtml}</div>
      </div>

      <div class="quick-add-doc-box">
        <strong style="font-size:13.5px;">+ Thêm tài liệu mới</strong>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin:8px 0;">
          <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
            📎 Chọn file (PDF, Ảnh, TXT, MD)
            <input type="file" accept="image/*,.pdf,.txt,.md,.csv,.json" multiple hidden onchange="STEM_APP.handleQuickDocFiles(this.files, 'manager')" />
          </label>
        </div>
        <div class="form-group" style="margin-bottom:8px;">
          <input id="quickDocTitleMgr" class="input-text full-width" placeholder="Tên tài liệu (ví dụ: Đề cương Hóa 11 HK I)" />
        </div>
        <div class="form-group" style="margin-bottom:8px;">
          <textarea id="quickDocTextMgr" class="input-textarea full-width" rows="3" placeholder="Hoặc dán nội dung lý thuyết / câu hỏi / đề cương vào đây..."></textarea>
        </div>
        <button class="btn btn-primary btn-sm" onclick="STEM_APP.saveQuickTextDoc('manager')">💾 Lưu văn bản vào Kho tài liệu</button>
      </div>
    `,
      true
    );
  }

  // ---------- PRACTICE GENERATOR MODAL ----------
  let activeGenSourceTab = "existing";

  function getCountOptionsForType(type) {
    if (type === "mcq") return [4, 6, 8, 10].map((n) => `<option value="${n}" ${n === 6 ? "selected" : ""}>${n} câu</option>`).join("");
    if (type === "tf") return [1, 2, 3, 4].map((n) => `<option value="${n}" ${n === 2 ? "selected" : ""}>${n} bài (4 ý/bài)</option>`).join("");
    if (type === "short") return [2, 4, 6].map((n) => `<option value="${n}" ${n === 4 ? "selected" : ""}>${n} câu</option>`).join("");
    if (type === "essay_sample") return [1, 2, 3].map((n) => `<option value="${n}" ${n === 2 ? "selected" : ""}>${n} bài tự luận</option>`).join("");
    return `<option value="1" selected>Chuẩn 4 phần (Full đề)</option>`;
  }

  function renderGenExistingChecklists() {
    const subjEl = document.getElementById("genSubjectSelect");
    const typeEl = document.getElementById("genTypeSelect");
    const qBox = document.getElementById("genExistingQuestionsList");
    const kbBox = document.getElementById("genExistingKbList");
    if (!subjEl || !typeEl || !qBox || !kbBox) return;

    const subj = subjEl.value;
    const type = typeEl.value;
    const bucket = type === "exam" || type === "essay_sample" ? "exams" : type;

    let qPool = (state.questions[bucket] || []).filter((q) => q.subject === subj);
    if (!qPool.length) {
      // Fallback to questions of the same subject across other buckets so user still has existing problems to base on
      qPool = [
        ...state.questions.mcq.filter((q) => q.subject === subj).map((q) => ({ ...q, _bucketLabel: "TN" })),
        ...state.questions.tf.filter((q) => q.subject === subj).map((q) => ({ ...q, _bucketLabel: "Đ/S" })),
        ...state.questions.short.filter((q) => q.subject === subj).map((q) => ({ ...q, _bucketLabel: "TLN" })),
        ...state.questions.exams.filter((q) => q.subject === subj).map((q) => ({ ...q, _bucketLabel: "Đề" }))
      ];
    }

    qBox.innerHTML = qPool.length
      ? qPool
          .map((q, idx) => {
            const label = q.stem || q.title || "";
            const tag = q.topic || q._bucketLabel || "Tổng hợp";
            return `
            <label class="check-row">
              <input type="checkbox" class="gen-existing-q-chk" value="${esc(q.id)}" ${idx < 6 ? "checked" : ""} />
              <div class="check-row-body">
                <div class="check-row-title">[${esc(tag)}]</div>
                <div class="check-row-sub">${esc(label.replace(/\s+/g, " "))}</div>
              </div>
            </label>`;
          })
          .join("")
      : `<div class="hint-small" style="padding:8px;">Chưa có câu hỏi sẵn cho môn này. Hãy chọn bài Kiến thức bên dưới hoặc chuyển sang tab Tài liệu.</div>`;

    const kbPool = state.knowledge.filter((k) => k.subject === subj);
    kbBox.innerHTML = kbPool.length
      ? kbPool
          .map(
            (k, idx) => `
          <label class="check-row">
            <input type="checkbox" class="gen-existing-kb-chk" value="${esc(k.id)}" ${idx < 2 ? "checked" : ""} />
            <div class="check-row-body">
              <div class="check-row-title">${esc(k.title)}</div>
              <div class="check-row-sub">${esc(k.chapter || "")} · ${esc(k.summary || "")}</div>
            </div>
          </label>`
          )
          .join("")
      : `<div class="hint-small" style="padding:8px;">Chưa có bài kiến thức cho môn này.</div>`;
  }

  function refreshGenDocumentsChecklist(autoCheckIds = []) {
    const box = document.getElementById("genDocumentsList");
    if (!box) return;
    const prevChecked = new Set(
      Array.from(box.querySelectorAll("input.gen-doc-chk:checked")).map((el) => el.value)
    );
    autoCheckIds.forEach((id) => prevChecked.add(id));

    const items = [];
    if (uploadedImages.length || uploadedTextDocs.length) {
      items.push({
        id: "__ai_studio_current__",
        kind: "images",
        title: `Tệp đang mở ở AI Studio (${uploadedImages.length} ảnh/PDF${uploadedTextDocs.length ? ` + ${uploadedTextDocs.length} text` : ""})`,
        meta: "Phiên làm việc hiện tại",
        checked: true
      });
    }
    state.documents.forEach((d, idx) => {
      items.push({
        id: d.id,
        kind: d.kind,
        title: d.title,
        meta: `${d.sizeLabel || ""} · ${d.createdAt || ""}`,
        checked: prevChecked.size ? prevChecked.has(d.id) : idx === 0
      });
    });

    if (!items.length) {
      box.innerHTML = `<div class="hint-small" style="padding:10px;">Bạn chưa có tài liệu nào trong Kho. Hãy tải lên file PDF, ảnh chụp đề cương, file TXT/MD hoặc dán văn bản ngay bên dưới!</div>`;
      return;
    }

    box.innerHTML = items
      .map(
        (it) => `
      <label class="check-row">
        <input type="checkbox" class="gen-doc-chk" value="${esc(it.id)}" ${it.checked ? "checked" : ""} />
        <div class="check-row-body">
          <div class="check-row-title">${renderDocIcon(it.kind)} ${esc(it.title)}</div>
          <div class="check-row-sub">${esc(it.meta)}</div>
        </div>
        ${
          it.id !== "__ai_studio_current__"
            ? `<button type="button" class="btn btn-ghost btn-xs" onclick="event.preventDefault(); STEM_APP.deleteDocument('${esc(it.id)}', 'generator')">✕</button>`
            : ""
        }
      </label>`
      )
      .join("");
  }

  function switchGenSourceTab(tab) {
    activeGenSourceTab = tab;
    document.querySelectorAll(".gen-source-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.src === tab);
    });
    const exPanel = document.getElementById("genPanelExisting");
    const docPanel = document.getElementById("genPanelDocuments");
    if (exPanel) exPanel.classList.toggle("hidden", tab !== "existing");
    if (docPanel) docPanel.classList.toggle("hidden", tab !== "documents");
  }

  function toggleAllChecklist(containerId, checked) {
    const box = document.getElementById(containerId);
    if (!box) return;
    box.querySelectorAll('input[type="checkbox"]').forEach((c) => (c.checked = checked));
  }

  function onGenConfigChanged() {
    const typeSel = document.getElementById("genTypeSelect");
    const countSel = document.getElementById("genCountSelect");
    if (typeSel && countSel) {
      countSel.innerHTML = getCountOptionsForType(typeSel.value);
    }
    renderGenExistingChecklists();
  }

  async function handleQuickDocFiles(fileList, context) {
    const subjEl = document.getElementById("genSubjectSelect");
    const subj = subjEl ? subjEl.value : "all";
    const newIds = await saveFilesAsDocuments(fileList, subj);
    if (context === "manager") openDocumentsManagerModal();
    if (context === "generator") refreshGenDocumentsChecklist(newIds);
  }

  async function saveQuickTextDoc(context) {
    const titleId = context === "manager" ? "quickDocTitleMgr" : "quickDocTitleGen";
    const textId = context === "manager" ? "quickDocTextMgr" : "quickDocTextGen";
    const title = (document.getElementById(titleId)?.value || "").trim();
    const textContent = (document.getElementById(textId)?.value || "").trim();
    if (!textContent) return alert("Hãy dán nội dung tài liệu trước khi lưu!");
    const subjEl = document.getElementById("genSubjectSelect");
    const newId = await savePastedDoc({ title, subject: subjEl ? subjEl.value : "all", textContent });
    if (context === "manager") openDocumentsManagerModal();
    if (context === "generator") {
      if (document.getElementById(titleId)) document.getElementById(titleId).value = "";
      if (document.getElementById(textId)) document.getElementById(textId).value = "";
      const pasteBox = document.getElementById("quickPasteToggleWrap");
      if (pasteBox) pasteBox.classList.add("hidden");
      refreshGenDocumentsChecklist(newId ? [newId] : []);
    }
  }

  function openPracticeGeneratorModal(defaultSource, defaultType) {
    const initType = defaultType || currentPracticeTab || "mcq";
    const initSubj = practiceSubject !== "all" ? practiceSubject : "chem";
    activeGenSourceTab = defaultSource || "existing";

    openModal(
      "✨ Tạo thêm đề & câu hỏi luyện tập",
      `
      <div class="gen-grid-3">
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Dạng câu hỏi</label>
          <select id="genTypeSelect" class="input-select full-width" onchange="STEM_APP.onGenConfigChanged()">
            <option value="mcq" ${initType === "mcq" ? "selected" : ""}>🅰️ Trắc nghiệm A/B/C/D</option>
            <option value="tf" ${initType === "tf" ? "selected" : ""}>✅ Đúng / Sai (4 ý)</option>
            <option value="short" ${initType === "short" ? "selected" : ""}>🔢 Trả lời ngắn</option>
            <option value="essay_sample" ${initType === "essay_sample" ? "selected" : ""}>📘 Bài mẫu Tự luận</option>
            <option value="exam" ${initType === "exam" ? "selected" : ""}>📝 Đề tổng hợp 4 phần</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Môn học</label>
          <select id="genSubjectSelect" class="input-select full-width" onchange="STEM_APP.onGenConfigChanged()">
            <option value="chem" ${initSubj === "chem" ? "selected" : ""}>🧪 Hóa học 11</option>
            <option value="phys" ${initSubj === "phys" ? "selected" : ""}>⚡ Vật lý 11</option>
            <option value="bio" ${initSubj === "bio" ? "selected" : ""}>🧬 Sinh học 11</option>
          </select>
        </div>
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Số lượng</label>
          <select id="genCountSelect" class="input-select full-width">${getCountOptionsForType(initType)}</select>
        </div>
      </div>

      <label class="form-label">Chọn nguồn tạo câu hỏi mới</label>
      <div class="gen-source-tabs">
        <button type="button" class="gen-source-tab ${activeGenSourceTab === "existing" ? "active" : ""}" data-src="existing" onclick="STEM_APP.switchGenSourceTab('existing')">
          <strong>📚 Từ các bài sẵn có</strong>
          <span>Sinh câu hỏi mới tương tự hoặc mở rộng từ ngân hàng câu hỏi & bài kiến thức</span>
        </button>
        <button type="button" class="gen-source-tab ${activeGenSourceTab === "documents" ? "active" : ""}" data-src="documents" onclick="STEM_APP.switchGenSourceTab('documents')">
          <strong>📄 Từ tài liệu tôi đã cho vào (${state.documents.length})</strong>
          <span>Dùng PDF, ảnh chụp đề cương, file TXT/MD hoặc ghi chú đã thêm</span>
        </button>
      </div>

      <!-- PANEL 1: FROM EXISTING -->
      <div id="genPanelExisting" class="${activeGenSourceTab === "existing" ? "" : "hidden"}">
        <div class="section-mini-head">
          <label>Bài tập / câu hỏi tham chiếu</label>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genExistingQuestionsList', true)">Chọn hết</button>
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genExistingQuestionsList', false)">Bỏ chọn</button>
          </div>
        </div>
        <div id="genExistingQuestionsList" class="check-list-box"></div>

        <div class="section-mini-head">
          <label>Bài Kiến thức cơ bản (tùy chọn bổ sung)</label>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genExistingKbList', true)">Chọn hết</button>
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genExistingKbList', false)">Bỏ chọn</button>
          </div>
        </div>
        <div id="genExistingKbList" class="check-list-box" style="max-height:130px;"></div>

        <div class="inline-check-row" style="margin-top:10px; justify-content:space-between;">
          <label class="checkbox-inline">
            <input type="checkbox" id="genAvoidDupCheck" checked />
            <span>Không tạo trùng lặp với các câu hỏi đã có</span>
          </label>
          <button type="button" class="btn btn-secondary btn-xs" onclick="STEM_APP.createOfflineMixedExam(document.getElementById('genSubjectSelect').value)">
            🎲 Ghép nhanh đề từ ngân hàng (Không cần AI)
          </button>
        </div>
      </div>

      <!-- PANEL 2: FROM USER DOCUMENTS -->
      <div id="genPanelDocuments" class="${activeGenSourceTab === "documents" ? "" : "hidden"}">
        <div class="section-mini-head">
          <label>Chọn tài liệu đã lưu</label>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genDocumentsList', true)">Chọn hết</button>
            <button type="button" class="btn btn-ghost btn-xs" onclick="STEM_APP.toggleAllChecklist('genDocumentsList', false)">Bỏ chọn</button>
          </div>
        </div>
        <div id="genDocumentsList" class="check-list-box"></div>

        <div class="quick-add-doc-box">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong style="font-size:13px;">+ Thêm tài liệu mới vào Kho</strong>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <label class="btn btn-secondary btn-xs" style="cursor:pointer;">
                📎 Tải file (PDF, Ảnh, TXT, MD)
                <input type="file" accept="image/*,.pdf,.txt,.md,.csv,.json" multiple hidden onchange="STEM_APP.handleQuickDocFiles(this.files, 'generator')" />
              </label>
              <button type="button" class="btn btn-ghost btn-xs" onclick="document.getElementById('quickPasteToggleWrap').classList.toggle('hidden')">✏️ Dán văn bản</button>
            </div>
          </div>
          <div id="quickPasteToggleWrap" class="hidden" style="margin-top:10px;">
            <input id="quickDocTitleGen" class="input-text full-width" style="margin-bottom:6px;" placeholder="Tiêu đề tài liệu..." />
            <textarea id="quickDocTextGen" class="input-textarea full-width" rows="3" placeholder="Dán nội dung đề cương, lý thuyết hoặc câu hỏi mẫu..."></textarea>
            <button type="button" class="btn btn-secondary btn-xs" style="margin-top:6px;" onclick="STEM_APP.saveQuickTextDoc('generator')">💾 Lưu vào Kho tài liệu</button>
          </div>
        </div>
      </div>

      <div class="form-group" style="margin-top:12px;">
        <label class="form-label">Yêu cầu thêm (tùy chọn)</label>
        <input id="genPromptText" class="input-text full-width" placeholder="Ví dụ: Tăng độ khó tính toán, tập trung vào bẫy lý thuyết hoặc chuyên đề Sulfuric acid..." />
      </div>

      <div class="inline-check-row" style="margin-bottom:12px;">
        <label class="checkbox-inline">
          <input type="checkbox" id="genFocusLatestCheck" checked />
          <span>Chỉ hiển thị bộ câu hỏi vừa tạo để làm ngay</span>
        </label>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <span id="genModalStatus" class="ai-status-msg"></span>
        <button type="button" id="genModalSubmitBtn" class="btn btn-primary" onclick="STEM_APP.runModalPracticeGeneration()">✨ Tạo thêm câu hỏi ngay</button>
      </div>
    `,
      true
    );

    renderGenExistingChecklists();
    refreshGenDocumentsChecklist();
  }

  async function runModalPracticeGeneration() {
    const practiceType = document.getElementById("genTypeSelect").value;
    const subject = document.getElementById("genSubjectSelect").value;
    const count = parseInt(document.getElementById("genCountSelect").value, 10) || 6;
    const promptText = document.getElementById("genPromptText").value.trim();
    const focusLatest = document.getElementById("genFocusLatestCheck").checked;
    const status = document.getElementById("genModalStatus");
    const btn = document.getElementById("genModalSubmitBtn");

    const bucket = practiceType === "exam" || practiceType === "essay_sample" ? "exams" : practiceType;
    const avoidStems = (state.questions[bucket] || [])
      .filter((q) => q.subject === subject)
      .map((q) => q.stem || q.title)
      .filter(Boolean);

    btn.disabled = true;
    status.textContent = "⏳ Gemini AI đang phân tích và tạo câu hỏi mới...";

    try {
      let res;
      if (activeGenSourceTab === "existing") {
        const selectedQIds = new Set(
          Array.from(document.querySelectorAll(".gen-existing-q-chk:checked")).map((c) => c.value)
        );
        const selectedKbIds = new Set(
          Array.from(document.querySelectorAll(".gen-existing-kb-chk:checked")).map((c) => c.value)
        );
        const avoidDup = document.getElementById("genAvoidDupCheck")?.checked !== false;

        const allSubjectQuestions = [
          ...state.questions.mcq,
          ...state.questions.tf,
          ...state.questions.short,
          ...state.questions.exams
        ];
        const existingItems = allSubjectQuestions.filter((q) => selectedQIds.has(q.id));
        const knowledgeItems = state.knowledge.filter((k) => selectedKbIds.has(k.id));

        if (!existingItems.length && !knowledgeItems.length && !promptText) {
          throw new Error("Hãy chọn ít nhất 1 bài sẵn có, 1 bài kiến thức hoặc nhập yêu cầu thêm!");
        }

        res = await window.STEM_AI.generatePracticeFromExisting({
          subject,
          practiceType,
          count,
          existingItems,
          knowledgeItems,
          avoidStems: avoidDup ? avoidStems : [],
          promptText
        });
      } else {
        const selectedDocIds = Array.from(document.querySelectorAll(".gen-doc-chk:checked")).map((c) => c.value);
        if (!selectedDocIds.length && !promptText) {
          throw new Error("Hãy chọn ít nhất 1 tài liệu (hoặc tải thêm tài liệu mới)!");
        }
        const { textDocs, attachments } = await gatherDocumentPayloads(selectedDocIds);
        if (!textDocs.length && !attachments.length && !promptText) {
          throw new Error("Tài liệu đã chọn không có nội dung đọc được. Hãy thử tải lại tài liệu!");
        }

        res = await window.STEM_AI.generatePracticeFromDocuments({
          subject,
          practiceType,
          count,
          textDocs,
          attachments,
          avoidStems,
          promptText
        });
      }

      const { targetTab, newIds } = addGeneratedPracticeResult({ res, subject, practiceType });
      latestGeneratedIds = new Set(newIds);
      delete currentAnswers["__submitted_" + targetTab];
      if (lastSessionResult && lastSessionResult.type === targetTab) lastSessionResult = null;
      practiceFilterMode = focusLatest ? "latest" : "all";

      closeModal();
      const targetSubjectFilter = practiceSubject !== "all" && practiceSubject !== subject ? subject : practiceSubject;
      jumpToPracticeTab(targetTab, targetSubjectFilter);
    } catch (err) {
      status.textContent = "❌ " + err.message;
    } finally {
      btn.disabled = false;
    }
  }

  function recordHistory(title, score, detail) {
    state.history.unshift({
      title,
      score: Math.round(score * 10) / 10,
      detail,
      date: new Date().toLocaleString("vi-VN")
    });
    if (state.history.length > 30) state.history.pop();
    saveState();
  }

  function clearHistory() {
    if (!confirm("Xóa toàn bộ lịch sử điểm số?")) return;
    state.history = [];
    saveState();
    renderDashboard();
  }

  // ---------- AI TUTOR SIDE PANE ----------
  function toggleTutor(open) {
    const pane = document.getElementById("tutorPane");
    const fab = document.getElementById("fabTutorBtn");
    pane.classList.toggle("hidden", !open);
    fab.classList.toggle("hidden", open);
  }

  async function sendTutorMessage() {
    const input = document.getElementById("tutorInput");
    const q = input.value.trim();
    if (!q) return;
    const msgs = document.getElementById("tutorMessages");
    msgs.innerHTML += `<div class="msg msg-user">${esc(q)}</div>`;
    input.value = "";
    const loadingId = "msg-" + Date.now();
    msgs.innerHTML += `<div class="msg msg-ai" id="${loadingId}">⏳ Đang suy nghĩ...</div>`;
    msgs.scrollTop = msgs.scrollHeight;

    const visibleItems = getFilteredQuestions(currentPracticeTab).slice(0, 5);
    const context = visibleItems.map((it, i) => `Câu ${i + 1}: ${it.stem || it.title}`).join("\n");

    try {
      const reply = await window.STEM_AI.askTutor({ context, question: q });
      const el = document.getElementById(loadingId);
      el.textContent = reply;
      renderMath(el);
    } catch (err) {
      document.getElementById(loadingId).textContent = "Lỗi: " + err.message;
    }
    msgs.scrollTop = msgs.scrollHeight;
  }

  // ---------- VIEW 4: AI STUDIO (MULTI-IMAGE & DOCUMENTS) ----------
  function selectAiMode(mode) {
    document.querySelectorAll("#aiModeSelector .mode-card").forEach((c) => {
      const isMatch = c.dataset.mode === mode;
      c.classList.toggle("active", isMatch);
      c.querySelector("input").checked = isMatch;
    });
    document.getElementById("aiPracticeTypeWrap").style.display = mode === "practice" ? "block" : "none";
  }

  async function handleImageFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const status = document.getElementById("aiStatusMsg");
    status.textContent = `⏳ Đang xử lý ${files.length} tệp...`;

    for (const file of files) {
      const lower = file.name.toLowerCase();
      try {
        if (file.type.startsWith("image/")) {
          const compressed = await window.STEM_AI.compressImage(file);
          uploadedImages.push({ ...compressed, isPdf: false });
        } else if (file.type === "application/pdf" || lower.endsWith(".pdf")) {
          if (file.size > 15 * 1024 * 1024) {
            alert(`File PDF "${file.name}" lớn hơn 15 MB.`);
            continue;
          }
          const base64 = await readFileAsBase64(file);
          uploadedImages.push({
            id: "pdf-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
            name: file.name,
            mimeType: "application/pdf",
            base64,
            isPdf: true,
            sizeLabel: formatBytes(file.size)
          });
        } else if (/\.(txt|md|csv|json)$/i.test(lower) || file.type.startsWith("text/")) {
          const textContent = await readFileAsText(file);
          if (textContent.trim()) {
            uploadedTextDocs.push({
              id: "txt-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
              title: file.name,
              textContent: textContent.slice(0, 50000),
              sizeLabel: formatBytes(file.size)
            });
          }
        }
      } catch (err) {
        alert(err.message);
      }
    }
    const totalCount = uploadedImages.length + uploadedTextDocs.length;
    status.textContent = totalCount ? `Đã tải sẵn ${totalCount} tệp.` : "";
    renderImagePreviews();
  }

  function renderImagePreviews() {
    const grid = document.getElementById("imagePreviewGrid");
    const clearBtn = document.getElementById("clearAllImagesBtn");
    const totalCount = uploadedImages.length + uploadedTextDocs.length;
    clearBtn.style.display = totalCount ? "inline-flex" : "none";

    const mediaHtml = uploadedImages
      .map((item, idx) =>
        item.isPdf
          ? `<div class="file-thumb-card">
              <div style="font-size:28px;">📕</div>
              <strong>${esc(item.name)}</strong>
              <span class="hint-small">${esc(item.sizeLabel || "PDF")}</span>
              <button type="button" class="img-remove-btn" onclick="STEM_APP.removeUploadedImage('${item.id}')">✕</button>
            </div>`
          : `<div class="img-thumb-card">
              <img src="${item.previewUrl}" alt="Trang ${idx + 1}" />
              <span class="img-page-tag">Ảnh ${idx + 1}</span>
              <button type="button" class="img-remove-btn" onclick="STEM_APP.removeUploadedImage('${item.id}')">✕</button>
            </div>`
      )
      .join("");

    const txtHtml = uploadedTextDocs
      .map(
        (td) => `
      <div class="file-thumb-card">
        <div style="font-size:28px;">📄</div>
        <strong>${esc(td.title)}</strong>
        <span class="hint-small">${esc(td.sizeLabel || "Text")}</span>
        <button type="button" class="img-remove-btn" onclick="STEM_APP.removeUploadedTextDoc('${td.id}')">✕</button>
      </div>`
      )
      .join("");

    grid.innerHTML = mediaHtml + txtHtml;
  }

  function removeUploadedImage(id) {
    uploadedImages = uploadedImages.filter((i) => i.id !== id);
    renderImagePreviews();
  }

  function removeUploadedTextDoc(id) {
    uploadedTextDocs = uploadedTextDocs.filter((t) => t.id !== id);
    renderImagePreviews();
  }

  function clearAllImages() {
    uploadedImages = [];
    uploadedTextDocs = [];
    document.getElementById("multiImageInput").value = "";
    document.getElementById("aiStatusMsg").textContent = "";
    renderImagePreviews();
  }

  async function saveCurrentAiInputsToDocs(subject, promptText) {
    const imgs = uploadedImages.filter((x) => !x.isPdf);
    const pdfs = uploadedImages.filter((x) => x.isPdf);

    if (imgs.length) {
      const docId = "doc-img-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
      const title = imgs.length === 1 ? imgs[0].name : `Bộ ${imgs.length} ảnh (${imgs[0].name}...)`;
      await STEM_BLOBS.set(docId, { attachments: imgs });
      state.documents.unshift({
        id: docId,
        title,
        subject,
        kind: "images",
        pageCount: imgs.length,
        sizeLabel: `${imgs.length} ảnh`,
        createdAt: new Date().toLocaleDateString("vi-VN"),
        hasBlob: true
      });
    }
    for (const p of pdfs) {
      const docId = "doc-pdf-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
      await STEM_BLOBS.set(docId, { attachments: [p] });
      state.documents.unshift({
        id: docId,
        title: p.name,
        subject,
        kind: "pdf",
        sizeLabel: p.sizeLabel || "PDF",
        createdAt: new Date().toLocaleDateString("vi-VN"),
        hasBlob: true
      });
    }
    for (const td of uploadedTextDocs) {
      await savePastedDoc({ title: td.title, subject, textContent: td.textContent });
    }
    if (!imgs.length && !pdfs.length && !uploadedTextDocs.length && promptText && promptText.length >= 60) {
      await savePastedDoc({
        title: promptText.slice(0, 48) + "...",
        subject,
        textContent: promptText
      });
    }
    saveState();
    updateDocsButtonCount();
    renderAiSavedDocs();
  }

  async function runAiGeneration() {
    const mode = document.querySelector('input[name="aiOutputMode"]:checked').value;
    const subject = document.getElementById("aiSubjectSelect").value;
    const practiceType = document.getElementById("aiPracticeTypeSelect").value;
    const promptText = document.getElementById("aiPromptText").value.trim();
    const autoSaveDoc = document.getElementById("aiAutoSaveDocCheck")?.checked !== false;

    if (!uploadedImages.length && !uploadedTextDocs.length && !promptText) {
      return alert("Hãy tải lên ít nhất 1 tệp/ảnh HOẶC nhập nội dung/tên chuyên đề cần tạo!");
    }

    const btn = document.getElementById("aiGenerateBtn");
    const status = document.getElementById("aiStatusMsg");
    const preview = document.getElementById("aiResultPreview");

    btn.disabled = true;
    status.textContent = `⏳ Gemini AI đang đọc ${uploadedImages.length + uploadedTextDocs.length} tệp và tạo nội dung...`;
    preview.classList.add("hidden");

    try {
      if (autoSaveDoc) {
        await saveCurrentAiInputsToDocs(subject, promptText);
      }

      if (mode === "knowledge") {
        const kbItem = await window.STEM_AI.generateKnowledge({
          subject,
          promptText,
          images: uploadedImages,
          textDocs: uploadedTextDocs
        });
        state.knowledge.unshift(kbItem);
        saveState();
        status.textContent = "✅ Đã tổng hợp xong và lưu vào Hệ thống Kiến thức cơ bản!";
        preview.classList.remove("hidden");
        preview.innerHTML = `
          <div class="card-head">
            <h3>📘 Đã thêm: ${esc(kbItem.title)}</h3>
            <button class="btn btn-primary btn-sm" onclick="STEM_APP.openKnowledgeById('${esc(kbItem.id)}')">Mở xem ngay →</button>
          </div>
          <p>${esc(kbItem.summary)}</p>
        `;
        renderMath(preview);
      } else {
        const res = await window.STEM_AI.generatePractice({
          subject,
          practiceType,
          promptText,
          images: uploadedImages,
          textDocs: uploadedTextDocs
        });

        const { targetTab, newIds, countMsg } = addGeneratedPracticeResult({ res, subject, practiceType });
        latestGeneratedIds = new Set(newIds);
        practiceFilterMode = "latest";
        delete currentAnswers["__submitted_" + targetTab];

        status.textContent = `✅ Đã tạo thành công ${countMsg} và lưu vào mục Luyện tập!`;
        preview.classList.remove("hidden");
        preview.innerHTML = `
          <div class="card-head">
            <h3>✍️ Đã thêm ${esc(countMsg)}</h3>
            <button class="btn btn-primary btn-sm" onclick="STEM_APP.jumpToPracticeTab('${targetTab}', '${subject}')">Luyện ngay →</button>
          </div>
          <p class="subtitle">Toàn bộ câu hỏi mới đã được đưa lên đầu danh sách để bạn làm ngay.</p>
        `;
      }
    } catch (err) {
      status.textContent = "❌ " + err.message;
    } finally {
      btn.disabled = false;
    }
  }

  function jumpToPracticeTab(tab, subj) {
    currentPracticeTab = tab;
    practiceSubject = subj || "all";
    document.querySelectorAll("#practiceTabs .tab-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.type === tab);
    });
    document.querySelectorAll("#practiceSubjectFilter .pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.subject === practiceSubject);
    });
    navigate("practice");
  }

  // ---------- VIEW 5: NOTEBOOK & HIGHLIGHT LOOKUP ----------
  function renderNotebook() {
    const list = document.getElementById("savedNotesList");
    if (!state.notes.length) {
      list.innerHTML = `<div class="card"><p class="subtitle">Chưa có ghi chú nào. Hãy bôi đen bất kỳ thuật ngữ nào trong ứng dụng để tra nhanh và lưu lại!</p></div>`;
    } else {
      list.innerHTML = state.notes
        .map(
          (n) => `
        <div class="note-card">
          <div style="display:flex; justify-content:space-between; gap:8px;">
            <div class="note-term">${esc(n.term)}</div>
            <button class="btn btn-ghost btn-xs" onclick="STEM_APP.deleteNote('${esc(n.id)}')">✕</button>
          </div>
          <div class="note-content">${esc(n.content)}</div>
        </div>
      `
        )
        .join("");
    }
    renderMath(document.getElementById("view-notebook"));
  }

  function deleteNote(id) {
    state.notes = state.notes.filter((n) => n.id !== id);
    saveState();
    renderNotebook();
  }

  function openAddNoteModal() {
    openModal(
      "Thêm ghi chú vào Sổ tay",
      `
      <div class="form-group">
        <label class="form-label">Thuật ngữ / Tên công thức</label>
        <input id="manualNoteTerm" class="input-text full-width" placeholder="Ví dụ: Công thức tính hiệu suất" />
      </div>
      <div class="form-group">
        <label class="form-label">Nội dung giải thích (hỗ trợ LaTeX $...$)</label>
        <textarea id="manualNoteContent" class="input-textarea full-width" rows="3"></textarea>
      </div>
      <button class="btn btn-primary full-width" onclick="STEM_APP.saveManualNote()">💾 Lưu vào Sổ tay</button>
    `
    );
  }

  function saveManualNote() {
    const term = document.getElementById("manualNoteTerm").value.trim();
    const content = document.getElementById("manualNoteContent").value.trim();
    if (!term || !content) return alert("Vui lòng điền đủ thông tin!");
    state.notes.unshift({ id: "note-" + Date.now(), term, content });
    saveState();
    closeModal();
    renderNotebook();
  }

  function setupHighlightLookup() {
    const pop = document.getElementById("lookupPopover");
    document.addEventListener("mouseup", (e) => {
      if (pop.contains(e.target)) return;
      const sel = window.getSelection().toString().trim();
      if (sel.length >= 2 && sel.length <= 160) {
        lastSelectedText = sel;
        pop.style.left = Math.min(window.innerWidth - 150, Math.max(10, e.clientX - 50)) + "px";
        pop.style.top = Math.max(10, e.clientY - 46) + "px";
        pop.classList.remove("hidden");
      } else {
        pop.classList.add("hidden");
      }
    });

    document.getElementById("lookupTriggerBtn").addEventListener("click", async () => {
      pop.classList.add("hidden");
      if (!lastSelectedText) return;
      openModal("✨ Tra cứu nhanh: " + lastSelectedText, `<p>⏳ Đang hỏi Gemini AI...</p>`);
      try {
        const ans = await window.STEM_AI.lookupSelection(lastSelectedText);
        document.getElementById("modalBody").innerHTML = `
          <div style="white-space:pre-line; font-size:14px; margin-bottom:14px;" id="lookupResultText">${esc(ans)}</div>
          <button class="btn btn-primary full-width" id="saveLookupNoteBtn">🔖 Lưu vào Sổ tay</button>
        `;
        renderMath(document.getElementById("modalBody"));
        document.getElementById("saveLookupNoteBtn").onclick = () => {
          state.notes.unshift({ id: "note-" + Date.now(), term: lastSelectedText, content: ans });
          saveState();
          closeModal();
          alert("Đã lưu vào Sổ tay!");
        };
      } catch (err) {
        document.getElementById("modalBody").innerHTML = `<p style="color:var(--danger);">${esc(err.message)}</p>`;
      }
    });
  }

  // ---------- MODAL ----------
  function openModal(title, html, isLarge = false) {
    const box = document.querySelector("#appModal .modal-box");
    if (box) box.classList.toggle("modal-lg", Boolean(isLarge));
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = html;
    document.getElementById("appModal").classList.remove("hidden");
  }
  function closeModal() {
    document.getElementById("appModal").classList.add("hidden");
  }

  // ---------- VIEW 6: SETTINGS & JSON BACKUP ----------
  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stem-studio-11-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed.knowledge || !parsed.questions) throw new Error("File sao lưu không hợp lệ.");
        state = normalizeState(parsed);
        saveState();
        updateDocsButtonCount();
        renderAiSavedDocs();
        alert("Đã khôi phục dữ liệu thành công!");
        navigate("dashboard");
      } catch (err) {
        alert("Lỗi nhập file: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  // ---------- INIT EVENTS ----------
  function bindEvents() {
    // Sidebar & Mobile Drawer
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.dataset.view));
    });
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("sidebar").classList.add("open");
      document.getElementById("sidebarOverlay").classList.add("open");
    });
    document.getElementById("closeSidebarBtn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebarOverlay").addEventListener("click", closeMobileSidebar);

    // Knowledge Filters
    document.querySelectorAll("#kbSubjectFilter .pill").forEach((p) => {
      p.addEventListener("click", () => {
        kbSubject = p.dataset.subject;
        document.querySelectorAll("#kbSubjectFilter .pill").forEach((x) => x.classList.toggle("active", x === p));
        renderKnowledge();
      });
    });
    document.getElementById("kbStatusFilter").addEventListener("change", (e) => {
      kbStatus = e.target.value;
      renderKnowledge();
    });
    document.getElementById("kbSearchInput").addEventListener("input", (e) => {
      kbSearch = e.target.value;
      renderKnowledge();
    });

    // Practice Tabs & Filters
    document.querySelectorAll("#practiceTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentPracticeTab = btn.dataset.type;
        practiceFilterMode = "all";
        document.querySelectorAll("#practiceTabs .tab-btn").forEach((x) => x.classList.toggle("active", x === btn));
        renderPractice();
      });
    });
    document.querySelectorAll("#practiceSubjectFilter .pill").forEach((p) => {
      p.addEventListener("click", () => {
        practiceSubject = p.dataset.subject;
        document.querySelectorAll("#practiceSubjectFilter .pill").forEach((x) => x.classList.toggle("active", x === p));
        renderPractice();
      });
    });
    document.getElementById("instantModeToggle").addEventListener("change", (e) => {
      instantMode = e.target.checked;
      renderPractice();
    });

    // AI Tutor
    document.getElementById("tutorSendBtn").addEventListener("click", sendTutorMessage);
    document.getElementById("tutorInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") sendTutorMessage();
    });

    // AI Studio Mode & Multi-Image Upload
    document.querySelectorAll("#aiModeSelector .mode-card").forEach((card) => {
      card.addEventListener("click", () => selectAiMode(card.dataset.mode));
    });
    const dropzone = document.getElementById("multiDropzone");
    const fileInput = document.getElementById("multiImageInput");
    document.getElementById("addMoreImagesBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.click();
    });
    document.getElementById("clearAllImagesBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      clearAllImages();
    });
    dropzone.addEventListener("click", () => fileInput.click());
    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("dragover");
    });
    dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("dragover");
      handleImageFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener("change", (e) => {
      handleImageFiles(e.target.files);
      e.target.value = "";
    });
    document.getElementById("aiGenerateBtn").addEventListener("click", runAiGeneration);

    // Notebook Tabs
    document.querySelectorAll("#notebookTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#notebookTabs .tab-btn").forEach((x) => x.classList.toggle("active", x === btn));
        document.querySelectorAll(".nb-panel").forEach((p) => p.classList.remove("active"));
        document.getElementById("nbTab-" + btn.dataset.nbtab).classList.add("active");
        renderMath(document.getElementById("view-notebook"));
      });
    });

    // Settings & Backup
    document.getElementById("modelSelect").addEventListener("change", (e) => {
      const customInput = document.getElementById("customModelInput");
      if (customInput) customInput.classList.toggle("hidden", e.target.value !== "custom");
    });
    document.getElementById("saveSettingsBtn").addEventListener("click", () => {
      localStorage.setItem("stem11_api_key", document.getElementById("apiKeyInput").value.trim());
      const selVal = document.getElementById("modelSelect").value;
      const customVal = (document.getElementById("customModelInput").value || "").trim();
      const finalModel = selVal === "custom" ? (customVal || "gemini-3.5-flash-lite") : selVal;
      localStorage.setItem("stem11_model", finalModel);
      updateApiStatusUI();
      document.getElementById("settingsSavedMsg").textContent = "✅ Đã lưu cài đặt!";
      setTimeout(() => (document.getElementById("settingsSavedMsg").textContent = ""), 2500);
    });
    document.getElementById("exportBackupBtn").addEventListener("click", exportBackup);
    document.getElementById("importBackupInput").addEventListener("change", (e) => {
      importBackup(e.target.files[0]);
      e.target.value = "";
    });
    document.getElementById("resetAllDataBtn").addEventListener("click", () => {
      if (!confirm("Khôi phục lại toàn bộ kiến thức và câu hỏi mặc định? Dữ liệu bạn thêm mới sẽ bị xóa.")) return;
      state = defaultState();
      saveState();
      navigate("dashboard");
    });

    setupHighlightLookup();
  }

  function init() {
    loadState();
    bindEvents();
    updateApiStatusUI();
    updateDocsButtonCount();
    renderAiSavedDocs();
    renderDashboard();
    // Wait briefly for KaTeX CDN if still loading
    setTimeout(() => renderMath(document.body), 400);
  }

  function getBucketArray(bucket) {
    if (bucket === "knowledge") return state.knowledge;
    if (bucket === "documents") return state.documents;
    if (bucket === "notes") return state.notes;
    if (state.questions && Array.isArray(state.questions[bucket])) return state.questions[bucket];
    return null;
  }

  function refreshAllViewsAfterChat() {
    saveState();
    updateDocsButtonCount();
    renderAiSavedDocs();
    renderPractice();
    renderKnowledge();
    renderNotebook();
    renderDashboard();
  }

  function chatGetInventory() {
    return {
      exams: [...(state.questions.exams || [])],
      mcq: [...(state.questions.mcq || [])],
      tf: [...(state.questions.tf || [])],
      short: [...(state.questions.short || [])],
      knowledge: [...(state.knowledge || [])],
      documents: [...(state.documents || [])],
      notes: [...(state.notes || [])],
      historyCount: (state.history || []).length,
      latestIds: Array.from(latestGeneratedIds),
      currentView,
      currentPracticeTab,
      practiceSubject
    };
  }

  function chatDeleteItems(targets) {
    const removed = [];
    const targetIdsByBucket = new Map();
    (targets || []).forEach((t) => {
      if (!t || !t.bucket || !t.id) return;
      if (!targetIdsByBucket.has(t.bucket)) targetIdsByBucket.set(t.bucket, new Set());
      targetIdsByBucket.get(t.bucket).add(t.id);
    });

    targetIdsByBucket.forEach((idSet, bucket) => {
      const arr = getBucketArray(bucket);
      if (!arr) return;
      const kept = [];
      arr.forEach((item, index) => {
        if (idSet.has(item.id)) {
          removed.push({
            bucket,
            index,
            item: JSON.parse(JSON.stringify(item)),
            wasLatest: latestGeneratedIds.has(item.id)
          });
          latestGeneratedIds.delete(item.id);
          delete currentAnswers[item.id];
          delete currentAnswers["__submitted_exam_" + item.id];
          delete currentAnswers["__done_" + item.id];
          delete currentAnswers["__exam_res_" + item.id];
        } else {
          kept.push(item);
        }
      });
      if (bucket === "knowledge") state.knowledge = kept;
      else if (bucket === "documents") state.documents = kept;
      else if (bucket === "notes") state.notes = kept;
      else state.questions[bucket] = kept;
    });

    if (removed.length) {
      refreshAllViewsAfterChat();
    }
    return removed;
  }

  function chatRestoreItems(removed) {
    if (!Array.isArray(removed) || !removed.length) return 0;
    const sorted = [...removed].sort((a, b) => a.index - b.index);
    let restoredCount = 0;
    sorted.forEach((entry) => {
      const arr = getBucketArray(entry.bucket);
      if (!arr || !entry.item) return;
      if (arr.some((x) => x.id === entry.item.id)) return;
      const pos = Math.max(0, Math.min(entry.index, arr.length));
      arr.splice(pos, 0, JSON.parse(JSON.stringify(entry.item)));
      if (entry.wasLatest) latestGeneratedIds.add(entry.item.id);
      restoredCount++;
    });
    if (restoredCount) {
      refreshAllViewsAfterChat();
    }
    return restoredCount;
  }

  function chatUpsertKnowledge(items) {
    if (!Array.isArray(items) || !items.length) return { added: [], updated: [], undoRecord: null };
    const added = [];
    const updated = [];
    const undoEntries = [];

    items.forEach((raw) => {
      if (!raw || !raw.title) return;
      const item = JSON.parse(JSON.stringify(raw));
      const normTitle = normalizeTextForMatch(item.title);
      const existingIdx = state.knowledge.findIndex(
        (k) => k.id === item.id || (k.subject === item.subject && normalizeTextForMatch(k.title) === normTitle)
      );

      if (existingIdx !== -1) {
        const prev = JSON.parse(JSON.stringify(state.knowledge[existingIdx]));
        const preservedId = prev.id;
        const merged = { ...prev, ...item, id: preservedId, status: prev.status || item.status || "review" };
        state.knowledge[existingIdx] = merged;
        updated.push(merged);
        undoEntries.push({ action: "replace", index: existingIdx, prevItem: prev });
      } else {
        if (!item.id) item.id = "kb-chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
        if (!item.status) item.status = "review";
        state.knowledge.unshift(item);
        added.push(item);
        undoEntries.push({ action: "insert", id: item.id });
      }
    });

    if (added.length || updated.length) {
      refreshAllViewsAfterChat();
    }
    return {
      added,
      updated,
      undoRecord: undoEntries.length ? { type: "upsert_knowledge", entries: undoEntries } : null
    };
  }

  function chatUpsertQuestions(payload) {
    const addedByBucket = { mcq: [], tf: [], short: [], exams: [] };
    const undoEntries = [];

    ["mcq", "tf", "short", "exams"].forEach((bucket) => {
      const list = Array.isArray(payload && payload[bucket]) ? payload[bucket] : [];
      const arr = state.questions[bucket] || [];
      list.forEach((raw) => {
        if (!raw) return;
        const item = JSON.parse(JSON.stringify(raw));
        const keyText = normalizeTextForMatch(item.stem || item.title || "").slice(0, 120);
        const dup = arr.some(
          (x) => x.id === item.id || (keyText && normalizeTextForMatch(x.stem || x.title || "").slice(0, 120) === keyText)
        );
        if (dup) return;
        if (!item.id) item.id = `${bucket}-classic-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        arr.unshift(item);
        addedByBucket[bucket].push(item);
        undoEntries.push({ bucket, id: item.id });
      });
      state.questions[bucket] = arr;
    });

    const addedCount = undoEntries.length;
    if (addedCount) {
      refreshAllViewsAfterChat();
    }
    return {
      addedCount,
      addedByBucket,
      undoRecord: addedCount ? { type: "upsert_questions", entries: undoEntries } : null
    };
  }

  function chatSetKnowledgeStatus(id, status) {
    const item = state.knowledge.find((k) => k.id === id);
    if (!item) return null;
    const prevStatus = item.status;
    item.status = status;
    refreshAllViewsAfterChat();
    return { type: "kb_status", id, prevStatus, title: item.title };
  }

  function chatRenameItem(bucket, id, newTitle) {
    const arr = getBucketArray(bucket);
    if (!arr) return null;
    const item = arr.find((x) => x.id === id);
    if (!item) return null;
    const field = bucket === "notes" ? "term" : "title";
    if (!(field in item) && bucket !== "exams" && bucket !== "knowledge" && bucket !== "documents" && bucket !== "notes") {
      return null;
    }
    const prevTitle = item[field] || "";
    item[field] = newTitle;
    refreshAllViewsAfterChat();
    return { type: "rename", bucket, id, field, prevTitle, newTitle };
  }

  function chatAddNote(term, content) {
    const note = {
      id: "note-chat-" + Date.now(),
      term: String(term || "Ghi chú nhanh").trim(),
      content: String(content || "").trim()
    };
    state.notes.unshift(note);
    refreshAllViewsAfterChat();
    return { note, undoRecord: { type: "add_note", id: note.id, term: note.term } };
  }

  function chatClearHistory() {
    const prevHistory = JSON.parse(JSON.stringify(state.history || []));
    state.history = [];
    refreshAllViewsAfterChat();
    return { type: "clear_history", prevHistory };
  }

  function chatUndoAction(record) {
    if (!record) return { ok: false, message: "Không có thao tác để hoàn tác." };
    if (Array.isArray(record)) {
      const count = chatRestoreItems(record);
      return { ok: count > 0, count, type: "delete" };
    }
    if (record.type === "upsert_knowledge") {
      (record.entries || []).slice().reverse().forEach((e) => {
        if (e.action === "insert") {
          state.knowledge = state.knowledge.filter((k) => k.id !== e.id);
        } else if (e.action === "replace" && e.prevItem) {
          const idx = state.knowledge.findIndex((k) => k.id === e.prevItem.id);
          if (idx !== -1) state.knowledge[idx] = e.prevItem;
        }
      });
      refreshAllViewsAfterChat();
      return { ok: true, type: "upsert_knowledge" };
    }
    if (record.type === "upsert_questions") {
      (record.entries || []).forEach((e) => {
        if (state.questions[e.bucket]) {
          state.questions[e.bucket] = state.questions[e.bucket].filter((q) => q.id !== e.id);
        }
      });
      refreshAllViewsAfterChat();
      return { ok: true, type: "upsert_questions" };
    }
    if (record.type === "upsert_bundle") {
      if (record.kbUndo) chatUndoAction(record.kbUndo);
      if (record.qUndo) chatUndoAction(record.qUndo);
      return { ok: true, type: "upsert_bundle" };
    }
    if (record.type === "kb_status") {
      const item = state.knowledge.find((k) => k.id === record.id);
      if (item) {
        item.status = record.prevStatus;
        refreshAllViewsAfterChat();
        return { ok: true, type: "kb_status", title: record.title };
      }
    }
    if (record.type === "rename") {
      const arr = getBucketArray(record.bucket);
      const item = arr && arr.find((x) => x.id === record.id);
      if (item) {
        item[record.field] = record.prevTitle;
        refreshAllViewsAfterChat();
        return { ok: true, type: "rename", title: record.prevTitle };
      }
    }
    if (record.type === "add_note") {
      state.notes = state.notes.filter((n) => n.id !== record.id);
      refreshAllViewsAfterChat();
      return { ok: true, type: "add_note", title: record.term };
    }
    if (record.type === "clear_history") {
      state.history = record.prevHistory || [];
      refreshAllViewsAfterChat();
      return { ok: true, type: "clear_history", count: state.history.length };
    }
    return { ok: false, message: "Không thể hoàn tác thao tác này." };
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    navigate,
    openKnowledgeById,
    toggleKnowledgeStatus,
    deleteKnowledge,
    practiceSubjectFromKb,
    openAddKnowledgeModal,
    saveManualKnowledge,
    openAiStudioForKnowledge,
    setPracticeFilterMode,
    openPracticeGeneratorModal,
    openDocumentsManagerModal,
    createOfflineMixedExam,
    switchGenSourceTab,
    toggleAllChecklist,
    onGenConfigChanged,
    handleQuickDocFiles,
    saveQuickTextDoc,
    runModalPracticeGeneration,
    deleteDocument,
    answerMcq,
    gradeMcqSession,
    answerTf,
    gradeTfSession,
    setShortAnswer,
    checkSingleShort,
    gradeShortSession,
    gradeExamObjective,
    resetExamAnswers,
    gradeEssayWithAi,
    resetPracticeAnswers,
    shuffleCurrentPractice,
    deleteQuestion,
    clearHistory,
    toggleTutor,
    toggleQuestionKnowledge,
    openWeaknessModal,
    renderWeaknessMistakeList,
    runWeaknessGeneration,
    generateSimilarForSingleQuestion,
    resolveMistake,
    clearMistakes,
    removeUploadedImage,
    removeUploadedTextDoc,
    jumpToPracticeTab,
    deleteNote,
    openAddNoteModal,
    saveManualNote,
    closeModal,
    chatGetInventory,
    chatDeleteItems,
    chatRestoreItems,
    chatUpsertKnowledge,
    chatUpsertQuestions,
    chatSetKnowledgeStatus,
    chatRenameItem,
    chatAddNote,
    chatClearHistory,
    chatUndoAction
  };
})();
