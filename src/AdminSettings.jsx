// 관리자 · AI 설정 (API 키·모델·공개 주소). 저장된 키는 화면에 다시 보여주지 않음
import React, { useEffect, useState } from "react";
import { X, KeyRound, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { adminCall } from "./lib/api.js";

const MODEL_LABELS = {
  writer: "원고 작성 (Claude)",
  qa: "팩트체크·순위 추출 (Claude)",
  test_claude: "노출 테스트 · Claude",
  test_openai: "노출 테스트 · ChatGPT",
  test_gemini: "노출 테스트 · Gemini",
  test_perplexity: "노출 테스트 · Perplexity",
};
const LINKS = {
  anthropic: "https://console.anthropic.com/settings/keys",
  openai: "https://platform.openai.com/api-keys",
  gemini: "https://aistudio.google.com/apikey",
  perplexity: "https://www.perplexity.ai/account/api/keys",
  tavily: "https://app.tavily.com/",
  brave: "https://api-dashboard.search.brave.com/",
};

export default function AdminSettings({ token, onClose, onError }) {
  const [data, setData] = useState(null);
  const [keys, setKeys] = useState({});
  const [models, setModels] = useState({});
  const [base, setBase] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [errors, setErrors] = useState([]);

  const apply = (d) => {
    const s = d.settings || d;
    setData(s);
    setModels(s.models);
    setBase(s.public_base_url || "");
    setKeys({});
  };
  useEffect(() => {
    adminCall(token, "GET", "/settings").then(apply).catch((e) => onError(e.message));
  }, [token]);

  const save = async (extra) => {
    setBusy(true);
    setMsg("");
    try {
      const d = await adminCall(token, "PUT", "/settings", extra || { keys, models, public_base_url: base });
      apply(d);
      setErrors(d.errors || []);
      setMsg(d.errors?.length ? "" : "저장했어요");
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 grid place-items-center p-3" onClick={onClose}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white px-5 py-3 border-b border-slate-100 flex items-center">
          <KeyRound size={16} className="text-blue-600" /><b className="ml-2">AI 설정</b>
          <button onClick={onClose} className="ml-auto p-1" aria-label="닫기"><X size={18} /></button>
        </div>
        {!data ? (
          <div className="p-6 text-center"><Loader2 className="animate-spin inline" /></div>
        ) : (
          <div className="p-5 space-y-5 text-sm">
            <section>
              <h3 className="font-bold">API 키</h3>
              <p className="text-xs text-slate-500 mt-0.5">원고 작성에는 Claude 키가 꼭 필요해요. 노출 테스트는 키를 넣은 AI만 물어봐요. 키를 쓸 때마다 각 회사에 사용료가 나가요.</p>
              <div className="mt-2 space-y-2">
                {Object.entries(data.keys).map(([k, v]) => (
                  <div key={k}>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-700">{v.label}</span>
                      {v.set ? <span className="text-emerald-600 inline-flex items-center gap-0.5"><CheckCircle2 size={12} />{v.source === "env" ? "서버 변수로 설정됨" : `저장됨 ${v.hint}`}</span> : <span className="text-slate-400">없음</span>}
                      <a href={LINKS[k]} target="_blank" rel="noreferrer" className="ml-auto text-blue-600">키 발급</a>
                    </div>
                    <div className="flex gap-1.5 mt-1">
                      <input type="password" autoComplete="off" value={keys[k] || ""} onChange={(e) => setKeys({ ...keys, [k]: e.target.value })} placeholder={v.set ? "바꿀 때만 입력" : "붙여넣기"} disabled={v.source === "env"} className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 font-mono text-xs disabled:bg-slate-50" />
                      {v.source === "saved" && (
                        <button onClick={() => window.confirm(`${v.label} 키를 지울까요?`) && save({ keys: { [k]: null } })} className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-rose-600">지우기</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3 className="font-bold">공개 주소</h3>
              <p className="text-xs text-slate-500 mt-0.5">가게 페이지가 열리는 도메인이에요. 예: https://geo.ezyops.co.kr (비워 두면 지금 접속한 주소를 써요)</p>
              <input value={base} onChange={(e) => setBase(e.target.value)} placeholder="https://" className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200" />
            </section>
            <details>
              <summary className="font-bold cursor-pointer">모델 이름 (보통은 그대로 두세요)</summary>
              <div className="mt-2 space-y-1.5">
                {Object.entries(MODEL_LABELS).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-xs">
                    <span className="w-44 shrink-0 text-slate-600">{label}</span>
                    <input value={models[k] || ""} onChange={(e) => setModels({ ...models, [k]: e.target.value })} placeholder={data.default_models[k]} className="flex-1 h-8 px-2 rounded border border-slate-200 font-mono" />
                  </label>
                ))}
              </div>
            </details>
            {errors.map((e) => <p key={e} className="text-rose-600 text-xs flex gap-1"><AlertCircle size={13} />{e}</p>)}
            <div className="flex items-center gap-2">
              <span className="text-emerald-600 text-xs">{msg}</span>
              <button onClick={() => save()} disabled={busy} className="ml-auto h-10 px-5 rounded-lg bg-blue-600 text-white font-semibold disabled:bg-slate-300">{busy ? "저장 중…" : "저장"}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
