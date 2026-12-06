/* =========================================================
   STEM Studio 11 — Browser Chatbot for Managing & Updating DB
   ========================================================= */
window.STEM_CHATBOT = (function () {
  const BUCKET_LABELS = {
    exams: "Đề tổng hợp / Bài mẫu",
    mcq: "Trắc nghiệm",
    tf: "Đúng / Sai",
    short: "Trả lời ngắn",
    knowledge: "Kiến thức",
    documents: "Tài liệu",
    notes: "Ghi chú"
  };

  const SUBJECT_LABELS = {
    chem: "Hóa 11",
    phys: "Vật lý 11",
    bio: "Sinh 11"
  };

  const STOP_WORDS = new Set([
    "xoa", "bo", "go", "don", "huy", "delete", "remove", "del", "clear",
    "liet", "ke", "xem", "danh", "sach", "hien", "thi", "tim", "kiem", "list", "show",
    "de", "bai", "cau", "muc", "so", "thu", "tu", "nay", "kia", "do",
    "giup", "minh", "toi", "em", "ban", "cho", "di", "nhe", "nha", "voi", "duoc", "khong",
    "cac", "nhung", "may", "cai", "toan", "tat", "ca", "het", "moi", "nhat", "vua", "tao",
    "gan", "day", "cuoi", "cung", "cu", "dau", "tien", "mon", "hoc", "lop", "va", "hoac",
    "co", "ve", "phan", "chuong", "cua", "trong", "ra", "khoi", "ngan", "hang",
    "trac", "nghiem", "dung", "sai", "tra", "loi", "ngan", "tong", "hop", "tu", "luan",
    "mau", "thi", "kien", "thuc", "tai", "lieu", "file", "pdf", "ai", "sinh", "hoa", "ly",
    "vat", "mcq", "tf", "short", "exam", "exams", "la", "gium", "ho", "nhanh",
    "ghi", "chu", "note", "notes", "cap", "nhat", "them", "nap", "dong", "sgk", "sach",
    "giao", "khoa", "trang", "web", "chinh", "thong", "viet", "nam", "gdpt", "2018",
    "online", "mang", "cuu", "qua", "tu", "bang", "database", "du", "lieu",
    "vietjack", "hocmai", "loigiaihay", "kinh", "dien", "hay", "hoi", "gap", "dang", "toan", "nguon", "cung"
  ]);

  const AUTO_SYNC_FLAG_KEY = "stem11_chat_autosync";
  const AUTO_SYNC_VER_KEY = "stem11_autosync_ver";

  let isOpen = false;
  let initialized = false;
  let lastListedItems = [];
  let pendingConfirm = null; // { type: "delete" | "clear_history", items?, label? }
  let undoStack = [];
  let autoSyncSummary = null; // Report shown once when user opens chatbot after auto-sync

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeVi(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^\w\s,.-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isAiCreated(bucket, item) {
    if (!item || !item.id) return false;
    const id = String(item.id);
    if (bucket === "documents" || bucket === "notes") return true;
    return id.includes("-ai-") || id.includes("-mix-") || id.includes("-sgk-") || id.includes("-chat-");
  }

  function getItemTitle(bucket, item) {
    if (bucket === "exams" || bucket === "knowledge" || bucket === "documents") {
      return item.title || "Chưa có tiêu đề";
    }
    if (bucket === "notes") return item.term || "Ghi chú";
    const prefix = item.topic ? `[${item.topic}] ` : "";
    const text = String(item.stem || "").replace(/\s+/g, " ").trim();
    const shortText = text.length > 78 ? text.slice(0, 75) + "..." : text;
    return prefix + (shortText || item.id);
  }

  function getItemSearchBlob(bucket, item) {
    if (bucket === "exams") {
      const subStems = [
        ...(item.mcq || []).map((q) => `${q.topic || ""} ${q.stem || ""}`),
        ...(item.tf || []).map((q) => `${q.topic || ""} ${q.stem || ""}`),
        ...(item.short || []).map((q) => `${q.topic || ""} ${q.stem || ""}`),
        ...(item.essays || []).map((e) => e.prompt || "")
      ].join(" ");
      return normalizeVi(`${item.title || ""} ${item.description || ""} ${subStems}`);
    }
    if (bucket === "knowledge") {
      return normalizeVi(`${item.title || ""} ${item.chapter || ""} ${item.summary || ""} ${(item.formulas || []).join(" ")}`);
    }
    if (bucket === "documents") {
      return normalizeVi(`${item.title || ""} ${String(item.textContent || "").slice(0, 400)}`);
    }
    if (bucket === "notes") {
      return normalizeVi(`${item.term || ""} ${item.content || ""}`);
    }
    return normalizeVi(`${item.topic || ""} ${item.stem || ""} ${item.explanation || ""}`);
  }

  function toEntry(bucket, item, inv) {
    const subj = item.subject ? SUBJECT_LABELS[item.subject] || item.subject : "";
    let statusTag = isAiCreated(bucket, item) ? "AI / Cập nhật" : "Mặc định";
    if (bucket === "knowledge") {
      statusTag = item.status === "mastered" ? "Đã thuộc" : "Cần ôn";
    }
    const isLatest = (inv.latestIds || []).includes(item.id);
    return {
      bucket,
      id: item.id,
      subject: item.subject || "",
      title: getItemTitle(bucket, item),
      meta: [BUCKET_LABELS[bucket], subj, isLatest ? "Vừa tạo" : statusTag].filter(Boolean).join(" · "),
      searchBlob: getItemSearchBlob(bucket, item),
      isAi: isAiCreated(bucket, item),
      isLatest,
      raw: item
    };
  }

  function collectBucketEntries(bucket, inv) {
    return (inv[bucket] || []).map((item) => toEntry(bucket, item, inv));
  }

  function extractIndices(normText) {
    const cleaned = normText
      .replace(/\b(lop|hoa|ly|sinh|hk|hoc ki|nam|phan|y|gdpt)\s*\d+\b/g, " ")
      .replace(/\b(h2so4|so2|co2|nh3|h2o|no2|n2o|fe2o3|fe3o4|c2h4|c2h2|ch4|2018|2024|2025|2026)\b/g, " ");

    const indices = [];
    const seen = new Set();

    const rangeRe = /(?:^|[\s,])(\d+)\s*-\s*(\d+)(?=$|[\s,])/g;
    let m;
    while ((m = rangeRe.exec(cleaned)) !== null) {
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      if (a >= 1 && b >= a && b - a <= 30) {
        for (let k = a; k <= b; k++) {
          if (!seen.has(k)) {
            seen.add(k);
            indices.push(k);
          }
        }
      }
    }

    const numRe = /(?:^|[\s,#])(\d+)(?=$|[\s,])/g;
    while ((m = numRe.exec(cleaned)) !== null) {
      const val = parseInt(m[1], 10);
      if (val >= 1 && val <= 500 && !seen.has(val)) {
        seen.add(val);
        indices.push(val);
      }
    }
    return indices;
  }

  function detectSubject(norm) {
    if (/\b(hoa hoc|mon hoa|de hoa|cau hoa|hoa 11|kien thuc hoa|sgk hoa|chem)\b/.test(norm)) {
      return "chem";
    }
    if (/\b(vat ly|mon ly|de ly|cau ly|ly 11|kien thuc ly|sgk ly|phys)\b/.test(norm)) {
      return "phys";
    }
    if (/\b(sinh hoc|mon sinh|de sinh|cau sinh|sinh 11|kien thuc sinh|sgk sinh|bio)\b/.test(norm)) {
      return "bio";
    }
    return null;
  }

  function detectBucket(norm) {
    if (/\b(trac nghiem|mcq)\b/.test(norm)) return "mcq";
    if (/\b(dung sai|dung\/sai|tf)\b/.test(norm)) return "tf";
    if (/\b(tra loi ngan|tu luan ngan|short)\b/.test(norm)) return "short";
    if (/\b(kien thuc|ly thuyet|sgk)\b/.test(norm)) return "knowledge";
    if (/\b(tai lieu|file|pdf)\b/.test(norm)) return "documents";
    if (/\b(ghi chu|so tay|note)\b/.test(norm)) return "notes";
    if (/\b(de tong hop|de thi|bai mau|tu luan|exam|de)\b/.test(norm)) return "exams";
    return null;
  }

  function parseCommand(raw) {
    const urlMatch = raw.match(/https?:\/\/[^\s]+/i);
    const extractedUrl = urlMatch ? urlMatch[0].replace(/[),.;]+$/, "") : "";
    const rawWithoutUrl = extractedUrl ? raw.replace(extractedUrl, " ") : raw;
    const norm = normalizeVi(rawWithoutUrl);

    if (pendingConfirm && /^(co|ok|oke|okay|u|uh|dong y|xac nhan|yes|y|chac chan|xoa di|xoa)$/.test(norm)) {
      return { intent: "confirm", norm, raw };
    }
    if (pendingConfirm && /^(khong|ko|k|huy|thoi|cancel|no|n|bo qua)$/.test(norm)) {
      return { intent: "cancel", norm, raw };
    }
    if (/^(hoan tac|undo|khoi phuc|lay lai|quay lai|ctrl z)$/.test(norm) || /\b(hoan tac|undo|khoi phuc|lay lai)\b/.test(norm)) {
      return { intent: "undo", norm, raw };
    }
    if (/^(help|tro giup|huong dan|\?)$/.test(norm) || /\b(tro giup|huong dan|lam duoc gi)\b/.test(norm)) {
      return { intent: "help", norm, raw };
    }
    if (/\b(thong ke|kiem tra database|kiem tra du lieu|database|db)\b/.test(norm) && !/\b(xoa|cap nhat)\b/.test(norm)) {
      return { intent: "stats", norm, raw };
    }

    // Add note command: "thêm ghi chú: Tiêu đề - Nội dung" or "thêm ghi chú ..."
    const addNoteMatch = raw.match(/^(?:thêm|lưu|tạo)\s+ghi\s+chú(?:\s*[:\-]\s*|\s+)(.+)$/i) ||
      raw.match(/^(?:them|luu|tao)\s+ghi\s+chu(?:\s*[:\-]\s*|\s+)(.+)$/i);
    if (addNoteMatch) {
      return { intent: "add_note", noteBody: addNoteMatch[1].trim(), norm, raw };
    }

    // Rename command: "đổi tên <target> thành <newName>"
    const renameMatch = raw.match(/^(?:đổi|sửa)\s+(?:tên|tiêu đề)\s+(.+?)\s+(?:thành|sang|là)\s+(.+)$/i) ||
      raw.match(/^(?:doi|sua)\s+(?:ten|tieu de)\s+(.+?)\s+(?:thanh|sang|la)\s+(.+)$/i);
    if (renameMatch) {
      const targetPart = normalizeVi(renameMatch[1]);
      return {
        intent: "rename",
        targetPart,
        bucket: detectBucket(targetPart),
        subject: detectSubject(targetPart),
        indices: extractIndices(targetPart),
        newTitle: renameMatch[2].trim(),
        norm,
        raw
      };
    }

    // Mark knowledge status: "đánh dấu đã thuộc ..." / "đánh dấu cần ôn ..."
    if (/\b(danh dau|da thuoc|da nam vung|can on|chua thuoc)\b/.test(norm)) {
      const targetStatus = /\b(can on|chua thuoc|on lai)\b/.test(norm) ? "review" : "mastered";
      const subject = detectSubject(norm);
      const indices = extractIndices(norm);
      const tokens = norm
        .split(/\s+/)
        .filter((t) => t && !/^\d+$/.test(t) && !STOP_WORDS.has(t) && !["danh", "dau", "da", "thuoc", "nam", "vung", "can", "on", "chua", "lai"].includes(t));
      return { intent: "kb_status", targetStatus, subject, indices, keywords: tokens, norm, raw };
    }

    // Toggle auto-sync setting
    if (/\b(bat|mo)\s+tu\s+(dong\s+)?cap\s+nhat\b/.test(norm)) {
      return { intent: "toggle_autosync", enabled: true, norm, raw };
    }
    if (/\b(tat|ngung|dung)\s+tu\s+(dong\s+)?cap\s+nhat\b/.test(norm)) {
      return { intent: "toggle_autosync", enabled: false, norm, raw };
    }

    // Update knowledge & classic problems from SGK / VietJack / Hocmai / web
    const hasUpdateVerb =
      /\b(cap nhat|nap|bo sung|dong bo|tu cap nhat)\b/.test(norm) ||
      (/\b(them|tai)\b/.test(norm) && /\b(kien thuc|sgk|bai|kinh dien|vietjack|hocmai)\b/.test(norm));
    const hasKnowledgeOrClassicTarget =
      /\b(kien thuc|sgk|sach giao khoa|gdpt|mon|bai|kinh dien|vietjack|hocmai|loigiaihay|du lieu|hay hoi|hay gap)\b/.test(norm) ||
      Boolean(extractedUrl);

    if (hasUpdateVerb && hasKnowledgeOrClassicTarget) {
      const subject = detectSubject(norm);
      let sourceSite = "";
      if (/\bvietjack\b/.test(norm)) sourceSite = "vietjack.com";
      else if (/\bhocmai\b/.test(norm)) sourceSite = "hocmai.vn";
      else if (/\bloigiaihay\b/.test(norm)) sourceSite = "loigiaihay.com";
      else if (/\bsgk|nxbgd|hanhtrangso\b/.test(norm)) sourceSite = "hanhtrangso.nxbgd.vn";

      const wantsClassic = /\b(kinh dien|bai toan|bai tap|hay hoi|hay gap|hay thi|vietjack|hocmai|loigiaihay|du lieu|cac mon)\b/.test(norm);
      const forceOnline = Boolean(extractedUrl) || /\b(web|online|mang|tra cuu|tim kiem|link)\b/.test(norm);
      const topicRaw = rawWithoutUrl
        .replace(/^(?:hãy\s+)?(?:tự\s+)?(?:cập nhật|nạp|bổ sung|đồng bộ|thêm|tải)\s+(?:lại\s+)?(?:dữ liệu\s+|database\s+)?(?:kiến thức\s*)?/i, "")
        .replace(/^(?:cap nhat|nap|bo sung|dong bo|them|tai)\s+(?:lai\s+)?(?:du lieu\s+|database\s+)?(?:kien thuc\s*)?/i, "")
        .replace(/(?:qua|từ|tu)\s+(?:các\s+nguồn\s+như\s+|trang\s+web\s+|web\s+)?(?:chính thống\s+|chinh thong\s+)?(?:của\s+|cua\s+)?(?:sgk|sách giáo khoa|vietjack|hocmai|loigiaihay)[^,.]*/gi, " ")
        .replace(/\b(?:cùng|cung|và|va)?\s*(?:các|cac)?\s*(?:bài toán|bai toan|bài tập|bai tap|dạng bài|dang bai)?\s*(?:kinh điển|kinh dien|hay được hỏi|hay duoc hoi|hay gặp|hay gap|hay thi)\b/gi, " ")
        .replace(/\b(?:môn|mon)?\s*(?:hóa học|hóa|hoa hoc|hoa|vật lý|lý|vat ly|ly|sinh học|sinh|các môn|cac mon)\s*(?:11)?\b/gi, " ")
        .replace(/\b(?:về|ve|phần|phan|bài|bai|chủ đề|chu de|chương|chuong|sgk|vietjack|hocmai|loigiaihay|online|trên web|tren web|việt nam|viet nam|gdpt 2018)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();

      return {
        intent: "update_sgk",
        subject,
        topic: topicRaw,
        url: extractedUrl,
        sourceSite,
        wantsClassic,
        forceOnline,
        norm,
        raw
      };
    }

    // Clear history
    if (/\b(xoa|don)\b/.test(norm) && /\b(lich su|history|diem so)\b/.test(norm)) {
      return { intent: "clear_history", norm, raw };
    }

    const hasDeleteVerb = /\b(xoa|bo|go|don|huy|delete|remove|del|clear)\b/.test(norm);
    const hasListVerb = /\b(liet ke|xem|danh sach|hien thi|tim|kiem|list|show|co nhung|bao nhieu)\b/.test(norm);

    let intent = "unknown";
    if (hasDeleteVerb) intent = "delete";
    else if (hasListVerb) intent = "list";

    const subject = detectSubject(norm);
    const bucket = detectBucket(norm);

    if (intent === "unknown" && bucket) {
      intent = "list";
    }

    const isAll = /\b(tat ca|het|toan bo|all)\b/.test(norm);
    const isLatest = /\b(vua tao|moi nhat|moi tao|gan nhat|latest|dau tien)\b/.test(norm);
    const isLast = /\b(cuoi cung|cu nhat)\b/.test(norm);
    const isAiOnly = /\b(ai tao|do ai|ai sinh|tu tao|cua ai)\b/.test(norm) || /\bai\b/.test(norm);
    const mentionsCauOnly = !bucket && /\bcau\b/.test(norm);
    const indices = extractIndices(norm);

    const tokens = norm
      .replace(/[,]/g, " ")
      .split(/\s+/)
      .filter((tok) => tok && !/^\d+$/.test(tok) && !STOP_WORDS.has(tok) && tok.length >= 2);

    return {
      intent,
      bucket,
      mentionsCauOnly,
      subject,
      isAll,
      isLatest,
      isLast,
      isAiOnly,
      indices,
      keywords: tokens,
      norm,
      raw
    };
  }

  function filterBySubjectAndAi(entries, cmd) {
    return entries.filter((e) => {
      if (cmd.subject && e.subject !== cmd.subject) return false;
      if (cmd.isAiOnly && !e.isAi) return false;
      return true;
    });
  }

  function matchKeywords(entries, keywords) {
    if (!keywords.length) return entries;
    return entries.filter((e) => keywords.every((kw) => e.searchBlob.includes(kw)));
  }

  function updateUndoButtonUI() {
    const btn = document.getElementById("chatbotUndoBtn");
    if (!btn) return;
    btn.classList.toggle("hidden", undoStack.length === 0);
  }

  function appendMessage({ role, text, listItems = null, actions = null, sources = null }) {
    const box = document.getElementById("chatbotMessages");
    if (!box) return null;

    const div = document.createElement("div");
    div.className = `msg ${role === "user" ? "msg-user" : "msg-ai"}`;

    if (text) {
      const p = document.createElement("div");
      p.className = "chatbot-msg-text";
      p.textContent = text;
      div.appendChild(p);
    }

    if (Array.isArray(sources) && sources.length) {
      const srcWrap = document.createElement("div");
      srcWrap.className = "chatbot-sources";
      srcWrap.innerHTML =
        `<div class="hint-small" style="margin-top:6px; font-weight:600;">🌐 Nguồn SGK / Tham khảo:</div>` +
        sources
          .filter((s) => s && s.url && /^https?:\/\//i.test(s.url))
          .map(
            (s) =>
              `<div class="hint-small"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">↗ ${esc(s.title || s.url)}</a></div>`
          )
          .join("");
      div.appendChild(srcWrap);
    }

    if (Array.isArray(listItems) && listItems.length) {
      const listEl = document.createElement("div");
      listEl.className = "chatbot-list";
      listItems.slice(0, 12).forEach((item, idx) => {
        const row = document.createElement("div");
        row.className = "chatbot-list-item";

        const info = document.createElement("div");
        info.className = "chatbot-list-info";
        info.innerHTML = `
          <div class="chatbot-list-title">${idx + 1}. ${esc(item.title)}</div>
          <div class="chatbot-list-meta">${esc(item.meta)}</div>
        `;

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "btn btn-ghost btn-xs";
        delBtn.title = "Xóa ngay mục này";
        delBtn.textContent = "🗑️";
        delBtn.onclick = () => {
          pendingConfirm = null;
          executeDelete([item], `✅ Đã xóa "${item.title}"`);
        };

        row.appendChild(info);
        row.appendChild(delBtn);
        listEl.appendChild(row);
      });

      if (listItems.length > 12) {
        const more = document.createElement("div");
        more.className = "hint-small";
        more.textContent = `... và ${listItems.length - 12} mục khác.`;
        listEl.appendChild(more);
      }
      div.appendChild(listEl);
    }

    if (Array.isArray(actions) && actions.length) {
      const actRow = document.createElement("div");
      actRow.className = "chatbot-actions";
      actions.forEach((act) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = act.className || "btn btn-secondary btn-xs";
        btn.textContent = act.label;
        btn.onclick = () => act.onClick(btn, actRow);
        actRow.appendChild(btn);
      });
      div.appendChild(actRow);
    }

    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  function pushUndo(record) {
    if (!record) return;
    undoStack.push(record);
    updateUndoButtonUI();
  }

  function executeDelete(items, customPrefix) {
    if (!items || !items.length) return;
    const removed = window.STEM_APP.chatDeleteItems(
      items.map((it) => ({ bucket: it.bucket, id: it.id }))
    );
    if (!removed.length) {
      appendMessage({ role: "ai", text: "Không tìm thấy mục nào để xóa (có thể đã bị xóa trước đó)." });
      return;
    }

    pushUndo(removed);

    const removedIds = new Set(removed.map((r) => r.item.id));
    lastListedItems = lastListedItems.map((it) => (removedIds.has(it.id) ? { ...it, _deleted: true } : it));

    const summary =
      removed.length === 1
        ? customPrefix || `✅ Đã xóa: "${getItemTitle(removed[0].bucket, removed[0].item)}" (${BUCKET_LABELS[removed[0].bucket]}).`
        : `✅ Đã xóa ${removed.length} mục thành công!`;

    appendMessage({
      role: "ai",
      text: summary,
      actions: [
        {
          label: "↩️ Hoàn tác",
          className: "btn btn-secondary btn-xs",
          onClick: () => runUndo()
        }
      ]
    });
  }

  function runUndo() {
    if (!undoStack.length) {
      appendMessage({ role: "ai", text: "Hiện không có thao tác nào để hoàn tác." });
      return;
    }
    const record = undoStack.pop();
    updateUndoButtonUI();
    const res = window.STEM_APP.chatUndoAction(record);
    if (!res || !res.ok) {
      appendMessage({ role: "ai", text: res?.message || "Không thể hoàn tác thao tác này." });
      return;
    }

    if (res.type === "delete") {
      const restoredIds = new Set(record.map((r) => r.item.id));
      lastListedItems = lastListedItems.map((it) => (restoredIds.has(it.id) ? { ...it, _deleted: false } : it));
      const label =
        res.count === 1
          ? `↩️ Đã khôi phục "${getItemTitle(record[0].bucket, record[0].item)}".`
          : `↩️ Đã khôi phục lại ${res.count} mục vừa xóa.`;
      appendMessage({ role: "ai", text: label });
    } else if (res.type === "upsert_knowledge") {
      appendMessage({ role: "ai", text: "↩️ Đã hoàn tác bản cập nhật kiến thức vừa rồi." });
    } else if (res.type === "upsert_questions") {
      appendMessage({ role: "ai", text: "↩️ Đã gỡ các bài toán kinh điển vừa cập nhật." });
    } else if (res.type === "upsert_bundle") {
      appendMessage({ role: "ai", text: "↩️ Đã hoàn tác cả kiến thức và bài toán kinh điển vừa cập nhật." });
    } else if (res.type === "kb_status") {
      appendMessage({ role: "ai", text: `↩️ Đã khôi phục trạng thái ban đầu cho "${res.title}".` });
    } else if (res.type === "rename") {
      appendMessage({ role: "ai", text: `↩️ Đã khôi phục lại tên cũ "${res.title}".` });
    } else if (res.type === "add_note") {
      appendMessage({ role: "ai", text: `↩️ Đã gỡ ghi chú "${res.title}" vừa thêm.` });
    } else if (res.type === "clear_history") {
      appendMessage({ role: "ai", text: `↩️ Đã khôi phục ${res.count} lượt lịch sử điểm số.` });
    }
  }

  function handleStats(inv) {
    appendMessage({
      role: "ai",
      text:
        "📊 Thống kê Database hiện tại:\n" +
        `• Kiến thức cơ bản: ${inv.knowledge.length} bài\n` +
        `• Đề tổng hợp & Bài mẫu: ${inv.exams.length} đề\n` +
        `• Câu Trắc nghiệm: ${inv.mcq.length} câu\n` +
        `• Câu Đúng / Sai: ${inv.tf.length} bài\n` +
        `• Câu Trả lời ngắn: ${inv.short.length} câu\n` +
        `• Kho tài liệu: ${inv.documents.length} tệp\n` +
        `• Sổ tay ghi chú: ${inv.notes.length} mục\n` +
        `• Lịch sử điểm số: ${inv.historyCount} lượt`
    });
  }

  function handleList(cmd, inv) {
    pendingConfirm = null;
    const targetBucket = cmd.bucket || (cmd.mentionsCauOnly ? inv.currentPracticeTab : "exams");

    let items = collectBucketEntries(targetBucket, inv);
    items = filterBySubjectAndAi(items, cmd);
    if (cmd.isLatest) {
      const latest = items.filter((e) => e.isLatest);
      if (latest.length) items = latest;
    }
    if (cmd.keywords.length) {
      items = matchKeywords(items, cmd.keywords);
    }

    if (!items.length && !cmd.bucket && cmd.keywords.length) {
      const allQ = [
        ...collectBucketEntries("exams", inv),
        ...collectBucketEntries("mcq", inv),
        ...collectBucketEntries("tf", inv),
        ...collectBucketEntries("short", inv),
        ...collectBucketEntries("knowledge", inv)
      ];
      items = matchKeywords(filterBySubjectAndAi(allQ, cmd), cmd.keywords);
    }

    lastListedItems = items;

    if (!items.length) {
      appendMessage({
        role: "ai",
        text: `Không tìm thấy mục nào phù hợp trong "${BUCKET_LABELS[targetBucket]}".\nBạn có thể nhắn: "liệt kê đề", "xem kiến thức", "xem trắc nghiệm", "xem ghi chú" hoặc "thống kê database".`
      });
      return;
    }

    const extraCounts =
      targetBucket === "exams" && !cmd.keywords.length
        ? `\n(Ngoài ra còn: ${inv.knowledge.length} bài Kiến thức, ${inv.mcq.length} TN, ${inv.tf.length} Đ/S, ${inv.short.length} TLN)`
        : "";

    appendMessage({
      role: "ai",
      text: `Tìm thấy ${items.length} mục (${BUCKET_LABELS[targetBucket]}). Nhắn "xóa 1" hoặc "đổi tên 1 thành ..." hoặc bấm 🗑️ bên cạnh:${extraCounts}`,
      listItems: items
    });
  }

  function resolveCandidates(cmd, inv, defaultBucket) {
    if (cmd.indices.length && lastListedItems.length) {
      const sameBucket = !cmd.bucket || lastListedItems.every((it) => it.bucket === cmd.bucket);
      const sameSubject = !cmd.subject || lastListedItems.some((it) => it.subject === cmd.subject);
      if (sameBucket && sameSubject && (!cmd.keywords || !cmd.keywords.length)) {
        const picked = [];
        const badIdx = [];
        cmd.indices.forEach((n) => {
          const idx = n - 1;
          if (idx >= 0 && idx < lastListedItems.length) {
            if (!lastListedItems[idx]._deleted) picked.push(lastListedItems[idx]);
          } else {
            badIdx.push(n);
          }
        });
        return { candidates: picked, badIndices: badIdx, source: "list" };
      }
    }

    if (cmd.isLatest && !cmd.bucket) {
      const allQ = [
        ...collectBucketEntries("exams", inv),
        ...collectBucketEntries("mcq", inv),
        ...collectBucketEntries("tf", inv),
        ...collectBucketEntries("short", inv)
      ];
      const latestEntries = filterBySubjectAndAi(allQ.filter((e) => e.isLatest), cmd);
      if (latestEntries.length) {
        return { candidates: latestEntries, badIndices: [], source: "latest" };
      }
    }

    const targetBucket = cmd.bucket || (cmd.mentionsCauOnly ? inv.currentPracticeTab : defaultBucket || "exams");
    let pool = filterBySubjectAndAi(collectBucketEntries(targetBucket, inv), cmd);

    if (cmd.isLatest) {
      const latest = pool.filter((e) => e.isLatest);
      pool = latest.length ? latest : pool.slice(0, 1);
    } else if (cmd.isLast && pool.length) {
      pool = [pool[pool.length - 1]];
    }

    if (cmd.indices.length) {
      const picked = [];
      const badIdx = [];
      cmd.indices.forEach((n) => {
        const idx = n - 1;
        if (idx >= 0 && idx < pool.length) picked.push(pool[idx]);
        else badIdx.push(n);
      });
      return { candidates: picked, badIndices: badIdx, source: "bucket" };
    }

    if (cmd.keywords && cmd.keywords.length) {
      let matched = matchKeywords(pool, cmd.keywords);
      if (!matched.length && !cmd.bucket && !defaultBucket) {
        const allQ = [
          ...collectBucketEntries("exams", inv),
          ...collectBucketEntries("mcq", inv),
          ...collectBucketEntries("tf", inv),
          ...collectBucketEntries("short", inv)
        ];
        matched = matchKeywords(filterBySubjectAndAi(allQ, cmd), cmd.keywords);
      }
      return { candidates: matched, badIndices: [], source: "keywords" };
    }

    if (cmd.isAll || cmd.isLatest || cmd.isLast || cmd.isAiOnly || cmd.subject) {
      return { candidates: pool, badIndices: [], source: "filter" };
    }

    return { candidates: [], badIndices: [], source: "none" };
  }

  async function tryGeminiResolve(rawText, inv) {
    if (!window.STEM_AI || !window.STEM_AI.getConfig().apiKey) return null;

    const catalog = [
      ...collectBucketEntries("exams", inv),
      ...collectBucketEntries("knowledge", inv),
      ...collectBucketEntries("mcq", inv).slice(0, 12),
      ...collectBucketEntries("tf", inv).slice(0, 8),
      ...collectBucketEntries("short", inv).slice(0, 8)
    ].slice(0, 50);

    if (!catalog.length) return null;

    const catalogText = catalog
      .map((c, idx) => `${idx + 1}. [${c.bucket}:${c.id}] (${c.meta}) ${c.title}`)
      .join("\n");

    const prompt = `Bạn là trợ lý quản lý database đề thi & kiến thức trong trình duyệt.
Người dùng vừa nhắn: "${rawText}"

Danh sách mục hiện có:
${catalogText}

Hãy xác định ý định và trả về JSON ĐÚNG CẤU TRÚC:
{
  "action": "delete" | "list" | "reply",
  "ids": ["id1"],
  "message": "Câu trả lời ngắn gọn bằng tiếng Việt"
}`;

    try {
      const res = await window.STEM_AI.callGemini({ prompt, expectJson: true });
      const idSet = new Set(Array.isArray(res?.ids) ? res.ids : []);
      const matched = catalog.filter((c) => idSet.has(c.id));
      return { action: res?.action || "reply", matched, message: res?.message || "" };
    } catch (_) {
      return null;
    }
  }

  async function handleDelete(cmd, inv) {
    const { candidates, badIndices, source } = resolveCandidates(cmd, inv, "exams");

    if (badIndices.length && !candidates.length) {
      appendMessage({
        role: "ai",
        text: `Không có mục số ${badIndices.join(", ")}. Hãy nhắn "liệt kê đề" hoặc "xem kiến thức" để xem đúng số thứ tự.`
      });
      return;
    }

    if (!candidates.length && source !== "none" && !cmd.indices.length) {
      const aiRes = await tryGeminiResolve(cmd.raw, inv);
      if (aiRes && aiRes.action === "delete" && aiRes.matched.length) {
        return handleResolvedDelete(aiRes.matched);
      }
      if (aiRes && aiRes.message) {
        appendMessage({ role: "ai", text: aiRes.message });
        return;
      }
    }

    if (!candidates.length) {
      appendMessage({
        role: "ai",
        text:
          source === "none"
            ? 'Bạn muốn xóa mục nào? Ví dụ:\n• "liệt kê đề" rồi nhắn "xóa 1"\n• "xóa đề vừa tạo"\n• "xóa kiến thức 1"\n• "xóa hết đề AI tạo"'
            : 'Không tìm thấy mục nào khớp yêu cầu. Hãy nhắn "liệt kê đề" hoặc "xem kiến thức" để kiểm tra.'
      });
      return;
    }

    handleResolvedDelete(candidates);
  }

  function handleResolvedDelete(candidates) {
    if (candidates.length === 1) {
      pendingConfirm = null;
      executeDelete(candidates);
      return;
    }

    lastListedItems = candidates;
    pendingConfirm = { type: "delete", items: candidates };

    appendMessage({
      role: "ai",
      text: `Tìm thấy ${candidates.length} mục khớp yêu cầu. Bạn có chắc muốn xóa tất cả không?\nNhắn "xác nhận" để xóa hết, "hủy" để dừng, hoặc nhắn số (vd: "xóa 1, 2") để xóa riêng từng mục:`,
      listItems: candidates,
      actions: [
        {
          label: `🗑️ Xác nhận xóa ${candidates.length} mục`,
          className: "btn-danger-sm",
          onClick: () => {
            if (!pendingConfirm || pendingConfirm.type !== "delete") return;
            const items = pendingConfirm.items;
            pendingConfirm = null;
            executeDelete(items);
          }
        },
        {
          label: "Hủy",
          className: "btn btn-ghost btn-xs",
          onClick: () => {
            pendingConfirm = null;
            appendMessage({ role: "ai", text: "❎ Đã hủy thao tác xóa." });
          }
        }
      ]
    });
  }

  function filterClassicPack(subject, topicNorm) {
    const pack = window.STEM_DATA?.CLASSIC_PROBLEMS_PACK || {};
    const out = { mcq: [], tf: [], short: [], exams: [] };
    const words = topicNorm ? topicNorm.split(" ").filter((w) => w.length >= 2) : [];

    ["mcq", "tf", "short", "exams"].forEach((bucket) => {
      const list = Array.isArray(pack[bucket]) ? pack[bucket] : [];
      out[bucket] = list.filter((item) => {
        if (subject && item.subject !== subject) return false;
        if (words.length) {
          const hay = normalizeVi(`${item.topic || ""} ${item.stem || ""} ${item.title || ""} ${item.explanation || ""}`);
          return words.some((w) => hay.includes(w));
        }
        return true;
      });
    });
    return out;
  }

  function runCuratedBundleSync({ subject = null, topicNorm = "", includeClassic = true }) {
    const curriculumPack = window.STEM_DATA?.SGK_CURRICULUM_UPDATES || [];
    const words = topicNorm ? topicNorm.split(" ").filter((w) => w.length >= 2) : [];

    const matchingKb = curriculumPack.filter((item) => {
      if (subject && item.subject !== subject) return false;
      if (words.length) {
        const hay = normalizeVi(`${item.title} ${item.chapter} ${item.summary}`);
        return words.some((w) => hay.includes(w));
      }
      return true;
    });

    const kbRes = matchingKb.length
      ? window.STEM_APP.chatUpsertKnowledge(matchingKb)
      : { added: [], updated: [], undoRecord: null };

    const qPack = includeClassic ? filterClassicPack(subject, topicNorm) : { mcq: [], tf: [], short: [], exams: [] };
    const qRes = includeClassic
      ? window.STEM_APP.chatUpsertQuestions(qPack)
      : { addedCount: 0, addedByBucket: { mcq: [], tf: [], short: [], exams: [] }, undoRecord: null };

    const undoRecord =
      kbRes.undoRecord && qRes.undoRecord
        ? { type: "upsert_bundle", kbUndo: kbRes.undoRecord, qUndo: qRes.undoRecord }
        : kbRes.undoRecord || qRes.undoRecord || null;

    return { kbRes, qRes, undoRecord, matchingKbCount: matchingKb.length };
  }

  function runStartupAutoSync() {
    if (localStorage.getItem(AUTO_SYNC_FLAG_KEY) === "off") return;
    const targetVer = window.STEM_DATA?.AUTO_SYNC_VERSION || "";
    if (!targetVer || localStorage.getItem(AUTO_SYNC_VER_KEY) === targetVer) return;
    if (!window.STEM_APP || typeof window.STEM_APP.chatUpsertKnowledge !== "function") return;

    const { kbRes, qRes, undoRecord } = runCuratedBundleSync({ subject: null, topicNorm: "", includeClassic: true });
    localStorage.setItem(AUTO_SYNC_VER_KEY, targetVer);

    if (kbRes.added.length || qRes.addedCount) {
      if (undoRecord) pushUndo(undoRecord);
      autoSyncSummary = {
        kbAdded: kbRes.added.length,
        kbUpdated: kbRes.updated.length,
        qAdded: qRes.addedCount
      };
    }
  }

  async function handleUpdateSgk(cmd, inv) {
    const portals = window.STEM_DATA?.OFFICIAL_SGK_PORTALS || [];
    const hasApiKey = Boolean(window.STEM_AI && window.STEM_AI.getConfig().apiKey);
    const topicClean = String(cmd.topic || "").trim();
    const topicNorm = normalizeVi(topicClean);
    const wantsClassic = cmd.wantsClassic !== false; // Update both knowledge + classic problems by default

    // Use live Gemini Search Grounding when:
    // - user gives a URL or explicitly asks online/web, OR
    // - user asks a specific topic (with VietJack/Hocmai or not in curated pack), OR
    // - curated pack is already fully synced and API Key is available for fresh VietJack/Hocmai items
    const previewCurated = runCuratedBundleSyncPreview(cmd.subject, topicNorm);
    const invAllCuratedSynced =
      previewCurated.hasMatch &&
      !topicClean &&
      (window.STEM_DATA?.SGK_CURRICULUM_UPDATES || []).every(
        (k) => (cmd.subject && k.subject !== cmd.subject) || inv.knowledge.some((ex) => ex.id === k.id)
      ) &&
      ["mcq", "short"].every((b) =>
        (window.STEM_DATA?.CLASSIC_PROBLEMS_PACK?.[b] || []).every(
          (q) => (cmd.subject && q.subject !== cmd.subject) || (inv[b] || []).some((ex) => ex.id === q.id)
        )
      );

    const shouldTryOnline =
      hasApiKey &&
      (Boolean(cmd.url) ||
        cmd.forceOnline ||
        (Boolean(topicClean) && (Boolean(cmd.sourceSite) || !previewCurated.hasMatch)) ||
        (Boolean(cmd.sourceSite) && invAllCuratedSynced));

    if (shouldTryOnline) {
      const sourceLabel = cmd.sourceSite || "SGK Việt Nam / VietJack / Hocmai";
      appendMessage({
        role: "ai",
        text: `⏳ Đang tra cứu kiến thức & bài toán kinh điển từ ${sourceLabel}${cmd.subject ? " (" + SUBJECT_LABELS[cmd.subject] + ")" : ""}${topicClean ? ` về "${topicClean}"` : ""}...`
      });
      try {
        if (wantsClassic || cmd.sourceSite === "vietjack.com" || cmd.sourceSite === "hocmai.vn") {
          const res = await window.STEM_AI.fetchClassicKnowledgeAndProblems({
            subject: cmd.subject || "chem",
            topic: topicClean,
            url: cmd.url,
            sourceSite: cmd.sourceSite
          });
          const kbRes = window.STEM_APP.chatUpsertKnowledge([res.knowledge]);
          const qRes = window.STEM_APP.chatUpsertQuestions({ mcq: res.mcq, short: res.short });
          const bundleUndo =
            kbRes.undoRecord && qRes.undoRecord
              ? { type: "upsert_bundle", kbUndo: kbRes.undoRecord, qUndo: qRes.undoRecord }
              : kbRes.undoRecord || qRes.undoRecord;
          if (bundleUndo) pushUndo(bundleUndo);

          const saved = kbRes.updated[0] || kbRes.added[0] || res.knowledge;
          const qSummary = qRes.addedCount
            ? `\n• Đã thêm ${qRes.addedCount} bài toán kinh điển (${qRes.addedByBucket.mcq.length} Trắc nghiệm, ${qRes.addedByBucket.short.length} Trả lời ngắn)`
            : "";

          appendMessage({
            role: "ai",
            text:
              `✅ Đã cập nhật vào database từ ${sourceLabel}:\n` +
              `• Kiến thức: ${saved.title} (${SUBJECT_LABELS[saved.subject] || saved.subject})` +
              qSummary +
              `\n• Tóm tắt: ${saved.summary}`,
            sources: res.sources.length ? res.sources : portals,
            actions: [
              {
                label: "📖 Xem kiến thức",
                className: "btn btn-primary btn-xs",
                onClick: () => window.STEM_APP.openKnowledgeById(saved.id)
              },
              {
                label: "✍️ Làm bài kinh điển",
                className: "btn btn-secondary btn-xs",
                onClick: () => window.STEM_APP.jumpToPracticeTab(qRes.addedByBucket.short.length ? "short" : "mcq", saved.subject)
              },
              {
                label: "↩️ Hoàn tác",
                className: "btn btn-secondary btn-xs",
                onClick: () => runUndo()
              }
            ]
          });
          return;
        }

        const { item, sources } = await window.STEM_AI.fetchTextbookKnowledge({
          subject: cmd.subject || "chem",
          topic: topicClean,
          url: cmd.url
        });
        const { added, updated, undoRecord } = window.STEM_APP.chatUpsertKnowledge([item]);
        if (undoRecord) pushUndo(undoRecord);
        const verb = updated.length ? "Đã cập nhật" : "Đã thêm mới";
        const saved = updated[0] || added[0] || item;

        appendMessage({
          role: "ai",
          text:
            `✅ ${verb} bài kiến thức vào database:\n` +
            `• ${saved.title} (${SUBJECT_LABELS[saved.subject] || saved.subject})\n` +
            `• Tóm tắt: ${saved.summary}`,
          sources: sources.length ? sources : portals,
          actions: [
            {
              label: "📖 Mở xem bài học",
              className: "btn btn-primary btn-xs",
              onClick: () => window.STEM_APP.openKnowledgeById(saved.id)
            },
            {
              label: "↩️ Hoàn tác",
              className: "btn btn-secondary btn-xs",
              onClick: () => runUndo()
            }
          ]
        });
        return;
      } catch (err) {
        if (!previewCurated.hasMatch) {
          appendMessage({
            role: "ai",
            text:
              `❌ Chưa cập nhật được từ web (${err.message}).\n` +
              "Lưu ý: Trình duyệt không đọc trực tiếp được HTML trang ngoài bị chặn CORS nếu thiếu API tra cứu web. Bạn có thể copy nội dung bài từ VietJack/Hocmai hoặc tải PDF vào mục 'Tạo từ ảnh & AI'.",
            sources: portals
          });
          return;
        }
      }
    }

    if (cmd.url && !hasApiKey) {
      appendMessage({
        role: "ai",
        text:
          "Trình duyệt không thể đọc trực tiếp nội dung HTML từ website ngoài do bảo mật CORS nếu chưa có Gemini API Key.\n" +
          "Bạn hãy nhập API Key trong 'Cài đặt & Sao lưu' để mình tra cứu tự động qua Google Search Grounding, hoặc mở các nguồn bên dưới:",
        sources: [{ title: cmd.url, url: cmd.url }, ...portals]
      });
      return;
    }

    if (!previewCurated.hasMatch) {
      appendMessage({
        role: "ai",
        text:
          `Chưa tìm thấy chủ đề "${topicClean}" trong gói dữ liệu cài sẵn.` +
          (hasApiKey
            ? ""
            : " Hãy thêm Gemini API Key trong 'Cài đặt & Sao lưu' để mình tìm trực tiếp kiến thức & bài toán kinh điển từ VietJack/Hocmai cho chủ đề này."),
        sources: portals
      });
      return;
    }

    const { kbRes, qRes, undoRecord } = runCuratedBundleSync({
      subject: cmd.subject,
      topicNorm,
      includeClassic: wantsClassic
    });
    if (undoRecord) pushUndo(undoRecord);

    const previewKb = [...kbRes.added, ...kbRes.updated]
      .slice(0, 4)
      .map((k, idx) => `${idx + 1}. [${SUBJECT_LABELS[k.subject] || k.subject}] ${k.title}`)
      .join("\n");
    const previewQ = [...qRes.addedByBucket.mcq, ...qRes.addedByBucket.short]
      .slice(0, 4)
      .map((q) => `• [${SUBJECT_LABELS[q.subject] || q.subject}] ${q.topic || getItemTitle("mcq", q)}`)
      .join("\n");

    const actions = [
      {
        label: "📘 Xem Kiến thức",
        className: "btn btn-primary btn-xs",
        onClick: () => window.STEM_APP.navigate("knowledge")
      },
      {
        label: "✍️ Luyện bài kinh điển",
        className: "btn btn-secondary btn-xs",
        onClick: () => window.STEM_APP.jumpToPracticeTab("short", cmd.subject || "all")
      }
    ];
    if (hasApiKey) {
      actions.push({
        label: "🌐 Cập nhật thêm từ VietJack/Hocmai",
        className: "btn btn-secondary btn-xs",
        onClick: () =>
          processMessage(
            `cập nhật online từ vietjack, hocmai ${cmd.subject ? SUBJECT_LABELS[cmd.subject] : "hóa 11"} ${topicClean || "bài toán kinh điển hay thi"}`
          )
      });
    }
    if (undoRecord) {
      actions.push({
        label: "↩️ Hoàn tác",
        className: "btn btn-secondary btn-xs",
        onClick: () => runUndo()
      });
    }

    appendMessage({
      role: "ai",
      text:
        `✅ Đã đồng bộ dữ liệu SGK & Bài toán kinh điển:\n` +
        `• Kiến thức: +${kbRes.added.length} bài mới, cập nhật ${kbRes.updated.length} bài\n` +
        `• Bài toán kinh điển: +${qRes.addedCount} bài mới (${qRes.addedByBucket.mcq.length} TN, ${qRes.addedByBucket.short.length} TLN)\n` +
        (previewKb ? `\n📘 Kiến thức:\n${previewKb}` : "") +
        (previewQ ? `\n🔥 Bài toán kinh điển mới:\n${previewQ}` : ""),
      sources: portals,
      actions
    });
  }

  function runCuratedBundleSyncPreview(subject, topicNorm) {
    const curriculumPack = window.STEM_DATA?.SGK_CURRICULUM_UPDATES || [];
    const words = topicNorm ? topicNorm.split(" ").filter((w) => w.length >= 2) : [];
    const hasKb = curriculumPack.some((item) => {
      if (subject && item.subject !== subject) return false;
      if (!words.length) return true;
      const hay = normalizeVi(`${item.title} ${item.chapter} ${item.summary}`);
      return words.some((w) => hay.includes(w));
    });
    const qPack = filterClassicPack(subject, topicNorm);
    const hasQ = qPack.mcq.length + qPack.tf.length + qPack.short.length + qPack.exams.length > 0;
    return { hasMatch: hasKb || hasQ };
  }

  function handleKbStatus(cmd, inv) {
    const fakeCmd = {
      bucket: "knowledge",
      subject: cmd.subject,
      indices: cmd.indices,
      keywords: cmd.keywords,
      isAll: false,
      isLatest: false,
      isLast: false,
      isAiOnly: false
    };
    const { candidates } = resolveCandidates(fakeCmd, inv, "knowledge");
    if (!candidates.length) {
      appendMessage({
        role: "ai",
        text: 'Không tìm thấy bài kiến thức cần cập nhật. Hãy nhắn "xem kiến thức" trước rồi nhắn "đánh dấu đã thuộc bài 1".'
      });
      return;
    }
    if (candidates.length > 1) {
      lastListedItems = candidates;
      appendMessage({
        role: "ai",
        text: `Tìm thấy ${candidates.length} bài kiến thức khớp. Bạn muốn cập nhật bài nào? Hãy nhắn cụ thể số thứ tự:`,
        listItems: candidates
      });
      return;
    }
    const target = candidates[0];
    const undoRecord = window.STEM_APP.chatSetKnowledgeStatus(target.id, cmd.targetStatus);
    if (undoRecord) pushUndo(undoRecord);
    const label = cmd.targetStatus === "mastered" ? "✅ Đã nắm vững" : "● Cần ôn lại";
    appendMessage({
      role: "ai",
      text: `Đã cập nhật trạng thái bài "${target.title}" thành: ${label}.`,
      actions: [
        {
          label: "↩️ Hoàn tác",
          className: "btn btn-secondary btn-xs",
          onClick: () => runUndo()
        }
      ]
    });
  }

  function handleRename(cmd, inv) {
    const tokens = cmd.targetPart
      .split(/\s+/)
      .filter((t) => t && !/^\d+$/.test(t) && !STOP_WORDS.has(t) && t.length >= 2);
    const fakeCmd = {
      bucket: cmd.bucket,
      subject: cmd.subject,
      indices: cmd.indices,
      keywords: tokens,
      isAll: false,
      isLatest: /\b(vua tao|moi nhat)\b/.test(cmd.targetPart),
      isLast: false,
      isAiOnly: false
    };
    const { candidates } = resolveCandidates(fakeCmd, inv, cmd.bucket || "exams");
    if (!candidates.length) {
      appendMessage({
        role: "ai",
        text: 'Không tìm thấy mục cần đổi tên. Ví dụ: "liệt kê đề" rồi nhắn "đổi tên đề 1 thành Đề ôn tập Chương 2".'
      });
      return;
    }
    if (candidates.length > 1) {
      lastListedItems = candidates;
      appendMessage({
        role: "ai",
        text: "Có nhiều mục khớp, bạn hãy nhắn theo số thứ tự (vd: \"đổi tên 1 thành ...\"): ",
        listItems: candidates
      });
      return;
    }
    const target = candidates[0];
    const undoRecord = window.STEM_APP.chatRenameItem(target.bucket, target.id, cmd.newTitle);
    if (!undoRecord) {
      appendMessage({
        role: "ai",
        text: `Mục thuộc loại "${BUCKET_LABELS[target.bucket]}" không có trường tiêu đề để đổi tên.`
      });
      return;
    }
    pushUndo(undoRecord);
    appendMessage({
      role: "ai",
      text: `✅ Đã đổi tên thành: "${cmd.newTitle}"`,
      actions: [
        {
          label: "↩️ Hoàn tác",
          className: "btn btn-secondary btn-xs",
          onClick: () => runUndo()
        }
      ]
    });
  }

  function handleAddNote(cmd) {
    const body = cmd.noteBody;
    const sepIdx = body.search(/\s+[-–:]\s+|\s*:\s+/);
    let term = "Ghi chú nhanh";
    let content = body;
    if (sepIdx > 0) {
      const match = body.match(/^(.+?)(?:\s+[-–:]\s+|\s*:\s+)(.+)$/);
      if (match) {
        term = match[1].trim();
        content = match[2].trim();
      }
    }
    const { note, undoRecord } = window.STEM_APP.chatAddNote(term, content);
    pushUndo(undoRecord);
    appendMessage({
      role: "ai",
      text: `✅ Đã lưu vào Sổ tay:\n• ${note.term}: ${note.content}`,
      actions: [
        {
          label: "🔖 Mở Sổ tay",
          className: "btn btn-primary btn-xs",
          onClick: () => window.STEM_APP.navigate("notebook")
        },
        {
          label: "↩️ Hoàn tác",
          className: "btn btn-secondary btn-xs",
          onClick: () => runUndo()
        }
      ]
    });
  }

  function showHelp() {
    const autoOn = localStorage.getItem(AUTO_SYNC_FLAG_KEY) !== "off";
    appendMessage({
      role: "ai",
      text:
        "Mình là Chatbot Quản lý & Tự cập nhật Database. Các lệnh bạn có thể nhắn:\n" +
        '• Cập nhật kiến thức & bài toán kinh điển: "cập nhật kiến thức và bài toán kinh điển từ vietjack, hocmai", "cập nhật vietjack hóa 11 bài bảo toàn electron", "cập nhật kiến thức sgk các môn", hoặc dán link\n' +
        `• Tự động cập nhật khi mở app: đang ${autoOn ? "BẬT" : "TẮT"} (nhắn "bật tự cập nhật" hoặc "tắt tự cập nhật")\n` +
        '• Xóa đề / câu hỏi: "liệt kê đề", "xóa đề 1", "xóa đề vừa tạo", "xóa hết đề AI tạo"\n' +
        '• Sửa database: "đánh dấu đã thuộc bài 1", "đổi tên đề 1 thành ...", "thêm ghi chú: Tên - Nội dung"\n' +
        '• Kiểm tra & khôi phục: "thống kê database", "hoàn tác"'
    });
  }

  async function processMessage(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return;

    appendMessage({ role: "user", text });
    const cmd = parseCommand(text);
    const inv = window.STEM_APP.chatGetInventory();

    if (cmd.intent === "confirm") {
      if (!pendingConfirm) {
        appendMessage({ role: "ai", text: "Hiện không có thao tác nào đang chờ xác nhận." });
        return;
      }
      const pending = pendingConfirm;
      pendingConfirm = null;
      if (pending.type === "clear_history") {
        const undoRecord = window.STEM_APP.chatClearHistory();
        pushUndo(undoRecord);
        appendMessage({
          role: "ai",
          text: "✅ Đã xóa toàn bộ lịch sử điểm số.",
          actions: [{ label: "↩️ Hoàn tác", className: "btn btn-secondary btn-xs", onClick: () => runUndo() }]
        });
        return;
      }
      executeDelete(pending.items);
      return;
    }

    if (cmd.intent === "cancel") {
      if (pendingConfirm) {
        pendingConfirm = null;
        appendMessage({ role: "ai", text: "❎ Đã hủy thao tác." });
      } else {
        appendMessage({ role: "ai", text: "Không có thao tác nào cần hủy." });
      }
      return;
    }

    pendingConfirm = null;

    if (cmd.intent === "undo") return runUndo();
    if (cmd.intent === "help") return showHelp();
    if (cmd.intent === "stats") return handleStats(inv);
    if (cmd.intent === "toggle_autosync") {
      localStorage.setItem(AUTO_SYNC_FLAG_KEY, cmd.enabled ? "on" : "off");
      appendMessage({
        role: "ai",
        text: cmd.enabled
          ? "✅ Đã BẬT tự động đồng bộ kiến thức SGK & bài toán kinh điển khi mở ứng dụng."
          : "⏸️ Đã TẮT tự động đồng bộ. Bạn vẫn có thể cập nhật thủ công bất kỳ lúc nào bằng lệnh chat."
      });
      return;
    }
    if (cmd.intent === "list") return handleList(cmd, inv);
    if (cmd.intent === "delete") return await handleDelete(cmd, inv);
    if (cmd.intent === "update_sgk") return await handleUpdateSgk(cmd, inv);
    if (cmd.intent === "kb_status") return handleKbStatus(cmd, inv);
    if (cmd.intent === "rename") return handleRename(cmd, inv);
    if (cmd.intent === "add_note") return handleAddNote(cmd);
    if (cmd.intent === "clear_history") {
      if (!inv.historyCount) {
        appendMessage({ role: "ai", text: "Lịch sử điểm số hiện đang trống." });
        return;
      }
      pendingConfirm = { type: "clear_history" };
      appendMessage({
        role: "ai",
        text: `Bạn có chắc muốn xóa toàn bộ ${inv.historyCount} lượt lịch sử điểm số không? Nhắn "xác nhận" hoặc bấm nút bên dưới:`,
        actions: [
          {
            label: "🗑️ Xác nhận xóa lịch sử",
            className: "btn-danger-sm",
            onClick: () => {
              if (!pendingConfirm || pendingConfirm.type !== "clear_history") return;
              pendingConfirm = null;
              const undoRecord = window.STEM_APP.chatClearHistory();
              pushUndo(undoRecord);
              appendMessage({
                role: "ai",
                text: "✅ Đã xóa lịch sử điểm số.",
                actions: [{ label: "↩️ Hoàn tác", className: "btn btn-secondary btn-xs", onClick: () => runUndo() }]
              });
            }
          },
          {
            label: "Hủy",
            className: "btn btn-ghost btn-xs",
            onClick: () => {
              pendingConfirm = null;
              appendMessage({ role: "ai", text: "❎ Đã hủy." });
            }
          }
        ]
      });
      return;
    }

    const aiRes = await tryGeminiResolve(text, inv);
    if (aiRes) {
      if (aiRes.action === "delete" && aiRes.matched.length) {
        handleResolvedDelete(aiRes.matched);
        return;
      }
      if (aiRes.action === "list" && aiRes.matched.length) {
        lastListedItems = aiRes.matched;
        appendMessage({
          role: "ai",
          text: aiRes.message || `Tìm thấy ${aiRes.matched.length} mục:`,
          listItems: aiRes.matched
        });
        return;
      }
      if (aiRes.message) {
        appendMessage({ role: "ai", text: aiRes.message });
        return;
      }
    }

    appendMessage({
      role: "ai",
      text: 'Mình chưa rõ ý bạn. Hãy thử nhắn "liệt kê đề", "xóa đề vừa tạo", "cập nhật kiến thức sgk các môn", "thống kê database" hoặc "trợ giúp" nhé!'
    });
  }

  function toggle(forceOpen) {
    const next = typeof forceOpen === "boolean" ? forceOpen : !isOpen;
    isOpen = next;
    const drawer = document.getElementById("chatbotDrawer");
    const fab = document.getElementById("chatbotFab");
    if (drawer) drawer.classList.toggle("hidden", !isOpen);
    if (fab) fab.classList.toggle("hidden", isOpen);

    if (isOpen) {
      if (!initialized) {
        initialized = true;
        const autoSyncNote = autoSyncSummary
          ? `\n\n🔄 Tự động cập nhật mới nhất: +${autoSyncSummary.kbAdded} bài kiến thức SGK & +${autoSyncSummary.qAdded} bài toán kinh điển (VietJack/Hocmai/GDPT 2018).`
          : "";
        appendMessage({
          role: "ai",
          text:
            "Chào bạn! Mình là Chatbot Quản lý & Tự cập nhật Database ngay trong trình duyệt.\n" +
            'Bạn có thể nhắn:\n• "cập nhật kiến thức và bài toán kinh điển từ vietjack, hocmai"\n' +
            '• "cập nhật vietjack hóa 11 phần bảo toàn electron" (tìm trực tuyến qua Google Search)\n' +
            '• "liệt kê đề", "xóa đề 1", "xóa đề vừa tạo"\n' +
            '• "đánh dấu đã thuộc bài 1", "đổi tên đề 1 thành ..."' +
            autoSyncNote,
          actions: autoSyncSummary
            ? [{ label: "↩️ Hoàn tác tự cập nhật", className: "btn btn-secondary btn-xs", onClick: () => runUndo() }]
            : null
        });
      }
      const input = document.getElementById("chatbotInput");
      if (input) setTimeout(() => input.focus(), 50);
    }
  }

  function init() {
    runStartupAutoSync();
    const fab = document.getElementById("chatbotFab");
    const closeBtn = document.getElementById("chatbotCloseBtn");
    const sendBtn = document.getElementById("chatbotSendBtn");
    const input = document.getElementById("chatbotInput");
    const listBtn = document.getElementById("chatbotListBtn");
    const undoBtn = document.getElementById("chatbotUndoBtn");
    const chips = document.querySelectorAll(".chatbot-chip");

    if (!fab || !sendBtn || !input) return;

    fab.addEventListener("click", () => toggle(true));
    if (closeBtn) closeBtn.addEventListener("click", () => toggle(false));
    if (listBtn) listBtn.addEventListener("click", () => processMessage("liệt kê đề"));
    if (undoBtn) undoBtn.addEventListener("click", () => runUndo());

    const submit = () => {
      const val = input.value.trim();
      if (!val) return;
      input.value = "";
      processMessage(val);
    };

    sendBtn.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });

    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const cmd = chip.dataset.cmd;
        if (cmd) processMessage(cmd);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", init);

  return {
    toggle,
    processMessage,
    _parseCommand: parseCommand
  };
})();
