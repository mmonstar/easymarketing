// =============================================================
// 관리자 · AI 노출 테스트 탭
// - 목표 질문을 Claude·ChatGPT·Gemini·Perplexity에 자동으로 물어 언급·출처·순위 기록
// - 주 1회 자동 측정, 직접 확인한 결과 기록(네이버 AI 브리핑 등), 회차 결과를 사장님 리포트로 보내기
// - 게시 점검: AI 크롤러 접근, IndexNow 색인 요청
// =============================================================
import React, { useEffect, useState } from "react";
import { Radar, Loader2, Play, Send, CalendarClock, ShieldCheck, Bell, Trash2, PlusCircle } from "lucide-react";
import { adminCall } from "./lib/api.js";
import useJobPoll from "./useJobPoll.js";
import Dashboard from "./Dashboard.jsx";

const fmt = (iso) => (iso ? new Date(iso).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

export default function AdminGeoTest({ record, token, onSaved, onError, onOpenSettings }) {
  const p = record.profile || {};
  const ai = record.ai || {};
  const running = useJobPoll(token, record, "test_job", onSaved);
  const [engines, setEngines] = useState(null);
  const [picked, setPicked] = useState([]);
  const [repeats, setRepeats] = useState(1);
  const [busy, setBusy] = useState("");
  const [dash, setDash] = useState(null);
  const [manual, setManual] = useState({ engine: "네이버 AI 브리핑", question: (p.target_questions || [])[0] || "", mentioned: false, note: "" });
  const [runSel, setRunSel] = useState([]);
  const err = (e) => onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);
  const base = `/leads/${encodeURIComponent(record.id)}`;

  useEffect(() => {
    adminCall(token, "GET", "/settings")
      .then((d) => {
        setEngines(d.engines);
        setPicked(ai.schedule?.engines?.length ? ai.schedule.engines : Object.keys(d.engines).filter((k) => d.engines[k].ready));
      })
      .catch(err);
  }, [token]);
  useEffect(() => {
    adminCall(token, "GET", `${base}/dashboard`).then(setDash).catch(() => {});
  }, [record.updated_at, ai.tests?.length]);

  const call = async (key, method, path, body, confirmMsg) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return null;
    setBusy(key);
    try {
      const d = await adminCall(token, method, `${base}${path}`, body);
      onSaved(d.record);
      return d;
    } catch (e) {
      err(e);
      return null;
    } finally {
      setBusy("");
    }
  };

  const qs = (p.target_questions || []).length ? p.target_questions : [`${p.region || ""} ${p.category || ""} 추천해줘`.trim()];
  const calls = picked.length * qs.length * repeats;
  const runs = [...new Set((ai.tests || []).map((t) => t.run_id))].reverse().map((id) => {
    const rows = ai.tests.filter((t) => t.run_id === id);
    const ok = rows.filter((t) => !t.error);
    return { id, at: rows[0]?.at, total: ok.length, hit: ok.filter((t) => t.mentioned).length, errors: rows.length - ok.length, manual: rows[0]?.source === "manual", rows };
  });
  const job = ai.test_job;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold flex items-center gap-1.5"><Radar size={16} className="text-blue-600" /> AI 노출 테스트</h3>
        <p className="text-xs text-slate-500 mt-0.5">각 AI에 웹 검색을 켠 채로 목표 질문을 그대로 물어, 가게 이름이 나오는지·우리 페이지를 출처로 썼는지·몇 번째로 추천했는지 기록해요.</p>
        {!engines ? <Loader2 className="animate-spin mt-2" size={16} /> : (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(engines).map(([k, v]) => (
                <label key={k} className={`h-9 px-3 rounded-lg border text-sm inline-flex items-center gap-1.5 ${v.ready ? "border-slate-200" : "border-dashed border-slate-200 text-slate-400"}`}>
                  <input type="checkbox" disabled={!v.ready} checked={picked.includes(k)} onChange={(e) => setPicked(e.target.checked ? [...picked, k] : picked.filter((x) => x !== k))} />
                  {v.label}{!v.ready && " (키 없음)"}
                </label>
              ))}
              <button onClick={onOpenSettings} className="h-9 px-3 text-sm text-blue-600">키 넣기</button>
            </div>
            <div className="mt-2 text-sm text-slate-600">질문 {qs.length}개: {qs.map((q) => `"${q}"`).join(", ")} <span className="text-xs text-slate-400">('AI 원고' 탭 재료에서 바꿀 수 있어요)</span></div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="text-sm">반복
                <select value={repeats} onChange={(e) => setRepeats(Number(e.target.value))} className="ml-1 h-9 px-2 rounded-lg border border-slate-200">{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select>
              </label>
              <span className="text-xs text-slate-500">총 {calls}번 질문</span>
              <button disabled={running || !picked.length || !!busy} onClick={() => call("run", "POST", "/geo-test", { engines: picked, repeats }, `${calls}번 질문해요. 각 AI 회사에 사용료가 나가요. 진행할까요?`)} className="ml-auto h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300 inline-flex items-center gap-1.5">
                {running ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} 지금 측정
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm border-t border-slate-100 pt-3">
              <CalendarClock size={15} className="text-slate-500" />
              {ai.schedule?.enabled ? (
                <>
                  <span>매주 자동 측정 중 · 다음 {fmt(ai.schedule.next_at)} ({(ai.schedule.engines || []).join(", ")})</span>
                  <button disabled={!!busy} onClick={() => call("sch", "PUT", "/geo-test/schedule", { enabled: false })} className="ml-auto h-8 px-3 rounded-lg border border-slate-200 text-xs">끄기</button>
                </>
              ) : (
                <>
                  <span className="text-slate-500">매주 같은 질문으로 자동 측정해 추이를 쌓아요.</span>
                  <button disabled={!picked.length || !!busy} onClick={() => call("sch", "PUT", "/geo-test/schedule", { enabled: true, engines: picked, repeats }, `매주 ${calls}번씩 자동으로 질문해요(사용료 발생). 켤까요?`)} className="ml-auto h-8 px-3 rounded-lg border border-slate-200 text-xs disabled:opacity-50">매주 자동 측정 켜기</button>
                </>
              )}
            </div>
          </>
        )}
        {job && (
          <div className={`mt-3 text-sm rounded-lg px-3 py-2 ${job.state === "error" ? "bg-rose-50 text-rose-700" : job.state === "running" ? "bg-blue-50 text-blue-800" : "bg-emerald-50 text-emerald-800"}`}>
            {job.state === "running" ? `측정 중 · ${job.message}` : job.message}
          </div>
        )}
      </div>

      <Dashboard data={dash} storePage={record.public?.published ? `/store/${record.public.slug}` : null} admin />

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-sm">측정 회차</h3>
        {!runs.length ? <p className="text-sm text-slate-400 mt-1">아직 기록이 없어요.</p> : (
          <>
            <div className="mt-2 divide-y divide-slate-100">
              {runs.slice(0, 15).map((r) => (
                <label key={r.id} className="flex items-center gap-2 py-2 text-sm">
                  <input type="checkbox" checked={runSel.includes(r.id)} onChange={(e) => setRunSel(e.target.checked ? [...runSel, r.id] : runSel.filter((x) => x !== r.id))} />
                  <span className="w-28 text-slate-500 text-xs">{fmt(r.at)}</span>
                  <span className="flex-1">{r.manual ? "직접 기록" : "자동 측정"} · {r.hit}/{r.total} 언급{r.errors ? <span className="text-rose-600"> · 오류 {r.errors}</span> : ""}</span>
                  {r.manual && r.rows.map((t) => (
                    <button key={t.id} type="button" onClick={(e) => { e.preventDefault(); call(`del-${t.id}`, "DELETE", `/geo-test/${t.id}`, null, "이 기록을 지울까요?"); }} className="text-slate-400 hover:text-rose-600" aria-label="기록 지우기"><Trash2 size={13} /></button>
                  ))}
                </label>
              ))}
            </div>
            {runs.some((r) => r.errors) && (
              <details className="text-xs text-rose-700 mt-1"><summary className="cursor-pointer">오류 내용</summary>
                {[...new Set(runs.flatMap((r) => r.rows.filter((t) => t.error).map((t) => `${t.engine}: ${t.error}`)))].slice(0, 8).map((x) => <div key={x}>{x}</div>)}
              </details>
            )}
            <div className="mt-2 flex justify-end">
              <button disabled={!runSel.length || !!busy} onClick={async () => { const d = await call("rep", "POST", "/geo-test/report", { run_ids: runSel }, "고른 회차 결과를 사장님 진행 현황 페이지에 리포트로 보낼까요?"); if (d) setRunSel([]); }} className="h-9 px-3 rounded-lg bg-indigo-600 text-white text-sm inline-flex items-center gap-1 disabled:bg-slate-300"><Send size={14} /> 사장님께 리포트 보내기</button>
            </div>
          </>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-sm flex items-center gap-1.5"><PlusCircle size={15} /> 직접 확인한 결과 기록</h3>
        <p className="text-xs text-slate-500 mt-0.5">API가 없는 네이버 AI 브리핑·구글 AI 개요 등은 휴대폰으로 직접 물어보고 여기 적어요.</p>
        <div className="mt-2 grid sm:grid-cols-[150px_1fr] gap-1.5">
          <input value={manual.engine} onChange={(e) => setManual({ ...manual, engine: e.target.value })} className="h-9 px-2 rounded-lg border border-slate-200 text-sm" />
          <input value={manual.question} onChange={(e) => setManual({ ...manual, question: e.target.value })} placeholder="물어본 질문" className="h-9 px-2 rounded-lg border border-slate-200 text-sm" />
          <input value={manual.note} onChange={(e) => setManual({ ...manual, note: e.target.value })} placeholder="메모 (예: 3번째로 소개)" className="h-9 px-2 rounded-lg border border-slate-200 text-sm sm:col-span-2" />
        </div>
        <div className="mt-2 flex items-center gap-3 text-sm">
          <label className="inline-flex items-center gap-1"><input type="radio" checked={manual.mentioned} onChange={() => setManual({ ...manual, mentioned: true })} /> 언급됨</label>
          <label className="inline-flex items-center gap-1"><input type="radio" checked={!manual.mentioned} onChange={() => setManual({ ...manual, mentioned: false })} /> 언급 없음</label>
          <button disabled={!manual.engine.trim() || !manual.question.trim() || !!busy} onClick={async () => { const d = await call("man", "POST", "/geo-test/manual", manual); if (d) setManual({ ...manual, note: "" }); }} className="ml-auto h-9 px-3 rounded-lg border border-slate-200 text-sm disabled:opacity-50">기록</button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-sm flex items-center gap-1.5"><ShieldCheck size={15} /> 게시 점검</h3>
        {!record.public?.published ? <p className="text-sm text-slate-400 mt-1">'AI 검색 JSON' 탭에서 가게 정보 페이지를 공개하면 점검할 수 있어요.</p> : (
          <>
            <div className="mt-2 flex flex-wrap gap-2">
              <button disabled={!!busy} onClick={() => call("crawl", "POST", "/crawler-check")} className="h-9 px-3 rounded-lg border border-slate-200 text-sm inline-flex items-center gap-1">{busy === "crawl" ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} AI 크롤러 접근 점검</button>
              <button disabled={!!busy} onClick={() => call("inx", "POST", "/indexnow")} className="h-9 px-3 rounded-lg border border-slate-200 text-sm inline-flex items-center gap-1">{busy === "inx" ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />} 색인 요청 (IndexNow)</button>
            </div>
            {ai.crawler && (
              <div className="mt-2 text-xs">
                <div className={ai.crawler.ok ? "text-emerald-700" : "text-rose-700"}>{fmt(ai.crawler.at)} · {ai.crawler.ok ? "모든 AI 크롤러가 읽을 수 있어요" : "문제가 있어요"}</div>
                {ai.crawler.problems.map((x) => <div key={x} className="text-rose-700">{x}</div>)}
                <div className="mt-1 grid sm:grid-cols-2 gap-x-4">{ai.crawler.bots.map((b) => <div key={b.bot} className={b.ok ? "text-slate-600" : "text-rose-700"}>{b.ok ? "✓" : "✗"} {b.bot} · {b.note}</div>)}</div>
                <p className="text-slate-400 mt-1">실제 크롤러 IP 차단은 이 점검으로 알 수 없어요. 호스팅의 봇 차단 설정도 확인하세요.</p>
              </div>
            )}
            {ai.indexnow && <div className={`mt-2 text-xs ${ai.indexnow.ok ? "text-emerald-700" : "text-slate-500"}`}>색인 요청 {fmt(ai.indexnow.at)} · {ai.indexnow.note}</div>}
            <p className="mt-1 text-[11px] text-slate-400">IndexNow는 Bing·네이버 등에 새 페이지를 알려요. 구글은 Search Console에 sitemap.xml을 등록해야 해요.</p>
          </>
        )}
      </div>
    </div>
  );
}
