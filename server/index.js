// =============================================================
// 이지마케팅 GEO 서버
// - 거래처 화면/관리자 화면(dist) 제공
// - 신청 데이터 저장 (DATA_DIR/leads.json)
// - 관리자 API (ADMIN_TOKEN 필요)
// - (선택) 신청 완료 건을 구글 시트로 전달
// =============================================================
import express from "express";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { buildJsonLd, storeFaq, storeDescription } from "../src/lib/geo.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

// .env 파일이 있으면 읽기 (별도 패키지 없이)
const envFile = path.join(ROOT, ".env");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const PORT = Number(process.env.PORT || 8787);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || "";
const DATA_DIR = path.resolve(ROOT, process.env.DATA_DIR || "data");
const DATA_FILE = path.join(DATA_DIR, "leads.json");
const SHEETS_WEBHOOK_URL = process.env.SHEETS_WEBHOOK_URL || "";
const SHEETS_SECRET = process.env.SHEETS_SECRET || "";
const DIST = path.join(ROOT, "dist");
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

if (!ADMIN_TOKEN || ADMIN_TOKEN.length < 12 || ADMIN_TOKEN.startsWith("change-me")) {
  console.warn("[경고] ADMIN_TOKEN이 없거나 너무 짧습니다. 관리자 화면이 잠겨 있습니다. .env에 12자 이상으로 설정하세요.");
}

/* ---------------- 저장소 (JSON 파일) ---------------- */
fs.mkdirSync(DATA_DIR, { recursive: true });
let store = {};
try {
  if (fs.existsSync(DATA_FILE)) store = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
} catch (e) {
  const backup = `${DATA_FILE}.broken-${Date.now()}`;
  fs.copyFileSync(DATA_FILE, backup);
  console.error(`[오류] leads.json을 읽지 못해 ${backup}로 백업하고 새로 시작합니다.`, e);
  store = {};
}

let writing = Promise.resolve();
function persist() {
  const snapshot = JSON.stringify(store, null, 2);
  writing = writing
    .then(async () => {
      const tmp = `${DATA_FILE}.tmp`;
      await fs.promises.writeFile(tmp, snapshot, "utf8");
      await fs.promises.rename(tmp, DATA_FILE);
    })
    .catch((e) => console.error("[오류] 저장 실패", e));
  return writing;
}

/* ---------------- 입력 정리 ---------------- */
const str = (v, max = 1000) => (v === null || v === undefined ? null : String(v).slice(0, max));
const strArr = (v) => (Array.isArray(v) ? v.slice(0, 20).map((x) => String(x).slice(0, 500)) : v === null ? null : null);
const bool = (v) => v === true;

const PROFILE_FIELDS = {
  store_name: (v) => str(v, 100),
  region: (v) => str(v, 100),
  category: (v) => str(v, 100),
  main_product: (v) => str(v, 200),
  naver_place_url: (v) => str(v, 500),
  other_urls: strArr,
  address_and_parking: (v) => str(v, 1000),
  unique_selling_point: (v) => str(v, 1000),
  gift_and_delivery: (v) => str(v, 1000),
  target_questions: strArr,
  completeness: (v) => Math.max(0, Math.min(100, Number(v) || 0)),
};

// 신청 후 관리자·사장님 피드백으로 채워지는 항목 (거래처 온보딩 화면에서는 받지 않음)
const EXTRA_PROFILE_FIELDS = {
  category: (v) => str(v, 100),
  main_product: (v) => str(v, 200),
  business_hours: (v) => str(v, 300),
  price_info: (v) => str(v, 500),
  place_intro: (v) => str(v, 1500),
  street_address: (v) => str(v, 300),
  business_phone: (v) => (v === null || v === undefined ? null : String(v).replace(/[^0-9\-+ ]/g, "").trim().slice(0, 30) || null),
};

const CLIENT_STATUSES = new Set(["onboarding", "ready_to_signup", "trial_2weeks"]);
const ADMIN_STATUSES = new Set(["onboarding", "ready_to_signup", "trial_2weeks", "contacted", "setting_done", "paid", "dropped"]);

const LEAD_FIELDS = {
  status: (v) => (CLIENT_STATUSES.has(v) ? v : "onboarding"),
  source: (v) => str(v, 50),
  initial_query: (v) => str(v, 300),
  owner_name: (v) => str(v, 30),
  owner_phone: (v) => str(v, 20),
  needs_place_agency: bool,
  place_agency_agreed: bool,
  privacy_agreed: bool,
  privacy_agreed_at: (v) => str(v, 30),
  privacy_version: (v) => str(v, 30),
  assigned_blog: (v) => str(v, 100),
  trial_start: (v) => str(v, 10),
  trial_end: (v) => str(v, 10),
  created_at: (v) => str(v, 30),
};

const pick = (obj, schema) => {
  const out = {};
  for (const [k, fn] of Object.entries(schema)) out[k] = fn(obj?.[k]);
  return out;
};

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;
const newToken = () => crypto.randomBytes(24).toString("base64url");
const itemId = () => crypto.randomBytes(8).toString("hex");
const PHONE_RE = /^01\d-?\d{3,4}-?\d{4}$/;

/* ---------------- 간단한 요청 제한 ---------------- */
const hits = new Map();
function rateLimit(limit, windowMs) {
  return (req, res, next) => {
    const key = `${req.ip}:${limit}`;
    const now = Date.now();
    const h = hits.get(key) || { n: 0, t: now };
    if (now - h.t > windowMs) {
      h.n = 0;
      h.t = now;
    }
    h.n += 1;
    hits.set(key, h);
    if (h.n > limit) return res.status(429).json({ error: "요청이 너무 많아요. 잠시 후 다시 시도해 주세요." });
    return next();
  };
}
setInterval(() => {
  const now = Date.now();
  for (const [k, h] of hits) if (now - h.t > 10 * 60 * 1000) hits.delete(k);
}, 60 * 1000).unref();

/* ---------------- 구글 시트 전달 (선택) ---------------- */
async function forwardToSheets(record) {
  if (!SHEETS_WEBHOOK_URL) return;
  try {
    const res = await fetch(SHEETS_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: SHEETS_SECRET, record }),
      redirect: "follow",
    });
    if (!res.ok) console.error("[시트] 전달 실패", res.status);
  } catch (e) {
    console.error("[시트] 전달 오류", e.message);
  }
}

/* ---------------- 앱 ---------------- */
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
const jsonSmall = express.json({ limit: "64kb" });
const jsonPhotos = express.json({ limit: "25mb" });
// 사진 업로드 주소만 큰 요청을 받고, 나머지는 작게 제한
app.use((req, res, next) => (/^\/api\/status\/[^/]+\/photos$/.test(req.path) ? jsonPhotos(req, res, next) : jsonSmall(req, res, next)));
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  next();
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

// 거래처 화면: 진행 중 저장 + 최종 신청
app.put("/api/leads/:id", rateLimit(120, 60 * 1000), async (req, res) => {
  const { id } = req.params;
  if (!ID_RE.test(id)) return res.status(400).json({ error: "잘못된 요청이에요." });

  const existing = store[id];
  // 이미 신청이 끝났거나 관리자가 상태를 바꾼 건은 거래처 화면에서 덮어쓰지 않음
  if (existing && !["onboarding", "ready_to_signup"].includes(existing.lead.status)) {
    return res.json({ ok: true, locked: true });
  }

  const lead = pick(req.body?.lead, LEAD_FIELDS);
  const profile = pick(req.body?.profile, PROFILE_FIELDS);
  lead.lead_id = id;

  const submitting = lead.status === "trial_2weeks";
  if (submitting) {
    if (!lead.owner_name || lead.owner_name.trim().length < 2) return res.status(400).json({ error: "대표자 성함을 확인해 주세요." });
    if (!PHONE_RE.test(lead.owner_phone || "")) return res.status(400).json({ error: "연락처를 확인해 주세요." });
    if (!lead.privacy_agreed) return res.status(400).json({ error: "개인정보 수집·이용 동의가 필요해요." });
    if (lead.needs_place_agency && !lead.place_agency_agreed) return res.status(400).json({ error: "플레이스 대행 신청에 체크해 주세요." });
  } else {
    // 신청 전에는 개인정보를 받지 않음
    lead.owner_name = null;
    lead.owner_phone = null;
    lead.privacy_agreed = false;
    lead.privacy_agreed_at = null;
  }

  const now = new Date().toISOString();
  const record = {
    id,
    lead,
    profile,
    admin: existing?.admin || { memo: "" },
    created_at: existing?.created_at || now,
    updated_at: now,
    submitted_at: submitting ? now : null,
  };
  if (submitting) {
    record.status_token = existing?.status_token || newToken();
    record.progress = [
      {
        id: itemId(),
        at: now,
        kind: "notice",
        title: "무료 세팅 신청을 받았어요",
        body: "이 페이지에서 진행 상황을 계속 알려드려요. 가게 정보가 더 필요할 때는 여기서 하나씩 여쭤볼게요.",
        response: null,
      },
    ];
  }
  store[id] = record;
  await persist();
  if (submitting) {
    console.log(`[신청] ${profile.store_name || "-"} / ${profile.region || "-"} / ${lead.owner_name}`);
    forwardToSheets(record);
    return res.json({ ok: true, status_url: `/s/${record.status_token}` });
  }
  return res.json({ ok: true });
});

/* ---------------- 관리자 API ---------------- */
function requireAdmin(req, res, next) {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!ADMIN_TOKEN || ADMIN_TOKEN.length < 12 || ADMIN_TOKEN.startsWith("change-me")) {
    return res.status(401).json({ error: "서버에 ADMIN_TOKEN이 설정되지 않았어요." });
  }
  const a = Buffer.from(token);
  const b = Buffer.from(ADMIN_TOKEN);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "인증 실패" });
  }
  return next();
}

app.use("/api/admin", rateLimit(60, 60 * 1000), requireAdmin);

app.get("/api/admin/leads", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ records: Object.values(store) });
});

app.patch("/api/admin/leads/:id", async (req, res) => {
  const rec = store[req.params.id];
  if (!rec) return res.status(404).json({ error: "없는 신청이에요." });
  const { status, memo, profile, publish } = req.body || {};
  if (publish !== undefined) {
    // AI 검색용 가게 정보 페이지 공개/비공개
    rec.public = {
      ...(rec.public || {}),
      slug: rec.public?.slug || crypto.randomBytes(5).toString("hex"),
      published: publish === true,
      published_at: publish === true ? new Date().toISOString() : rec.public?.published_at || null,
    };
  }
  if (status !== undefined) {
    if (!ADMIN_STATUSES.has(status)) return res.status(400).json({ error: "알 수 없는 상태값이에요." });
    rec.lead.status = status;
  }
  if (memo !== undefined) rec.admin = { ...(rec.admin || {}), memo: String(memo).slice(0, 2000) };
  if (profile && typeof profile === "object") {
    // 관리자 직접 수정: 업종 등 허용된 항목만
    for (const [k, fn] of Object.entries(EXTRA_PROFILE_FIELDS)) {
      if (k in profile) rec.profile[k] = fn(profile[k]);
    }
  }
  rec.updated_at = new Date().toISOString();
  await persist();
  res.json({ ok: true, record: rec });
});

/* ---------------- 진행 알림 · 보강 요청 (관리자 → 사장님) ---------------- */
const REQUEST_TYPES = new Set(["text", "photos", "approve", "confirm"]);
const ITEM_KINDS = new Set(["notice", "report", "request"]);

app.post("/api/admin/leads/:id/progress", async (req, res) => {
  const rec = store[req.params.id];
  if (!rec) return res.status(404).json({ error: "없는 신청이에요." });
  const b = req.body || {};
  if (!ITEM_KINDS.has(b.kind)) return res.status(400).json({ error: "알 수 없는 알림 종류예요." });
  const title = str(b.title, 120);
  if (!title || !title.trim()) return res.status(400).json({ error: "제목을 입력해 주세요." });
  const item = { id: itemId(), at: new Date().toISOString(), kind: b.kind, title, body: str(b.body, 2000) || "", response: null };
  if (b.kind === "report") {
    const hit = Math.max(0, Math.min(999, Number(b.report?.hit) || 0));
    const total = Math.max(0, Math.min(999, Number(b.report?.total) || 0));
    item.report = { hit: Math.min(hit, total), total };
  }
  if (b.kind === "request") {
    const r = b.request || {};
    if (!REQUEST_TYPES.has(r.type)) return res.status(400).json({ error: "알 수 없는 요청 형식이에요." });
    item.request = {
      key: str(r.key, 40),
      type: r.type,
      field: r.field && r.field in EXTRA_PROFILE_FIELDS ? r.field : null,
      why: str(r.why, 500),
      chips: strArr(r.chips),
      shots: strArr(r.shots),
      placeholder: str(r.placeholder, 200),
      proposal: str(r.proposal, 2000),
    };
  }
  rec.status_token = rec.status_token || newToken();
  rec.progress = [...(rec.progress || []), item];
  rec.updated_at = new Date().toISOString();
  await persist();
  res.json({ ok: true, record: rec });
});

app.delete("/api/admin/leads/:id/progress/:itemId", async (req, res) => {
  const rec = store[req.params.id];
  if (!rec) return res.status(404).json({ error: "없는 신청이에요." });
  rec.progress = (rec.progress || []).filter((x) => x.id !== req.params.itemId);
  rec.updated_at = new Date().toISOString();
  await persist();
  res.json({ ok: true, record: rec });
});

app.get("/api/admin/leads/:id/photos/:file", (req, res) => {
  const { id, file } = req.params;
  if (!ID_RE.test(id) || !/^[0-9a-f]{16}\.(jpg|png|webp)$/.test(file)) return res.status(400).end();
  const fp = path.join(UPLOAD_DIR, id, file);
  if (!fs.existsSync(fp)) return res.status(404).end();
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(fp);
});

const CSV_COLUMNS = [
  ["신청ID", (r) => r.id],
  ["상태", (r) => r.lead.status],
  ["신청일시", (r) => r.submitted_at],
  ["대표자", (r) => r.lead.owner_name],
  ["연락처", (r) => r.lead.owner_phone],
  ["상호", (r) => r.profile.store_name],
  ["지역", (r) => r.profile.region],
  ["업종", (r) => r.profile.category],
  ["대표상품", (r) => r.profile.main_product],
  ["네이버플레이스", (r) => r.profile.naver_place_url],
  ["플레이스대행", (r) => (r.lead.needs_place_agency ? (r.lead.place_agency_agreed ? "신청" : "필요") : "")],
  ["기타URL", (r) => (r.profile.other_urls || []).join(" | ")],
  ["위치주차", (r) => r.profile.address_and_parking],
  ["핵심강점", (r) => r.profile.unique_selling_point],
  ["선물택배예약", (r) => r.profile.gift_and_delivery],
  ["노출희망질문", (r) => (r.profile.target_questions || []).join(" | ")],
  ["영업시간", (r) => r.profile.business_hours],
  ["대표가격", (r) => r.profile.price_info],
  ["플레이스소개글", (r) => r.profile.place_intro],
  ["사진수", (r) => r.profile.photo_count],
  ["보강응답", (r) => (r.progress || []).filter((x) => x.kind === "request" && x.response && x.response.status !== "skip").length],
  ["배정블로그", (r) => r.lead.assigned_blog],
  ["검증시작", (r) => r.lead.trial_start],
  ["검증종료", (r) => r.lead.trial_end],
  ["완성도", (r) => r.profile.completeness],
  ["첫입력", (r) => r.lead.initial_query],
  ["메모", (r) => r.admin?.memo],
  ["최초접속", (r) => r.created_at],
  ["최종수정", (r) => r.updated_at],
];
const csvCell = (v) => {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // 엑셀 수식 주입 방지
  return `"${s.replace(/"/g, '""')}"`;
};

app.get("/api/admin/leads.csv", (req, res) => {
  const rows = Object.values(store).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  const csv = [
    CSV_COLUMNS.map(([h]) => csvCell(h)).join(","),
    ...rows.map((r) => CSV_COLUMNS.map(([, fn]) => csvCell(fn(r))).join(",")),
  ].join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=geo-leads.csv");
  res.setHeader("Cache-Control", "no-store");
  res.send("\uFEFF" + csv); // 엑셀 한글 깨짐 방지
});

/* ---------------- 사장님 진행 현황 페이지 (/s/토큰) ---------------- */
const findByToken = (token) => (TOKEN_RE.test(token || "") ? Object.values(store).find((r) => r.status_token === token) : null);

const publicView = (rec) => ({
  store_name: rec.profile?.store_name || "",
  region: rec.profile?.region || "",
  category: rec.profile?.category || "",
  owner_name: rec.lead?.owner_name || "",
  assigned_blog: rec.lead?.assigned_blog || "",
  trial_start: rec.lead?.trial_start || "",
  trial_end: rec.lead?.trial_end || "",
  has_channels: Array.isArray(rec.profile?.other_urls) && rec.profile.other_urls.length > 0,
  progress: (rec.progress || []).map((x) => ({
    id: x.id,
    at: x.at,
    kind: x.kind,
    title: x.title,
    body: x.body,
    report: x.report || null,
    request: x.request ? { ...x.request, field: undefined } : null,
    response: x.response ? { status: x.response.status, note: x.response.note || "", photo_count: (x.response.photos || []).length, consent: !!x.response.consent, at: x.response.at } : null,
  })),
});

app.use("/api/status", rateLimit(60, 60 * 1000));

app.get("/api/status/:token", (req, res) => {
  const rec = findByToken(req.params.token);
  if (!rec) return res.status(404).json({ error: "진행 현황을 찾지 못했어요. 받은 링크를 다시 확인해 주세요." });
  res.setHeader("Cache-Control", "no-store");
  res.json(publicView(rec));
});

const RESPONSE_STATUSES = new Set(["done", "skip", "approved", "revision"]);
app.post("/api/status/:token/respond", async (req, res) => {
  const rec = findByToken(req.params.token);
  if (!rec) return res.status(404).json({ error: "진행 현황을 찾지 못했어요." });
  const { item_id: itemIdIn, status, note } = req.body || {};
  const item = (rec.progress || []).find((x) => x.id === itemIdIn && x.kind === "request");
  if (!item) return res.status(404).json({ error: "응답할 요청을 찾지 못했어요." });
  if (item.response && item.response.status !== "skip") return res.status(409).json({ error: "이미 응답한 요청이에요." });
  if (!RESPONSE_STATUSES.has(status)) return res.status(400).json({ error: "잘못된 응답이에요." });
  const cleanNote = str(note, 1000);
  if ((status === "revision" || (status === "done" && item.request.type === "text")) && !(cleanNote || "").trim()) {
    return res.status(400).json({ error: "내용을 입력해 주세요." });
  }
  item.response = { status, note: cleanNote || "", at: new Date().toISOString() };
  const field = item.request.field;
  if (field && field in EXTRA_PROFILE_FIELDS) {
    if (status === "done" && item.request.type === "text") rec.profile[field] = EXTRA_PROFILE_FIELDS[field](cleanNote);
    if (status === "approved" && item.request.proposal) rec.profile[field] = EXTRA_PROFILE_FIELDS[field](item.request.proposal);
  }
  rec.updated_at = new Date().toISOString();
  await persist();
  console.log(`[응답] ${rec.profile?.store_name || "-"} / ${item.title} / ${status}`);
  res.json({ ok: true, view: publicView(rec) });
});

const imageExt = (buf) => {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "webp";
  return null;
};

app.post("/api/status/:token/photos", rateLimit(10, 60 * 1000), async (req, res) => {
  const rec = findByToken(req.params.token);
  if (!rec) return res.status(404).json({ error: "진행 현황을 찾지 못했어요." });
  const { item_id: itemIdIn, files, consent } = req.body || {};
  const item = (rec.progress || []).find((x) => x.id === itemIdIn && x.kind === "request" && x.request?.type === "photos");
  if (!item) return res.status(404).json({ error: "사진 요청을 찾지 못했어요." });
  if (item.response && item.response.status !== "skip") return res.status(409).json({ error: "이미 사진을 보내주셨어요." });
  const list = Array.isArray(files) ? files.slice(0, 8) : [];
  if (list.length === 0 && consent !== true) return res.status(400).json({ error: "사진을 올리거나 채널 사진 사용에 동의해 주세요." });
  const saved = [];
  const dir = path.join(UPLOAD_DIR, rec.id);
  await fs.promises.mkdir(dir, { recursive: true });
  for (const f of list) {
    const m = String(f?.data || "").match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return res.status(400).json({ error: "사진 형식을 확인해 주세요 (JPG·PNG·WEBP)." });
    const buf = Buffer.from(m[2], "base64");
    if (buf.length > 6 * 1024 * 1024) return res.status(413).json({ error: "사진 한 장이 너무 커요 (6MB 이하)." });
    const ext = imageExt(buf);
    if (!ext) return res.status(400).json({ error: "사진 파일이 아니에요." });
    const name = `${crypto.randomBytes(8).toString("hex")}.${ext}`;
    await fs.promises.writeFile(path.join(dir, name), buf);
    saved.push({ file: name, label: str(f?.label, 40) || "" });
  }
  item.response = { status: "done", note: "", photos: saved, consent: consent === true, at: new Date().toISOString() };
  rec.profile.photo_count = (Number(rec.profile.photo_count) || 0) + saved.length;
  rec.updated_at = new Date().toISOString();
  await persist();
  console.log(`[사진] ${rec.profile?.store_name || "-"} / ${saved.length}장${consent ? " + 채널 사진 동의" : ""}`);
  res.json({ ok: true, view: publicView(rec) });
});

app.use("/api", (req, res) => res.status(404).json({ error: "없는 주소예요." }));

/* ---------------- AI 검색용 가게 정보 페이지 (/store/…) ----------------
 * 크롤러가 자바스크립트를 실행하지 않아도 읽을 수 있게 서버에서 HTML을 바로 만들고,
 * 화면에 보이는 내용과 같은 사실을 JSON-LD(schema.org)로 <head>에 넣습니다. */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const jsonForScript = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c");
const baseUrl = (req) => `${req.protocol}://${req.get("host")}`;
const publishedStores = () => Object.values(store).filter((r) => r.public?.published && r.public?.slug);

function storePage(rec, url) {
  const p = rec.profile || {};
  const jsonld = buildJsonLd(p, url);
  const faq = storeFaq(p);
  const desc = storeDescription(p);
  const links = [p.naver_place_url, ...(p.other_urls || [])].filter((u) => /^https?:\/\//i.test(u || ""));
  const rows = [
    ["업종", p.category],
    ["대표 상품", p.main_product],
    ["가격", p.price_info],
    ["주소", p.street_address],
    ["찾아오는 길·주차", p.address_and_parking],
    ["영업시간", p.business_hours],
    ["전화", p.business_phone],
    ["선물·택배·예약", p.gift_and_delivery],
  ].filter(([, v]) => v);
  const title = `${p.store_name || "가게"} | ${[p.region, p.category].filter(Boolean).join(" ")}`;
  return `<!DOCTYPE html>
<html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc.slice(0, 160))}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc.slice(0, 160))}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website">
<script type="application/ld+json">${jsonForScript(jsonld)}</script>
<style>
body{margin:0;font:16px/1.65 Pretendard,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif;color:#0f172a;background:#f8fafc}
main{max-width:720px;margin:0 auto;padding:32px 18px 48px}
h1{font-size:30px;line-height:1.2;margin:0 0 6px}h2{font-size:19px;margin:32px 0 10px}
.sub{color:#475569;margin:0 0 18px}.card{background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:18px}
dl{display:grid;grid-template-columns:120px 1fr;gap:8px 14px;margin:0}dt{color:#64748b}dd{margin:0}
.q{font-weight:700;margin:14px 0 4px}.q:first-child{margin-top:0}ul{padding-left:18px}a{color:#1d4ed8;word-break:break-all}
footer{margin-top:36px;font-size:13px;color:#94a3b8}
@media(max-width:520px){dl{grid-template-columns:1fr}dt{margin-top:6px}}
</style>
</head><body><main>
<h1>${esc(p.store_name || "")}</h1>
<p class="sub">${esc([p.region, p.category].filter(Boolean).join(" · "))}</p>
<div class="card"><p style="margin:0">${esc(desc)}</p></div>
${p.unique_selling_point ? `<h2>이 가게의 강점</h2><div class="card"><ul>${String(p.unique_selling_point).split(/[,，\n]/).map((x) => x.trim()).filter(Boolean).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
<h2>가게 정보</h2><div class="card"><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>
${faq.length ? `<h2>자주 묻는 질문</h2><div class="card">${faq.map((f) => `<p class="q">${esc(f.q)}</p><p style="margin:0">${esc(f.a)}</p>`).join("")}</div>` : ""}
${links.length ? `<h2>공식 채널</h2><div class="card"><ul>${links.map((u) => `<li><a href="${esc(u)}" rel="noopener">${esc(u)}</a></li>`).join("")}</ul></div>` : ""}
<footer>사장님 확인을 받아 이지마케팅이 정리한 가게 정보입니다. 마지막 업데이트 ${esc(String(rec.updated_at || "").slice(0, 10))}</footer>
</main></body></html>`;
}

app.get("/store/:slug", (req, res) => {
  const rec = publishedStores().find((r) => r.public.slug === req.params.slug);
  if (!rec) return res.status(404).send("가게 정보를 찾지 못했어요.");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(storePage(rec, `${baseUrl(req)}/store/${rec.public.slug}`));
});

app.get("/store/:slug/jsonld.json", (req, res) => {
  const rec = publishedStores().find((r) => r.public.slug === req.params.slug);
  if (!rec) return res.status(404).json({ error: "없는 가게예요." });
  res.setHeader("Content-Type", "application/ld+json; charset=utf-8");
  res.send(JSON.stringify(buildJsonLd(rec.profile || {}, `${baseUrl(req)}/store/${rec.public.slug}`), null, 2));
});

app.get("/sitemap.xml", (req, res) => {
  const b = baseUrl(req);
  const urls = [`${b}/`, ...publishedStores().map((r) => `${b}/store/${r.public.slug}`)];
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join("\n")}\n</urlset>\n`);
});

app.get("/robots.txt", (req, res) => {
  res.type("text/plain").send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /s/\n\nSitemap: ${baseUrl(req)}/sitemap.xml\n`);
});

/* ---------------- 화면 제공 ---------------- */
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: "1h" }));
  app.get("/s/:token", (req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.sendFile(path.join(DIST, "index.html"));
  });
  app.get(["/admin", "/admin/"], (req, res) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.sendFile(path.join(DIST, "admin.html"));
  });
  app.get("*", (req, res) => res.sendFile(path.join(DIST, "index.html")));
} else {
  app.get("/", (req, res) => res.send("dist 폴더가 없습니다. 먼저 npm run build 를 실행하세요."));
}

app.listen(PORT, () => {
  console.log(`이지마케팅 GEO 서버 실행 중: http://localhost:${PORT}  (관리자: /admin)`);
  console.log(`데이터 파일: ${DATA_FILE}`);
});
