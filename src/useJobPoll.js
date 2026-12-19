import { useEffect } from "react";
import { adminCall } from "./lib/api.js";

// 작업이 도는 동안 3초마다 이 신청 건을 다시 불러옴
export default function useJobPoll(token, record, field, onSaved) {
  const running = record.ai?.[field]?.state === "running";
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(async () => {
      try {
        const d = await adminCall(token, "GET", `/leads/${encodeURIComponent(record.id)}`);
        onSaved(d.record);
      } catch {
        /* 다음 번에 다시 */
      }
    }, 3000);
    return () => clearInterval(t);
  }, [running, token, record.id]);
  return running;
}
