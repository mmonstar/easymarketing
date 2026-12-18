/**
 * (선택) 신청 완료 건을 구글 시트에 한 줄씩 쌓는 Apps Script
 *
 * 1) 구글 시트를 새로 만들고 메뉴 [확장 프로그램 > Apps Script]를 엽니다.
 * 2) 이 파일 내용을 통째로 붙여 넣고, 아래 SECRET 값을 서버 .env의 SHEETS_SECRET과 똑같이 바꿉니다.
 * 3) [배포 > 새 배포 > 유형: 웹 앱] → 실행 사용자: 나, 액세스 권한: 모든 사용자 → 배포
 * 4) 나온 웹 앱 URL을 서버 .env의 SHEETS_WEBHOOK_URL에 넣습니다.
 */
const SECRET = "change-me-same-as-SHEETS_SECRET";
const SHEET_NAME = "신청";

const HEADERS = [
  "신청일시", "상태", "대표자", "연락처", "상호", "지역", "업종", "대표상품",
  "네이버플레이스", "플레이스대행", "기타URL", "위치주차", "핵심강점", "선물택배예약",
  "노출희망질문", "배정블로그", "검증시작", "검증종료", "첫입력", "신청ID",
];

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.secret !== SECRET) return json_({ ok: false, error: "unauthorized" });

    const r = body.record;
    const sheet = getSheet_();
    const clean = (v) => {
      const s = v === null || v === undefined ? "" : String(v);
      return /^[=+\-@]/.test(s) ? "'" + s : s; // 수식 주입 방지
    };
    sheet.appendRow([
      r.submitted_at, r.lead.status, r.lead.owner_name, r.lead.owner_phone,
      r.profile.store_name, r.profile.region, r.profile.category, r.profile.main_product,
      r.profile.naver_place_url,
      r.lead.needs_place_agency ? (r.lead.place_agency_agreed ? "신청" : "필요") : "",
      (r.profile.other_urls || []).join(" | "), r.profile.address_and_parking,
      r.profile.unique_selling_point, r.profile.gift_and_delivery,
      (r.profile.target_questions || []).join(" | "), r.lead.assigned_blog,
      r.lead.trial_start, r.lead.trial_end, r.lead.initial_query, r.id,
    ].map(clean));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
