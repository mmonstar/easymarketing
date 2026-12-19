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

async function jsonOrThrow(res, fallback) {
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* noop */
  }
  if (!res.ok) throw new Error(body?.error || `${fallback} (${res.status})`);
  return body;
}

// 관리자 → 진행 알림·보강 요청 보내기 / 지우기
export async function adminAddProgress(token, id, item) {
  const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}/progress`, {
    method: "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(item),
  });
  return jsonOrThrow(res, "보내지 못했어요");
}

export async function adminDeleteProgress(token, id, itemId) {
  const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}/progress/${encodeURIComponent(itemId)}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  return jsonOrThrow(res, "지우지 못했어요");
}

// 관리자 화면에서 사진 보기 (비밀번호가 필요해 blob 주소로 만들어 씀)
export async function adminPhotoUrl(token, id, file) {
  const res = await fetch(`/api/admin/leads/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}`, { headers: authHeaders(token) });
  if (!res.ok) throw new Error("사진을 불러오지 못했어요");
  return URL.createObjectURL(await res.blob());
}

// 사장님 진행 현황 페이지
export async function statusGet(token) {
  const res = await fetch(`/api/status/${encodeURIComponent(token)}`, { cache: "no-store" });
  return jsonOrThrow(res, "진행 현황을 불러오지 못했어요");
}

export async function statusRespond(token, body) {
  const res = await fetch(`/api/status/${encodeURIComponent(token)}/respond`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return jsonOrThrow(res, "보내지 못했어요");
}

export async function statusPhotos(token, body) {
  const res = await fetch(`/api/status/${encodeURIComponent(token)}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return jsonOrThrow(res, "사진을 보내지 못했어요");
}

// 사진을 긴 변 1600px JPEG로 줄여서 보냄 (휴대폰 원본은 너무 큼)
export function shrinkImage(file, maxSide = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("사진을 읽지 못했어요"));
    };
    img.src = url;
  });
}

// 관리자 → AI 기능 (설정·원고·노출 테스트·게시 점검) 공통 호출
export async function adminCall(token, method, path, body) {
  const res = await fetch(`/api/admin${path}`, {
    method,
    headers: { ...authHeaders(token), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  return jsonOrThrow(res, "처리하지 못했어요");
}

// 신청 전: 저장해 둔 내용 불러오기 · 사진 올리기/지우기
export async function resumeGet(id) {
  const res = await fetch(`/api/leads/${encodeURIComponent(id)}/resume`, { cache: "no-store" });
  return jsonOrThrow(res, "저장된 내용을 불러오지 못했어요");
}

export async function draftPhotoUpload(id, kind, files) {
  const res = await fetch(`/api/leads/${encodeURIComponent(id)}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, files }),
  });
  return jsonOrThrow(res, "사진을 올리지 못했어요");
}

export async function draftPhotoDelete(id, file) {
  const res = await fetch(`/api/leads/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}`, { method: "DELETE" });
  return jsonOrThrow(res, "사진을 지우지 못했어요");
}

export const draftPhotoSrc = (id, file) => `/api/leads/${encodeURIComponent(id)}/photos/${encodeURIComponent(file)}`;
