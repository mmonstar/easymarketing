// 업종 직접 고르기: 자동 분류가 틀렸을 때 거래처·관리자 화면에서 함께 사용
import React, { useState } from "react";
import { Pencil } from "lucide-react";
import { CATEGORY_RULES, CATEGORY_GROUPS } from "./lib/geo.js";

export default function CategoryPicker({ value, onChange, label = "업종 수정" }) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1 text-xs text-blue-600 font-semibold hover:underline">
        <Pencil size={12} /> {label}
      </button>
    );
  }

  const pick = (cat) => {
    onChange(cat);
    setOpen(false);
    setCustom("");
  };

  return (
    <div className="mt-2 w-full rounded-xl border border-slate-200 bg-white p-3 space-y-2 text-left">
      <div className="text-xs font-semibold text-slate-600">
        업종 직접 고르기 <span className="font-normal text-slate-400">· 지금: {value || "미정"}</span>
      </div>
      {CATEGORY_GROUPS.map((g) => (
        <div key={g}>
          <div className="text-[11px] text-slate-400 mb-1">{g}</div>
          <div className="flex flex-wrap gap-1">
            {CATEGORY_RULES.filter((r) => r.group === g).map((r) => (
              <button
                type="button"
                key={r.category}
                onClick={() => pick(r.category)}
                className={`text-xs px-2.5 py-1.5 rounded-full border ${
                  value === r.category ? "border-blue-500 bg-blue-50 text-blue-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {r.category}
              </button>
            ))}
          </div>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (custom.trim()) pick(custom.trim().slice(0, 100));
        }}
        className="flex gap-1.5"
      >
        <input
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          maxLength={100}
          placeholder="목록에 없으면 직접 입력 (예: 즉석떡볶이)"
          className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-200 text-[16px] sm:text-sm"
        />
        <button type="submit" className="h-10 px-3 rounded-lg bg-blue-600 text-white text-xs font-semibold">적용</button>
      </form>
      <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-400">닫기</button>
    </div>
  );
}
