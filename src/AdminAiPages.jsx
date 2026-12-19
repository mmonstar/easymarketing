// =============================================================
// 관리자 · AI 원고 탭 (예전 geo-local-agent의 작성·검수·승인 흐름)
// 재료(특징·근거·질문) → 원고 만들기(Claude 작성 + 팩트체크) → 읽고 승인 → 공개 페이지에 반영
// =============================================================
import React, { useState } from "react";
import { Wand2, Loader2, CheckCircle2, AlertTriangle, RotateCcw, Send, Save, ExternalLink } from "lucide-react";
import { adminCall, adminUpdate } from "./lib/api.js";
import useJobPoll from "./useJobPoll.js";

const TYPES = [
  ["store_intro", "매장 소개", "공개 가게 페이지의 본문이 돼요"],
  ["faq_page", "자주 묻는 질문", "가게 페이지 FAQ와 JSON-LD(FAQPage)가 돼요"],
  ["choice_guide", "고르는 법 가이드", "/guide 페이지로 공개돼요"],
  ["review_guide", "리뷰 요청 안내문", "공개하지 않고 사장님께 보내요"],
];
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false }) : "");
const full = (p) => [`# ${p.title}`, p.summary_first_paragraph, p.body_markdown, ...(p.faq_list?.length ? ["## 자주 묻는 질문", ...p.faq_list.map((f) => `### ${f.question}\n${f.answer}`)] : [])].join("\n\n");

export default function AdminAiPages({ record, token, onSaved, onError }) {
  const p = record.profile || {};
  const pages = record.ai?.pages || {};
  const job = record.ai?.job;
  const running = useJobPoll(token, record, "job", onSaved);
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(null);
  const err = (e) => onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);

  const call = async (key, method, path, body, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setBusy(key);
    try {
      const d = await adminCall(token, method, `/leads/${encodeURIComponent(record.id)}${path}`, body);
      if (d.message) window.alert(d.message);
      onSaved(d.record);
    } catch (e) {
      err(e);
    } finally {
      setBusy("");
    }
  };
  const COST = "Claude API를 호출해요(원고 1개에 작성·검수 2~6번). 사용료가 나가요. 진행할까요?";

  return (
    <div className="space-y-4">
      <Ingredients record={record} token={token} onSaved={onSaved} onError={err} />

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[200px]">
            <h3 className="font-bold flex items-center gap-1.5"><Wand2 size={16} className="text-blue-600" /> AI 원고</h3>
            <p className="text-xs text-slate-500 mt-0.5">가게 정보에 있는 사실만으로 쓰고, 두 번째 AI가 지어낸 내용·과장을 검사해요. 승인한 원고만 공개돼요.</p>
          </div>
          <button disabled={running || !!busy} onClick={() => call("gen", "POST", "/ai/generate", {}, COST)} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300 inline-flex items-center gap-1.5">
            {running ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} 원고 만들기
          </button>
          <button disabled={running || !!busy} onClick={() => call("genall", "POST", "/ai/generate", { force: true }, `4개 원고를 모두 다시 만들어요. ${COST}`)} className="h-10 px-3 rounded-lg border border-slate-200 text-sm disabled:opacity-50">전부 다시</button>
        </div>
        {job && (
          <div className={`mt-3 text-sm rounded-lg px-3 py-2 ${job.state === "error" ? "bg-rose-50 text-rose-700" : job.state === "running" ? "bg-blue-50 text-blue-800" : "bg-emerald-50 text-emerald-800"}`}>
            {job.state === "running" ? `진행 중 ${job.done}/${job.total} · ${job.message}` : job.message}
            {job.errors?.map((x) => <div key={x} className="text-xs text-rose-700 mt-1">{x}</div>)}
          </div>
        )}
      </div>

      {TYPES.map(([type, label, note]) => {
        const pg = pages[type];
        return (
          <div key={type} className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <b>{label}</b>
              <span className="text-xs text-slate-400">{note}</span>
              <span className="flex-1" />
              {pg && <Badge pg={pg} />}
            </div>
            {!pg ? (
              <p className="mt-2 text-sm text-slate-400">아직 만들지 않았어요.</p>
            ) : (
              <>
                <div className="mt-1 text-xs text-slate-500">{fmt(pg.generated_at)} · 대상 질문 "{pg.query}" · 검수 {pg.qa?.rounds ? `${pg.qa.rounds}번 고쳐 씀` : "한 번에 통과"}</div>
                {pg.qa?.issues?.length > 0 && (
                  <ul className="mt-2 text-xs text-amber-800 bg-amber-50 rounded-lg p-2.5 list-disc pl-6 space-y-0.5">{pg.qa.issues.map((x, i) => <li key={i}>{x}</li>)}</ul>
                )}
                {pg.live && pg.status !== "approved" && <p className="mt-2 text-xs text-slate-500">새 원고를 승인하기 전까지 이전에 승인한 원고("{pg.live.title}")가 공개돼 있어요.</p>}
                <button onClick={() => setOpen(open === type ? null : type)} className="mt-2 text-sm text-blue-600">{open === type ? "원고 접기" : `원고 읽기 · ${pg.title}`}</button>
                {open === type && (
                  <>
                    <pre className="mt-2 p-3 rounded-lg bg-slate-50 text-[13px] leading-relaxed whitespace-pre-wrap break-words font-sans max-h-[480px] overflow-y-auto">{full(pg)}</pre>
                    {pg.sources?.length > 0 && (
                      <details className="mt-1 text-xs text-slate-500"><summary className="cursor-pointer">참고한 검색 결과 {pg.sources.length}개 (사실 근거로 쓰지 않음)</summary>
                        <ul className="list-disc pl-5 break-all">{pg.sources.map((s) => <li key={s.url}>{s.title} · {s.url}</li>)}</ul>
                      </details>
                    )}
                  </>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {pg.status === "draft" && (
                    <button disabled={!!busy} onClick={() => call(`ap-${type}`, "POST", `/ai/pages/${type}/approve`, {}, type === "review_guide" ? null : "원고를 읽고 사장님 확인까지 받았나요? 승인하면 가게 페이지가 공개 중일 때 바로 반영돼요.")} className="h-9 px-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold inline-flex items-center gap-1"><CheckCircle2 size={14} /> 승인</button>
                  )}
                  {pg.status === "approved" && (
                    <button disabled={!!busy} onClick={() => call(`un-${type}`, "POST", `/ai/pages/${type}/approve`, { approve: false })} className="h-9 px-3 rounded-lg border border-slate-200 text-sm">승인 취소</button>
                  )}
                  <button disabled={running || !!busy} onClick={() => call(`re-${type}`, "POST", "/ai/generate", { types: [type] }, `${label} 원고를 다시 만들어요. ${COST}`)} className="h-9 px-3 rounded-lg border border-slate-200 text-sm inline-flex items-center gap-1 disabled:opacity-50"><RotateCcw size={14} /> 이것만 다시</button>
                  {type === "review_guide" && pg.status === "approved" && (
                    <button disabled={!!busy} onClick={() => call("send", "POST", "/ai/pages/review_guide/send", {}, "사장님 진행 현황 페이지로 안내문을 보낼까요?")} className="h-9 px-3 rounded-lg bg-blue-600 text-white text-sm inline-flex items-center gap-1"><Send size={14} /> 사장님께 보내기{pg.sent_at ? " (보낸 적 있음)" : ""}</button>
                  )}
                  {type !== "review_guide" && pg.status === "approved" && record.public?.published && (
                    <a href={`/store/${record.public.slug}${type === "choice_guide" ? "/guide" : ""}`} target="_blank" rel="noreferrer" className="h-9 px-3 rounded-lg border border-slate-200 text-sm inline-flex items-center gap-1">공개 페이지 <ExternalLink size={13} /></a>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}
      {!record.public?.published && <p className="text-xs text-slate-500">승인한 원고는 'AI 검색 JSON' 탭에서 가게 정보 페이지를 공개하면 보여요.</p>}
    </div>
  );
}

function Badge({ pg }) {
  const m = { draft: ["승인 대기", "bg-blue-50 text-blue-700"], needs_review: ["검수 필요", "bg-amber-100 text-amber-800"], approved: ["승인됨", "bg-emerald-100 text-emerald-700"] }[pg.status] || [pg.status, "bg-slate-100"];
  return <span className={`text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${m[1]}`}>{pg.status === "needs_review" && <AlertTriangle size={12} />}{m[0]}</span>;
}

// 원고 재료: 특징 5가지와 근거, 다른 이름, 노출 희망 질문
function Ingredients({ record, token, onSaved, onError }) {
  const p = record.profile || {};
  const init = () => ({
    features: [...(p.features || []), ...Array(5).fill(null)].slice(0, 5).map((f) => ({ title: f?.title || "", description: f?.description || "", proof: f?.proof || "" })),
    aliases: (p.aliases || []).join(", "),
    questions: (p.target_questions || []).join("\n"),
  });
  const [f, setF] = useState(init);
  const [saving, setSaving] = useState(false);
  const setFeat = (i, k, v) => setF({ ...f, features: f.features.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const filled = f.features.filter((x) => x.title.trim() && x.description.trim());

  const save = async () => {
    setSaving(true);
    try {
      const res = await adminUpdate(token, record.id, {
        profile: { features: filled.length ? filled : null, aliases: f.aliases, target_questions: f.questions },
      });
      onSaved(res.record);
    } catch (e) {
      onError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <details className="bg-white rounded-2xl border border-slate-200 p-4" open={!(p.features || []).length}>
      <summary className="font-bold cursor-pointer">원고 재료 <span className="text-xs font-normal text-slate-500">특징 {filled.length}/5 · 질문 {f.questions.split("\n").filter((x) => x.trim()).length}개</span></summary>
      <p className="text-xs text-slate-500 mt-1">특징마다 근거(원산지 증빙, 사진 등)를 적어 두면 원고가 단정해서 써요. 근거가 없으면 '매장 안내에 따르면'으로 써요. 근거는 공개되지 않아요.</p>
      <div className="mt-2 space-y-2">
        {f.features.map((x, i) => (
          <div key={i} className="grid grid-cols-1 sm:grid-cols-[110px_1fr_150px] gap-1.5">
            <input value={x.title} onChange={(e) => setFeat(i, "title", e.target.value)} placeholder={`특징 ${i + 1}`} className="h-9 px-2 rounded-lg border border-slate-200 text-sm" />
            <input value={x.description} onChange={(e) => setFeat(i, "description", e.target.value)} placeholder="설명 (예: 매일 아침 직접 튀김을 만들어요)" className="h-9 px-2 rounded-lg border border-slate-200 text-sm" />
            <input value={x.proof} onChange={(e) => setFeat(i, "proof", e.target.value)} placeholder="근거 (내부용)" className="h-9 px-2 rounded-lg border border-slate-200 text-sm" />
          </div>
        ))}
        <label className="block text-xs text-slate-600 pt-1">손님·AI가 부르는 다른 이름 (쉼표로 구분, 노출 판정에 사용)
          <input value={f.aliases} onChange={(e) => setF({ ...f, aliases: e.target.value })} placeholder="예: 판교 떡볶이, 판떡" className="mt-1 w-full h-9 px-2 rounded-lg border border-slate-200 text-sm" />
        </label>
        <label className="block text-xs text-slate-600">노출 희망 질문 (한 줄에 하나, 최대 5개)
          <textarea value={f.questions} onChange={(e) => setF({ ...f, questions: e.target.value })} rows={4} className="mt-1 w-full px-2 py-1.5 rounded-lg border border-slate-200 text-sm" />
        </label>
        <div className="flex justify-end">
          <button onClick={save} disabled={saving} className="h-9 px-4 rounded-lg bg-slate-900 text-white text-sm inline-flex items-center gap-1.5 disabled:bg-slate-300">{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} 재료 저장</button>
        </div>
      </div>
    </details>
  );
}
