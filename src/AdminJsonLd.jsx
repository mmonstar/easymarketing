// =============================================================
// 관리자 · AI 검색 JSON 탭
// - 가게 정보로 JSON-LD(schema.org LocalBusiness + FAQ) 생성
// - 공개 가게 정보 페이지(/store/…) 켜기·끄기 → sitemap.xml에 자동 등록
// - 복사(<script> 포함) · .json 내려받기 · 빈 항목 바로 채우기
// =============================================================
import React, { useMemo, useState } from "react";
import { Braces, Copy, Check, Download, Globe, AlertCircle, ExternalLink, Loader2, Save } from "lucide-react";
import { buildJsonLd, jsonLdGaps } from "./lib/geo.js";
import { adminUpdate } from "./lib/api.js";

const FIELDS = [
  ["street_address", "도로명 주소", "예: 경기 성남시 분당구 운중로 ○○, 1층"],
  ["business_phone", "가게 전화번호", "예: 031-000-0000"],
  ["business_hours", "영업시간", "예: 매일 10:00~19:00, 일요일 휴무"],
  ["price_info", "대표 가격", "예: 참기름 350ml 18,000원"],
];

export default function AdminJsonLd({ record, token, onSaved, onError }) {
  const profile = record.profile || {};
  const pub = record.public || {};
  const pageUrl = pub.slug ? `${window.location.origin}/store/${pub.slug}` : "";
  const jsonld = useMemo(() => buildJsonLd(profile, pageUrl), [profile, pageUrl]);
  const pretty = JSON.stringify(jsonld, null, 2);
  const gaps = jsonLdGaps(profile);
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, profile[k] || ""])));
  const dirty = FIELDS.some(([k]) => (form[k] || "") !== (profile[k] || ""));

  const run = async (patch) => {
    setBusy(true);
    try {
      const res = await adminUpdate(token, record.id, patch);
      onSaved(res.record);
    } catch (e) {
      onError(e.message === "UNAUTHORIZED" ? "다시 로그인해 주세요." : e.message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(""), 1200);
    } catch {
      onError("복사하지 못했어요. 직접 선택해서 복사해 주세요.");
    }
  };

  const download = () => {
    const blob = new Blob([pretty], { type: "application/ld+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(profile.store_name || "store").replace(/[\\/:*?"<>|\s]+/g, "_")}-jsonld.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const scriptTag = `<script type="application/ld+json">\n${pretty}\n</script>`;

  return (
    <div className="space-y-4">
      {/* 공개 페이지 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold flex items-center gap-1.5"><Globe size={15} className="text-blue-600" /> AI 검색용 가게 정보 페이지</div>
            <p className="text-xs text-slate-500 mt-0.5">
              켜면 이 가게 정보가 공개 페이지로 만들어지고 사이트맵에 등록돼요. AI 크롤러가 읽을 수 있게 JSON-LD가 페이지 안에 들어가요. 사장님 확인을 받은 정보만 공개해 주세요.
            </p>
          </div>
          <button
            onClick={() => run({ publish: !pub.published })}
            disabled={busy}
            className={`shrink-0 h-10 px-4 rounded-lg text-sm font-semibold ${pub.published ? "bg-emerald-600 text-white" : "border border-slate-200 bg-white text-slate-700"}`}
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : pub.published ? "공개 중 · 끄기" : "공개하기"}
          </button>
        </div>
        {pub.published && pageUrl && (
          <div className="flex flex-wrap gap-2">
            <a href={pageUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 text-xs text-blue-700 hover:bg-slate-50">
              <ExternalLink size={13} /> 페이지 열기
            </a>
            <button onClick={() => copy(pageUrl, "url")} className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 text-xs hover:bg-slate-50">
              {copied === "url" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} 주소 복사
            </button>
            <a
              href={`https://validator.schema.org/#url=${encodeURIComponent(pageUrl)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
            >
              <ExternalLink size={13} /> 구조화 데이터 검사
            </a>
          </div>
        )}
      </section>

      {/* 빈 항목 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <div className="text-sm font-bold flex items-center gap-1.5"><AlertCircle size={15} className={gaps.length ? "text-amber-600" : "text-emerald-600"} /> 채울수록 AI가 확신하는 항목</div>
        {gaps.length ? (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            비어 있음: {gaps.join(", ")}. 네이버 플레이스와 똑같은 값이어야 해요. 아는 값은 아래에 바로 넣고, 모르면 '진행·피드백' 탭에서 사장님께 요청하세요.
          </p>
        ) : (
          <p className="text-xs text-emerald-700">핵심 항목이 모두 채워졌어요.</p>
        )}
        <div className="grid sm:grid-cols-2 gap-2">
          {FIELDS.map(([k, label, ph]) => (
            <label key={k} className="block text-xs text-slate-600">
              {label}
              <input
                value={form[k]}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                placeholder={ph}
                maxLength={300}
                className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-200 text-[16px] sm:text-sm text-slate-800"
              />
            </label>
          ))}
        </div>
        <button
          onClick={() => run({ profile: Object.fromEntries(FIELDS.map(([k]) => [k, form[k].trim() || null])) })}
          disabled={!dirty || busy}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:bg-slate-300"
        >
          <Save size={15} /> 저장하고 JSON 다시 만들기
        </button>
      </section>

      {/* JSON-LD */}
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold flex items-center gap-1.5 mr-auto"><Braces size={15} className="text-blue-600" /> JSON-LD (schema.org)</span>
          <button onClick={() => copy(scriptTag, "script")} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50">
            {copied === "script" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} 홈페이지용 복사 (&lt;script&gt; 포함)
          </button>
          <button onClick={() => copy(pretty, "json")} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50">
            {copied === "json" ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />} JSON만 복사
          </button>
          <button onClick={download} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border border-slate-200 hover:bg-slate-50">
            <Download size={13} /> .json 내려받기
          </button>
        </div>
        <p className="px-4 pt-3 text-xs text-slate-500">
          사장님이 운영하는 홈페이지가 있다면 '홈페이지용 복사' 내용을 그 사이트의 &lt;head&gt; 안에 붙여 넣으면 돼요. 네이버 블로그는 이 코드를 넣을 수 없어서, 위의 공개 페이지가 그 역할을 대신해요.
        </p>
        <pre className="m-4 p-4 rounded-xl text-[12px] leading-relaxed font-mono bg-slate-950 text-slate-200 overflow-x-auto">{pretty}</pre>
      </section>
    </div>
  );
}
