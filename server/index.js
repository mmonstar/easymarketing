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
app.use(express.json({ limit: "64kb" }));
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
  store[id] = record;
  await persist();
  if (submitting) {
    console.log(`[신청] ${profile.store_name || "-"} / ${profile.region || "-"} / ${lead.owner_name}`);
    forwardToSheets(record);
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
  const { status, memo } = req.body || {};
  if (status !== undefined) {
    if (!ADMIN_STATUSES.has(status)) return res.status(400).json({ error: "알 수 없는 상태값이에요." });
    rec.lead.status = status;
  }
  if (memo !== undefined) rec.admin = { ...(rec.admin || {}), memo: String(memo).slice(0, 2000) };
  rec.updated_at = new Date().toISOString();
  await persist();
  res.json({ ok: true, record: rec });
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

app.use("/api", (req, res) => res.status(404).json({ error: "없는 주소예요." }));

/* ---------------- 화면 제공 ---------------- */
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, { index: false, maxAge: "1h" }));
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
