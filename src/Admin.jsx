import React, { useEffect, useMemo, useState, useCallback } from "react";
import {
  Sparkles, RefreshCw, Download, Copy, Check, LogOut, Search, Store, MapPin, Phone,
  PenLine, Video, Database, ClipboardList, Loader2, AlertCircle, Bell, Braces, Wand2, Radar, KeyRound,
} from "lucide-react";
import { SLOT_ORDER, SLOT_LABELS, generateBlog, generateShorts } from "./lib/geo.js";
import { adminList, adminUpdate, adminDownloadCsv } from "./lib/api.js";
import CategoryPicker from "./CategoryPicker.jsx";
import AdminProgress, { Photos } from "./AdminProgress.jsx";
import AdminJsonLd from "./AdminJsonLd.jsx";
import AdminAiPages from "./AdminAiPages.jsx";
import AdminGeoTest from "./AdminGeoTest.jsx";
import AdminSettings from "./AdminSettings.jsx";

const TOKEN_KEY = "ezm_admin_token";
const fmt = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
};

export const STATUS = {
  onboarding: { label: "작성 중", cls: "bg-slate-100 text-slate-600" },
  ready_to_signup: { label: "정보 완료·미신청", cls: "bg-indigo-100 text-indigo-700" },
  trial_2weeks: { label: "무료 검증 신청", cls: "bg-blue-100 text-blue-700" },
  contacted: { label: "연락 완료", cls: "bg-cyan-100 text-cyan-700" },
  setting_done: { label: "세팅 완료", cls: "bg-teal-100 text-teal-700" },
  paid: { label: "유료 전환", cls: "bg-emerald-100 text-emerald-700" },
  dropped: { label: "종료", cls: "bg-rose-100 text-rose-700" },
};

const cleanToken = (v) => String(v || "").replace(/^.*[:：]\s*/, "").replace(/\s+/g, "");

const getToken = () => {
  try {
    // 관리자열기.bat 으로 열면 주소 끝(#t=...)에 비밀번호가 담겨 와서 자동 로그인
    const m = window.location.hash.match(/^#t=(.+)$/);
    if (m) {
      const t = cleanToken(decodeURIComponent(m[1]));
      sessionStorage.setItem(TOKEN_KEY, t);
      window.history.replaceState(null, "", window.location.pathname);
      return t;
    }
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
};
const setTokenStore = (t) => {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* noop */
  }
};

export default function Admin() {
  const [token, setToken] = useState(getToken());
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("submitted");
  const [showSettings, setShowSettings] = useState(false);

  const logout = () => {
    setTokenStore("");
    setToken("");
    setRecords([]);
  };

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const data = await adminList(token);
      setRecords(data.records || []);
    } catch (e) {
      if (e.message === "UNAUTHORIZED") {
        logout();
        setError("비밀번호가 맞지 않아요. 프로젝트 폴더의 '관리자열기.bat'을 더블클릭하면 자동으로 로그인됩니다.");
      } else setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim();
    return records
      .filter((r) => {
        const st = r.lead?.status;
        if (statusFilter === "submitted" && (st === "onboarding" || st === "ready_to_signup")) return false;
        if (statusFilter !== "all" && statusFilter !== "submitted" && st !== statusFilter) return false;
        if (!q) return true;
        const hay = [r.profile?.store_name, r.profile?.region, r.lead?.owner_name, r.lead?.owner_phone, r.lead?.initial_query].join(" ");
        return hay.includes(q);
      })
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  }, [records, query, statusFilter]);

  const selected = records.find((r) => r.id === selectedId) || null;

  if (!token) return <Login onLogin={(t) => { setTokenStore(t); setToken(t); }} error={error} />;

  const counts = records.reduce((acc, r) => {
    acc[r.lead?.status] = (acc[r.lead?.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3 shrink-0">
        <span className="w-8 h-8 rounded-lg bg-blue-600 text-white grid place-items-center"><Sparkles size={16} /></span>
        <div className="font-bold">이지마케팅 GEO 관리자</div>
        <div className="flex-1" />
        <button onClick={load} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm hover:bg-slate-50">
          {loading ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} 새로고침
        </button>
        <button onClick={() => setShowSettings(true)} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm hover:bg-slate-50">
          <KeyRound size={15} /> <span className="hidden sm:inline">AI 설정</span>
        </button>
        <button
          onClick={() => adminDownloadCsv(token).catch((e) => setError(e.message))}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-sm hover:bg-slate-50"
        >
          <Download size={15} /> <span className="hidden sm:inline">CSV 내려받기</span>
        </button>
        <button onClick={logout} className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-50" aria-label="로그아웃">
          <LogOut size={15} />
        </button>
      </header>

      {error && (
        <div className="mx-4 mt-3 flex items-center gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col md:flex-row">
        {/* 목록 */}
        <section className={`${selected ? "hidden md:flex" : "flex"} flex-col md:w-[380px] shrink-0 border-r border-slate-200 bg-white min-h-0`}>
          <div className="p-3 space-y-2 border-b border-slate-100">
            <div className="flex items-center gap-2 h-10 px-3 rounded-lg border border-slate-200">
              <Search size={15} className="text-slate-400" />
              <input
                id="admin-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="상호·지역·이름·연락처 검색"
                className="flex-1 min-w-0 bg-transparent focus:outline-none text-[16px] sm:text-sm"
              />
            </div>
            <select
              id="admin-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-10 px-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="submitted">신청 완료 건만 ({records.length - (counts.onboarding || 0) - (counts.ready_to_signup || 0)})</option>
              <option value="all">전체 ({records.length})</option>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label} ({counts[k] || 0})</option>
              ))}
            </select>
          </div>
          <ul className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 && (
              <li className="p-6 text-sm text-slate-400 text-center">{loading ? "불러오는 중…" : "해당하는 신청이 없어요."}</li>
            )}
            {filtered.map((r) => {
              const st = STATUS[r.lead?.status] || STATUS.onboarding;
              return (
                <li key={r.id}>
                  <button
                    onClick={() => setSelectedId(r.id)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 ${selectedId === r.id ? "bg-blue-50" : ""}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold truncate flex-1">{r.profile?.store_name || "(상호 미입력)"}</span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0 ${st.cls}`}>{st.label}</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500 flex items-center gap-2">
                      <span className="truncate">{r.profile?.region || "-"} · {r.profile?.category || "-"}</span>
                      <span className="ml-auto tabular-nums shrink-0">{r.profile?.completeness ?? 0}%</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                      {r.lead?.owner_name ? `${r.lead.owner_name} · ` : ""}{fmt(r.updated_at)}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 상세 */}
        <section className={`${selected ? "flex" : "hidden md:flex"} flex-1 min-w-0 min-h-0 flex-col`}>
          {selected ? (
            <Detail
              key={selected.id}
              record={selected}
              token={token}
              onBack={() => setSelectedId(null)}
              onSaved={(rec) => setRecords((rs) => rs.map((x) => (x.id === rec.id ? rec : x)))}
              onError={setError}
              onOpenSettings={() => setShowSettings(true)}
            />
          ) : (
            <div className="flex-1 grid place-items-center text-sm text-slate-400 p-8 text-center">
              왼쪽 목록에서 신청 건을 선택하세요.
            </div>
          )}
        </section>
      </div>
      {showSettings && <AdminSettings token={token} onClose={() => setShowSettings(false)} onError={setError} />}
    </div>
  );
}

function Login({ onLogin, error }) {
  const [value, setValue] = useState("");
  return (
    <div className="h-full grid place-items-center bg-slate-50 px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const t = cleanToken(value);
          if (t) onLogin(t);
        }}
        className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
      >
        <div className="flex items-center gap-2 mb-5">
          <span className="w-8 h-8 rounded-lg bg-blue-600 text-white grid place-items-center"><Sparkles size={16} /></span>
          <span className="font-bold">이지마케팅 GEO 관리자</span>
        </div>
        <label className="block text-sm font-medium text-slate-700" htmlFor="admin-token">관리자 비밀번호</label>
        <input
          id="admin-token"
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-[16px]"
          autoFocus
        />
        {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
        <button type="submit" className="mt-4 w-full h-11 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700">로그인</button>
      </form>
    </div>
  );
}

function Detail({ record, token, onBack, onSaved, onError, onOpenSettings }) {
  const { lead = {}, profile = {} } = record;
  const submitted = !["onboarding", "ready_to_signup"].includes(lead.status);
  const [tab, setTab] = useState(submitted ? "progress" : "info");
  const [status, setStatus] = useState(lead.status || "onboarding");
  const [memo, setMemo] = useState(record.admin?.memo || "");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const blog = useMemo(() => generateBlog(profile, lead), [profile, lead]);
  const shorts = useMemo(() => generateShorts(profile), [profile]);
  const dirty = status !== lead.status || memo !== (record.admin?.memo || "");

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminUpdate(token, record.id, { status, memo });
      onSaved(res.record);
      setSavedMsg("저장했어요");
      setTimeout(() => setSavedMsg(""), 1500);
    } catch (e) {
      onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (category) => {
    try {
      const res = await adminUpdate(token, record.id, { profile: { category } });
      onSaved(res.record);
    } catch (e) {
      onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);
    }
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      onError("복사하지 못했어요. 직접 선택해서 복사해 주세요.");
    }
  };

  const tabs = [
    { k: "progress", label: "진행·피드백", icon: Bell },
    { k: "info", label: "가게 정보", icon: ClipboardList },
    { k: "jsonld", label: "AI 검색 JSON", icon: Braces },
    { k: "aipages", label: "AI 원고", icon: Wand2 },
    { k: "geotest", label: "노출 테스트", icon: Radar },
    { k: "blog", label: "블로그 초안", icon: PenLine },
    { k: "shorts", label: "쇼츠 대본", icon: Video },
    { k: "json", label: "JSON", icon: Database },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-4">
        <button onClick={onBack} className="md:hidden text-sm text-blue-600">← 목록으로</button>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex flex-wrap items-start gap-3">
            <div className="flex-1 min-w-0">
              <h1 className="text-xl font-extrabold truncate">{profile.store_name || "(상호 미입력)"}</h1>
              <div className="mt-1 text-sm text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1"><MapPin size={13} />{profile.region || "-"}</span>
                <span className="inline-flex items-center gap-1"><Store size={13} />{profile.category || "-"}</span>
                <span className="inline-flex items-center gap-1"><PenLine size={13} />{lead.assigned_blog || "-"}</span>
              </div>
              <div className="mt-1.5">
                <CategoryPicker value={profile.category} onChange={saveCategory} label="업종 수정" />
              </div>
            </div>
            <div className="text-right text-sm">
              <div className="font-semibold">{lead.owner_name || "대표자 미입력"}</div>
              {lead.owner_phone ? (
                <a href={`tel:${lead.owner_phone}`} className="inline-flex items-center gap-1 text-blue-600 tabular-nums"><Phone size={13} />{lead.owner_phone}</a>
              ) : (
                <span className="text-slate-400">연락처 미입력</span>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {[
              ["완성도", `${profile.completeness ?? 0}%`],
              ["검증 기간", lead.trial_start ? `${lead.trial_start} ~ ${lead.trial_end}` : "-"],
              ["플레이스 대행", lead.needs_place_agency ? (lead.place_agency_agreed ? "신청함" : "필요(미신청)") : "불필요"],
              ["개인정보 동의", lead.privacy_agreed ? `동의 (${String(lead.privacy_agreed_at || "").slice(0, 10)})` : "-"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                <div className="text-slate-500">{k}</div>
                <div className="font-semibold text-slate-800 mt-0.5 break-words">{v}</div>
              </div>
            ))}
          </div>

          <div className="mt-4 grid sm:grid-cols-[200px_1fr_auto] gap-2 items-start">
            <select
              id="detail-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-10 px-2 rounded-lg border border-slate-200 text-sm bg-white"
            >
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>{v.label}</option>
              ))}
            </select>
            <textarea
              id="detail-memo"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="상담 메모 (내부용)"
              className="px-3 py-2 rounded-lg border border-slate-200 text-[16px] sm:text-sm resize-y"
            />
            <button
              onClick={save}
              disabled={!dirty || saving}
              className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300"
            >
              {saving ? "저장 중…" : savedMsg || "저장"}
            </button>
          </div>
        </div>

        <div className="flex gap-1 p-1 bg-slate-200/70 rounded-lg text-sm overflow-x-auto">
          {tabs.map(({ k, label, icon: Icon }) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`flex-1 min-w-fit px-3 py-2 rounded-md flex items-center justify-center gap-1.5 whitespace-nowrap ${
                tab === k ? "bg-white shadow-sm font-semibold text-blue-700" : "text-slate-500"
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {tab === "info" && (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
            <Row k="첫 입력 문장" v={lead.initial_query} />
            {SLOT_ORDER.map((k) => (
              <Row key={k} k={SLOT_LABELS[k]} v={k === "photos" ? ({ done: `올림 (${(record.photos || []).length}장)`, later: "나중에 올리기로 함" }[profile.photos] || "") : Array.isArray(profile[k]) ? (profile[k].length ? profile[k].join("\n") : "없음") : profile[k]} />
            ))}
            <Row k="대표 상품" v={profile.main_product} />
            <Row k="도로명 주소" v={profile.street_address} />
            <Row k="가게 전화번호" v={profile.business_phone} />
            <Row k="영업시간" v={profile.business_hours} />
            <Row k="대표 가격" v={profile.price_info} />
            <Row k="플레이스 소개글" v={profile.place_intro} />
            <Row k="받은 사진" v={profile.photo_count ? `${profile.photo_count}장 (신청 때 올린 사진은 아래, 그 뒤 사진은 진행·피드백 탭)` : ""} />
            {(record.photos || []).length > 0 && (
              <div className="px-4 py-3">
                <Photos token={token} id={record.id} photos={record.photos.map((x) => ({ ...x, label: x.kind === "product" ? "상품" : "가게" }))} />
              </div>
            )}
            <Row k="신청 일시" v={fmt(record.submitted_at)} />
            <Row k="최초 접속" v={fmt(record.created_at)} />
          </div>
        )}

        {tab === "progress" && (
          <AdminProgress record={record} token={token} onSaved={onSaved} onError={onError} />
        )}

        {tab === "jsonld" && (
          <AdminJsonLd key={record.updated_at} record={record} token={token} onSaved={onSaved} onError={onError} />
        )}

        {tab === "aipages" && (
          <AdminAiPages record={record} token={token} onSaved={onSaved} onError={onError} />
        )}

        {tab === "geotest" && (
          <AdminGeoTest record={record} token={token} onSaved={onSaved} onError={onError} onOpenSettings={onOpenSettings} />
        )}

        {tab === "blog" && (
          <TextBlock text={blog} onCopy={() => copy(blog)} copied={copied} />
        )}

        {tab === "shorts" && (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-100 flex justify-end">
              <CopyBtn
                copied={copied}
                onClick={() => copy(shorts.map((s) => `[${s.time}] ${s.scene}\n화면: ${s.visual}\n대사: ${s.narration}`).join("\n\n"))}
              />
            </div>
            <div className="divide-y divide-slate-100">
              {shorts.map((s) => (
                <div key={s.time} className="p-4 grid grid-cols-[72px_1fr] gap-3">
                  <div>
                    <div className="text-xs font-bold text-blue-700 tabular-nums">{s.time}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{s.scene}</div>
                  </div>
                  <div className="text-sm">
                    <div className="text-slate-500">화면 · {s.visual}</div>
                    <div className="text-slate-900 mt-1">{s.narration}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "json" && (
          <TextBlock text={JSON.stringify(record, null, 2)} mono onCopy={() => copy(JSON.stringify(record, null, 2))} copied={copied} />
        )}
      </div>
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 px-4 py-3 text-sm">
      <div className="text-slate-500">{k}</div>
      <div className={`whitespace-pre-wrap break-words ${v ? "text-slate-800" : "text-slate-300"}`}>{v || "미입력"}</div>
    </div>
  );
}

function CopyBtn({ onClick, copied }) {
  return (
    <button onClick={onClick} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50">
      {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} {copied ? "복사됨" : "복사"}
    </button>
  );
}

function TextBlock({ text, mono, onCopy, copied }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-100 flex justify-end">
        <CopyBtn onClick={onCopy} copied={copied} />
      </div>
      <pre className={`p-4 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${mono ? "font-mono bg-slate-950 text-slate-200" : "font-sans text-slate-700"}`}>
        {text}
      </pre>
    </div>
  );
}
