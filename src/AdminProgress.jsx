// =============================================================
// 관리자 · 진행·피드백 탭
// - 사장님 진행 현황 링크(/s/…)와 카톡 안내 문구
// - 보강 요청을 노출에 영향이 큰 순서대로 '하나씩' 보내기
// - 진행 알림·결과 리포트 보내기
// - 사장님 응답·사진 확인
// =============================================================
import React, { useEffect, useMemo, useState } from "react";
import { Bell, Send, Trash2, Link2, Copy, Check, Camera, Clock, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { BRAND } from "./config.js";
import { feedbackSuggestions, NOTICE_TEMPLATES } from "./lib/geo.js";
import { adminAddProgress, adminDeleteProgress, adminPhotoUrl } from "./lib/api.js";

const fmt = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false });
};
const RESP_LABEL = { done: "완료", approved: "승인", revision: "수정 요청", skip: "나중에" };
const RESP_CLS = {
  done: "bg-emerald-100 text-emerald-700",
  approved: "bg-emerald-100 text-emerald-700",
  revision: "bg-amber-100 text-amber-800",
  skip: "bg-amber-100 text-amber-800",
};

export default function AdminProgress({ record, token, onSaved, onError }) {
  const { lead = {}, profile = {} } = record;
  const progress = record.progress || [];
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");

  const statusUrl = record.status_token ? `${window.location.origin}/s/${record.status_token}` : "";
  const kakaoText = statusUrl
    ? `[${BRAND.name}] ${profile.store_name || ""} 사장님, AI 검색 노출 진행 상황이 업데이트됐어요. 아래 링크에서 확인해 주세요.\n${statusUrl}`
    : "";

  const sentByKey = useMemo(() => {
    const m = {};
    for (const x of progress) if (x.kind === "request" && x.request?.key) m[x.request.key] = x;
    return m;
  }, [progress]);
  const openRequests = progress.filter((x) => x.kind === "request" && (!x.response || x.response.status === "skip"));
  const suggestions = feedbackSuggestions(profile);
  const nextKey = suggestions.find((s) => !sentByKey[s.key] && !s.done)?.key;

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1200);
    } catch {
      onError("복사하지 못했어요. 직접 선택해서 복사해 주세요.");
    }
  };

  const send = async (item) => {
    setBusy(true);
    try {
      const res = await adminAddProgress(token, record.id, item);
      onSaved(res.record);
      return true;
    } catch (e) {
      onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (itemId) => {
    if (!window.confirm("이 항목을 사장님 진행 현황 페이지에서 지울까요? 받은 응답도 함께 지워져요.")) return;
    setBusy(true);
    try {
      const res = await adminDeleteProgress(token, record.id, itemId);
      onSaved(res.record);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* 링크 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
        <div className="text-sm font-bold flex items-center gap-1.5"><Link2 size={15} className="text-blue-600" /> 사장님 진행 현황 페이지</div>
        {statusUrl ? (
          <>
            <div className="flex gap-2">
              <input readOnly value={statusUrl} className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm" onFocus={(e) => e.target.select()} />
              <CopyBtn onClick={() => copy(statusUrl, "url")} copied={copied === "url"} label="링크" />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>알림을 보낸 뒤 카톡·문자로 이 문구를 보내주세요.</span>
              <CopyBtn onClick={() => copy(kakaoText, "kakao")} copied={copied === "kakao"} label="카톡 문구" />
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">아래에서 첫 알림이나 요청을 보내면 사장님 전용 링크가 만들어져요.</p>
        )}
      </section>

      {/* 보강 요청 */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100">
          <div className="text-sm font-bold flex items-center gap-1.5"><Bell size={15} className="text-amber-600" /> 보강 요청 · 하나씩 보내기</div>
          <p className="text-xs text-slate-500 mt-0.5">노출에 영향이 큰 순서예요. 한 번에 하나만 보내면 사장님 응답률이 높아요.</p>
          {openRequests.length > 0 && (
            <p className="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              응답을 기다리는 요청이 {openRequests.length}건 있어요: {openRequests.map((x) => x.title).join(", ")}
            </p>
          )}
        </div>
        <div className="divide-y divide-slate-100">
          {suggestions.map((s, i) => (
            <SuggestionRow
              key={s.key}
              index={i}
              s={s}
              sent={sentByKey[s.key]}
              recommended={s.key === nextKey}
              busy={busy}
              onSend={(item) => send(item)}
            />
          ))}
        </div>
      </section>

      {/* 진행 알림 */}
      <NoticeComposer lead={lead} profile={profile} busy={busy} onSend={send} />

      {/* 기록 */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 text-sm font-bold flex items-center gap-1.5"><Clock size={15} className="text-blue-600" /> 보낸 알림 · 받은 응답 ({progress.length})</div>
        {progress.length === 0 && <p className="p-4 text-sm text-slate-400">아직 보낸 알림이 없어요.</p>}
        <ul className="divide-y divide-slate-100">
          {[...progress].reverse().map((x) => (
            <li key={x.id} className="px-4 py-3 text-sm">
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">{{ notice: "진행 알림", report: "리포트", request: "보강 요청" }[x.kind]}</span>
                    <span className="font-semibold text-slate-800">{x.title}</span>
                    {x.kind === "request" && (
                      <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${x.response ? RESP_CLS[x.response.status] : "bg-slate-100 text-slate-500"}`}>
                        {x.response ? RESP_LABEL[x.response.status] : "응답 대기"}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{fmt(x.at)}</div>
                  {x.report && <div className="text-xs text-slate-600 mt-1">노출 {x.report.hit}/{x.report.total}</div>}
                  {x.response?.note && <div className="mt-1 text-[13px] text-slate-700 bg-slate-50 rounded-lg px-2.5 py-1.5 whitespace-pre-wrap">“{x.response.note}”</div>}
                  {x.response?.consent && <div className="mt-1 text-xs text-blue-700">사장님 운영 채널 사진 사용 동의함</div>}
                  {x.response?.photos?.length > 0 && <Photos token={token} id={record.id} photos={x.response.photos} />}
                </div>
                <button onClick={() => remove(x.id)} disabled={busy} className="shrink-0 w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label="지우기">
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function SuggestionRow({ s, index, sent, recommended, busy, onSend }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(s.title);
  const [why, setWhy] = useState(s.why);
  const [proposal, setProposal] = useState(s.proposal || "");

  let state = ["보내기 전", "bg-slate-100 text-slate-500"];
  if (s.done && !sent) state = ["이미 채워짐", "bg-emerald-100 text-emerald-700"];
  if (sent) state = sent.response ? [RESP_LABEL[sent.response.status], RESP_CLS[sent.response.status]] : ["응답 대기", "bg-amber-100 text-amber-800"];

  const submit = async () => {
    const ok = await onSend({
      kind: "request",
      title,
      body: "",
      request: { key: s.key, type: s.type, field: s.field, why, chips: s.chips, shots: s.shots, placeholder: s.placeholder, proposal: proposal || null },
    });
    if (ok) setOpen(false);
  };

  return (
    <div className={`px-4 py-3 ${recommended ? "bg-blue-50/50" : ""}`}>
      <div className="flex items-center gap-3">
        <span className="w-6 h-6 shrink-0 rounded-full bg-slate-100 text-slate-500 text-[11px] font-bold grid place-items-center">{index + 1}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            {s.title}
            {recommended && <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-600 text-white">다음 추천</span>}
          </div>
          <div className="text-xs text-slate-500 truncate">{s.why}</div>
        </div>
        <span className={`shrink-0 text-[11px] px-2 py-0.5 rounded-full font-semibold ${state[1]}`}>{state[0]}</span>
        {!sent && (
          <button onClick={() => setOpen((o) => !o)} className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs hover:bg-slate-50">
            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />} 보내기
          </button>
        )}
      </div>
      {open && !sent && (
        <div className="mt-3 ml-9 space-y-2">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-[16px] sm:text-sm" />
          <textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={2} maxLength={500} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[16px] sm:text-sm" />
          {(s.type === "approve" || s.type === "confirm") && (
            <textarea value={proposal} onChange={(e) => setProposal(e.target.value)} rows={4} maxLength={2000} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[16px] sm:text-sm" />
          )}
          {s.type === "photos" && <p className="text-xs text-slate-500">촬영 목록: {s.shots.join(" · ")}</p>}
          {s.type === "text" && s.chips?.length > 0 && <p className="text-xs text-slate-500">사장님 화면 추천 답변: {s.chips.join(" / ")}</p>}
          <button onClick={submit} disabled={busy || !title.trim()} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} 사장님께 보내기
          </button>
        </div>
      )}
    </div>
  );
}

function NoticeComposer({ lead, profile, busy, onSend }) {
  const [kind, setKind] = useState("notice");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [hit, setHit] = useState("");
  const [total, setTotal] = useState("");
  const fill = (t) => {
    setKind(t.kind);
    setTitle(t.title);
    setBody(t.body.replaceAll("{blog}", lead.assigned_blog || "이지마케팅 지역 블로그").replaceAll("{store}", profile.store_name || "가게"));
  };
  const totalNum = Number(total) || 0;
  const reportOk = kind !== "report" || (totalNum > 0 && Number(hit) >= 0 && Number(hit) <= totalNum);
  const submit = async () => {
    const ok = await onSend({ kind, title, body, report: kind === "report" ? { hit: Number(hit) || 0, total: totalNum } : undefined });
    if (ok) {
      setTitle("");
      setBody("");
      setHit("");
      setTotal("");
    }
  };
  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
      <div className="text-sm font-bold flex items-center gap-1.5"><Send size={15} className="text-blue-600" /> 진행 알림 · 결과 리포트 보내기</div>
      <div className="flex flex-wrap gap-1.5">
        {NOTICE_TEMPLATES.map((t) => (
          <button key={t.key} onClick={() => fill(t)} className="text-xs px-2.5 py-1.5 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50">{t.title}</button>
        ))}
      </div>
      <div className="flex gap-2">
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="h-10 px-2 rounded-lg border border-slate-200 text-sm bg-white">
          <option value="notice">진행 알림</option>
          <option value="report">결과 리포트</option>
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="제목" className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-200 text-[16px] sm:text-sm" />
      </div>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={3} maxLength={2000} placeholder="내용 (블로그 주소 등)" className="w-full px-3 py-2 rounded-lg border border-slate-200 text-[16px] sm:text-sm" />
      {kind === "report" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">AI 답변에 가게가 나온 횟수</span>
          <input value={hit} onChange={(e) => setHit(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0" className="w-16 h-10 px-2 rounded-lg border border-slate-200 text-center text-[16px] sm:text-sm" />
          <span>/ 물어본 횟수</span>
          <input value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="9" className="w-16 h-10 px-2 rounded-lg border border-slate-200 text-center text-[16px] sm:text-sm" />
          {!reportOk && total !== "" && <span className="text-xs text-rose-600">나온 횟수는 물어본 횟수보다 클 수 없어요.</span>}
        </div>
      )}
      <button onClick={submit} disabled={busy || !title.trim() || !reportOk} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} 사장님께 보내기
      </button>
    </section>
  );
}

export function Photos({ token, id, photos }) {
  const [urls, setUrls] = useState({});
  useEffect(() => {
    let alive = true;
    const made = [];
    photos.forEach((p) =>
      adminPhotoUrl(token, id, p.file)
        .then((u) => {
          made.push(u);
          if (alive) setUrls((m) => ({ ...m, [p.file]: u }));
        })
        .catch(() => {}),
    );
    return () => {
      alive = false;
      made.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [token, id, photos]);
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {photos.map((p) => (
        <a key={p.file} href={urls[p.file]} target="_blank" rel="noreferrer" className="block w-24">
          {urls[p.file] ? (
            <img src={urls[p.file]} alt={p.label} className="w-24 h-24 rounded-lg object-cover border border-slate-200" />
          ) : (
            <span className="w-24 h-24 rounded-lg bg-slate-100 grid place-items-center text-slate-400"><Camera size={16} /></span>
          )}
          <span className="block text-[11px] text-slate-500 truncate mt-0.5">{p.label}</span>
        </a>
      ))}
    </div>
  );
}

function CopyBtn({ onClick, copied, label }) {
  return (
    <button onClick={onClick} className="shrink-0 inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-200 text-xs hover:bg-slate-50">
      {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} {copied ? "복사됨" : `${label} 복사`}
    </button>
  );
}

