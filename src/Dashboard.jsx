// =============================================================
// AI 검색 노출 대시보드 (사장님 진행 현황 페이지 · 관리자 공용)
// - 내 가게 점수, AI별 언급률·출처 사용률, 함께 추천된 가게 중 우리 비율, 평균 순위
// - 질문별 결과, 회차별 추이, 자주 함께 나온 가게
// =============================================================
import React, { useState } from "react";
import { BarChart3, TrendingUp, MessageSquare, Trophy, ChevronDown, ChevronUp, Info, ExternalLink } from "lucide-react";

const tone = (v) => (v === null || v === undefined ? "text-slate-400" : v >= 70 ? "text-emerald-600" : v >= 40 ? "text-amber-600" : "text-rose-600");
const bar = (v) => (v === null || v === undefined ? "bg-slate-200" : v >= 70 ? "bg-emerald-500" : v >= 40 ? "bg-amber-500" : "bg-rose-500");
const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric" });
};
const val = (v, unit = "%") => (v === null || v === undefined ? "-" : `${v}${unit}`);

export default function Dashboard({ data, storePage, admin = false }) {
  const [open, setOpen] = useState(null);
  if (!data) return null;
  const L = data.latest;
  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-slate-500">내 가게 AI 검색 점수</div>
            <div className={`text-4xl font-extrabold tabular-nums ${tone(data.score)}`}>{data.score ?? "-"}<span className="text-base text-slate-400 font-semibold">/100</span></div>
          </div>
          {storePage && (
            <a href={storePage} target="_blank" rel="noreferrer" className="text-xs text-blue-600 inline-flex items-center gap-1">AI용 가게 페이지 <ExternalLink size={12} /></a>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {data.scores.map((s) => (
            <div key={s.key} className="rounded-xl bg-slate-50 p-2.5">
              <div className="flex justify-between text-xs"><span className="text-slate-600">{s.label}</span><b className={`tabular-nums ${tone(s.score)}`}>{s.score ?? "-"}</b></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden"><div className={`h-full ${bar(s.score)}`} style={{ width: `${s.score || 0}%` }} /></div>
              <div className="mt-1 text-[11px] text-slate-500 leading-snug">{s.hint}</div>
            </div>
          ))}
        </div>
      </div>

      {L ? (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-1.5"><BarChart3 size={15} /> 최근 측정 ({fmtDate(L.at)})</h3>
              <span className="text-xs text-slate-500">{L.total}번 물어봄</span>
            </div>
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {[
                ["언급률", val(L.mention_rate), "답변에 가게 이름이 나온 비율"],
                ["출처 사용률", val(L.citation_rate), "우리 페이지·채널을 출처로 쓴 비율"],
                ["추천 점유율", val(L.sov), "함께 추천된 가게 중 우리 가게 비율"],
                ["평균 순위", L.avg_rank ? `${L.avg_rank}위` : "-", "추천 목록에 들었을 때 순서"],
              ].map(([k, v, h]) => (
                <div key={k} className="rounded-xl bg-blue-50/60 p-2.5" title={h}>
                  <div className="text-[11px] text-slate-500">{k}</div>
                  <div className="text-lg font-extrabold tabular-nums text-blue-800">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5">
              {L.engines.map((e) => (
                <div key={e.engine} className="flex items-center gap-2 text-sm">
                  <span className="w-24 shrink-0 text-slate-600">{e.engine}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${bar(e.mention_rate)}`} style={{ width: `${e.mention_rate || 0}%` }} /></div>
                  <span className="w-14 text-right tabular-nums text-xs">{e.mentioned}/{e.total}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <h3 className="text-sm font-bold flex items-center gap-1.5"><MessageSquare size={15} /> 질문별 결과</h3>
            <div className="mt-2 divide-y divide-slate-100">
              {L.questions.map((q, i) => (
                <div key={q.question} className="py-2">
                  <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center gap-2 text-left text-sm">
                    <span className="flex-1">"{q.question}"</span>
                    <span className={`tabular-nums text-xs font-semibold ${tone(Math.round((q.mentioned / q.total) * 100))}`}>{q.mentioned}/{q.total}</span>
                    {open === i ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {open === i && (
                    <div className="mt-2 space-y-2">
                      {q.rows.map((r, j) => (
                        <div key={j} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <b>{r.engine}</b>
                            <span className={`px-1.5 py-0.5 rounded ${r.mentioned ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"}`}>{r.mentioned ? "언급됨" : "언급 없음"}</span>
                            {r.rank && <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">{r.rank}번째 추천</span>}
                            {r.cited && <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">출처로 사용</span>}
                          </div>
                          {r.excerpt && <p className="mt-1.5 text-slate-600">…{r.excerpt}…</p>}
                          {admin && r.answer && (
                            <details className="mt-1.5"><summary className="cursor-pointer text-blue-600">답변 전체</summary><p className="mt-1 whitespace-pre-wrap text-slate-700">{r.answer}</p>
                              {r.urls?.length > 0 && <ul className="mt-1 list-disc pl-4 break-all text-slate-500">{r.urls.map((u) => <li key={u}>{u}</li>)}</ul>}
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {(data.trend.length > 1 || L.competitors.length > 0) && (
            <div className="grid sm:grid-cols-2 gap-3">
              {data.trend.length > 1 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold flex items-center gap-1.5"><TrendingUp size={15} /> 언급률 변화</h3>
                  <div className="mt-3 flex items-end gap-1.5 h-28">
                    {data.trend.map((t) => (
                      <div key={t.at} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
                        <span className="text-[10px] tabular-nums text-slate-500">{val(t.mention_rate)}</span>
                        <div className={`w-full rounded-t ${bar(t.mention_rate)}`} style={{ height: `${Math.max(4, t.mention_rate || 0)}%` }} />
                        <span className="text-[10px] text-slate-400">{fmtDate(t.at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {L.competitors.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold flex items-center gap-1.5"><Trophy size={15} /> 함께 추천된 가게</h3>
                  <ol className="mt-2 space-y-1 text-sm">
                    {L.competitors.map((c, i) => (
                      <li key={c.name} className="flex gap-2"><span className="w-4 text-slate-400 tabular-nums">{i + 1}</span><span className="flex-1">{c.name}</span><span className="tabular-nums text-xs text-slate-500">{c.count}회</span></li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 text-sm text-slate-500">첫 AI 검색 측정을 준비하고 있어요. 측정이 끝나면 여기에 결과가 나와요.</div>
      )}

      {data.manual?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 className="text-sm font-bold">직접 확인한 기록</h3>
          <ul className="mt-2 space-y-1 text-sm">
            {data.manual.map((m, i) => (
              <li key={i} className="flex gap-2"><span className="text-slate-400 text-xs w-10 shrink-0">{fmtDate(m.at)}</span><span className="flex-1"><b>{m.engine}</b> "{m.question}" {m.note && <span className="text-slate-500">· {m.note}</span>}</span><span className={m.mentioned ? "text-emerald-600" : "text-slate-400"}>{m.mentioned ? "언급" : "없음"}</span></li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] text-slate-400 flex gap-1 leading-snug">
        <Info size={12} className="shrink-0 mt-0.5" />
        AI 답변은 물을 때마다 달라질 수 있어요. 같은 질문을 {data.schedule ? "매주" : "주기적으로"} 다시 물어 변화를 봐요. 결과가 오른 이유를 한 가지로 단정할 수는 없어요.
      </p>
    </div>
  );
}
