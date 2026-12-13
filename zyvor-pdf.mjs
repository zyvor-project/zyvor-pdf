/**
 ❉ Name     : zyvor-pdf
 ❉ Creator  : zyvor-project
 ❉ Category : Search, Detail & PDF Converter
 ❉ Base     : https://wtr-lab.com
 ❉ Code     : https://github.com/zyvor-project/zyvor-pdf
 ❉ Sumber   : https://whatsapp.com/channel/0029Vb8vO7o2f3EEsjefzm0w
 ❉ *Note*   : Search, detail, translate Google API, resolve glossary/simbol, lalu simpan jadi PDF novel A5 aesthetic.
**/
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import puppeteer from "puppeteer";

// ===== konfigurasi: isi/ganti bagian ini =====
const CONFIG = {
  baseUrl: process.env.WTR_BASE_URL || "https://wtr-lab.com",
  locale: process.env.WTR_LOCALE || "id",
  service: process.env.WTR_SERVICE || "ai",
  cookie: process.env.WTR_COOKIE || "",
  // jumlah chapter yang dibaca per novel
  chapters: Number(process.env.WTR_CHAPTERS || 1),
  // jumlah novel dari hasil search yang dijadikan PDF
  limit: Number(process.env.WTR_LIMIT || 1),
  // folder output PDF (boleh diganti)
  outDir: process.env.OUT_DIR || path.join(process.cwd(), "output", "zyvor-pdf"),
  delayMs: Number(process.env.DELAY_MS || 1500),
  // bahasa target translate via Google API (kosongkan = tanpa translate, contoh: id, en, ja, ko, zh-CN, ar, es)
  translateTo: process.env.TRANSLATE_TO || process.env.TARGET_LANG || "",
  translateFrom: process.env.TRANSLATE_FROM || "auto",
  // opsional: Google Cloud Translation v2 API key (kosongkan = pakai endpoint publik translate.googleapis.com)
  googleApiKey: process.env.GOOGLE_TRANSLATE_API_KEY || "",
  translateDelayMs: Number(process.env.TRANSLATE_DELAY_MS || 250),
  // path browser; kosongkan untuk deteksi otomatis
  chromePath: process.env.CHROME_PATH || "",
  userAgent:
    process.env.WTR_USER_AGENT ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
};

const LANGUAGE_ALIASES = {
  id: "id",
  indo: "id",
  indonesia: "id",
  indonesian: "id",
  en: "en",
  eng: "en",
  inggris: "en",
  english: "en",
  ja: "ja",
  jp: "ja",
  jepang: "ja",
  japan: "ja",
  japanese: "ja",
  ko: "ko",
  kr: "ko",
  korea: "ko",
  korean: "ko",
  zh: "zh-CN",
  cn: "zh-CN",
  "zh-cn": "zh-CN",
  mandarin: "zh-CN",
  chinese: "zh-CN",
  "zh-tw": "zh-TW",
  tw: "zh-TW",
  ms: "ms",
  my: "ms",
  malay: "ms",
  melayu: "ms",
  jv: "jv",
  jawa: "jv",
  javanese: "jv",
  su: "su",
  sunda: "su",
  sundanese: "su",
  es: "es",
  spanyol: "es",
  spanish: "es",
  fr: "fr",
  prancis: "fr",
  french: "fr",
  de: "de",
  jerman: "de",
  german: "de",
  ru: "ru",
  rusia: "ru",
  russian: "ru",
  ar: "ar",
  arab: "ar",
  arabic: "ar",
  th: "th",
  thai: "th",
  vi: "vi",
  vietnam: "vi",
  vietnamese: "vi",
  pt: "pt",
  portugis: "pt",
  portuguese: "pt",
  hi: "hi",
  hindi: "hi",
  it: "it",
  italia: "it",
  italian: "it",
  tr: "tr",
  turki: "tr",
  turkish: "tr",
  tl: "tl",
  fil: "tl",
  tagalog: "tl",
  filipino: "tl",
  nl: "nl",
  belanda: "nl",
  dutch: "nl",
};

const POPULAR_LANGUAGES = [
  ["id", "Indonesian"],
  ["en", "English"],
  ["ja", "Japanese"],
  ["ko", "Korean"],
  ["zh-CN", "Chinese (Simplified)"],
  ["zh-TW", "Chinese (Traditional)"],
  ["ms", "Malay"],
  ["jv", "Javanese"],
  ["su", "Sundanese"],
  ["ar", "Arabic"],
  ["th", "Thai"],
  ["vi", "Vietnamese"],
  ["es", "Spanish"],
  ["fr", "French"],
  ["de", "German"],
  ["pt", "Portuguese"],
  ["ru", "Russian"],
  ["hi", "Hindi"],
  ["it", "Italian"],
  ["tr", "Turkish"],
  ["tl", "Filipino / Tagalog"],
  ["nl", "Dutch"],
];

function normalizeLangCode(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return "";
  return LANGUAGE_ALIASES[clean.toLowerCase()] || clean;
}

function isRtlLang(lang) {
  return /^(ar|fa|he|ur)(-|$)/i.test(String(lang || ""));
}
// ===== akhir konfigurasi =====

const HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&#x60;": "`",
  "&nbsp;": " ",
  "&apos;": "'",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
};

function getSessionConfig(overrides = {}) {
  const translateTo = normalizeLangCode(overrides.translateTo ?? CONFIG.translateTo);
  const translateFrom = normalizeLangCode(overrides.translateFrom ?? CONFIG.translateFrom) || "auto";
  return {
    baseUrl: CONFIG.baseUrl.replace(/\/+$/, ""),
    locale: CONFIG.locale,
    service: CONFIG.service,
    cookie: CONFIG.cookie,
    chapters: Number.isFinite(overrides.chapters) && overrides.chapters > 0 ? overrides.chapters : CONFIG.chapters,
    limit: Number.isFinite(overrides.limit) && overrides.limit > 0 ? overrides.limit : CONFIG.limit,
    outDir: CONFIG.outDir,
    delayMs: CONFIG.delayMs,
    translateTo,
    translateFrom,
    googleApiKey: overrides.googleApiKey ?? CONFIG.googleApiKey,
    translateDelayMs: CONFIG.translateDelayMs,
    chromePath: CONFIG.chromePath,
    userAgent: CONFIG.userAgent,
  };
}

function findChrome(override) {
  if (override) return override;
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
          path.join(process.env.LOCALAPPDATA || "", "Google\\Chrome\\Application\\chrome.exe"),
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
        ]
      : process.platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
          ]
        : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge"];
  return candidates.find((c) => c && fs.existsSync(c)) || null;
}

function baseHeaders(session, json = false) {
  const headers = {
    accept: "*/*",
    origin: session.baseUrl,
    referer: `${session.baseUrl}/${session.locale}`,
    "user-agent": session.userAgent,
  };
  if (json) headers["content-type"] = "application/json";
  if (session.cookie) headers.cookie = session.cookie;
  return headers;
}

async function fetchWithRetry(url, options = {}, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, options);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(800 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function post(session, endpoint, payload) {
  const res = await fetchWithRetry(session.baseUrl + endpoint, {
    method: "POST",
    headers: baseHeaders(session, true),
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {}
  if (!res.ok) {
    const err = new Error(`${endpoint} -> HTTP ${res.status}: ${text.slice(0, 500) || "(body kosong)"}`);
    err.status = res.status;
    throw err;
  }
  return { data, status: res.status };
}

function decodeText(text) {
  let out = String(text ?? "");
  if (out.includes("\\u")) {
    out = out.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }
  for (let i = 0; i < 4; i++) {
    const prev = out;
    out = out
      .replace(/&(amp|lt|gt|quot|nbsp|apos|mdash|ndash|hellip);|&#39;|&#x27;|&#x60;/gi, (m) => {
        return HTML_ENTITIES[m.toLowerCase()] ?? m;
      })
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)));
    if (out === prev) break;
  }
  return out;
}

function stripTokens(text) {
  return decodeText(text)
    .replace(/%\{([^|}]*)(?:\|[^}]*)?\}/g, "$1")
    .replace(/[\u200B-\u200D\uFEFF\uFFFD]/g, "")
    .replace(/[※⛬〓]/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function resolveGlossary(text, terms) {
  let out = decodeText(text);
  if (Array.isArray(terms) && terms.length > 0) {
    out = out.replace(/※\s*(\d+)\s*[⛬〓]/g, (_, rawIdx) => {
      const term = terms[Number(rawIdx)];
      const replacement = (term && (term[0] || term[1])) || "";
      return replacement
        .replace(/_/g, " ")
        .replace(/%\{([^|}]*)(?:\|[^}]*)?\}/g, "$1")
        .trim();
    });
  }
  return stripTokens(out);
}

function normalizeChapterBlocks(body, terms, images = []) {
  const rawList = Array.isArray(body) ? body : [body];
  const blocks = [];
  let imageIndex = 0;

  for (const rawLine of rawList) {
    const line = String(rawLine ?? "").trim();
    if (!line) continue;

    if (/^\[part:[^\]]*\]$/i.test(line) || /^[-*_]{3,}$/.test(line)) {
      if (blocks.length && blocks[blocks.length - 1].type !== "break") {
        blocks.push({ type: "break" });
      }
      continue;
    }

    if (/^\[\s*image\s*\]$/i.test(line)) {
      const src = images[imageIndex++];
      if (src) blocks.push({ type: "image", src });
      continue;
    }

    const clean = resolveGlossary(line, terms);
    if (clean) blocks.push({ type: "text", text: clean });
  }

  return blocks;
}

async function searchNovels(session, keyword) {
  const { data } = await post(session, "/api/search", { text: keyword });
  if (!data || data.success !== true || !Array.isArray(data.data)) {
    const err = new Error(`Search gagal: ${JSON.stringify(data).slice(0, 500)}`);
    err.status = 0;
    throw err;
  }
  return data.data;
}

async function getChapters(session, rawId) {
  const res = await fetchWithRetry(`${session.baseUrl}/api/chapters/${rawId}`, {
    headers: { "user-agent": session.userAgent },
  });
  const text = await res.text();
  let list = [];
  try {
    list = JSON.parse(text).chapters || [];
  } catch {}
  if (!res.ok || !list.length) {
    const err = new Error(`Daftar chapter gagal diambil (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  return list;
}

async function readChapter(session, novel, chapter) {
  const { data: meta } = await post(session, "/api/reader/get", {
    translate: session.service,
    language: session.locale,
    raw_id: String(novel.raw_id),
    chapter_no: chapter.order,
    retry: false,
    force_retry: false,
  });
  const cleanTitle = stripTokens(chapter.title || "");
  if (!meta || meta.success !== true) {
    return {
      chapter: chapter.order,
      title: cleanTitle,
      error: `${meta?.error || "Gagal memuat chapter"}${meta?.code ? ` (code ${meta.code})` : ""}`,
      blocks: [],
    };
  }

  const contentRes = await fetchWithRetry(session.baseUrl + meta.content_url, {
    headers: { "user-agent": session.userAgent, referer: `${session.baseUrl}/${session.locale}` },
  });
  const contentText = await contentRes.text();
  let content = null;
  try {
    content = JSON.parse(contentText);
  } catch {}
  const readerData = content?.data?.data;
  const body = readerData?.body;
  if (!contentRes.ok || !body) {
    // ASUMSI: struktur body ada di data.data.body (array paragraf), dari halaman reader aslinya.
    return {
      chapter: chapter.order,
      title: cleanTitle,
      error: `Isi chapter gagal diambil (HTTP ${contentRes.status}); struktur content_url mungkin berubah.`,
      blocks: [],
    };
  }

  const terms = readerData?.glossary_data?.terms || [];
  const images = Array.isArray(readerData?.images) ? readerData.images : [];
  const resolvedTitle = resolveGlossary(cleanTitle || readerData?.title || "", terms);
  const blocks = normalizeChapterBlocks(body, terms, images);

  return {
    chapter: chapter.order,
    title: resolvedTitle,
    blocks,
  };
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function slugify(value) {
  return String(value || "novel")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function formatChapterHeading(chapterNo, rawTitle) {
  const cleaned = String(rawTitle || "")
    .replace(new RegExp(`^chapter\\s*${chapterNo}\\b`, "i"), "")
    .replace(/^[\s:.,\-–—]+/, "")
    .trim();
  if (!cleaned) return `Chapter ${chapterNo}`;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

async function fetchGoogleTranslateGtx(joinedText, targetLang, sourceLang) {
  const body = new URLSearchParams({
    client: "gtx",
    sl: sourceLang || "auto",
    tl: targetLang,
    dt: "t",
    q: joinedText,
  });
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch("https://translate.googleapis.com/translate_a/single", {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
          "user-agent": CONFIG.userAgent,
        },
        body: body.toString(),
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`Google Translate HTTP ${res.status}`);
        await sleep(1000 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`Google Translate HTTP ${res.status}`);
      const data = await res.json();
      const text = (Array.isArray(data?.[0]) ? data[0] : []).map((seg) => seg?.[0] || "").join("");
      return { text, detectedSource: typeof data?.[2] === "string" ? data[2] : "" };
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function fetchGoogleTranslateCloudV2(texts, targetLang, sourceLang, apiKey) {
  const payload = { q: texts, target: targetLang, format: "text" };
  if (sourceLang && sourceLang !== "auto") payload.source = sourceLang;
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(
        `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`Google Cloud Translate HTTP ${res.status}`);
        await sleep(1000 * (attempt + 1));
        continue;
      }
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.data?.translations)) {
        throw new Error(data?.error?.message || `Google Cloud Translate HTTP ${res.status}`);
      }
      const translations = data.data.translations;
      return {
        texts: translations.map((item) => decodeText(item.translatedText || "")),
        detectedSource: translations[0]?.detectedSourceLanguage || "",
      };
    } catch (err) {
      lastErr = err;
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function translateBatchSafe(batch, session, stats) {
  if (!batch.length) return [];
  const cleaned = batch.map((s) => String(s ?? "").replace(/[\r\n]+/g, " ").trim());

  if (session.googleApiKey) {
    try {
      const { texts, detectedSource } = await fetchGoogleTranslateCloudV2(
        cleaned,
        session.translateTo,
        session.translateFrom,
        session.googleApiKey,
      );
      if (detectedSource && !stats.detectedSource) stats.detectedSource = detectedSource;
      stats.translatedSegments += texts.length;
      return texts;
    } catch {
      stats.failedSegments += cleaned.length;
      return cleaned;
    }
  }

  try {
    const { text, detectedSource } = await fetchGoogleTranslateGtx(
      cleaned.join("\n"),
      session.translateTo,
      session.translateFrom,
    );
    if (detectedSource && !stats.detectedSource) stats.detectedSource = detectedSource;
    const parts = text.split(/\r?\n/);
    if (parts.length === cleaned.length) {
      stats.translatedSegments += cleaned.length;
      return parts.map((p) => p.trim() || "");
    }
    if (cleaned.length === 1) {
      stats.translatedSegments += 1;
      return [text.replace(/[\r\n]+/g, " ").trim() || cleaned[0]];
    }
  } catch {
    if (cleaned.length === 1) {
      stats.failedSegments += 1;
      return cleaned;
    }
  }

  // Fallback rekursif kalau Google menggabungkan/memecah baris sehingga alignment aman.
  const mid = Math.ceil(cleaned.length / 2);
  const left = await translateBatchSafe(cleaned.slice(0, mid), session, stats);
  if (session.translateDelayMs > 0) await sleep(session.translateDelayMs);
  const right = await translateBatchSafe(cleaned.slice(mid), session, stats);
  return [...left, ...right];
}

async function translateStrings(items, session, cache, stats) {
  const out = items.slice();
  const pendingIndices = [];
  for (let i = 0; i < items.length; i++) {
    const key = String(items[i] ?? "").replace(/[\r\n]+/g, " ").trim();
    if (!key) {
      out[i] = "";
    } else if (cache.has(key)) {
      out[i] = cache.get(key);
    } else {
      pendingIndices.push(i);
    }
  }

  const maxChars = session.googleApiKey ? 4500 : 3000;
  const maxItems = session.googleApiKey ? 40 : 22;
  let pos = 0;
  while (pos < pendingIndices.length) {
    const chunkIdx = [];
    let chars = 0;
    while (pos < pendingIndices.length && chunkIdx.length < maxItems) {
      const val = String(items[pendingIndices[pos]] ?? "").replace(/[\r\n]+/g, " ").trim();
      if (chunkIdx.length > 0 && chars + val.length + 1 > maxChars) break;
      chunkIdx.push(pendingIndices[pos]);
      chars += val.length + 1;
      pos++;
    }
    const batch = chunkIdx.map((idx) => items[idx]);
    const translated = await translateBatchSafe(batch, session, stats);
    for (let j = 0; j < chunkIdx.length; j++) {
      const idx = chunkIdx[j];
      const origKey = String(items[idx] ?? "").replace(/[\r\n]+/g, " ").trim();
      const val = (translated[j] || origKey).trim();
      out[idx] = val;
      cache.set(origKey, val);
    }
    if (pos < pendingIndices.length && session.translateDelayMs > 0) {
      await sleep(session.translateDelayMs);
    }
  }
  return out;
}

async function translateNovelContent(session, novel, chapters) {
  const cache = new Map();
  const stats = { translatedSegments: 0, failedSegments: 0, detectedSource: "" };
  const rawTitle = stripTokens(novel.data?.title);
  const rawDescription = stripTokens(novel.data?.description);
  const descParagraphs = rawDescription ? rawDescription.split(/\r?\n+/).filter((s) => s.trim()) : [];

  const queue = [rawTitle, ...descParagraphs];
  const chTitleIndices = [];
  const blockIndices = [];

  for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
    const ch = chapters[cIdx];
    chTitleIndices.push({ cIdx, qIdx: queue.length });
    queue.push(formatChapterHeading(ch.chapter, ch.title));
    for (let bIdx = 0; bIdx < (ch.blocks || []).length; bIdx++) {
      const b = ch.blocks[bIdx];
      if (b.type === "text" && b.text) {
        blockIndices.push({ cIdx, bIdx, qIdx: queue.length });
        queue.push(b.text);
      }
    }
  }

  const translatedQueue = await translateStrings(queue, session, cache, stats);
  const translatedTitle = translatedQueue[0] || rawTitle;
  const translatedDesc = descParagraphs.length
    ? translatedQueue.slice(1, 1 + descParagraphs.length).join("\n\n")
    : "";

  const translatedChapters = chapters.map((ch) => ({
    ...ch,
    blocks: (ch.blocks || []).map((b) => ({ ...b })),
  }));
  for (const { cIdx, qIdx } of chTitleIndices) {
    if (translatedQueue[qIdx]) translatedChapters[cIdx].title = translatedQueue[qIdx];
  }
  for (const { cIdx, bIdx, qIdx } of blockIndices) {
    if (translatedQueue[qIdx]) translatedChapters[cIdx].blocks[bIdx].text = translatedQueue[qIdx];
  }

  return {
    novel: {
      ...novel,
      data: {
        ...novel.data,
        title: translatedTitle,
        description: translatedDesc,
      },
    },
    chapters: translatedChapters,
    translation: {
      from: stats.detectedSource || session.translateFrom,
      to: session.translateTo,
      provider: session.googleApiKey ? "google-cloud-v2" : "google-gtx",
      translatedSegments: stats.translatedSegments,
      failedSegments: stats.failedSegments,
    },
  };
}

function formatParagraph(text, isLead, useDropCap) {
  const safe = esc(text);
  if (useDropCap && /^[A-Za-z\u00C0-\u024F]/.test(text)) {
    return `<p class="lead has-dropcap"><span class="dropcap">${safe[0]}</span>${safe.slice(1)}</p>`;
  }
  return `<p${isLead ? ' class="lead"' : ""}>${safe}</p>`;
}

function countWords(text) {
  const s = String(text || "");
  if (!s.trim()) return 0;
  const cjk = (s.match(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/g) || []).length;
  const spaced = s
    .replace(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.round(spaced + cjk * 0.55);
}

const FLEURON_SVG = `<svg class="fleuron" viewBox="0 0 120 14" width="90" height="11" aria-hidden="true">
  <line x1="0" y1="7" x2="46" y2="7" stroke="currentColor" stroke-width="0.7" opacity="0.55"/>
  <polygon points="60,2 65,7 60,12 55,7" fill="currentColor" opacity="0.85"/>
  <circle cx="49" cy="7" r="1.2" fill="currentColor" opacity="0.6"/>
  <circle cx="71" cy="7" r="1.2" fill="currentColor" opacity="0.6"/>
  <line x1="74" y1="7" x2="120" y2="7" stroke="currentColor" stroke-width="0.7" opacity="0.55"/>
</svg>`;

const DEFAULT_THEME = {
  coverBg1: "#2b211a",
  coverBg2: "#1d1611",
  coverBg3: "#140f0b",
  coverScrim1: "rgba(20, 14, 10, 0.62)",
  coverScrim2: "rgba(22, 16, 12, 0.72)",
  coverScrim3: "rgba(15, 11, 8, 0.94)",
  coverGlow: "rgba(210, 170, 110, 0.16)",
  coverAccent: "#d7b887",
  coverBorder: "rgba(219, 187, 134, 0.42)",
  coverBorderSoft: "rgba(219, 187, 134, 0.20)",
  coverTitle: "#fbf5ea",
  coverAuthor: "#dec9a8",
  coverMeta: "#cbb89d",
  paperAccent: "#8c6a3e",
  paperAccentSoft: "#a68557",
  paperTint: "#faf6ef",
  paperBorder: "#dfd3c0",
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function circularHue(cosSum, sinSum) {
  let deg = (Math.atan2(sinSum, cosSum) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return Math.round(deg) % 360;
}

function themeFromHsl({ domH, domS, accH, accS, darkShare, pastelPinkShare }) {
  if (accS < 0.12 && domS < 0.12) return DEFAULT_THEME;
  const isOliveRange = domH >= 45 && domH <= 115;
  const isRedOrange = domH >= 345 || domH <= 22;
  const maxDomSat = darkShare > 0.55 ? 24 : isOliveRange ? 26 : isRedOrange && pastelPinkShare < 0.12 ? 32 : 42;
  const ds = Math.round(clamp(domS * 100, darkShare > 0.55 ? 10 : 16, maxDomSat));

  // Red/coral hues at high lightness look salmon-pink; use warm gold trim unless cover is genuinely pastel pink.
  const isCrimsonAcc = accH >= 348 || accH <= 22;
  const frameH = isCrimsonAcc && pastelPinkShare < 0.12 ? 38 : accH;
  const glowH = isCrimsonAcc && pastelPinkShare < 0.12 ? 12 : accH;
  const glowL = isCrimsonAcc && pastelPinkShare < 0.12 ? 42 : 58;

  const as = Math.round(clamp(accS * 100, 42, 72));
  const ps = Math.round(clamp(accS * 100, 34, 56));
  const paperL = accH >= 45 && accH <= 180 ? 33 : 38;
  return {
    coverBg1: `hsl(${domH}, ${ds}%, ${darkShare > 0.55 ? 14 : 18}%)`,
    coverBg2: `hsl(${domH}, ${clamp(ds + 2, 10, maxDomSat)}%, ${darkShare > 0.55 ? 10 : 12}%)`,
    coverBg3: `hsl(${domH}, ${clamp(ds - 2, 8, maxDomSat)}%, 7%)`,
    coverScrim1: `hsla(${domH}, ${ds}%, 9%, 0.62)`,
    coverScrim2: `hsla(${domH}, ${clamp(ds + 2, 10, maxDomSat)}%, 9%, 0.72)`,
    coverScrim3: `hsla(${domH}, ${ds}%, 6%, 0.94)`,
    coverGlow: `hsla(${glowH}, ${clamp(as + 6, 40, 74)}%, ${glowL}%, 0.20)`,
    coverAccent: `hsl(${frameH}, ${as}%, 76%)`,
    coverBorder: `hsla(${frameH}, ${as}%, 74%, 0.44)`,
    coverBorderSoft: `hsla(${frameH}, ${as}%, 74%, 0.20)`,
    coverTitle: `hsl(${frameH}, 18%, 97%)`,
    coverAuthor: `hsl(${frameH}, 20%, 85%)`,
    coverMeta: `hsl(${frameH}, 16%, 78%)`,
    paperAccent: `hsl(${accH}, ${ps}%, ${paperL}%)`,
    paperAccentSoft: `hsl(${accH}, ${clamp(ps - 6, 28, 50)}%, ${paperL + 10}%)`,
    paperTint: `hsl(${accH}, 30%, 97%)`,
    paperBorder: `hsl(${accH}, 24%, 83%)`,
  };
}

async function fetchCoverDataUri(session, imageUrl) {
  if (!imageUrl) return null;
  try {
    const res = await fetchWithRetry(imageUrl, {
      headers: { "user-agent": session.userAgent, referer: `${session.baseUrl}/${session.locale}` },
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "image/jpeg";
    const buf = Buffer.from(await res.arrayBuffer());
    return `data:${type.split(";")[0]};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function extractCoverTheme(page, dataUri) {
  if (!dataUri) return DEFAULT_THEME;
  try {
    const samples = await page.evaluate((src) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          const w = 36;
          const h = 48;
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const out = [];
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const i = (y * w + x) * 4;
              if (data[i + 3] < 128) continue;
              const isEdge = x < 5 || x >= w - 5 || y < 6 || y >= h - 6;
              out.push([data[i], data[i + 1], data[i + 2], isEdge ? 1 : 0]);
            }
          }
          resolve(out);
        };
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }, dataUri);

    if (!Array.isArray(samples) || !samples.length) return DEFAULT_THEME;
    const buckets = Array.from({ length: 24 }, () => ({
      domW: 0,
      vibW: 0,
      cosSum: 0,
      sinSum: 0,
      sSum: 0,
      count: 0,
    }));

    let darkCount = 0;
    let pastelPinkCount = 0;
    for (const [r, g, b, isEdge] of samples) {
      const [h, s, l] = rgbToHsl(r, g, b);
      if (l < 0.22 || s < 0.14) darkCount++;
      if ((h >= 305 || h <= 10) && s >= 0.22 && l >= 0.56 && l <= 0.90) pastelPinkCount++;
      if (l < 0.02 || l > 0.95) continue;

      const idx = Math.floor(h / 15) % 24;
      const edgeBoost = isEdge ? 1.55 : 1.0;
      const domW = edgeBoost * (0.45 + s * 0.75) * (0.35 + (1 - Math.abs(l - 0.42)));
      const vibW = s * s * (1 - Math.abs(l - 0.52) * 1.1);
      const rad = (h * Math.PI) / 180;
      buckets[idx].domW += domW;
      buckets[idx].vibW += vibW;
      buckets[idx].cosSum += Math.cos(rad) * domW;
      buckets[idx].sinSum += Math.sin(rad) * domW;
      buckets[idx].sSum += s * domW;
      buckets[idx].count++;
    }

    const valid = buckets.filter((b) => b.count > 0 && b.domW > 0);
    if (!valid.length) return DEFAULT_THEME;

    const dom = valid.reduce((a, b) => (b.domW > a.domW ? b : a));
    const vib = valid.reduce((a, b) => (b.vibW > a.vibW ? b : a));
    const domH = circularHue(dom.cosSum, dom.sinSum);
    const domS = dom.sSum / dom.domW;
    const accH = circularHue(vib.cosSum, vib.sinSum);
    const accS = vib.sSum / vib.domW;
    return themeFromHsl({
      domH,
      domS,
      accH,
      accS,
      darkShare: darkCount / samples.length,
      pastelPinkShare: pastelPinkCount / samples.length,
    });
  } catch {
    return DEFAULT_THEME;
  }
}

async function buildCoverBackdropDataUri(page, dataUri, theme) {
  try {
    return await page.evaluate(
      ({ src, t }) => {
        return new Promise((resolve) => {
          const w = 592;
          const h = 840;
          const drawBackdrop = (img) => {
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");

            const baseGrad = ctx.createLinearGradient(0, 0, w * 0.25, h);
            baseGrad.addColorStop(0, t.coverBg1);
            baseGrad.addColorStop(0.6, t.coverBg2);
            baseGrad.addColorStop(1, t.coverBg3);
            ctx.fillStyle = baseGrad;
            ctx.fillRect(0, 0, w, h);

            if (img && img.width > 0 && img.height > 0) {
              ctx.save();
              ctx.filter = "blur(26px) saturate(1.25) brightness(0.52)";
              const pad = 48;
              const scale = Math.max((w + pad * 2) / img.width, (h + pad * 2) / img.height);
              const dw = img.width * scale;
              const dh = img.height * scale;
              ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
              ctx.restore();
            }

            const scrimGrad = ctx.createLinearGradient(0, 0, 0, h);
            scrimGrad.addColorStop(0, t.coverScrim1);
            scrimGrad.addColorStop(0.55, t.coverScrim2);
            scrimGrad.addColorStop(1, t.coverScrim3);
            ctx.fillStyle = scrimGrad;
            ctx.fillRect(0, 0, w, h);

            const glowGrad = ctx.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.36, w * 0.68);
            glowGrad.addColorStop(0, t.coverGlow);
            glowGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
            ctx.fillStyle = glowGrad;
            ctx.fillRect(0, 0, w, h);

            resolve(canvas.toDataURL("image/jpeg", 0.92));
          };

          if (!src) {
            drawBackdrop(null);
            return;
          }
          const img = new Image();
          img.onload = () => drawBackdrop(img);
          img.onerror = () => drawBackdrop(null);
          img.src = src;
        });
      },
      { src: dataUri || "", t: theme },
    );
  } catch {
    return null;
  }
}

function buildHtml(
  novel,
  chapters,
  theme = DEFAULT_THEME,
  coverSrc = "",
  langCode = CONFIG.locale,
  translationInfo = null,
  backdropSrc = "",
) {
  const title = stripTokens(novel.data?.title);
  const author = stripTokens(novel.data?.author);
  const description = stripTokens(novel.data?.description);
  const image = coverSrc ? esc(coverSrc) : novel.data?.image ? esc(novel.data.image) : "";
  const rtl = isRtlLang(langCode);

  const textBlocks = chapters.flatMap((c) => (c.blocks || []).filter((b) => b.type === "text"));
  const readCount = textBlocks.length;
  const words = countWords(textBlocks.map((b) => b.text).join(" "));
  const readMins = Math.max(1, Math.round(words / 230));

  const titleLen = title.length;
  const coverTitlePt =
    titleLen > 110 ? 12.5 : titleLen > 85 ? 14 : titleLen > 65 ? 15.5 : titleLen > 45 ? 17.5 : 20.5;
  const posterMaxH = titleLen > 85 ? 64 : 74;
  const rawRunning = title.length > 46 ? title.slice(0, 45).trimEnd() + "…" : title;
  const runningTitle = rawRunning.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");

  const chapterHtml = chapters
    .map((c, idx) => {
      const chNum = String(c.chapter).padStart(2, "0");
      const chTitle = formatChapterHeading(c.chapter, c.title);
      const isLast = idx === chapters.length - 1;
      const colophon = isLast
        ? `\n  <div class="colophon">\n    ${FLEURON_SVG}\n    <div class="colophon-text">Fin</div>\n  </div>`
        : "";
      if (c.error) {
        return `<section class="chapter">
  <header class="ch-head">
    <div class="ch-eyebrow">Chapter ${esc(chNum)}</div>
    <h2>${esc(chTitle)}</h2>
    <div class="ch-ornament">${FLEURON_SVG}</div>
  </header>
  <p class="error">${esc(c.error)}</p>${colophon}
</section>`;
      }

      let afterBreak = true;
      let usedDropCap = false;
      const bodyHtml = (c.blocks || [])
        .map((b) => {
          if (b.type === "break") {
            afterBreak = true;
            return `<div class="scene-break">${FLEURON_SVG}</div>`;
          }
          if (b.type === "image") {
            afterBreak = true;
            return `<figure class="ch-figure"><img src="${esc(b.src)}" alt="" /></figure>`;
          }
          const canDrop = !usedDropCap && !rtl && b.text.length >= 60 && /^[A-Za-z\u00C0-\u024F]/.test(b.text);
          const html = formatParagraph(b.text, afterBreak || canDrop, canDrop);
          if (canDrop) usedDropCap = true;
          afterBreak = false;
          return html;
        })
        .join("\n  ");

      return `<section class="chapter">
  <header class="ch-head">
    <div class="ch-eyebrow">Chapter ${esc(chNum)}</div>
    <h2>${esc(chTitle)}</h2>
    <div class="ch-ornament">${FLEURON_SVG}</div>
  </header>
  <div class="ch-body">
  ${bodyHtml}${colophon}
  </div>
</section>`;
    })
    .join("\n");

  const tocHtml = chapters
    .map((c) => {
      const chNum = String(c.chapter).padStart(2, "0");
      const chTitle = formatChapterHeading(c.chapter, c.title);
      const chWords = countWords(
        (c.blocks || [])
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join(" "),
      );
      const rightLabel = c.error ? "Locked" : `${chWords.toLocaleString("en-US")} words`;
      return `<li>
        <span class="toc-num">${esc(chNum)}</span>
        <span class="toc-title">${esc(chTitle)}</span>
        <span class="toc-dots"></span>
        <span class="toc-meta">${esc(rightLabel)}</span>
      </li>`;
    })
    .join("\n      ");

  return `<!DOCTYPE html>
<html lang="${esc(langCode || CONFIG.locale)}">
<head>
<meta charset="utf-8" />
<style>
  :root {
    --cover-bg-1: ${theme.coverBg1};
    --cover-bg-2: ${theme.coverBg2};
    --cover-bg-3: ${theme.coverBg3};
    --cover-scrim-1: ${theme.coverScrim1};
    --cover-scrim-2: ${theme.coverScrim2};
    --cover-scrim-3: ${theme.coverScrim3};
    --cover-glow: ${theme.coverGlow};
    --cover-accent: ${theme.coverAccent};
    --cover-border: ${theme.coverBorder};
    --cover-border-soft: ${theme.coverBorderSoft};
    --cover-title: ${theme.coverTitle};
    --cover-author: ${theme.coverAuthor};
    --cover-meta: ${theme.coverMeta};
    --paper-accent: ${theme.paperAccent};
    --paper-accent-soft: ${theme.paperAccentSoft};
    --paper-tint: ${theme.paperTint};
    --paper-border: ${theme.paperBorder};
  }
  @page {
    size: A5;
    margin: 18mm 15mm 18mm;
    @top-center {
      content: "${runningTitle}";
      font-family: "Segoe UI", "Helvetica Neue", sans-serif;
      font-size: 6.8pt;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #9e8f7b;
      vertical-align: bottom;
      padding-bottom: 4mm;
    }
    @bottom-center {
      content: counter(page);
      font-family: "Segoe UI", "Helvetica Neue", sans-serif;
      font-size: 7.5pt;
      letter-spacing: 0.08em;
      color: #8b7b66;
      vertical-align: top;
      padding-top: 4mm;
    }
  }
  @page :first {
    margin: 0;
    @top-center { content: none; }
    @bottom-center { content: none; }
  }
  @page front {
    @top-center { content: none; }
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    font-family: "Georgia", "Cambria", "Segoe UI Symbol", "Leelawadee UI", "Yu Gothic", "Malgun Gothic", "Microsoft YaHei", "Microsoft JhengHei", "Tahoma", serif;
    color: #26201b;
    font-size: 10pt;
    line-height: 1.72;
    background: #ffffff;
  }
  .rtl {
    direction: rtl;
    text-align: right;
  }
  .rtl .synopsis {
    border-left: none;
    border-right: 2pt solid var(--paper-accent-soft);
    border-radius: 1.5mm 0 0 1.5mm;
    text-align: right;
  }
  .rtl .ch-body p {
    text-align: right;
  }

  /* Cover Page (Full-bleed A5) */
  .cover {
    position: relative;
    width: 148mm;
    height: 210mm;
    overflow: hidden;
    page-break-after: always;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    text-align: center;
    padding: 15mm 14mm;
    background: linear-gradient(165deg, var(--cover-bg-1) 0%, var(--cover-bg-2) 60%, var(--cover-bg-3) 100%);
    color: var(--cover-title);
  }
  .cover-backdrop {
    position: absolute;
    inset: 0;
    overflow: hidden;
    z-index: 0;
  }
  .cover-backdrop-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .cover-frame {
    position: absolute;
    inset: 7.5mm;
    border: 0.75pt solid var(--cover-border);
    pointer-events: none;
    z-index: 2;
  }
  .cover-frame::after {
    content: "";
    position: absolute;
    inset: 1.8mm;
    border: 0.5pt solid var(--cover-border-soft);
  }
  .cover-top, .cover-center, .cover-bottom {
    position: relative;
    z-index: 3;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .cover-kicker {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7pt;
    letter-spacing: 0.36em;
    text-transform: uppercase;
    color: var(--cover-accent);
  }
  .cover-ornament {
    color: var(--cover-accent);
    margin-top: 2.5mm;
  }
  .poster-wrap {
    padding: 2mm;
    border: 0.75pt solid var(--cover-border);
    background: rgba(12, 10, 10, 0.45);
    border-radius: 2mm;
    box-shadow: 0 8mm 20mm rgba(0, 0, 0, 0.55);
    margin: 4mm 0 6mm;
  }
  .poster-wrap img {
    display: block;
    width: auto;
    height: auto;
    max-width: 58mm;
    max-height: ${posterMaxH}mm;
    object-fit: contain;
    border-radius: 1mm;
  }
  .cover h1 {
    font-family: "Georgia", "Cambria", "Segoe UI Symbol", "Leelawadee UI", "Yu Gothic", "Malgun Gothic", "Microsoft YaHei", "Microsoft JhengHei", "Tahoma", serif;
    font-size: ${coverTitlePt}pt;
    line-height: 1.24;
    font-weight: 600;
    color: var(--cover-title);
    margin: 0;
    max-width: 114mm;
    overflow-wrap: break-word;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.45);
  }
  .cover .author {
    margin-top: 3.5mm;
    font-style: italic;
    font-size: 10.5pt;
    color: var(--cover-author);
    letter-spacing: 0.03em;
  }
  .cover-meta {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.5pt;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--cover-meta);
    border-top: 0.5pt solid var(--cover-border);
    padding-top: 3.5mm;
    width: 92mm;
  }

  /* Frontmatter: Synopsis + Contents */
  .frontmatter {
    page: front;
    page-break-after: always;
  }
  .fm-label {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.2pt;
    letter-spacing: 0.28em;
    text-transform: uppercase;
    color: var(--paper-accent);
    margin: 0 0 2mm;
  }
  .fm-title {
    font-size: 14pt;
    line-height: 1.28;
    color: #241e19;
    margin: 0 0 1.5mm;
    font-weight: 600;
  }
  .fm-author {
    font-style: italic;
    font-size: 9.5pt;
    color: #726250;
    margin: 0 0 5mm;
  }
  .synopsis {
    background: var(--paper-tint);
    border-left: 2pt solid var(--paper-accent-soft);
    padding: 3.8mm 4.5mm;
    border-radius: 0 1.5mm 1.5mm 0;
    font-size: 8.8pt;
    line-height: 1.62;
    color: #3f362d;
    margin: 0 0 7mm;
    text-align: justify;
    white-space: pre-line;
  }
  .toc-head {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 8pt;
    letter-spacing: 0.26em;
    text-transform: uppercase;
    color: var(--paper-accent);
    border-bottom: 0.75pt solid var(--paper-border);
    padding-bottom: 2mm;
    margin: 0 0 3.5mm;
  }
  .toc-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .toc-list li {
    display: flex;
    align-items: baseline;
    gap: 2.5mm;
    margin: 2.2mm 0;
    font-size: 9.3pt;
    line-height: 1.45;
    break-inside: avoid;
  }
  .toc-num {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.8pt;
    font-weight: 600;
    color: var(--paper-accent);
    min-width: 6mm;
  }
  .toc-title {
    color: #2b241e;
    flex-shrink: 1;
  }
  .toc-dots {
    flex: 1;
    border-bottom: 0.6pt dotted #cbbba4;
    min-width: 6mm;
    transform: translateY(-2pt);
  }
  .toc-meta {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.5pt;
    color: #8b7b66;
    white-space: nowrap;
  }
  .fm-foot {
    margin-top: 8mm;
    padding-top: 3mm;
    border-top: 0.5pt solid #e8dfd0;
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.2pt;
    color: #9b8c78;
    text-align: center;
    letter-spacing: 0.06em;
  }

  /* Chapters */
  .chapter {
    page-break-before: always;
  }
  .chapter:first-of-type {
    page-break-before: auto;
  }
  .ch-head {
    text-align: center;
    margin: 2mm 0 7mm;
    break-after: avoid;
    page-break-after: avoid;
  }
  .ch-eyebrow {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7.5pt;
    letter-spacing: 0.32em;
    text-transform: uppercase;
    color: var(--paper-accent);
    margin-bottom: 2mm;
  }
  .ch-head h2 {
    font-family: "Georgia", "Cambria", "Segoe UI Symbol", "Leelawadee UI", "Yu Gothic", "Malgun Gothic", "Microsoft YaHei", "Microsoft JhengHei", "Tahoma", serif;
    font-size: 14pt;
    line-height: 1.3;
    font-weight: 600;
    color: #241e19;
    margin: 0;
  }
  .ch-ornament {
    color: var(--paper-accent-soft);
    margin-top: 3mm;
  }
  .ch-body p {
    margin: 0 0 1.8mm;
    text-align: justify;
    text-indent: 1.35em;
    hyphens: none;
    orphans: 3;
    widows: 3;
  }
  .ch-body p.lead {
    text-indent: 0;
  }
  .ch-body p.has-dropcap {
    display: flow-root;
  }
  .dropcap {
    float: left;
    font-family: "Georgia", "Cambria", serif;
    font-size: 2.75em;
    line-height: 0.84;
    padding: 0.7mm 1.2mm 0 0;
    color: var(--paper-accent);
    font-weight: 600;
  }
  .scene-break {
    text-align: center;
    color: var(--paper-accent-soft);
    margin: 5mm 0;
    break-inside: avoid;
  }
  .ch-figure {
    margin: 5mm 0;
    text-align: center;
    break-inside: avoid;
  }
  .ch-figure img {
    max-width: 100%;
    max-height: 115mm;
    border-radius: 1.5mm;
    box-shadow: 0 2mm 8mm rgba(0, 0, 0, 0.12);
  }
  .error {
    color: #9b3b2e;
    font-style: italic;
    text-align: center;
    margin-top: 8mm;
    text-indent: 0 !important;
  }
  .colophon {
    margin-top: 6mm;
    text-align: center;
    color: #9e8f7b;
    break-inside: avoid;
    page-break-before: avoid;
  }
  .colophon-text {
    font-family: "Segoe UI", "Helvetica Neue", sans-serif;
    font-size: 7pt;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    margin-top: 1.5mm;
  }
</style>
</head>
<body>
<div class="cover">
  <div class="cover-backdrop">
    ${backdropSrc ? `<img class="cover-backdrop-img" src="${esc(backdropSrc)}" alt="" />` : ""}
  </div>
  <div class="cover-frame"></div>
  <div class="cover-top">
    <div class="cover-kicker">WTR-Lab Edition</div>
    <div class="cover-ornament">${FLEURON_SVG}</div>
  </div>
  <div class="cover-center">
    ${image ? `<div class="poster-wrap"><img src="${image}" alt="" /></div>` : ""}
    <h1>${esc(title)}</h1>
    ${author ? `<div class="author">by ${esc(author)}</div>` : ""}
  </div>
  <div class="cover-bottom">
    <div class="cover-meta">${esc(chapters.length)} ${chapters.length === 1 ? "Chapter" : "Chapters"} &nbsp;&middot;&nbsp; ${words.toLocaleString("en-US")} Words &nbsp;&middot;&nbsp; ${readMins} Min Read</div>
  </div>
</div>

<div class="frontmatter${rtl ? " rtl" : ""}">
  <div class="fm-label">About This Edition</div>
  <h1 class="fm-title">${esc(title)}</h1>
  ${author ? `<div class="fm-author">Written by ${esc(author)}</div>` : ""}
  ${description ? `<div class="synopsis">${esc(description)}</div>` : ""}
  <h2 class="toc-head">Table of Contents</h2>
  <ol class="toc-list">
    ${tocHtml}
  </ol>
  <div class="fm-foot">${esc(novel.chapter_count ?? chapters.length)} total chapters on WTR-Lab &nbsp;&middot;&nbsp; ${readCount} paragraphs &nbsp;&middot;&nbsp; ${translationInfo ? `Google Translate (${esc(translationInfo.to.toUpperCase())})` : "Clean Glossary Edition"}</div>
</div>

<div class="book-content${rtl ? " rtl" : ""}">
${chapterHtml}
</div>
</body>
</html>`;
}

async function renderNovelPdf(session, novel, chapters, outFile, translationInfo = null) {
  const chromePath = findChrome(session.chromePath);
  if (!chromePath) {
    throw new Error(
      "Chrome/Chromium tidak ditemukan. Set CHROME_PATH ke path browser, atau jalankan dataset browser Puppeteer.",
    );
  }
  const coverDataUri = await fetchCoverDataUri(session, novel.data?.image);
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: chromePath,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
    const theme = await extractCoverTheme(page, coverDataUri);
    const backdropDataUri = await buildCoverBackdropDataUri(page, coverDataUri, theme);
    const html = buildHtml(
      novel,
      chapters,
      theme,
      coverDataUri || "",
      session.translateTo || session.locale,
      translationInfo,
      backdropDataUri || "",
    );
    if (process.env.PDF_DEBUG_HTML) fs.writeFileSync(outFile.replace(/\.pdf$/, ".html"), html);
    await page.setContent(html, { waitUntil: "networkidle0" });
    const layoutChecks = await page.evaluate(() => {
      let brokenImagesRemoved = 0;
      for (const fig of document.querySelectorAll(".ch-figure")) {
        const img = fig.querySelector("img");
        if (!img || !img.complete || img.naturalWidth === 0) {
          fig.remove();
          brokenImagesRemoved++;
        }
      }

      let coverOverflowFixed = false;
      const cover = document.querySelector(".cover");
      const titleEl = cover?.querySelector("h1");
      const posterImg = cover?.querySelector(".poster-wrap img");
      if (cover && titleEl) {
        let guard = 0;
        while (cover.scrollHeight > cover.clientHeight + 2 && guard < 8) {
          coverOverflowFixed = true;
          const curPt = parseFloat(getComputedStyle(titleEl).fontSize) * 0.75;
          if (curPt > 10.5) titleEl.style.fontSize = `${(curPt - 1.2).toFixed(1)}pt`;
          if (posterImg) {
            const curH = parseFloat(getComputedStyle(posterImg).maxHeight);
            if (curH > 140) posterImg.style.maxHeight = `${Math.round(curH * 0.88)}px`;
          }
          guard++;
        }
      }
      return { coverOverflowFixed, brokenImagesRemoved };
    });
    await page.pdf({
      path: outFile,
      preferCSSPageSize: true,
      printBackground: true,
    });
    return { theme, layoutChecks };
  } finally {
    await browser.close();
  }
}

function formatChapterRange(chapters) {
  if (!chapters.length) return "ch0";
  const first = chapters[0].chapter;
  const last = chapters[chapters.length - 1].chapter;
  return first === last ? `ch${first}` : `ch${first}-${last}`;
}

async function buildNovelPdf(session, novel) {
  const list = (await getChapters(session, novel.raw_id)).slice().sort((a, b) => a.order - b.order);
  const picked = list.slice(0, Math.max(1, session.chapters));
  const chapters = [];
  for (let i = 0; i < picked.length; i++) {
    if (i > 0) await sleep(session.delayMs);
    chapters.push(await readChapter(session, novel, picked[i]));
  }

  let weirdSymbolsRemaining = 0;
  for (const ch of chapters) {
    if (/[※⛬〓\uFFFD]|%\{/.test(ch.title || "")) weirdSymbolsRemaining++;
    for (const b of ch.blocks || []) {
      if (b.type === "text" && /[※⛬〓\uFFFD]|%\{/.test(b.text)) weirdSymbolsRemaining++;
    }
  }

  let renderNovel = novel;
  let renderChapters = chapters;
  let translation = null;
  if (session.translateTo && session.translateTo.toLowerCase() !== "none") {
    const translated = await translateNovelContent(session, novel, chapters);
    renderNovel = translated.novel;
    renderChapters = translated.chapters;
    translation = translated.translation;
  }

  fs.mkdirSync(session.outDir, { recursive: true });
  const baseSlug = slugify(stripTokens(novel.data?.title)) || `novel-${novel.raw_id}`;
  const langSuffix = translation ? `-${slugify(translation.to) || "tr"}` : "";
  const outFile = path.join(session.outDir, `${baseSlug}-${formatChapterRange(chapters)}${langSuffix}.pdf`);
  const { theme, layoutChecks } = await renderNovelPdf(session, renderNovel, renderChapters, outFile, translation);
  return {
    title: stripTokens(renderNovel.data?.title),
    author: stripTokens(renderNovel.data?.author),
    url: `${session.baseUrl}/${session.locale}/novel/${novel.raw_id}/${novel.slug}`,
    pdf: outFile,
    translation,
    theme: { coverBg: theme.coverBg1, coverAccent: theme.coverAccent, paperAccent: theme.paperAccent },
    checks: { weirdSymbolsRemaining, ...layoutChecks },
    chapters: renderChapters.map((c) => ({ chapter: c.chapter, title: c.title, error: c.error || null })),
  };
}

function decodeBase64Utf8(b64) {
  if (!b64) return "";
  try {
    return Buffer.from(String(b64), "base64").toString("utf8").trim();
  } catch {
    return "";
  }
}

function parseNovelRef(input) {
  const raw = String(input || "").trim();
  const urlMatch = raw.match(/\/novel\/(\d+)(?:\/([^/?#]+))?/i);
  if (urlMatch) {
    return { type: "url", rawId: Number(urlMatch[1]), slug: urlMatch[2] || "" };
  }
  if (/^\d+$/.test(raw)) {
    return { type: "id", rawId: Number(raw), slug: "" };
  }
  return { type: "keyword", query: raw };
}

async function resolveNovelsFromInput(session, input, limit, allowIdStub = false) {
  const ref = parseNovelRef(input);
  if (ref.type === "url") {
    const query = ref.slug || String(ref.rawId);
    const list = ref.slug ? await searchNovels(session, query) : [];
    const exact = list.find((n) => Number(n.raw_id) === ref.rawId);
    if (exact) return [exact];
    if (list.length) return [list[0]];
    if (allowIdStub) {
      return [{ raw_id: ref.rawId, slug: ref.slug, data: { title: ref.slug.replace(/-/g, " ") || `Novel ${ref.rawId}` } }];
    }
    throw new Error(`Novel dari URL tidak ditemukan via search (${input})`);
  }
  if (ref.type === "id") {
    if (allowIdStub) {
      return [{ raw_id: ref.rawId, slug: "", data: { title: `Novel ${ref.rawId}` } }];
    }
    throw new Error(`Pakai URL lengkap (/novel/${ref.rawId}/<slug>) atau kata kunci judul untuk generate PDF.`);
  }
  return (await searchNovels(session, ref.query)).slice(0, limit);
}

function formatNovelSummary(session, novel) {
  const slug = novel.slug || "";
  const url = slug
    ? `${session.baseUrl}/${session.locale}/novel/${novel.raw_id}/${slug}`
    : `${session.baseUrl}/${session.locale}/novel/${novel.raw_id}`;
  const rawTitle = stripTokens(novel.data?.raw?.title) || decodeBase64Utf8(novel.data?.raw_title_b64);
  const rawAuthor = stripTokens(novel.data?.raw?.author || novel.author);
  return {
    raw_id: novel.raw_id,
    id: novel.id ?? null,
    slug: slug || null,
    title: stripTokens(novel.data?.title),
    raw_title: rawTitle || null,
    author: stripTokens(novel.data?.author),
    raw_author: rawAuthor || null,
    url,
    image: novel.data?.image || null,
    chapter_count: novel.chapter_count ?? null,
    views: novel.view ?? null,
    in_library: novel.in_library ?? null,
    rating: novel.rating ?? null,
    total_rate: novel.total_rate ?? null,
    power: novel.power ?? null,
    verified: novel.verified ?? null,
    status: novel.status ?? null,
    created_at: novel.created_at ?? null,
    updated_at: novel.updated_at ?? null,
    synopsis: stripTokens(novel.data?.description),
  };
}

async function translateSummaryFields(session, summaries) {
  if (!session.translateTo || session.translateTo.toLowerCase() === "none" || !summaries.length) {
    return summaries;
  }
  const cache = new Map();
  const stats = { translatedSegments: 0, failedSegments: 0, detectedSource: "" };
  const queue = [];
  const metaMap = [];
  for (let i = 0; i < summaries.length; i++) {
    const item = summaries[i];
    const titleIdx = queue.length;
    queue.push(item.title || "");
    const descParts = item.synopsis ? item.synopsis.split(/\r?\n+/).filter((s) => s.trim()) : [];
    const descStart = queue.length;
    queue.push(...descParts);
    metaMap.push({ i, titleIdx, descStart, descLen: descParts.length });
  }
  const translated = await translateStrings(queue, session, cache, stats);
  return summaries.map((item, idx) => {
    const m = metaMap[idx];
    return {
      ...item,
      title: translated[m.titleIdx] || item.title,
      synopsis: m.descLen ? translated.slice(m.descStart, m.descStart + m.descLen).join("\n\n") : item.synopsis,
    };
  });
}

async function searchNovelSummaries(session, input, searchLimit) {
  const novels = await resolveNovelsFromInput(session, input, searchLimit, true);
  const summaries = novels.map((n) => formatNovelSummary(session, n));
  return translateSummaryFields(session, summaries);
}

async function buildNovelDetail(session, novel, chapterLimit = null) {
  const list = (await getChapters(session, novel.raw_id)).slice().sort((a, b) => a.order - b.order);
  const unlockedCount = list.filter((c) => !c.locked).length;
  const picked = Number.isFinite(chapterLimit) && chapterLimit > 0 ? list.slice(0, chapterLimit) : list;
  const base = formatNovelSummary(session, novel);
  if (!base.chapter_count) base.chapter_count = list.length;

  let chaptersOut = picked.map((c) => ({
    chapter: c.order,
    id: c.id ?? null,
    title: stripTokens(c.title || ""),
    raw_title: stripTokens(c.name || "") || null,
    locked: Boolean(c.locked),
    updated_at: c.updated_at ?? null,
    url: base.slug ? `${base.url}/chapter-${c.order}` : null,
  }));

  if (session.translateTo && session.translateTo.toLowerCase() !== "none") {
    const [trBase] = await translateSummaryFields(session, [base]);
    base.title = trBase.title;
    base.synopsis = trBase.synopsis;
    const cache = new Map();
    const stats = { translatedSegments: 0, failedSegments: 0, detectedSource: "" };
    const translatedTitles = await translateStrings(
      chaptersOut.map((c) => c.title),
      session,
      cache,
      stats,
    );
    chaptersOut = chaptersOut.map((c, idx) => ({ ...c, title: translatedTitles[idx] || c.title }));
  }

  return {
    ...base,
    chapter_stats: {
      total: list.length,
      unlocked: unlockedCount,
      locked: list.length - unlockedCount,
    },
    chapters: chaptersOut,
  };
}

async function processKeyword(session, keyword, options = {}) {
  if (options.mode === "search") {
    return searchNovelSummaries(session, keyword, options.searchLimit);
  }
  if (options.mode === "detail") {
    const novels = await resolveNovelsFromInput(session, keyword, session.limit, true);
    const out = [];
    for (let i = 0; i < novels.length; i++) {
      if (i > 0) await sleep(session.delayMs);
      out.push(await buildNovelDetail(session, novels[i], options.chapterLimit));
    }
    return out;
  }

  const novels = await resolveNovelsFromInput(session, keyword, session.limit, false);
  const result = [];
  for (let i = 0; i < novels.length; i++) {
    if (i > 0) await sleep(session.delayMs);
    result.push(await buildNovelPdf(session, novels[i]));
  }
  return result;
}

function parseCliArgs(argv) {
  const overrides = {};
  const rawInputs = [];
  let listLangs = false;
  let mode = "pdf";

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--list-langs") {
      listLangs = true;
    } else if (arg === "--search" || arg === "-s") {
      mode = "search";
    } else if (arg === "--detail" || arg === "-d") {
      mode = "detail";
    } else if (arg === "--to" || arg === "-t" || arg === "--lang") {
      if (i + 1 >= argv.length) throw new Error(`Flag ${arg} membutuhkan kode bahasa (mis. id, en, ja, ko)`);
      overrides.translateTo = argv[++i];
    } else if (/^--(?:to|lang)=/.test(arg)) {
      overrides.translateTo = arg.split("=").slice(1).join("=");
    } else if (arg === "--from") {
      if (i + 1 >= argv.length) throw new Error("Flag --from membutuhkan kode bahasa sumber");
      overrides.translateFrom = argv[++i];
    } else if (arg.startsWith("--from=")) {
      overrides.translateFrom = arg.split("=").slice(1).join("=");
    } else if (arg === "--google-key") {
      if (i + 1 >= argv.length) throw new Error("Flag --google-key membutuhkan API key");
      overrides.googleApiKey = argv[++i];
    } else if (arg.startsWith("--google-key=")) {
      overrides.googleApiKey = arg.split("=").slice(1).join("=");
    } else if (arg === "--chapters" || arg === "-c") {
      overrides.chapters = Number(argv[++i]);
    } else if (arg.startsWith("--chapters=")) {
      overrides.chapters = Number(arg.split("=").slice(1).join("="));
    } else if (arg === "--limit" || arg === "-l") {
      overrides.limit = Number(argv[++i]);
    } else if (arg.startsWith("--limit=")) {
      overrides.limit = Number(arg.split("=").slice(1).join("="));
    } else {
      rawInputs.push(arg);
    }
  }

  return { overrides, rawInputs, listLangs, mode };
}

function readInputs(args) {
  if (!args.length) {
    throw new Error(
      'Pakai: node zyvor-pdf.mjs [--search | --detail] [--to=<bahasa>] [--chapters=<n>] "<kata kunci / URL>" (cek bahasa: --list-langs)',
    );
  }
  const inputs = [];
  for (const arg of args) {
    let isFile = false;
    try {
      isFile = fs.statSync(arg).isFile();
    } catch {}
    if (isFile) {
      for (const line of fs.readFileSync(arg, "utf8").split(/\r?\n/)) {
        if (line.trim()) inputs.push(line.trim());
      }
    } else {
      inputs.push(arg);
    }
  }
  return inputs;
}

async function main() {
  const rawArgs = process.argv.slice(2);
  const inputLabel = rawArgs.join(" ");
  try {
    const { overrides, rawInputs, listLangs, mode } = parseCliArgs(rawArgs);
    if (listLangs) {
      console.log(
        JSON.stringify(
          {
            status: true,
            code: 200,
            note: "Semua kode ISO/BCP-47 Google Translate didukung. Daftar populer:",
            languages: POPULAR_LANGUAGES.map(([code, name]) => ({ code, name })),
            aliases: LANGUAGE_ALIASES,
          },
          null,
          2,
        ),
      );
      return;
    }
    const inputs = readInputs(rawInputs);
    const session = getSessionConfig(overrides);
    const searchLimit =
      Number.isFinite(overrides.limit) && overrides.limit > 0
        ? overrides.limit
        : Number(process.env.WTR_LIMIT || 0) || 10;
    const chapterLimit = Number.isFinite(overrides.chapters) && overrides.chapters > 0 ? overrides.chapters : null;

    const result = [];
    for (const keyword of inputs) {
      result.push(...(await processKeyword(session, keyword, { mode, searchLimit, chapterLimit })));
    }
    console.log(JSON.stringify({ status: true, code: 200, mode, input: inputLabel, result }, null, 2));
  } catch (err) {
    console.error(err.message);
    console.log(JSON.stringify({ status: false, code: err.status ?? 0, input: inputLabel, result: null }, null, 2));
    process.exitCode = 1;
  }
}

main();
