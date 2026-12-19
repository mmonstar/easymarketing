// =============================================================
// 사장님 진행 현황 페이지 (/s/토큰)
// - 신청 후 진행 알림·리포트를 받아 보고
// - 관리자가 보낸 보강 요청(영업시간·가격·사진 등)에 하나씩 응답
// =============================================================
import React, { useEffect, useState, useCallback } from "react";
import {
  Sparkles, Bell, CheckCircle2, Target, Camera, ThumbsUp, Pencil, Loader2, AlertCircle, BarChart3, Clock,
} from "lucide-react";
import { BRAND, OFFER } from "./config.js";
import { statusGet, statusRespond, statusPhotos, shrinkImage } from "./lib/api.js";
import Dashboard from "./Dashboard.jsx";

const fmt = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
};
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

export default function Status({ token }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(null);

  const load = useCallback(async () => {
    try {
      setView(await statusGet(token));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  if (error && !view) {
    return (
      <div className="min-h-full grid place-items-center px-4 text-center">
        <div>
          <AlertCircle className="mx-auto text-rose-500" />
          <p className="mt-2 text-slate-700">{error}</p>
        </div>
      </div>
    );
  }
  if (!view) {
    return (
      <div className="min-h-full grid place-items-center text-slate-400">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const total = view.trial_start && view.trial_end ? Math.max(1, daysBetween(view.trial_start, view.trial_end)) : OFFER.trialDays;
  const day = view.trial_start ? Math.max(0, Math.min(total, daysBetween(view.trial_start, today))) : 0;
  const requests = view.progress.filter((x) => x.kind === "request");
  const open = requests.filter((x) => !x.response || x.response.status === "skip");
  const doneCount = requests.length - open.length;
  const timeline = [...view.progress].reverse();

  const onUpdated = (v) => setView(v);
  // 처음 들어오면: 부탁드릴 일이 있으면 진행 현황, 측정 결과가 있으면 대시보드
  const current = tab || (open.length ? "progress" : view.dashboard?.latest ? "dash" : "progress");

  return (
    <div className="min-h-full bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-xl mx-auto px-4 py-4">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="w-7 h-7 rounded-lg bg-blue-600 text-white grid place-items-center"><Sparkles size={14} /></span>
            {BRAND.name} · 진행 현황
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">{view.store_name || "우리 가게"}</h1>
          <p className="text-sm text-slate-500">{[view.region, view.category, view.assigned_blog].filter(Boolean).join(" · ")}</p>
          <div className="mt-4">
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>AI 검색 노출 검증 {day}일째</span>
              <span className="tabular-nums">{view.trial_start} ~ {view.trial_end}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-blue-600" style={{ width: `${(day / total) * 100}%` }} />
            </div>
            {requests.length > 0 && (
              <p className="mt-2 text-xs text-slate-500">보강 요청 {requests.length}건 중 {doneCount}건 완료</p>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-5 space-y-5">
        <div className="flex gap-1 p-1 bg-slate-200/70 rounded-lg text-sm">
          {[["dash", "AI 검색 대시보드", BarChart3], ["progress", `진행 현황${open.length ? ` (${open.length})` : ""}`, Clock]].map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)} className={`flex-1 py-2 rounded-md inline-flex items-center justify-center gap-1.5 ${current === k ? "bg-white shadow-sm font-semibold text-blue-700" : "text-slate-500"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {current === "dash" && <Dashboard data={view.dashboard} storePage={view.store_page} />}

        {current === "progress" && open.length > 0 && (
          <section>
            <h2 className="text-sm font-bold text-amber-800 mb-2 flex items-center gap-1.5"><Bell size={15} /> 사장님께 부탁드려요</h2>
            <div className="space-y-3">
              {open.map((item) => (
                <Card key={item.id} item={item} highlight>
                  <RequestBody item={item} token={token} hasChannels={view.has_channels} onUpdated={onUpdated} />
                </Card>
              ))}
            </div>
          </section>
        )}

        {current === "progress" && <section>
          <h2 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-1.5"><Clock size={15} /> 진행 기록</h2>
          <div className="space-y-3">
            {timeline.map((item) => (
              <Card key={item.id} item={item}>
                {item.kind === "request" && <ResponseSummary item={item} />}
              </Card>
            ))}
          </div>
        </section>}

        <p className="text-center text-xs text-slate-400 pb-6">
          이 페이지 주소는 사장님만 보실 수 있게 만들어졌어요. 다른 분께 공유하지 말아 주세요.
          {BRAND.contactPhone && <><br />문의 {BRAND.contactPhone}</>}
        </p>
      </main>
    </div>
  );
}

function Card({ item, highlight, children }) {
  const badge = { notice: ["진행 알림", "bg-blue-50 text-blue-700"], report: ["결과 리포트", "bg-indigo-50 text-indigo-700"], request: ["보강 요청", "bg-amber-100 text-amber-800"] }[item.kind];
  return (
    <div className={`bg-white rounded-2xl border p-4 text-[15px] leading-relaxed text-slate-700 space-y-2 ${highlight ? "border-amber-300" : "border-slate-200"}`}>
      <div className="flex items-center gap-2">
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${badge[1]}`}>{badge[0]}</span>
        <span className="text-[11px] text-slate-400">{fmt(item.at)}</span>
      </div>
      <div className="font-bold text-slate-900">{item.title}</div>
      {item.body && <p className="whitespace-pre-wrap text-[14px]">{item.body}</p>}
      {item.report && item.report.total > 0 && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span className="inline-flex items-center gap-1"><BarChart3 size={13} /> AI 답변에 가게가 나온 비율</span>
            <span className="font-semibold text-slate-800 tabular-nums">{item.report.hit}/{item.report.total} · {Math.round((item.report.hit / item.report.total) * 100)}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full rounded-full bg-blue-600" style={{ width: `${(item.report.hit / item.report.total) * 100}%` }} />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">AI 답변은 물어볼 때마다 달라질 수 있어 여러 번 물어본 비율로 알려드려요.</p>
        </div>
      )}
      {item.request?.why && (
        <div className="text-[13px] text-slate-600 bg-slate-50 rounded-lg px-3 py-2 flex gap-1.5">
          <Target size={14} className="text-blue-600 mt-0.5 shrink-0" />
          <span>{item.request.why}</span>
        </div>
      )}
      {children}
    </div>
  );
}

function ResponseSummary({ item }) {
  const r = item.response;
  if (!r) return <p className="text-xs text-amber-700">응답을 기다리고 있어요.</p>;
  if (r.status === "skip") return <p className="text-xs text-amber-700">나중에 하기로 하셨어요.</p>;
  if (r.status === "revision") return <p className="text-xs text-amber-700">수정 요청: “{r.note}”</p>;
  const text = item.request.type === "photos"
    ? [r.photo_count ? `사진 ${r.photo_count}장` : "", r.consent ? "내 채널 사진 사용 동의" : ""].filter(Boolean).join(" + ")
    : r.note || (r.status === "approved" ? "승인" : "완료");
  return <p className="text-xs text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={13} /> {text}</p>;
}

function useSender(token, onUpdated) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const run = async (fn) => {
    setBusy(true);
    setErr("");
    try {
      const res = await fn();
      onUpdated(res.view);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return { busy, err, run };
}

function RequestBody({ item, token, hasChannels, onUpdated }) {
  const { type } = item.request;
  if (type === "photos") return <PhotoForm item={item} token={token} hasChannels={hasChannels} onUpdated={onUpdated} />;
  if (type === "text") return <TextForm item={item} token={token} onUpdated={onUpdated} />;
  return <ProposalForm item={item} token={token} onUpdated={onUpdated} />;
}

function Buttons({ children }) {
  return <div className="flex gap-2">{children}</div>;
}
const btnGhost = "h-11 px-4 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50";
const btnMain = "flex-1 h-11 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:bg-slate-300 inline-flex items-center justify-center gap-1.5";

function TextForm({ item, token, onUpdated }) {
  const [text, setText] = useState("");
  const { busy, err, run } = useSender(token, onUpdated);
  const send = (status) => run(() => statusRespond(token, { item_id: item.id, status, note: status === "done" ? text.trim() : "" }));
  return (
    <div className="space-y-2">
      {item.request.chips?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.request.chips.map((c) => (
            <button key={c} type="button" onClick={() => setText(c)} className={`text-[13px] px-3 py-1.5 rounded-full border text-left ${text === c ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600"}`}>
              {c}
            </button>
          ))}
        </div>
      )}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1000}
        placeholder={item.request.placeholder || "입력해 주세요"}
        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-[16px] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
      />
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <Buttons>
        <button type="button" disabled={busy} onClick={() => send("skip")} className={btnGhost}>나중에</button>
        <button type="button" disabled={busy || !text.trim()} onClick={() => send("done")} className={btnMain}>{busy ? <Loader2 size={16} className="animate-spin" /> : "보내기"}</button>
      </Buttons>
    </div>
  );
}

function ProposalForm({ item, token, onUpdated }) {
  const [revise, setRevise] = useState(false);
  const [text, setText] = useState("");
  const { busy, err, run } = useSender(token, onUpdated);
  const isConfirm = item.request.type === "confirm";
  const send = (status, note = "") => run(() => statusRespond(token, { item_id: item.id, status, note }));
  return (
    <div className="space-y-2">
      {item.request.proposal && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[14px] text-slate-700 whitespace-pre-wrap">{item.request.proposal}</div>
      )}
      {revise ? (
        <>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="어떻게 바꾸면 좋을지 적어주세요"
            className="w-full p-3 rounded-xl border border-slate-200 text-[16px] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {err && <p className="text-sm text-rose-600">{err}</p>}
          <Buttons>
            <button type="button" onClick={() => setRevise(false)} className={btnGhost}>취소</button>
            <button type="button" disabled={busy || !text.trim()} onClick={() => send("revision", text.trim())} className={btnMain}>수정 요청 보내기</button>
          </Buttons>
        </>
      ) : (
        <>
          {err && <p className="text-sm text-rose-600">{err}</p>}
          <Buttons>
            <button type="button" disabled={busy} onClick={() => (isConfirm ? send("skip") : setRevise(true))} className={btnGhost}>
              {isConfirm ? "나중에" : <span className="inline-flex items-center gap-1"><Pencil size={14} /> 수정 요청</span>}
            </button>
            <button type="button" disabled={busy} onClick={() => send(isConfirm ? "done" : "approved")} className={btnMain}>
              <ThumbsUp size={15} /> {isConfirm ? "답글 달았어요" : "이대로 좋아요"}
            </button>
          </Buttons>
        </>
      )}
    </div>
  );
}

function PhotoForm({ item, token, hasChannels, onUpdated }) {
  const shots = item.request.shots?.length ? item.request.shots : ["사진 1", "사진 2", "사진 3"];
  const [files, setFiles] = useState({});
  const [consent, setConsent] = useState(false);
  const [reading, setReading] = useState(false);
  const { busy, err, run } = useSender(token, onUpdated);
  const count = Object.keys(files).length;
  const ok = count >= 3 || consent;

  const pickFile = async (label, file) => {
    if (!file) return;
    setReading(true);
    try {
      const data = await shrinkImage(file);
      setFiles((p) => ({ ...p, [label]: data }));
    } catch {
      /* 읽지 못한 사진은 건너뜀 */
    } finally {
      setReading(false);
    }
  };

  const send = () =>
    run(() => statusPhotos(token, { item_id: item.id, consent, files: Object.entries(files).map(([label, data]) => ({ label, data })) }));

  return (
    <div className="space-y-2">
      <div className="space-y-1.5">
        {shots.map((s, i) => (
          <label key={s} className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 cursor-pointer hover:bg-slate-50">
            {files[s] ? (
              <img src={files[s]} alt={s} className="w-11 h-11 rounded-lg object-cover" />
            ) : (
              <span className="w-11 h-11 rounded-lg bg-slate-100 grid place-items-center text-slate-400"><Camera size={16} /></span>
            )}
            <span className="flex-1 text-sm">{i + 1}. {s}</span>
            <span className={`text-xs font-semibold ${files[s] ? "text-emerald-600" : "text-blue-600"}`}>{files[s] ? "다시 고르기" : "사진 선택"}</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(s, e.target.files?.[0])} />
          </label>
        ))}
      </div>
      {hasChannels && (
        <label className="flex items-start gap-2 text-[13px] rounded-xl bg-blue-50 border border-blue-100 px-3 py-2.5 cursor-pointer">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-5 h-5 accent-blue-600" />
          <span>제가 운영하는 인스타그램·스마트스토어·플레이스에 올린 사진을 가져다 써도 돼요.</span>
        </label>
      )}
      <p className="text-xs text-slate-400">손님이 찍은 리뷰 사진이나 다른 블로그의 사진은 저작권·초상권 때문에 쓰지 않아요.</p>
      {err && <p className="text-sm text-rose-600">{err}</p>}
      <Buttons>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => statusRespond(token, { item_id: item.id, status: "skip" }))}
          className={btnGhost}
        >
          나중에
        </button>
        <button type="button" disabled={busy || reading || !ok} onClick={send} className={btnMain}>
          {busy || reading ? <Loader2 size={16} className="animate-spin" /> : ok ? "보내기" : `${Math.max(0, 3 - count)}장 더 올려주세요`}
        </button>
      </Buttons>
    </div>
  );
}
