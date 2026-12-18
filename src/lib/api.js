// 거래처 화면 → 서버 저장

export async function saveLead(lead, profile) {
  const res = await fetch(`/api/leads/${encodeURIComponent(lead.lead_id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lead, profile }),
  });
  if (!res.ok) {
    let msg = `저장 실패 (${res.status})`;
    try {
      const j = await res.json();
      if (j?.error) msg = j.error;
    } catch {
      /* noop */
    }
    throw new Error(msg);
  }
  return res.json();
}

// 관리자 화면 → 서버

const authHeaders = (token) => ({ Authorization: `Bearer ${token}` });

export async function adminList(token) {
  const res = await fetch("/api/admin/leads", { headers: authHeaders(token) });
  if (res.status === 401) {
    let msg = "";
    try {
      msg = (await res.json())?.error || "";
    } catch {
      /* noop */
    }
    // 서버 쪽 비밀번호 자체가 설정되지 않은 경우는 따로 안내
    if (msg.includes("설정")) throw new Error("서버에 관리자 비밀번호가 설정되지 않았어요. 검은 창을 닫고 start.bat을 다시 실행해 주세요.");
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) throw new Error(`목록을 불러오지 못했어요 (${res.status})`);
  return res.json();
}

export async function adminUpdate(token, id, patch) {
  const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  if (!res.ok) throw new Error(`저장하지 못했어요 (${res.status})`);
  return res.json();
}

export async function adminDownloadCsv(token) {
  const res = await fetch("/api/admin/leads.csv", { headers: authHeaders(token) });
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  if (!res.ok) throw new Error(`CSV를 만들지 못했어요 (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `geo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
