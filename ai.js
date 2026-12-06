/* =========================================================
   STEM Studio 11 — Gemini AI Service (Multi-Image & Tutor)
   ========================================================= */
window.STEM_AI = {
  DEPRECATED_MODELS: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],

  FALLBACK_MODELS: {
    "gemini-3.5-flash-lite": ["gemini-3.5-flash"],
    "gemini-3.5-flash": ["gemini-3.5-flash-lite"],
    "gemini-3.5-pro": ["gemini-3.5-flash", "gemini-3.5-flash-lite"]
  },

  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  },

  isTransientGeminiError(status, message) {
    if ([429, 500, 502, 503, 504].includes(status)) return true;
    return /high demand|overloaded|try again later|unavailable|resource exhausted|rate limit|capacity/i.test(String(message || ""));
  },

  getConfig() {
    let model = (localStorage.getItem("stem11_model") || "gemini-3.5-flash-lite").trim();
    if (!model || this.DEPRECATED_MODELS.includes(model)) {
      model = "gemini-3.5-flash-lite";
      localStorage.setItem("stem11_model", model);
    }
    return {
      apiKey: (localStorage.getItem("stem11_api_key") || "").trim(),
      model
    };
  },

  /**
   * Compress & resize an image file on canvas so uploading many pages at once stays fast & light.
   * Returns { mimeType: 'image/jpeg', base64: '...', previewUrl: 'data:image/jpeg;base64,...', name }
   */
  compressImage(file, maxWidth = 1400, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Không đọc được file ảnh: " + file.name));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error("Định dạng ảnh không hợp lệ: " + file.name));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          const base64 = dataUrl.split(",")[1];
          resolve({
            id: "img-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
            name: file.name,
            mimeType: "image/jpeg",
            base64,
            previewUrl: dataUrl
          });
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  },

  skipWsAndComments(str, pos) {
    let i = pos;
    while (i < str.length) {
      const ch = str[i];
      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
        i++;
        continue;
      }
      if (ch === "/" && str[i + 1] === "/") {
        i += 2;
        while (i < str.length && str[i] !== "\n") i++;
        continue;
      }
      if (ch === "/" && str[i + 1] === "*") {
        i += 2;
        while (i + 1 < str.length && !(str[i] === "*" && str[i + 1] === "/")) i++;
        i += 2;
        continue;
      }
      break;
    }
    return i;
  },

  isValidClosingQuote(str, quoteIdx, isKey, stack) {
    const k = this.skipWsAndComments(str, quoteIdx + 1);
    const nextCh = str[k] || "";

    if (isKey) {
      return nextCh === ":";
    }

    if (stack.length === 0) {
      return k >= str.length;
    }

    const topType = stack[stack.length - 1].type;
    if (nextCh === "}") return topType === "{";
    if (nextCh === "]") return topType === "[";

    if (nextCh === ",") {
      const m = this.skipWsAndComments(str, k + 1);
      const afterComma = str[m] || "";
      if (topType === "{") {
        if (afterComma === '"' || afterComma === "'" || afterComma === "}") {
          return true;
        }
        if (/[a-zA-Z_$]/.test(afterComma)) {
          const rest = str.slice(m);
          if (/^[a-zA-Z_$][a-zA-Z0-9_$-]*\s*:\s*(?:["'{\[\-0-9]|(?:true|false|null)\b)/.test(rest)) {
            return true;
          }
        }
        return false;
      }
      if (afterComma === '"' || afterComma === "'" || afterComma === "{" || afterComma === "[" || afterComma === "]") {
        return true;
      }
      if (afterComma === "-" || /[0-9]/.test(afterComma)) {
        const numMatch = str.slice(m).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
        if (numMatch) {
          const afterNum = this.skipWsAndComments(str, m + numMatch[0].length);
          const chAfter = str[afterNum] || "";
          return chAfter === "," || chAfter === "]" || afterNum >= str.length;
        }
        return false;
      }
      const litMatch = str.slice(m).match(/^(?:true|false|null)\b/);
      if (litMatch) {
        const afterLit = this.skipWsAndComments(str, m + litMatch[0].length);
        const chAfter = str[afterLit] || "";
        return chAfter === "," || chAfter === "]" || afterLit >= str.length;
      }
      return false;
    }

    if (str.slice(quoteIdx + 1, k).includes("\n")) {
      if (topType === "{" && nextCh === '"' && /^"[^"\n]*"\s*:/.test(str.slice(k))) {
        return true;
      }
      if (topType === "[" && (nextCh === '"' || nextCh === "{" || nextCh === "[")) {
        return true;
      }
    }

    return false;
  },

  findJsonBounds(rawText) {
    let cleaned = String(rawText || "").replace(/^\uFEFF/, "").trim();
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*)\s*```/i);
    if (fenceMatch && fenceMatch[1]) {
      const inner = fenceMatch[1].trim();
      if (inner.startsWith("{") || inner.startsWith("[")) {
        cleaned = inner;
      }
    } else {
      cleaned = cleaned
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
    }

    const firstObj = cleaned.indexOf("{");
    const firstArr = cleaned.indexOf("[");
    let start = -1;
    if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
      start = firstArr;
    } else if (firstObj !== -1) {
      start = firstObj;
    }
    if (start === -1) return cleaned;

    const stack = [];
    let inString = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inString) {
        if (ch === "\\") {
          i++;
          continue;
        }
        if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{" || ch === "[") {
        stack.push(ch === "{" ? "}" : "]");
      } else if (ch === "}" || ch === "]") {
        if (stack.length && stack[stack.length - 1] === ch) {
          stack.pop();
          if (stack.length === 0) {
            const tail = cleaned.slice(i + 1).trim();
            if (!tail || !/^[,\]}"]/.test(tail)) {
              return cleaned.slice(start, i + 1);
            }
          }
        }
      }
    }

    const openChar = cleaned[start];
    const closeChar = openChar === "[" ? "]" : "}";
    const end = cleaned.lastIndexOf(closeChar);
    if (end > start) {
      return cleaned.slice(start, end + 1);
    }
    return cleaned.slice(start);
  },

  /**
   * Repairs unescaped LaTeX backslashes, unescaped/over-escaped quotes inside strings,
   * raw control characters, trailing/missing commas, comments, and unquoted keys before JSON.parse.
   */
  repairJsonLatex(jsonStr) {
    let out = "";
    let inString = false;
    let stringQuote = '"';
    let currentStringIsKey = false;
    let inMath = false;
    const stack = [];
    const latexCmdPattern = /^(text|textbf|textit|textrm|textsf|texttt|textcolor|times|to|tau|theta|triangle|triangledown|triangleq|tilde|top|tan|tanh|tfrac|textstyle|therefore|thickapprox|tiny|twoheadrightarrow|right|rightarrow|rightleftharpoons|rightarrowtail|rho|rangle|rceil|rfloor|rvert|rVert|risingdotseq|rm|frac|forall|fbox|flat|frown|footnotesize|beta|bar|begin|big|bf|binom|bullet|boxed|bot|bmod|boldsymbol|bmatrix|because|bowtie|bigcap|bigcup|bigoplus|bigotimes|backepsilon|nu|neq|nabla|not|notin|natural|newline|ni|nexists|nrightarrow|nleftarrow|normalsize)\b/;

    const top = () => (stack.length ? stack[stack.length - 1] : null);
    const markValueStarted = () => {
      const t = top();
      if (!t) return;
      if (t.expect === "comma_or_end") {
        out += ",";
      }
      t.expect = "comma_or_end";
    };

    for (let i = 0; i < jsonStr.length; i++) {
      const ch = jsonStr[i];

      if (!inString) {
        if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
          out += ch;
          continue;
        }
        if (ch === "/" && jsonStr[i + 1] === "/") {
          i += 2;
          while (i < jsonStr.length && jsonStr[i] !== "\n") i++;
          if (i < jsonStr.length && jsonStr[i] === "\n") out += "\n";
          continue;
        }
        if (ch === "/" && jsonStr[i + 1] === "*") {
          i += 2;
          while (i + 1 < jsonStr.length && !(jsonStr[i] === "*" && jsonStr[i + 1] === "/")) i++;
          if (i + 1 < jsonStr.length) i++;
          continue;
        }
        if (ch === "{") {
          markValueStarted();
          out += "{";
          stack.push({ type: "{", expect: "key_or_end" });
          continue;
        }
        if (ch === "[") {
          markValueStarted();
          out += "[";
          stack.push({ type: "[", expect: "value_or_end" });
          continue;
        }
        if (ch === "}" || ch === "]") {
          out += ch;
          if (stack.length && ((ch === "}" && top().type === "{") || (ch === "]" && top().type === "["))) {
            stack.pop();
          }
          continue;
        }
        if (ch === ":") {
          out += ":";
          const t = top();
          if (t && t.type === "{") t.expect = "value";
          continue;
        }
        if (ch === ",") {
          const t = top();
          const nextIdx = this.skipWsAndComments(jsonStr, i + 1);
          const nextTok = jsonStr[nextIdx] || "";
          if (
            nextTok === "}" ||
            nextTok === "]" ||
            nextTok === "," ||
            nextTok === "" ||
            (t && (t.expect === "key_or_end" || t.expect === "value_or_end"))
          ) {
            continue;
          }
          out += ",";
          if (t) {
            t.expect = t.type === "{" ? "key_or_end" : "value_or_end";
          }
          continue;
        }
        if (ch === '"' || ch === "'") {
          const t = top();
          if (t && t.expect === "comma_or_end") {
            out += ",";
            t.expect = t.type === "{" ? "key_or_end" : "value_or_end";
          }
          inString = true;
          stringQuote = ch;
          inMath = false;
          currentStringIsKey = Boolean(t && t.type === "{" && t.expect === "key_or_end");
          out += '"';
          continue;
        }
        const t = top();
        if (t && t.type === "{" && (t.expect === "key_or_end" || t.expect === "comma_or_end") && /[a-zA-Z_$]/.test(ch)) {
          const rest = jsonStr.slice(i);
          const keyMatch = rest.match(/^([a-zA-Z_$][a-zA-Z0-9_$-]*)\s*(?=:)/);
          if (keyMatch) {
            if (t.expect === "comma_or_end") out += ",";
            out += '"' + keyMatch[1] + '"';
            i += keyMatch[1].length - 1;
            t.expect = "colon";
            continue;
          }
        }
        if (ch === "-" || /[0-9]/.test(ch)) {
          const numMatch = jsonStr.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
          if (numMatch) {
            markValueStarted();
            out += numMatch[0];
            i += numMatch[0].length - 1;
            continue;
          }
        }
        if (/[tfnTFN]/.test(ch)) {
          const litMatch = jsonStr.slice(i).match(/^(?:true|false|null|True|False|None)\b/);
          if (litMatch) {
            markValueStarted();
            const map = { True: "true", False: "false", None: "null" };
            out += map[litMatch[0]] || litMatch[0];
            i += litMatch[0].length - 1;
            continue;
          }
        }
        out += ch;
        continue;
      }

      if (ch === stringQuote) {
        if (stringQuote === "'" || this.isValidClosingQuote(jsonStr, i, currentStringIsKey, stack)) {
          inString = false;
          inMath = false;
          out += '"';
          const t = top();
          if (t) {
            t.expect = currentStringIsKey ? "colon" : "comma_or_end";
          }
          currentStringIsKey = false;
        } else {
          out += '\\"';
        }
        continue;
      }

      if (stringQuote === "'" && ch === '"') {
        out += '\\"';
        continue;
      }

      if (ch === "$") {
        if (jsonStr[i + 1] === "$") {
          out += "$$";
          inMath = !inMath;
          i++;
        } else {
          inMath = !inMath;
          out += "$";
        }
        continue;
      }

      if (ch === "\n") {
        out += "\\n";
        continue;
      }
      if (ch === "\r") {
        continue;
      }
      if (ch === "\t") {
        out += "\\t";
        continue;
      }
      if (ch.charCodeAt(0) < 0x20) {
        out += "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
        continue;
      }

      if (ch === "\\") {
        const next = jsonStr[i + 1];
        if (next === undefined) {
          out += "\\\\";
          continue;
        }
        if (next === "\\") {
          if (stringQuote === '"' && jsonStr[i + 2] === '"' && !this.isValidClosingQuote(jsonStr, i + 2, currentStringIsKey, stack)) {
            out += '\\"';
            i += 2;
            continue;
          }
          out += "\\\\";
          i++;
          continue;
        }
        if (next === '"') {
          out += '\\"';
          i++;
          continue;
        }
        if (next === "'") {
          out += inMath ? "\\\\'" : "'";
          i++;
          continue;
        }
        if (next === "/") {
          out += "\\/";
          i++;
          continue;
        }
        if (next === "u") {
          const hex = jsonStr.slice(i + 2, i + 6);
          if (/^[0-9a-fA-F]{4}$/.test(hex)) {
            out += "\\u" + hex;
            i += 5;
          } else {
            out += "\\\\u";
            i++;
          }
          continue;
        }
        if (next === "b" || next === "f" || next === "n" || next === "r" || next === "t") {
          const rest = jsonStr.slice(i + 1);
          if ((inMath && /^[a-zA-Z]/.test(rest)) || latexCmdPattern.test(rest)) {
            out += "\\\\" + next;
          } else {
            out += "\\" + next;
          }
          i++;
          continue;
        }
        if (next === "\n" || next === "\r") {
          out += "\\\\n";
          if (next === "\r" && jsonStr[i + 2] === "\n") i += 2;
          else i++;
          continue;
        }
        out += "\\\\" + next;
        i++;
        continue;
      }

      out += ch;
    }
    return out;
  },

  extractJson(rawText) {
    const candidate = this.findJsonBounds(rawText);
    const repaired = this.repairJsonLatex(candidate);
    try {
      return JSON.parse(repaired);
    } catch (err1) {
      try {
        return JSON.parse(candidate);
      } catch (err2) {
        throw new Error("[v4] Lỗi đọc JSON từ AI: " + err1.message + ". Hãy thử bấm tạo lại.");
      }
    }
  },

  async requestGeminiOnce({ apiKey, model, parts, expectJson, temperature, useSearch = false }) {
    const body = {
      contents: [{ role: "user", parts }],
      generationConfig: { temperature }
    };
    if (expectJson && !useSearch) {
      body.generationConfig.responseMimeType = "application/json";
    }
    if (useSearch) {
      body.tools = [{ google_search: {} }];
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }

    if (!res.ok) {
      const msg = data?.error?.message || `Lỗi HTTP ${res.status}`;
      const err = new Error("Gemini API lỗi: " + msg);
      err.httpStatus = res.status;
      err.rawMessage = msg;
      err.isTransient = this.isTransientGeminiError(res.status, msg);
      throw err;
    }

    const candidate0 = data?.candidates?.[0];
    const chunks = candidate0?.groundingMetadata?.groundingChunks || [];
    const sources = chunks
      .map((c) => c?.web)
      .filter((w) => w && w.uri)
      .map((w) => ({ title: w.title || w.uri, url: w.uri }));

    return {
      finishReason: candidate0?.finishReason,
      text: candidate0?.content?.parts?.map((p) => p.text || "").join("\n") || "",
      sources
    };
  },

  async callGemini({ prompt, images = [], expectJson = false, useSearch = false, returnMeta = false, _retry = 0 }) {
    const { apiKey, model } = this.getConfig();
    if (!apiKey) {
      throw new Error("Bạn chưa nhập Gemini API Key. Hãy vào mục 'Cài đặt & Sao lưu' để dán API Key trước nhé.");
    }

    const parts = [{ text: prompt }];
    images.forEach((img) => {
      parts.push({
        inlineData: {
          mimeType: img.mimeType || "image/jpeg",
          data: img.base64
        }
      });
    });

    const temperature = expectJson ? (_retry > 0 ? 0.15 : 0.35) : 0.55;
    const fallbacks = this.FALLBACK_MODELS[model] || [];
    const attempts = [
      { model, delayMs: 0 },
      { model, delayMs: 1500 },
      ...fallbacks.map((fb) => ({ model: fb, delayMs: 800 }))
    ];

    let response = null;
    let lastTransientErr = null;
    for (let idx = 0; idx < attempts.length; idx++) {
      const step = attempts[idx];
      if (step.delayMs > 0) {
        await this.sleep(step.delayMs);
      }
      try {
        response = await this.requestGeminiOnce({
          apiKey,
          model: step.model,
          parts,
          expectJson,
          temperature,
          useSearch
        });
        break;
      } catch (err) {
        // If Google Search Grounding isn't supported by the selected model/key, fallback gracefully without search tool
        if (useSearch && err.httpStatus === 400) {
          return await this.callGemini({ prompt, images, expectJson, useSearch: false, returnMeta, _retry });
        }
        if (!err.isTransient) {
          throw err;
        }
        lastTransientErr = err;
      }
    }

    if (!response) {
      const detail = lastTransientErr?.rawMessage || "Máy chủ quá tải";
      throw new Error(
        `Máy chủ Gemini (${model}) đang quá tải tạm thời. Hệ thống đã tự thử lại và chuyển model dự phòng nhưng chưa được — bạn vui lòng đợi vài giây rồi bấm lại hoặc đổi model khác trong 'Cài đặt & Sao lưu'. (${detail})`
      );
    }

    if (!response.text) throw new Error("Gemini không trả về nội dung.");
    if (!expectJson) {
      return returnMeta ? { data: response.text, sources: response.sources || [] } : response.text;
    }

    try {
      const parsed = this.extractJson(response.text);
      return returnMeta ? { data: parsed, sources: response.sources || [] } : parsed;
    } catch (err) {
      if (response.finishReason === "MAX_TOKENS") {
        throw new Error("Nội dung AI tạo quá dài nên bị cắt ngang giữa chừng (MAX_TOKENS). Hãy giảm số lượng câu hỏi hoặc chia nhỏ tài liệu rồi bấm tạo lại.");
      }
      if (_retry < 1) {
        return await this.callGemini({ prompt, images, expectJson, useSearch, returnMeta, _retry: _retry + 1 });
      }
      throw err;
    }
  },

  async generateKnowledge({ subject, promptText, images = [], textDocs = [] }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const docsSection = textDocs.length
      ? "\n\nTÀI LIỆU VĂN BẢN ĐÍNH KÈM:\n" +
        textDocs
          .map((d, i) => `--- Tài liệu ${i + 1}: ${d.title} ---\n${String(d.textContent || "").slice(0, 12000)}`)
          .join("\n\n")
      : "";
    const prompt = `Bạn là giáo viên giỏi môn ${subjectName} (chương trình GDPT 2018 Việt Nam, lớp 11).
Hãy đọc kỹ toàn bộ ${images.length} tệp/hình ảnh đính kèm (nếu có)${textDocs.length ? ` và ${textDocs.length} tài liệu văn bản` : ""} cùng yêu cầu của học sinh bên dưới, sau đó tổng hợp thành 1 bài HỆ THỐNG KIẾN THỨC CƠ BẢN ngắn gọn, dễ nhớ, cực kỳ chính xác.
Dùng ký hiệu LaTeX bọc trong $...$ cho công thức toán/hóa/lý. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải viết 2 lần (ví dụ: $\\text{H}_2\\text{SO}_4$, $\\Delta_r H^\\circ_{298}$) để không lỗi JSON.

Yêu cầu thêm từ học sinh: ${promptText || "Tổng hợp đầy đủ kiến thức cốt lõi từ các tài liệu đã gửi."}${docsSection}

CHỈ TRẢ VỀ JSON ĐÚNG CẤU TRÚC SAU:
{
  "chapter": "Tên chương / chủ đề lớn",
  "title": "Tiêu đề ngắn gọn của bài kiến thức",
  "summary": "Tóm tắt cốt lõi 2-3 câu",
  "formulas": ["Công thức / phương trình / ý chính 1", "Ý chính 2", "Ý chính 3", "Ý chính 4"],
  "traps": ["Lưu ý dễ sai / bẫy đề thi 1", "Lưu ý 2", "Lưu ý 3"],
  "example": "Một ví dụ minh họa hoặc bài tập áp dụng có lời giải ngắn gọn"
}`;
    const result = await this.callGemini({ prompt, images, expectJson: true });
    return {
      id: "kb-ai-" + Date.now(),
      subject,
      chapter: result.chapter || "Chuyên đề AI tổng hợp",
      title: result.title || "Kiến thức mới từ ảnh",
      status: "review",
      summary: result.summary || "",
      formulas: Array.isArray(result.formulas) ? result.formulas : [],
      traps: Array.isArray(result.traps) ? result.traps : [],
      example: result.example || ""
    };
  },

  buildPracticeSchema(practiceType, count) {
    if (practiceType === "mcq") {
      const n = count || 6;
      return `Tạo ${n} câu TRẮC NGHIỆM 4 lựa chọn (A/B/C/D) mới hoàn toàn.
Trả về JSON dạng mảng gồm đúng ${n} phần tử:
[
  {
    "topic": "Tên chuyên đề ngắn",
    "stem": "Nội dung câu hỏi",
    "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
    "answer": 0,
    "explanation": "Giải thích chi tiết"
  }
]`;
    }
    if (practiceType === "tf") {
      const n = count || 2;
      return `Tạo ${n} bài TRẮC NGHIỆM ĐÚNG / SAI (mỗi bài có dẫn nhập tình huống và đúng 4 ý a, b, c, d).
Trả về JSON dạng mảng gồm đúng ${n} phần tử:
[
  {
    "topic": "Tên chuyên đề",
    "stem": "Đoạn dẫn nhập thí nghiệm hoặc dữ kiện",
    "statements": [
      { "text": "a) Phát biểu a", "answer": true, "explain": "Giải thích" },
      { "text": "b) Phát biểu b", "answer": false, "explain": "Giải thích" },
      { "text": "c) Phát biểu c", "answer": true, "explain": "Giải thích" },
      { "text": "d) Phát biểu d", "answer": false, "explain": "Giải thích" }
    ]
  }
]`;
    }
    if (practiceType === "short") {
      const n = count || 4;
      return `Tạo ${n} câu TRẮC NGHIỆM TRẢ LỜI NGẮN (đáp án là một con số duy nhất như 4, -198, 63, 1.50).
Trả về JSON dạng mảng gồm đúng ${n} phần tử:
[
  {
    "topic": "Tên chuyên đề",
    "stem": "Nội dung câu hỏi yêu cầu tính toán hoặc đếm số chất/phát biểu",
    "answer": "4",
    "explanation": "Cách giải chi tiết từng bước"
  }
]`;
    }
    if (practiceType === "exam") {
      return `Tạo 1 ĐỀ TỔNG HỢP CHUẨN 4 PHẦN (cấu trúc Bộ GD&ĐT 2025) gồm: 4 câu Trắc nghiệm (mcq), 2 bài Đúng/Sai 4 ý (tf), 2 câu Trả lời ngắn (short) và 1 câu Tự luận (essays).
Trả về JSON dạng đối tượng:
{
  "title": "Đề tổng hợp ôn tập ...",
  "description": "Gồm 4 phần chuẩn cấu trúc: Trắc nghiệm, Đúng/Sai, Trả lời ngắn và Tự luận",
  "mcq": [
    {
      "topic": "Chuyên đề",
      "stem": "Câu hỏi trắc nghiệm",
      "options": ["A", "B", "C", "D"],
      "answer": 0,
      "explanation": "Giải thích"
    }
  ],
  "tf": [
    {
      "topic": "Chuyên đề",
      "stem": "Dẫn nhập thí nghiệm / dữ kiện",
      "statements": [
        { "text": "a) Phát biểu a", "answer": true, "explain": "Giải thích" },
        { "text": "b) Phát biểu b", "answer": false, "explain": "Giải thích" },
        { "text": "c) Phát biểu c", "answer": true, "explain": "Giải thích" },
        { "text": "d) Phát biểu d", "answer": false, "explain": "Giải thích" }
      ]
    }
  ],
  "short": [
    {
      "topic": "Chuyên đề",
      "stem": "Câu hỏi trả lời ngắn",
      "answer": "4",
      "explanation": "Cách giải từng bước"
    }
  ],
  "essays": [
    {
      "prompt": "Nội dung câu tự luận (có các ý a, b, c rõ ràng)",
      "sampleAnswer": "Lời giải mẫu chi tiết từng bước"
    }
  ]
}`;
    }
    const n = count || 2;
    return `Tạo 1 bộ BÀI MẪU TỰ LUẬN gồm ${n} câu tự luận có lời giải mẫu cực kỳ chi tiết.
Trả về JSON dạng đối tượng:
{
  "title": "Tiêu đề bộ bài mẫu / đề ôn",
  "description": "Mô tả ngắn các dạng bài có trong đề",
  "essays": [
    {
      "prompt": "Nội dung câu tự luận 1 (có các ý a, b, c rõ ràng)",
      "sampleAnswer": "Lời giải mẫu chi tiết từng bước"
    }
  ]
}`;
  },

  async generatePractice({ subject, practiceType, count, promptText, images = [], textDocs = [] }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const latexNote = "Dùng LaTeX trong $...$ cho công thức hóa học/toán học. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải nhân đôi (ví dụ: $\\\\text{SO}_2$, $\\\\Delta_r H^\\\\circ_{298}$, $\\\\rightarrow$) để JSON hợp lệ. Nội dung tiếng Việt chuẩn SGK GDPT 2018.";

    const docsSection = textDocs.length
      ? "\n\nTÀI LIỆU ĐÍNH KÈM:\n" +
        textDocs
          .map((d, i) => `--- Tài liệu ${i + 1}: ${d.title} ---\n${String(d.textContent || "").slice(0, 12000)}`)
          .join("\n\n")
      : "";

    const schemaPrompt = this.buildPracticeSchema(practiceType, count);
    const prompt = `Bạn là giáo viên ra đề thi môn ${subjectName} lớp 11 (chuẩn cấu trúc Bộ GD&ĐT 2025).
Dựa vào ${images.length} tệp/hình ảnh đính kèm (nếu có)${textDocs.length ? `, ${textDocs.length} tài liệu văn bản` : ""} và yêu cầu của học sinh: "${promptText || "Tạo câu hỏi luyện tập mới tương tự nội dung đã cung cấp"}".${docsSection}
${latexNote}
${schemaPrompt}`;

    return await this.callGemini({ prompt, images, expectJson: true });
  },

  formatExistingContext({ existingItems = [], knowledgeItems = [] }) {
    const parts = [];
    if (knowledgeItems.length) {
      parts.push(
        "KIẾN THỨC NỀN TẢNG ĐÃ CHỌN:\n" +
          knowledgeItems
            .slice(0, 8)
            .map((k, idx) => {
              const formulas = (k.formulas || []).slice(0, 5).join(" | ");
              const traps = (k.traps || []).slice(0, 3).join(" | ");
              return `[Bài ${idx + 1}: ${k.title} (${k.chapter || ""})]\nTóm tắt: ${k.summary || ""}\nCông thức/Ý chính: ${formulas}\nBẫy/Lưu ý: ${traps}`;
            })
            .join("\n\n")
      );
    }
    if (existingItems.length) {
      parts.push(
        "CÁC BÀI TẬP / CÂU HỎI MẪU ĐANG CÓ (Dùng để tham khảo chủ đề, dạng bài và độ khó; HÃY TẠO CÂU MỚI KHÁC SỐ LIỆU, KHÁC NGỮ CẢNH, KHÔNG CHÉP LẠI):\n" +
          existingItems
            .slice(0, 14)
            .map((q, idx) => {
              if (q.stem) {
                return `[Mẫu ${idx + 1} - ${q.topic || "Tổng hợp"}]: ${String(q.stem).slice(0, 380)}`;
              }
              if (q.title) {
                const ess = (q.essays || []).map((e) => e.prompt).join(" ; ").slice(0, 350);
                return `[Đề mẫu ${idx + 1} - ${q.title}]: ${ess}`;
              }
              return "";
            })
            .filter(Boolean)
            .join("\n")
      );
    }
    return parts.join("\n\n");
  },

  async generatePracticeFromExisting({
    subject,
    practiceType,
    count,
    existingItems = [],
    knowledgeItems = [],
    avoidStems = [],
    promptText = ""
  }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const latexNote = "Dùng LaTeX trong $...$ cho công thức. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải nhân đôi (ví dụ: $\\\\text{SO}_2$, $\\\\Delta_r H^\\\\circ_{298}$, $\\\\rightarrow$) để JSON hợp lệ. Nội dung tiếng Việt chuẩn SGK GDPT 2018.";
    const sourceContext = this.formatExistingContext({ existingItems, knowledgeItems });
    const avoidBlock = avoidStems.length
      ? `\nDANH SÁCH CÂU ĐÃ CÓ (TUYỆT ĐỐI KHÔNG TẠO TRÙNG LẶP ĐỀ BÀI):\n- ${avoidStems
          .slice(0, 20)
          .map((s) => String(s).replace(/\s+/g, " ").slice(0, 140))
          .join("\n- ")}`
      : "";

    const schemaPrompt = this.buildPracticeSchema(practiceType, count);
    const prompt = `Bạn là giáo viên ra đề thi môn ${subjectName} lớp 11 (chuẩn cấu trúc Bộ GD&ĐT 2025).
Nhiệm vụ: Tạo bộ câu hỏi LUYỆN TẬP MỚI (khác hoàn toàn số liệu, chất/hiện tượng hoặc cách hỏi so với các câu cũ, nhưng giữ đúng mạch kiến thức và nâng cao phản xạ cho học sinh).

${sourceContext || "Chủ đề trọng tâm học kì I lớp 11 môn " + subjectName}
${avoidBlock}

Yêu cầu bổ sung từ học sinh: "${promptText || "Tạo thêm các câu hỏi mới đa dạng mức độ (nhận biết, thông hiểu, vận dụng) bám sát các bài đã chọn."}"
${latexNote}
${schemaPrompt}`;

    return await this.callGemini({ prompt, expectJson: true });
  },

  async generatePracticeFromDocuments({
    subject,
    practiceType,
    count,
    textDocs = [],
    attachments = [],
    avoidStems = [],
    promptText = ""
  }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const latexNote = "Dùng LaTeX trong $...$ cho công thức. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải nhân đôi (ví dụ: $\\\\text{SO}_2$, $\\\\Delta_r H^\\\\circ_{298}$, $\\\\rightarrow$) để JSON hợp lệ. Nội dung tiếng Việt chuẩn SGK GDPT 2018.";

    const docsBlock = textDocs.length
      ? "NỘI DUNG CÁC TÀI LIỆU VĂN BẢN HỌC SINH ĐÃ ĐƯA VÀO:\n" +
        textDocs
          .map((d, i) => `=== TÀI LIỆU ${i + 1}: ${d.title} ===\n${String(d.textContent || "").slice(0, 15000)}`)
          .join("\n\n")
      : "";

    const avoidBlock = avoidStems.length
      ? `\nDANH SÁCH CÂU ĐÃ CÓ (KHÔNG TẠO TRÙNG LẶP):\n- ${avoidStems
          .slice(0, 20)
          .map((s) => String(s).replace(/\s+/g, " ").slice(0, 140))
          .join("\n- ")}`
      : "";

    const schemaPrompt = this.buildPracticeSchema(practiceType, count);
    const prompt = `Bạn là giáo viên ra đề thi môn ${subjectName} lớp 11 (chuẩn cấu trúc Bộ GD&ĐT 2025).
Hãy đọc kỹ ${attachments.length ? `${attachments.length} tệp ảnh/PDF đính kèm` : ""}${attachments.length && textDocs.length ? " và " : ""}${textDocs.length ? `${textDocs.length} tài liệu văn bản` : ""} dưới đây, sau đó tạo bộ câu hỏi luyện tập mới bám sát kiến thức, dạng bài trong tài liệu đó.

${docsBlock}
${avoidBlock}

Yêu cầu bổ sung từ học sinh: "${promptText || "Tạo câu hỏi mới khai thác sâu nội dung trong các tài liệu đã cung cấp."}"
${latexNote}
${schemaPrompt}`;

    return await this.callGemini({ prompt, images: attachments, expectJson: true });
  },

  async generateSimilarFromMistakes({ subject, practiceType, count, mistakes = [], avoidStems = [], promptText = "" }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject || "KHTN";
    const latexNote = "Dùng LaTeX trong $...$ cho công thức. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải nhân đôi (ví dụ: $\\\\text{SO}_2$, $\\\\Delta_r H^\\\\circ_{298}$, $\\\\rightarrow$) để JSON hợp lệ. Nội dung tiếng Việt chuẩn SGK GDPT 2018.";

    const mistakesBlock = mistakes
      .slice(0, 8)
      .map((m, idx) => {
        const lines = [
          `[Câu sai ${idx + 1} - ${m.topic || "Tổng hợp"} | Số lần sai: ${m.wrongCount || 1}]`,
          `Đề bài: ${String(m.stem || "").slice(0, 420)}`
        ];
        if (m.details) lines.push(`Dữ kiện / Ý: ${String(m.details).slice(0, 320)}`);
        if (m.explanation) lines.push(`Giải thích / Bẫy: ${String(m.explanation).slice(0, 320)}`);
        return lines.join("\n");
      })
      .join("\n\n");

    const avoidBlock = avoidStems.length
      ? `\nDANH SÁCH CÂU ĐÃ CÓ (TUYỆT ĐỐI KHÔNG CHÉP LẠI Y CHANG):\n- ${avoidStems
          .slice(0, 20)
          .map((s) => String(s).replace(/\s+/g, " ").slice(0, 140))
          .join("\n- ")}`
      : "";

    const schemaPrompt = this.buildPracticeSchema(practiceType, count);
    const prompt = `Bạn là gia sư luyện thi giỏi môn ${subjectName} lớp 11 (chuẩn cấu trúc Bộ GD&ĐT 2025).
Học sinh đang LÀM SAI và YẾU ở các câu hỏi dưới đây.
Nhiệm vụ của bạn: Tạo các câu hỏi LUYỆN TẬP MỚI **TƯƠNG TỰ CÁC CÂU HỌC SINH ĐÃ SAI** (giữ nguyên dạng tư duy, công thức, bẫy dễ nhầm và mạch kiến thức cốt lõi, NHƯNG thay đổi số liệu, chất hóa học/hiện tượng hoặc cách hỏi để học sinh rèn phản xạ chứ không học vẹt đáp án cũ).

CÁC CÂU HỌC SINH ĐÃ LÀM SAI:
${mistakesBlock}
${avoidBlock}
${promptText ? `\nGhi chú thêm từ học sinh: "${promptText}"` : ""}

${latexNote}
${schemaPrompt}`;

    return await this.callGemini({ prompt, expectJson: true });
  },

  async gradeEssay({ prompt, sampleAnswer, studentAnswer }) {
    const aiPrompt = `Bạn là giáo viên chấm thi lớp 11. Hãy chấm bài làm tự luận của học sinh theo thang điểm 10, chỉ rõ chỗ đúng, chỗ thiếu/sai và gợi ý cách trình bày đạt điểm tối đa. Dùng tiếng Việt ngắn gọn, rõ ràng, có LaTeX $...$ nếu cần.

ĐỀ BÀI:
${prompt}

ĐÁP ÁN THAM KHẢO:
${sampleAnswer}

BÀI LÀM CỦA HỌC SINH:
${studentAnswer}`;
    return await this.callGemini({ prompt: aiPrompt, expectJson: false });
  },

  async lookupSelection(text) {
    const prompt = `Giải thích ngắn gọn, dễ hiểu cho học sinh lớp 11 (Hóa/Lý/Sinh) về cụm từ hoặc công thức sau: "${text}".
Gồm 3 ý ngắn: (1) Khái niệm/Ý nghĩa, (2) Công thức/Phương trình liên quan nếu có (dùng $...$), (3) Lưu ý khi đi thi.`;
    return await this.callGemini({ prompt, expectJson: false });
  },

  async askTutor({ context, question }) {
    const prompt = `Bạn là Gia sư AI môn Hóa/Lý/Sinh lớp 11 thân thiện, giải thích từng bước cực dễ hiểu.
Ngữ cảnh bài học/đề đang xem:
${context}

Câu hỏi của học sinh:
${question}

Hãy trả lời ngắn gọn, súc tích, dùng LaTeX $...$ cho công thức.`;
    return await this.callGemini({ prompt, expectJson: false });
  },

  async summarizeQuestionKnowledge({ subject, topic, stem, details = "" }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject || "KHTN";
    const prompt = `Bạn là giáo viên môn ${subjectName} lớp 11 (chương trình GDPT 2018).
Hãy tóm tắt thật NGẮN GỌN phần kiến thức cốt lõi có trong câu hỏi dưới đây để học sinh ôn nhanh lý thuyết.

Chuyên đề: ${topic || "Tổng hợp"}
Nội dung câu hỏi:
${stem}
${details ? `\nCác ý liên quan:\n${details}` : ""}

Yêu cầu trình bày (tối đa 3-4 gạch đầu dòng thật súc tích, KHÔNG giải chi tiết đáp án, chỉ nêu kiến thức nền):
- **Kiến thức / Quy luật cốt lõi:** 1-2 câu ngắn.
- **Công thức / Phương trình liên quan:** (nếu có, bọc LaTeX trong $...$).
- **Lưu ý / Mẹo nhớ nhanh:** 1 câu ngắn.`;
    return await this.callGemini({ prompt, expectJson: false });
  },

  async tryFetchUrlSnippet(url) {
    if (!url || !/^https?:\/\//i.test(url)) return "";
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
    try {
      const res = await fetch(url, { signal: controller ? controller.signal : undefined });
      if (!res.ok) return "";
      const html = await res.text();
      const plain = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      return plain.slice(0, 8000);
    } catch (_) {
      return "";
    } finally {
      if (timer) clearTimeout(timer);
    }
  },

  async fetchTextbookKnowledge({ subject = "chem", topic = "", url = "" }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const pageSnippet = url ? await this.tryFetchUrlSnippet(url) : "";
    const urlSection = url
      ? `\nURL người dùng cung cấp: ${url}${pageSnippet ? `\nNội dung trích từ trang:\n${pageSnippet}` : "\n(Không đọc trực tiếp được HTML do CORS trình duyệt, hãy dùng tìm kiếm web để tra cứu thông tin chuẩn SGK theo chủ đề/URL này.)"}`
      : "";

    const prompt = `Bạn là giáo viên môn ${subjectName} lớp 11 (chương trình GDPT 2018 Việt Nam).
Hãy tra cứu kiến thức chuẩn theo Sách giáo khoa chính thống Việt Nam (NXB Giáo dục Việt Nam — Kết nối tri thức, Chân trời sáng tạo, Cánh diều; tham khảo các cổng như hanhtrangso.nxbgd.vn, taphuan.nxbgd.vn, hoc10.vn) về:
- Môn: ${subjectName}
- Chủ đề / Bài học cần cập nhật: ${topic || "Kiến thức trọng tâm chương trình lớp 11"}
${urlSection}

Dùng ký hiệu LaTeX bọc trong $...$ cho công thức. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải viết 2 lần (ví dụ: $\\\\text{H}_2\\\\text{SO}_4$).
CHỈ TRẢ VỀ JSON ĐÚNG CẤU TRÚC SAU (không thêm chữ ngoài JSON):
{
  "chapter": "Tên chương / chủ đề theo SGK GDPT 2018",
  "title": "Tên bài kiến thức ngắn gọn, rõ ràng",
  "summary": "Tóm tắt cốt lõi 2-3 câu chuẩn SGK",
  "formulas": ["Công thức / Phương trình / Ý chính 1", "Ý chính 2", "Ý chính 3"],
  "traps": ["Lưu ý dễ nhầm / bẫy đề thi 1", "Lưu ý 2"],
  "example": "Một ví dụ minh họa có lời giải ngắn gọn"
}`;

    const { data, sources } = await this.callGemini({
      prompt,
      expectJson: true,
      useSearch: true,
      returnMeta: true
    });

    const uniqueSources = [];
    const seenUrls = new Set();
    (sources || []).forEach((s) => {
      if (s && s.url && !seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        uniqueSources.push(s);
      }
    });
    if (url && !seenUrls.has(url)) {
      uniqueSources.unshift({ title: url, url });
    }

    return {
      item: {
        id: "kb-sgk-" + Date.now(),
        subject,
        chapter: data.chapter || "Kiến thức chuẩn SGK GDPT 2018",
        title: data.title || topic || `Kiến thức ${subjectName}`,
        status: "review",
        summary: data.summary || "",
        formulas: Array.isArray(data.formulas) ? data.formulas : [],
        traps: Array.isArray(data.traps) ? data.traps : [],
        example: data.example || "",
        sources: uniqueSources.slice(0, 4)
      },
      sources: uniqueSources.slice(0, 4)
    };
  },

  async fetchClassicKnowledgeAndProblems({ subject = "chem", topic = "", url = "", sourceSite = "" }) {
    const subjectName = window.STEM_DATA.SUBJECT_LABELS[subject] || subject;
    const pageSnippet = url ? await this.tryFetchUrlSnippet(url) : "";
    const siteHint = sourceSite
      ? `Ưu tiên nguồn ${sourceSite}`
      : "Tham khảo các nguồn học liệu uy tín Việt Nam như vietjack.com, hocmai.vn, hanhtrangso.nxbgd.vn, hoc10.vn";
    const urlSection = url
      ? `\nURL người dùng cung cấp: ${url}${pageSnippet ? `\nNội dung trích từ trang:\n${pageSnippet}` : "\n(Không đọc trực tiếp được HTML do CORS trình duyệt, hãy dùng tìm kiếm web theo chủ đề/URL này.)"}`
      : "";

    const prompt = `Bạn là giáo viên luyện thi giỏi môn ${subjectName} lớp 11 (GDPT 2018 Việt Nam).
${siteHint}.
Hãy tra cứu và tổng hợp:
1. Kiến thức cốt lõi chuẩn SGK về: ${topic || `Chuyên đề trọng tâm ${subjectName}`}.
2. Các BÀI TOÁN KINH ĐIỂN / DẠNG BÀI HAY ĐƯỢC HỎI NHẤT trên VietJack, Hocmai và đề thi HK lớp 11 thuộc chủ đề trên (2 câu Trắc nghiệm + 2 câu Trả lời ngắn tính toán/đếm).
${urlSection}

Dùng LaTeX trong $...$ cho công thức. LƯU Ý JSON: mọi dấu gạch chéo ngược trong LaTeX phải nhân đôi (ví dụ: $\\\\text{SO}_2$, $\\\\Delta_r H^\\\\circ_{298}$).
CHỈ TRẢ VỀ JSON ĐÚNG CẤU TRÚC SAU:
{
  "knowledge": {
    "chapter": "Tên chương / chủ đề theo SGK GDPT 2018",
    "title": "Tiêu đề bài kiến thức",
    "summary": "Tóm tắt cốt lõi 2-3 câu",
    "formulas": ["Công thức / Phương trình 1", "Công thức 2", "Công thức 3"],
    "traps": ["Bẫy hay gặp 1", "Lưu ý 2"],
    "example": "Ví dụ kinh điển có lời giải ngắn gọn"
  },
  "mcq": [
    {
      "topic": "Kinh điển · Tên dạng bài",
      "stem": "Nội dung câu trắc nghiệm kinh điển",
      "options": ["A", "B", "C", "D"],
      "answer": 0,
      "explanation": "Lời giải chi tiết từng bước"
    }
  ],
  "short": [
    {
      "topic": "Kinh điển · Tên dạng bài tính toán",
      "stem": "Bài toán tính toán kinh điển",
      "answer": "4",
      "explanation": "Cách giải chi tiết từng bước"
    }
  ]
}`;

    const { data, sources } = await this.callGemini({
      prompt,
      expectJson: true,
      useSearch: true,
      returnMeta: true
    });

    const uniqueSources = [];
    const seenUrls = new Set();
    (sources || []).forEach((s) => {
      if (s && s.url && !seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        uniqueSources.push(s);
      }
    });
    if (url && !seenUrls.has(url)) {
      uniqueSources.unshift({ title: url, url });
    }
    const topSources = uniqueSources.slice(0, 4);
    const stamp = Date.now();
    const kb = data?.knowledge || {};

    return {
      knowledge: {
        id: "kb-classic-" + stamp,
        subject,
        chapter: kb.chapter || "Kiến thức & Dạng bài kinh điển (GDPT 2018)",
        title: kb.title || topic || `Tổng hợp kinh điển ${subjectName}`,
        status: "review",
        summary: kb.summary || "",
        formulas: Array.isArray(kb.formulas) ? kb.formulas : [],
        traps: Array.isArray(kb.traps) ? kb.traps : [],
        example: kb.example || "",
        sources: topSources
      },
      mcq: Array.isArray(data?.mcq)
        ? data.mcq.map((q, i) => ({ ...q, id: `mcq-classic-ai-${stamp}-${i}`, subject }))
        : [],
      short: Array.isArray(data?.short)
        ? data.short.map((q, i) => ({ ...q, id: `sh-classic-ai-${stamp}-${i}`, subject }))
        : [],
      sources: topSources
    };
  }
};
