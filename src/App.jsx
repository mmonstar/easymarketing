import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Search, ArrowRight, Sparkles, RotateCcw, Send, Check, Bot, User, MapPin, Store,
  Gift, ShieldCheck, Video, PenLine, CheckCircle2, MessageSquare, Phone, Calendar,
  BadgeCheck, Undo2, Loader2, AlertCircle, ChevronDown, Pencil, Camera, ImagePlus, X, Bookmark, Copy, Share2,
} from "lucide-react";
import { BRAND, OFFER, PRIVACY } from "./config.js";
import {
  EXAMPLE_QUERIES, SLOT_ORDER, SLOT_LABELS, parseInitialQuery, emptyProfile, emptyLead,
  calcCompleteness, nextMissingSlot, blogNameFor, questionFor, chipsFor, applyAnswer, isOffTopic, offTopicReply, progressOf,
  formatPhone, isValidPhone, todayStr, nowStr, isFilled, findRule,
} from "./lib/geo.js";
import { saveLead, resumeGet, draftPhotoUpload, draftPhotoDelete, draftPhotoSrc, shrinkImage } from "./lib/api.js";
import CategoryPicker from "./CategoryPicker.jsx";

const STORAGE_KEY = "ezm_geo_session_v1";
const mid = () => Math.random().toString(36).slice(2, 10);

const loadSession = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const storeSession = (s) => {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* 저장 불가 환경은 무시 */
  }
};

export default function App() {
  const saved = useRef(loadSession()).current;

  const [screen, setScreen] = useState(saved?.screen || "home"); // home | onboarding | done
  const [homeInput, setHomeInput] = useState("");
  const [profile, setProfile] = useState(saved?.profile || emptyProfile());
  const [lead, setLead] = useState(saved?.lead || emptyLead(""));
  const [messages, setMessages] = useState(saved?.messages || []);
  const [history, setHistory] = useState(saved?.history || []);
  const [chatInput, setChatInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [form, setForm] = useState({ owner_name: "", owner_phone: "", place_agency_agreed: false, privacy_agreed: false });
  const [submitState, setSubmitState] = useState({ status: "idle", error: "" }); // idle | sending | error
  const [statusUrl, setStatusUrl] = useState(saved?.statusUrl || "");

  const endRef = useRef(null);
  const inputRef = useRef(null);
  const timers = useRef([]);

  const completeness = calcCompleteness(profile);
  const currentSlot = nextMissingSlot(profile);
  const isComplete = completeness === 100;

  /* 세션 보관 (새로고침해도 이어서) */
  useEffect(() => {
    if (screen === "home") return;
    storeSession({ screen, profile, lead, messages, history: history.slice(-20), statusUrl });
  }, [screen, profile, lead, messages, history, statusUrl]);

  /* 진행 중 정보 서버에 임시 저장 (개인정보 없이 가게 정보만) */
  useEffect(() => {
    if (screen !== "onboarding") return undefined;
    const t = setTimeout(() => {
      const draft = { ...lead, owner_name: null, owner_phone: null };
      saveLead(draft, { ...profile, completeness: calcCompleteness(profile) }).catch(() => {});
    }, 1200);
    return () => clearTimeout(t);
  }, [screen, profile, lead]);

  /* 스크롤 */
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /* 저장 링크(?c=…)로 들어오면 서버에 저장된 내용을 불러와 이어서 진행 */
  const [showSave, setShowSave] = useState(false);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("c");
    if (!id) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (saved?.lead?.lead_id === id && saved?.screen === "onboarding") return; // 같은 기기: 대화까지 그대로
    resumeGet(id)
      .then((d) => {
        const p = { ...emptyProfile(), ...d.profile };
        p.completeness = calcCompleteness(p);
        setProfile(p);
        setLead({ ...emptyLead(d.lead.initial_query || ""), ...d.lead, lead_id: id });
        setHistory([]);
        setScreen("onboarding");
        setMessages([{ id: mid(), role: "bot", type: "text", text: "저장해 둔 내용을 불러왔어요. 이어서 진행할게요.", ack: true, progress: progressOf(p) }]);
        later(() => askNext(p, false), 400);
      })
      .catch((e) => window.alert(e.message));
  }, []);

  const later = (fn, ms) => {
    const t = setTimeout(fn, ms);
    timers.current.push(t);
  };
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const pushMsg = (msg) => setMessages((prev) => [...prev, { id: mid(), ...msg }]);

  const askNext = useCallback((nextProfile, isFirst) => {
    const slot = nextMissingSlot(nextProfile);
    if (!slot) {
      setLead((l) => ({ ...l, status: "ready_to_signup" }));
      pushMsg({ role: "bot", type: "cta" });
      pushMsg({ role: "bot", type: "signup" });
      return;
    }
    pushMsg({ role: "bot", type: "text", text: questionFor(slot, nextProfile, isFirst), slot });
  }, []);

  const start = (query) => {
    const q = query.trim().slice(0, 300);
    if (!q) return;
    clearTimers();
    // 가게 소개가 아니라 조사·상담성 질문으로 시작하면 아무것도 추측해 넣지 않음
    const offTopic = isOffTopic(q, "initial");
    const parsed = offTopic ? parseInitialQuery("") : parseInitialQuery(q);
    const newProfile = { ...emptyProfile(), ...parsed };
    newProfile.completeness = calcCompleteness(newProfile);
    const newLead = { ...emptyLead(q), assigned_blog: parsed.region ? blogNameFor(parsed.region) : null };

    setProfile(newProfile);
    setLead(newLead);
    setHistory([]);
    setMessages([{ id: mid(), role: "user", type: "text", text: q }]);
    setForm({ owner_name: "", owner_phone: "", place_agency_agreed: false, privacy_agreed: false });
    setSubmitState({ status: "idle", error: "" });
    setScreen("onboarding");
    setTyping(true);
    later(() => {
      const found = ["store_name", "region", "category"].some((k) => parsed[k]);
      if (offTopic) pushMsg({ role: "bot", type: "text", text: offTopicReply(q, { initial: true }), guard: true, progress: progressOf(newProfile) });
      else if (found) pushMsg({ role: "bot", type: "extract", found: parsed });
      else pushMsg({ role: "bot", type: "text", text: "반갑습니다! 가게 정보를 몇 가지만 차근차근 여쭤볼게요. 3분이면 끝나요." });
      later(() => {
        setTyping(false);
        askNext(newProfile, !found && !offTopic);
      }, 500);
    }, 650);
  };

  const lastGuard = useRef("");
  // 답 대신 다른 질문이 오면: 답을 지어내지 않고 범위 안내 + 남은 단계 + 원래 질문 다시
  const guard = (value) => {
    pushMsg({ role: "user", type: "text", text: value });
    setChatInput("");
    setTyping(true);
    later(() => {
      pushMsg({ role: "bot", type: "text", text: offTopicReply(value, { complete: !currentSlot }), guard: true, progress: currentSlot ? progressOf(profile) : null });
      later(() => {
        setTyping(false);
        if (currentSlot) pushMsg({ role: "bot", type: "text", text: questionFor(currentSlot, profile, false), slot: currentSlot });
      }, 400);
    }, 550);
  };

  const answer = (raw) => {
    const value = String(raw ?? "").trim();
    if (!value || typing) return;
    if (!currentSlot) {
      guard(value);
      return;
    }
    // 같은 내용을 한 번 더 보내면 답변으로 받아들임 (질문처럼 보이는 진짜 답변)
    if (isOffTopic(value, currentSlot) && lastGuard.current !== value) {
      lastGuard.current = value;
      guard(value);
      return;
    }
    lastGuard.current = "";
    const { patch, leadPatch, display, ack } = applyAnswer(currentSlot, value, profile);
    const nextProfile = { ...profile, ...patch };
    nextProfile.completeness = calcCompleteness(nextProfile);

    setHistory((h) => [...h, { profile, lead, messages }]);
    setProfile(nextProfile);
    if (Object.keys(leadPatch).length) setLead((l) => ({ ...l, ...leadPatch }));
    pushMsg({ role: "user", type: "text", text: display });
    setChatInput("");
    setTyping(true);
    later(() => {
      pushMsg({ role: "bot", type: "text", text: ack, ack: true, progress: progressOf(nextProfile) });
      later(() => {
        setTyping(false);
        askNext(nextProfile, false);
      }, 400);
    }, 550);
  };

  /* 업종 직접 수정: 자동 분류가 틀렸을 때 */
  const changeCategory = (cat) => {
    if (!cat || typing) return;
    const asking = currentSlot === "category";
    const oldRule = findRule(profile.category || "");
    const f = findRule(cat);
    const autoProduct = !profile.main_product || (oldRule && profile.main_product === oldRule.rule.product);
    const nextProfile = { ...profile, category: cat, main_product: autoProduct && f ? f.rule.product : profile.main_product };
    nextProfile.completeness = calcCompleteness(nextProfile);
    setHistory((h) => [...h, { profile, lead, messages }]);
    setProfile(nextProfile);
    const ack = `업종을 '${cat}'(으)로 ${asking ? "정했어요" : "바꿨어요"}. 블로그·쇼츠 초안도 이 업종 기준으로 만들어요.`;
    if (asking) {
      pushMsg({ role: "user", type: "text", text: cat });
      setTyping(true);
      later(() => {
        pushMsg({ role: "bot", type: "text", text: ack, ack: true });
        later(() => {
          setTyping(false);
          askNext(nextProfile, false);
        }, 400);
      }, 550);
    } else if (profile.category !== cat) {
      pushMsg({ role: "bot", type: "text", text: ack, ack: true });
    }
  };

  const undo = () => {
    if (typing || history.length === 0) return;
    clearTimers();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setProfile(prev.profile);
    setLead(prev.lead);
    setMessages(prev.messages);
    setSubmitState({ status: "idle", error: "" });
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const reset = () => {
    if (screen === "onboarding" && !window.confirm("입력한 내용을 지우고 처음부터 다시 시작할까요?")) return;
    clearTimers();
    storeSession(null);
    setStatusUrl("");
    setScreen("home");
    setHomeInput("");
    setProfile(emptyProfile());
    setLead(emptyLead(""));
    setMessages([]);
    setHistory([]);
    setTyping(false);
    setChatInput("");
  };

  const submit = async () => {
    if (submitState.status === "sending") return;
    const finalLead = {
      ...lead,
      status: "trial_2weeks",
      owner_name: form.owner_name.trim(),
      owner_phone: form.owner_phone,
      place_agency_agreed: lead.needs_place_agency ? form.place_agency_agreed : false,
      privacy_agreed: form.privacy_agreed,
      privacy_agreed_at: nowStr(),
      privacy_version: PRIVACY.version,
      assigned_blog: lead.assigned_blog || blogNameFor(profile.region),
      trial_start: todayStr(),
      trial_end: todayStr(OFFER.trialDays),
    };
    setSubmitState({ status: "sending", error: "" });
    try {
      const res = await saveLead(finalLead, { ...profile, completeness: calcCompleteness(profile) });
      if (res?.status_url) setStatusUrl(res.status_url);
      setLead(finalLead);
      setSubmitState({ status: "idle", error: "" });
      setScreen("done");
    } catch (e) {
      setSubmitState({
        status: "error",
        error: "신청을 전송하지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.",
      });
    }
  };

  if (screen === "home") return <HomeScreen value={homeInput} setValue={setHomeInput} onStart={start} />;
  if (screen === "done") return <DoneScreen profile={profile} lead={lead} onReset={reset} statusUrl={statusUrl} />;

  const chips = !typing && currentSlot && !isComplete ? chipsFor(currentSlot, profile) : [];

  return (
    <div className="h-full flex flex-col bg-white">
      {/* 상단 바 */}
      <header className="border-b border-slate-200 px-4 sm:px-6 py-3 shrink-0">
        <div className="max-w-3xl mx-auto flex items-center gap-3 sm:gap-5">
          <span className="w-9 h-9 shrink-0 rounded-xl bg-blue-600 text-white grid place-items-center"><Sparkles size={17} /></span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold truncate">{profile.store_name || "가게 정보 입력 중"}</span>
              {profile.region && <span className="text-slate-400 truncate">· {profile.region}</span>}
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${isComplete ? "bg-emerald-500" : "bg-gradient-to-r from-blue-600 to-indigo-500"}`}
                  style={{ width: `${completeness}%` }}
                />
              </div>
              <span className="text-xs font-semibold tabular-nums text-slate-600 whitespace-nowrap">
                완성도 <span className={isComplete ? "text-emerald-600" : "text-blue-600"}>{completeness}%</span>
              </span>
            </div>
          </div>
          <button
            onClick={undo}
            disabled={typing || history.length === 0}
            className="shrink-0 inline-flex items-center gap-1.5 text-sm px-3 h-10 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 disabled:opacity-40"
            title="직전 답변 고치기"
          >
            <Undo2 size={15} /> <span className="hidden sm:inline">이전 답변 수정</span>
          </button>
          <button
            onClick={() => setShowSave(true)}
            className="shrink-0 inline-flex items-center gap-1.5 text-sm px-3 h-10 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="저장하고 나중에 이어하기"
          >
            <Bookmark size={15} /> 저장<span className="hidden sm:inline">·나중에</span>
          </button>
          <button
            onClick={reset}
            className="shrink-0 inline-flex items-center justify-center text-sm w-10 h-10 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
            title="처음부터 다시"
            aria-label="처음부터 다시"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </header>

      {/* 대화 */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-6 bg-slate-50/50">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.map((m) => (
            <MessageItem
              key={m.id}
              msg={m}
              profile={profile}
              lead={lead}
              form={form}
              setForm={setForm}
              submitState={submitState}
              onSubmit={submit}
              onCategoryChange={changeCategory}
            />
          ))}
          {typing && (
            <div className="flex items-start gap-3">
              <BotAvatar />
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </main>

      {showSave && <SaveModal lead={lead} profile={profile} onClose={() => setShowSave(false)} />}

      {/* 사진 단계: 글 대신 사진 올리기 */}
      {!isComplete && currentSlot === "photos" && !typing && (
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto">
            <PhotoStep lead={lead} profile={profile} onDone={() => answer("__PHOTOS_DONE__")} onLater={() => answer("__PHOTOS_LATER__")} />
          </div>
        </footer>
      )}

      {/* 입력 */}
      {!isComplete && currentSlot !== "photos" && (
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 py-3 shrink-0">
          <div className="max-w-3xl mx-auto">
            {chips.length > 0 && (
              <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                {chips.map((c) => (
                  <button
                    key={c.label}
                    onClick={() => {
                      if (c.mode === "send") answer(c.value);
                      else {
                        setChatInput(c.value);
                        setTimeout(() => inputRef.current?.focus(), 0);
                      }
                    }}
                    className={`shrink-0 text-sm px-3 py-2 rounded-full border transition inline-flex items-center gap-1 ${
                      c.tone === "warn"
                        ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                        : c.mode === "fill"
                        ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                    }`}
                  >
                    {c.mode === "fill" && <Pencil size={12} />}
                    {c.label}
                  </button>
                ))}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                answer(chatInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                id="chat-input"
                ref={inputRef}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={typing}
                maxLength={1000}
                autoComplete="off"
                placeholder={currentSlot ? `${SLOT_LABELS[currentSlot]}을(를) 입력해 주세요` : ""}
                className="flex-1 min-w-0 h-12 px-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-[16px] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={typing || !chatInput.trim()}
                className="h-12 w-12 shrink-0 rounded-xl bg-blue-600 text-white grid place-items-center hover:bg-blue-700 disabled:bg-slate-300"
                aria-label="보내기"
              >
                <Send size={18} />
              </button>
            </form>
          </div>
        </footer>
      )}
    </div>
  );
}

/* ================= 홈 ================= */
function HomeScreen({ value, setValue, onStart }) {
  return (
    <div className="min-h-full bg-white flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-16">
        <div className="flex items-center gap-3 mb-4">
          <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white grid place-items-center shadow-lg shadow-blue-600/30">
            <Sparkles size={24} />
          </span>
          <div>
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight">{BRAND.name}</div>
            <div className="text-xs sm:text-sm font-semibold text-blue-600">{BRAND.centerName}</div>
          </div>
        </div>
        <p className="text-center text-slate-600 text-base sm:text-lg mb-10 max-w-xl leading-relaxed">{BRAND.slogan}</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onStart(value);
          }}
          className="w-full max-w-2xl"
        >
          <div className="flex items-center gap-2 bg-white rounded-full border border-slate-200 shadow-[0_4px_24px_rgba(15,23,42,0.08)] focus-within:shadow-[0_6px_32px_rgba(37,99,235,0.18)] focus-within:border-blue-300 transition pl-5 pr-2 py-2">
            <Search size={20} className="text-slate-400 shrink-0" />
            <input
              id="home-input"
              autoFocus
              value={value}
              maxLength={300}
              onChange={(e) => setValue(e.target.value)}
              placeholder="어떤 가게나 상품을 AI 검색에 노출하고 싶으신가요?"
              className="flex-1 min-w-0 h-11 bg-transparent focus:outline-none text-[16px] placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!value.trim()}
              className="shrink-0 h-11 px-5 rounded-full bg-blue-600 text-white font-semibold flex items-center gap-1.5 hover:bg-blue-700 disabled:bg-slate-300 transition"
            >
              <span className="hidden sm:inline">시작하기</span> <ArrowRight size={18} />
            </button>
          </div>
        </form>

        <div className="mt-5 text-xs text-slate-400">이렇게 적어보세요</div>
        <div className="mt-2 flex flex-wrap justify-center gap-2 max-w-2xl">
          {EXAMPLE_QUERIES.map((q) => (
            <button
              key={q}
              onClick={() => setValue(q)}
              className="text-sm px-4 py-2 rounded-full bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl w-full text-sm">
          {[
            { icon: MessageSquare, t: "대화로 3분 정리", d: "질문에 답하면 AI용 가게 정보가 완성돼요" },
            { icon: ShieldCheck, t: `${OFFER.trialDays / 7}주 무료 검증`, d: "실제 AI 검색 노출을 확인한 뒤 결정하세요" },
            { icon: Video, t: "쇼츠 + 블로그", d: "지역 블로그·쇼츠 콘텐츠까지 함께 제작" },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="flex items-start gap-3 p-4 rounded-2xl border border-slate-100 bg-slate-50/60">
              <Icon size={18} className="text-blue-600 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold text-slate-800">{t}</div>
                <div className="text-slate-500 text-xs mt-0.5 leading-relaxed">{d}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <footer className="text-center text-xs text-slate-400 pb-6 px-4">
        © {new Date().getFullYear()} {BRAND.name}
        {BRAND.contactPhone && <> · 문의 {BRAND.contactPhone}</>}
      </footer>
    </div>
  );
}

/* ================= 메시지 ================= */
function BotAvatar() {
  return (
    <span className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white grid place-items-center">
      <Bot size={16} />
    </span>
  );
}

function MessageItem({ msg, profile, lead, form, setForm, submitState, onSubmit, onCategoryChange }) {
  if (msg.role === "user") {
    return (
      <div className="flex items-start gap-3 justify-end">
        <div className="max-w-[80%] bg-blue-600 text-white rounded-2xl rounded-tr-sm px-4 py-2.5 text-[15px] whitespace-pre-wrap break-words">
          {msg.text}
        </div>
        <span className="w-8 h-8 shrink-0 rounded-full bg-slate-200 text-slate-600 grid place-items-center"><User size={16} /></span>
      </div>
    );
  }

  if (msg.type === "extract") {
    const f = msg.found;
    const items = [
      { k: "지역", v: f.region, icon: MapPin },
      { k: "업종", v: profile.category, icon: Store },
      { k: "상호명", v: f.store_name, icon: Store },
    ];
    return (
      <div className="flex items-start gap-3">
        <BotAvatar />
        <div className="max-w-[85%] bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3 text-[15px]">
          <p className="mb-2">반갑습니다! 말씀하신 내용에서 아래 정보를 먼저 확인했어요. 이미 확인한 내용은 다시 묻지 않을게요.</p>
          <div className="flex flex-wrap gap-1.5">
            {items.map(({ k, v, icon: Icon }) => (
              <span
                key={k}
                className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border ${
                  v ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-white border-dashed border-slate-300 text-slate-400"
                }`}
              >
                <Icon size={12} /> {k}: {v || "곧 여쭤볼게요"}
              </span>
            ))}
          </div>
          {profile.category ? (
            <div className="mt-2 text-xs text-slate-500">
              업종이 맞지 않나요? <CategoryPicker value={profile.category} onChange={onCategoryChange} label="업종 바꾸기" />
            </div>
          ) : null}
          <p className="mt-2 text-xs text-slate-400">상호나 지역을 잘못 인식했다면 오른쪽 위 ↻ 버튼으로 처음부터 다시 시작해 주세요.</p>
        </div>
      </div>
    );
  }

  if (msg.type === "cta") {
    return (
      <div className="flex items-start gap-3">
        <BotAvatar />
        <div className="max-w-[90%] w-full rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-5">
          <div className="flex items-center gap-2 text-blue-700 text-sm font-semibold mb-2">
            <BadgeCheck size={18} /> GEO 정보 완성도 100%
          </div>
          <p className="text-lg font-bold leading-snug">
            GEO 필수 정보가 모두 정리되었습니다! {OFFER.trialDays / 7}주 안에 AI 검색에 노출되도록 세팅해 드릴까요?
          </p>
          <div className="mt-3 inline-flex items-start gap-2 text-sm bg-white border border-amber-200 text-amber-900 rounded-xl px-3 py-2">
            <Gift size={16} className="mt-0.5 shrink-0 text-amber-600" />
            <span>{OFFER.trialDays / 7}주 검증 후 유료 전환 시 <b>{OFFER.bonus}</b></span>
          </div>
        </div>
      </div>
    );
  }

  if (msg.type === "signup") {
    return <SignupCard profile={profile} lead={lead} form={form} setForm={setForm} submitState={submitState} onSubmit={onSubmit} />;
  }

  return (
    <div className="flex items-start gap-3">
      <BotAvatar />
      <div
        className={`max-w-[80%] rounded-2xl rounded-tl-sm px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
          msg.ack ? "bg-emerald-50 text-emerald-900 border border-emerald-100" : msg.guard ? "bg-amber-50 text-amber-950 border border-amber-200" : "bg-white border border-slate-200 text-slate-800"
        }`}
      >
        {msg.ack && <Check size={14} className="inline mr-1 -mt-0.5 text-emerald-600" />}
        {msg.text}
        {msg.progress && <ProgressNote p={msg.progress} />}
      </div>
    </div>
  );
}

// 답할 때마다: AI 검색 노출까지 얼마나 남았는지
function ProgressNote({ p }) {
  const msg =
    p.left === 0
      ? "AI 검색 노출 준비 완료! 이제 신청만 하시면 돼요."
      : p.left <= 2
      ? `${p.left}개만 더 답하시면 AI 검색 노출 세팅을 신청할 수 있어요.`
      : `AI 검색 노출까지 질문 ${p.left}개 남았어요.`;
  return (
    <div className="mt-2 pt-2 border-t border-black/5 text-xs text-slate-600 whitespace-normal">
      <div className="flex justify-between mb-1"><span>{msg}</span><b className="tabular-nums text-blue-700">{p.pct}%</b></div>
      <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${p.pct}%` }} /></div>
    </div>
  );
}

/* ================= 사진 올리기 (필수, 나중에 가능) ================= */
function PhotoStep({ lead, profile, onDone, onLater }) {
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const id = lead.lead_id;

  useEffect(() => {
    resumeGet(id).then((d) => setPhotos(d.photos || [])).catch(() => {});
  }, [id]);

  const upload = async (kind, fileList) => {
    const files = [...(fileList || [])].slice(0, 6);
    if (!files.length) return;
    setBusy(kind);
    setError("");
    try {
      // 사진을 붙일 신청서가 서버에 먼저 있어야 함
      await saveLead({ ...lead, owner_name: null, owner_phone: null }, { ...profile, completeness: calcCompleteness(profile) });
      const data = [];
      for (const f of files) data.push({ data: await shrinkImage(f) });
      const r = await draftPhotoUpload(id, kind, data);
      setPhotos(r.photos);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };
  const remove = async (file) => {
    try {
      setPhotos((await draftPhotoDelete(id, file)).photos);
    } catch (e) {
      setError(e.message);
    }
  };

  const hasStore = photos.some((x) => x.kind === "store");
  const hasProduct = photos.some((x) => x.kind === "product");
  const box = (kind, label, hint, ok) => (
    <label className={`flex-1 min-w-[140px] cursor-pointer rounded-xl border-2 border-dashed px-3 py-3 text-center ${ok ? "border-emerald-300 bg-emerald-50/50" : "border-blue-200 bg-blue-50/40 hover:bg-blue-50"}`}>
      <input type="file" accept="image/*" multiple className="hidden" disabled={!!busy} onChange={(e) => { upload(kind, e.target.files); e.target.value = ""; }} />
      <div className="inline-flex items-center gap-1.5 font-semibold text-sm text-slate-800">
        {busy === kind ? <Loader2 size={16} className="animate-spin" /> : ok ? <CheckCircle2 size={16} className="text-emerald-600" /> : <ImagePlus size={16} className="text-blue-600" />} {label}
      </div>
      <div className="text-[11px] text-slate-500 mt-0.5">{hint}</div>
    </label>
  );

  return (
    <div>
      <div className="flex gap-2 flex-wrap">
        {box("store", "가게 사진", "간판·외관·매장 내부", hasStore)}
        {box("product", "상품 사진", "대표 상품·만드는 과정", hasProduct)}
      </div>
      {photos.length > 0 && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {photos.map((p) => (
            <div key={p.file} className="relative shrink-0">
              <img src={draftPhotoSrc(id, p.file)} alt="" className="w-16 h-16 rounded-lg object-cover border border-slate-200" />
              <span className="absolute left-1 bottom-1 text-[10px] px-1 rounded bg-black/60 text-white">{p.kind === "store" ? "가게" : "상품"}</span>
              <button onClick={() => remove(p.file)} className="absolute -right-1.5 -top-1.5 w-5 h-5 rounded-full bg-white border border-slate-300 grid place-items-center" aria-label="사진 지우기"><X size={11} /></button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
      <p className="mt-1.5 text-[11px] text-slate-400">직접 찍은 사진만 올려 주세요. 다른 사람이 찍은 사진은 쓸 수 없어요. 사진 속 위치 정보는 지우고 저장해요.</p>
      <div className="mt-2 flex gap-2">
        <button onClick={onLater} disabled={!!busy} className="h-11 px-4 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">나중에 올릴게요</button>
        <button onClick={onDone} disabled={!!busy || !hasStore || !hasProduct} className="flex-1 h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300">
          {hasStore && hasProduct ? `사진 ${photos.length}장 올렸어요` : `${!hasStore ? "가게" : ""}${!hasStore && !hasProduct ? "·" : ""}${!hasProduct ? "상품" : ""} 사진이 필요해요`}
        </button>
      </div>
    </div>
  );
}

/* ================= 저장하고 나중에 이어하기 ================= */
function SaveModal({ lead, profile, onClose }) {
  const [state, setState] = useState("saving");
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/?c=${lead.lead_id}`;
  useEffect(() => {
    saveLead({ ...lead, owner_name: null, owner_phone: null }, { ...profile, completeness: calcCompleteness(profile) })
      .then(() => setState("ok"))
      .catch(() => setState("error"));
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt("이 주소를 복사해 두세요", link);
    }
  };
  const share = () => navigator.share?.({ title: `${BRAND.name} 이어서 하기`, text: "AI 검색 노출 신청, 여기서 이어서 할 수 있어요.", url: link }).catch(() => {});
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 grid place-items-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 font-bold"><Bookmark size={17} className="text-blue-600" /> 저장하고 나중에 이어하기<button onClick={onClose} className="ml-auto" aria-label="닫기"><X size={18} /></button></div>
        {state === "saving" && <p className="mt-3 text-sm text-slate-500 inline-flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" /> 저장하는 중…</p>}
        {state === "error" && <p className="mt-3 text-sm text-rose-600">저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.</p>}
        {state === "ok" && (
          <>
            <p className="mt-3 text-sm text-slate-700">지금까지 입력한 내용({calcCompleteness(profile)}%)을 저장했어요. 이 기기에서는 다시 들어오면 그대로 이어져요. 다른 기기에서는 아래 링크로 이어서 하세요.</p>
            <div className="mt-3 flex gap-2">
              <input readOnly value={link} className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs" onFocus={(e) => e.target.select()} />
              <button onClick={copy} className="h-10 px-3 rounded-lg bg-blue-600 text-white text-sm inline-flex items-center gap-1">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "복사됨" : "복사"}</button>
              {typeof navigator !== "undefined" && navigator.share && <button onClick={share} className="h-10 px-3 rounded-lg border border-slate-200 text-sm" aria-label="공유"><Share2 size={14} /></button>}
            </div>
            <p className="mt-2 text-xs text-slate-500">휴대폰에서 링크를 열면 가게·상품 사진을 바로 찍어 올릴 수 있어요. 링크를 아는 사람은 입력 내용을 볼 수 있으니 다른 분께 보내지 마세요.</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ================= 신청 폼 ================= */
function SignupCard({ profile, lead, form, setForm, submitState, onSubmit }) {
  const [showSummary, setShowSummary] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const nameOk = form.owner_name.trim().length >= 2;
  const phoneOk = isValidPhone(form.owner_phone);
  const agencyOk = !lead.needs_place_agency || form.place_agency_agreed;
  const canSubmit = nameOk && phoneOk && agencyOk && form.privacy_agreed && submitState.status !== "sending";
  const blog = lead.assigned_blog || blogNameFor(profile.region);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const missingText = !nameOk ? "대표자 성함" : !phoneOk ? "연락처" : !agencyOk ? "플레이스 대행 신청 체크" : !form.privacy_agreed ? "개인정보 수집·이용 동의" : "";

  return (
    <div className="flex items-start gap-3">
      <BotAvatar />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit) onSubmit();
        }}
        className="max-w-[90%] w-full rounded-2xl border border-slate-200 bg-white shadow-sm p-5 space-y-4"
      >
        <div>
          <div className="font-bold">무료 세팅 신청</div>
          <div className="text-sm text-slate-500 mt-0.5">담당 매니저가 확인 후 연락드려요.</div>
        </div>

        <div className="rounded-lg border border-slate-200">
          <button
            type="button"
            onClick={() => setShowSummary((v) => !v)}
            className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700"
          >
            <span className="font-medium">입력하신 가게 정보 확인</span>
            <ChevronDown size={16} className={`transition ${showSummary ? "rotate-180" : ""}`} />
          </button>
          {showSummary && (
            <dl className="px-3 pb-3 text-sm grid grid-cols-[110px_1fr] gap-x-3 gap-y-1.5">
              {SLOT_ORDER.filter((k) => isFilled(profile, k)).map((k) => (
                <React.Fragment key={k}>
                  <dt className="text-slate-500">{SLOT_LABELS[k]}</dt>
                  <dd className="text-slate-800 break-words">
                    {Array.isArray(profile[k]) ? (profile[k].length ? profile[k].join(", ") : "없음") : profile[k]}
                  </dd>
                </React.Fragment>
              ))}
              <dd className="col-span-2 text-xs text-slate-400 mt-1">고칠 내용이 있다면 위쪽 '이전 답변 수정'을 눌러주세요.</dd>
            </dl>
          )}
        </div>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 flex items-center gap-1.5"><User size={14} /> 대표자 성함</span>
          <input
            id="owner-name"
            value={form.owner_name}
            maxLength={30}
            autoComplete="name"
            onChange={(e) => set("owner_name", e.target.value)}
            placeholder="성함을 입력해 주세요"
            className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-[16px]"
          />
        </label>

        <label className="block">
          <span className="text-sm font-medium text-slate-700 flex items-center gap-1.5"><Phone size={14} /> 휴대폰 번호</span>
          <input
            id="owner-phone"
            inputMode="numeric"
            autoComplete="tel"
            value={form.owner_phone}
            onChange={(e) => set("owner_phone", formatPhone(e.target.value))}
            placeholder="010-0000-0000"
            className="mt-1 w-full h-11 px-3 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 text-[16px] tabular-nums"
          />
          {form.owner_phone && !phoneOk && <span className="text-xs text-rose-500 mt-1 block">휴대폰 번호 형식을 확인해 주세요.</span>}
        </label>

        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
          <span className="text-sm text-slate-600 flex items-center gap-1.5"><PenLine size={14} /> 배정 예정 지역 블로그</span>
          <span className="text-sm font-semibold text-blue-700">{blog}</span>
        </div>

        {lead.needs_place_agency && (
          <label
            className={`flex items-start gap-3 rounded-lg border-2 px-3 py-3 cursor-pointer transition ${
              form.place_agency_agreed ? "border-blue-500 bg-blue-50" : "border-amber-400 bg-amber-50"
            }`}
          >
            <input
              id="place-agency"
              type="checkbox"
              checked={form.place_agency_agreed}
              onChange={(e) => set("place_agency_agreed", e.target.checked)}
              className="mt-0.5 w-5 h-5 accent-blue-600"
            />
            <span className="text-sm">
              <b className="text-rose-600">[필수]</b> 네이버 플레이스 신규 대행 등록 신청
              <span className="block text-xs text-slate-500 mt-0.5">사업자등록증은 신청 후 별도로 안내드려요.</span>
            </span>
          </label>
        )}

        <div className="rounded-lg border border-slate-200 px-3 py-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              id="privacy-agree"
              type="checkbox"
              checked={form.privacy_agreed}
              onChange={(e) => set("privacy_agreed", e.target.checked)}
              className="mt-0.5 w-5 h-5 accent-blue-600"
            />
            <span className="text-sm flex-1">
              <b className="text-rose-600">[필수]</b> 개인정보 수집·이용에 동의합니다
            </span>
            <button type="button" onClick={() => setShowPrivacy((v) => !v)} className="text-xs text-slate-500 underline shrink-0">
              {showPrivacy ? "접기" : "자세히"}
            </button>
          </label>
          {showPrivacy && (
            <div className="mt-2 ml-8 text-xs text-slate-600 space-y-1 leading-relaxed">
              <p>· 수집 주체: {PRIVACY.controller}</p>
              <p>· 수집 항목: {PRIVACY.items}</p>
              <p>· 이용 목적: {PRIVACY.purpose}</p>
              <p>· 보유 기간: {PRIVACY.retention}</p>
              <p className="text-slate-400">{PRIVACY.notice}</p>
            </div>
          )}
        </div>

        {submitState.status === "error" && (
          <div className="flex items-start gap-2 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" /> {submitState.error}
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full h-12 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {submitState.status === "sending" ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
          {submitState.status === "sending" ? "신청을 보내는 중…" : submitState.status === "error" ? "다시 신청하기" : "무료 세팅 신청하기"}
        </button>
        {missingText && submitState.status !== "sending" && (
          <p className="text-xs text-slate-400 text-center">{missingText}을(를) 완료하면 신청할 수 있어요.</p>
        )}
      </form>
    </div>
  );
}

/* ================= 완료 ================= */
function DoneScreen({ profile, lead, onReset, statusUrl }) {
  const steps = [
    { d: `오늘 · ${lead.trial_start}`, t: "신청 접수 완료", done: true },
    { d: "1~3일", t: lead.needs_place_agency ? "담당 매니저 연락 · 네이버 플레이스 신규 등록 대행 · AI용 가게 정보 세팅" : "담당 매니저 연락 · AI용 가게 정보 세팅" },
    { d: "3~7일", t: `${lead.assigned_blog} 1회차 블로그 발행` },
    { d: "7일", t: "1차 AI 노출 점검 결과 안내 (ChatGPT · Gemini · 네이버 AI)" },
    { d: `${OFFER.trialDays}일 · ${lead.trial_end}`, t: "검증 결과 공유 · 유료 전환 여부 상담" },
  ];
  const contacts = [
    BRAND.contactPhone && `전화 ${BRAND.contactPhone}`,
    BRAND.contactKakao && `카카오톡 ${BRAND.contactKakao}`,
    BRAND.contactEmail && `이메일 ${BRAND.contactEmail}`,
  ].filter(Boolean);

  return (
    <div className="min-h-full bg-white px-4 py-12">
      <div className="max-w-2xl mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500 text-white grid place-items-center mb-5 shadow-lg shadow-emerald-500/30">
          <CheckCircle2 size={30} />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">무료 세팅 신청이 완료되었습니다</h1>
        <p className="mt-2 text-slate-600 leading-relaxed">
          {lead.owner_name} 사장님, <b>{profile.store_name}</b>의 AI 검색 노출 검증을 시작합니다.
          담당 매니저가 {lead.owner_phone}(으)로 연락드릴게요.
        </p>

        <h2 className="mt-8 mb-3 font-bold flex items-center gap-2"><Calendar size={18} className="text-blue-600" /> 진행 일정</h2>
        <ol className="relative border-l-2 border-slate-200 ml-2 space-y-4">
          {steps.map((s) => (
            <li key={s.d} className="pl-5 relative">
              <span className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full ${s.done ? "bg-emerald-500" : "bg-blue-200"}`} />
              <div className="text-xs font-semibold text-blue-700">{s.d}</div>
              <div className="text-sm text-slate-800">{s.t}</div>
            </li>
          ))}
        </ol>

        {statusUrl && (
          <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <div className="font-bold text-slate-900">진행 상황은 이 페이지에서 받아보세요</div>
            <p className="text-sm text-slate-600 mt-1">
              세팅·블로그 발행·AI 노출 결과를 알려드리고, 가게 정보가 더 필요할 때 여기서 하나씩 여쭤봐요. 주소를 즐겨찾기 해두세요.
            </p>
            <a href={statusUrl} className="mt-3 inline-flex items-center gap-1.5 h-11 px-5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700">
              내 가게 진행 현황 보기 <ArrowRight size={16} />
            </a>
          </div>
        )}

        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-900">
          <Gift size={18} className="shrink-0 mt-0.5 text-amber-600" />
          <span>검증 후 유료 전환 시 <b>{OFFER.bonus}</b></span>
        </div>

        {contacts.length > 0 && (
          <p className="mt-6 text-sm text-slate-600">궁금한 점은 언제든 문의해 주세요 · {contacts.join(" · ")}</p>
        )}

        <button
          onClick={onReset}
          className="mt-8 inline-flex items-center gap-2 h-11 px-5 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-sm"
        >
          <RotateCcw size={16} /> 다른 가게도 신청하기
        </button>
      </div>
    </div>
  );
}
