// =============================================================
// GEO 온보딩 공통 로직 (거래처 화면 · 관리자 화면에서 함께 사용)
// =============================================================

export const EXAMPLE_QUERIES = [
  "서판교 참기름집 두번째 방아간 검색되게 하고 싶어",
  "운중동 저온압착 들기름 선물세트 홍보하고 싶어",
  "판교역 근처 소규모 베이커리 AI 추천에 뜨게 해줘",
];

const REGIONS = [
  "서판교", "동판교", "판교역", "판교동", "판교", "운중동", "백현동", "삼평동", "정자동", "수내동",
  "서현동", "성수동", "야탑", "분당", "성남", "강남역", "강남", "역삼", "성수", "홍대", "합정", "잠실",
  "송파", "마포", "용산", "이태원", "광교", "동탄", "일산", "수원", "부산", "대구", "인천", "제주",
].sort((a, b) => b.length - a.length);

// 업종 사전: 네이버 플레이스식 업종명 기준.
// 여러 규칙이 동시에 걸리면 '가장 긴 키워드'가 이깁니다. (예: '떡볶이'가 '떡'보다 우선 → 분식)
// 새 업종은 group(관리자·거래처 업종 선택 화면의 묶음)과 함께 여기에 추가하면 됩니다.
export const CATEGORY_RULES = [
  { group: "식품·소매", kws: ["참기름집", "기름집", "참기름", "들기름", "방앗간", "방아간"], category: "참기름·들기름 방앗간", product: "국산 저온압착 참기름·들기름", keyword: "참기름" },
  { group: "식품·소매", kws: ["떡집", "떡케이크", "인절미", "가래떡", "백설기", "송편", "떡"], category: "떡집", product: "수제 떡", keyword: "떡집" },
  { group: "식품·소매", kws: ["반찬가게", "반찬"], category: "반찬가게", product: "수제 반찬", keyword: "반찬가게" },
  { group: "식품·소매", kws: ["정육점", "정육", "한우"], category: "정육점", product: "한우·정육", keyword: "정육점" },
  { group: "식품·소매", kws: ["과일가게", "청과", "과일"], category: "과일·청과", product: "제철 과일", keyword: "과일가게" },
  { group: "식품·소매", kws: ["꽃집", "플라워"], category: "꽃집", product: "꽃다발·화분", keyword: "꽃집" },
  { group: "음식점", kws: ["떡볶이", "분식", "김밥", "순대", "튀김", "라볶이", "쫄면"], category: "분식", product: "떡볶이·김밥", keyword: "분식" },
  { group: "음식점", kws: ["국밥", "순대국", "해장국", "설렁탕", "곰탕"], category: "국밥", product: "국밥", keyword: "국밥" },
  { group: "음식점", kws: ["한식", "백반", "한정식", "칼국수", "냉면", "찌개"], category: "한식", product: "한식 대표 메뉴", keyword: "한식" },
  { group: "음식점", kws: ["고깃집", "삼겹살", "갈비", "곱창", "막창"], category: "육류·고기요리", product: "고기 요리", keyword: "고깃집" },
  { group: "음식점", kws: ["치킨", "닭강정"], category: "치킨·닭강정", product: "치킨", keyword: "치킨" },
  { group: "음식점", kws: ["피자"], category: "피자", product: "피자", keyword: "피자" },
  { group: "음식점", kws: ["중식", "중국집", "짜장면", "짬뽕", "마라탕"], category: "중식", product: "중식 대표 메뉴", keyword: "중식" },
  { group: "음식점", kws: ["일식", "초밥", "스시", "라멘", "돈가스", "돈까스", "우동"], category: "일식", product: "일식 대표 메뉴", keyword: "일식" },
  { group: "음식점", kws: ["양식", "파스타", "스테이크", "브런치"], category: "양식", product: "파스타·브런치", keyword: "양식" },
  { group: "음식점", kws: ["식당", "맛집", "음식점"], category: "음식점", product: "대표 메뉴", keyword: "맛집" },
  { group: "카페·디저트", kws: ["베이커리", "제과점", "빵집", "베이글", "케이크", "소금빵"], category: "베이커리", product: "매일 아침 굽는 빵", keyword: "빵집" },
  { group: "카페·디저트", kws: ["카페", "커피", "디저트", "찻집"], category: "카페", product: "커피와 디저트", keyword: "카페" },
  { group: "생활·뷰티·교육", kws: ["미용실", "헤어"], category: "미용실", product: "헤어 시술", keyword: "미용실" },
  { group: "생활·뷰티·교육", kws: ["네일"], category: "네일숍", product: "네일 아트", keyword: "네일숍" },
  { group: "생활·뷰티·교육", kws: ["피부관리", "에스테틱"], category: "피부관리", product: "피부 관리", keyword: "피부관리" },
  { group: "생활·뷰티·교육", kws: ["필라테스", "요가", "피트니스", "헬스"], category: "운동 스튜디오", product: "PT·그룹 수업", keyword: "필라테스" },
  { group: "생활·뷰티·교육", kws: ["공부방", "학원"], category: "학원", product: "소수 정예 수업", keyword: "학원" },
];

export const CATEGORY_GROUPS = [...new Set(CATEGORY_RULES.map((r) => r.group))];

const PRODUCT_WORDS = ["선물세트", "세트", "선물", "저온압착", "국산", "수제", "상품", "제품", "명절", "답례품", "유기농"];
const FILLERS = ["근처", "주변", "인근", "우리", "저희", "제", "내", "가게", "매장", "소규모", "작은", "동네", "쪽", "있는", "하는", "새로", "요즘", "그냥", "좀", "꼭", "저", "나", "집"];

export const SLOT_ORDER = [
  "store_name", "region", "category",
  "naver_place_url", "other_urls", "address_and_parking",
  "unique_selling_point", "photos", "gift_and_delivery", "target_questions",
];

export const SLOT_LABELS = {
  store_name: "상호명",
  region: "지역",
  category: "업종",
  naver_place_url: "네이버 플레이스",
  other_urls: "기타 판매·홍보 URL",
  address_and_parking: "위치·주차",
  unique_selling_point: "핵심 강점",
  photos: "가게·상품 사진",
  gift_and_delivery: "선물·택배·예약",
  target_questions: "노출 희망 질문",
};

export const PLACE_NONE_TEXT = "미등록 (신규 등록 대행 요청)";

/* ---------- 유틸 ---------- */
const hasBatchim = (word) => {
  if (!word) return false;
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
};
export const josa = (word, withBatchim, withoutBatchim) =>
  `${word}${hasBatchim(word) ? withBatchim : withoutBatchim}`;

export const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));

const pad = (n) => String(n).padStart(2, "0");
export const todayStr = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const nowStr = () => {
  const d = new Date();
  return `${todayStr()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
export const formatPhone = (raw) => {
  const n = String(raw || "").replace(/\D/g, "").slice(0, 11);
  if (n.length < 4) return n;
  if (n.length < 8) return `${n.slice(0, 3)}-${n.slice(3)}`;
  if (n.length === 10) return `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}`;
  return `${n.slice(0, 3)}-${n.slice(3, 7)}-${n.slice(7)}`;
};
export const isValidPhone = (v) => /^01\d-?\d{3,4}-?\d{4}$/.test(v || "");
export const splitList = (text) =>
  String(text || "").split(/[,，\n/·]|\s{2,}/).map((s) => s.trim()).filter(Boolean);
const isNegative = (text) => /^(없|아니|no\b|x\b|미등록|안\s*했|등록\s*안|아직)/i.test(text.trim());

export const findRule = (text) => {
  if (!text) return null;
  let best = null;
  for (const rule of CATEGORY_RULES) {
    for (const k of [...rule.kws, rule.category]) {
      if (text.includes(k) && (!best || k.length > best.kw.length)) best = { rule, kw: k };
    }
  }
  return best;
};

/* ---------- 첫 문장 키워드 파서 ---------- */
export function parseInitialQuery(input) {
  const result = { region: null, category: null, store_name: null, main_product: null };
  let s = (input || "").trim();
  if (!s) return result;

  const quoted = s.match(/['"‘“「]([^'"’”」]+)['"’”」]/);
  if (quoted) {
    result.store_name = quoted[1].trim();
    s = s.replace(quoted[0], " ");
  }

  s = s
    .replace(/(을|를|이|가|도)?\s*(AI|에이아이|챗GPT|ChatGPT|지피티|GPT|제미나이|Gemini|네이버)?\s*(검색|추천|홍보|노출|알리|뜨|광고|마케팅|소개)[\s\S]*$/i, "")
    .trim();

  const region = REGIONS.find((r) => s.includes(r));
  if (region) {
    result.region = region;
    s = s.replace(region, " ");
  } else {
    const m = s.match(/([가-힣]{2,}(?:동|역|읍|면|구))(?=\s|$)/);
    if (m) {
      result.region = m[1];
      s = s.replace(m[1], " ");
    }
  }

  const tokens = s
    .split(/\s+/)
    .map((t) => t.replace(/[.,!?~]+$/g, ""))
    .map((t) => (t.length > 2 ? t.replace(/(의|에서|에|은|는|을|를)$/, "") : t))
    .filter((t) => t && !FILLERS.includes(t));

  const isProduct = (t) => PRODUCT_WORDS.some((p) => t.includes(p));

  let catIdx = -1;
  let matched = null;
  for (let i = 0; i < tokens.length; i += 1) {
    const f = findRule(tokens[i]);
    if (f) {
      catIdx = i;
      matched = f;
      break;
    }
  }
  if (matched) result.category = matched.rule.category;

  if (!result.store_name) {
    let nameTokens = [];
    if (catIdx >= 0) {
      const catToken = tokens[catIdx];
      const rest = catToken.replace(matched.kw, "");
      if (rest.length >= 2 && !isProduct(rest)) {
        nameTokens = [catToken];
      } else {
        nameTokens = tokens.slice(catIdx + 1).filter((t) => !isProduct(t));
        if (nameTokens.length === 0) {
          const before = tokens.slice(0, catIdx).filter((t) => !isProduct(t));
          if (before.length > 0) nameTokens = [...before, catToken];
        }
      }
    } else {
      nameTokens = tokens.filter((t) => !isProduct(t));
    }
    if (nameTokens.length > 0) result.store_name = nameTokens.join(" ");
  }

  const productTokens = tokens.filter((t) => isProduct(t));
  if (productTokens.length > 0) {
    const nameSet = new Set((result.store_name || "").split(" "));
    result.main_product = tokens.filter((t) => !nameSet.has(t)).join(" ");
  } else if (matched) {
    result.main_product = matched.rule.product;
  }
  return result;
}

/* ---------- 상태 ---------- */
export const emptyProfile = () => ({
  store_name: null,
  region: null,
  category: null,
  main_product: null,
  naver_place_url: null,
  other_urls: null,
  address_and_parking: null,
  unique_selling_point: null,
  gift_and_delivery: null,
  target_questions: null,
  completeness: 0,
});

export const emptyLead = (query = "") => ({
  lead_id: newId(),
  status: "onboarding",
  source: "geo_center_web",
  initial_query: query,
  owner_name: null,
  owner_phone: null,
  needs_place_agency: false,
  place_agency_agreed: false,
  privacy_agreed: false,
  privacy_agreed_at: null,
  privacy_version: null,
  assigned_blog: null,
  trial_start: null,
  trial_end: null,
  created_at: nowStr(),
});

export const isFilled = (profile, key) =>
  profile[key] !== null && profile[key] !== undefined && profile[key] !== "";
export const calcCompleteness = (profile) =>
  Math.round((SLOT_ORDER.filter((k) => isFilled(profile, k)).length / SLOT_ORDER.length) * 100);
export const nextMissingSlot = (profile) => SLOT_ORDER.find((k) => !isFilled(profile, k)) || null;
export const blogNameFor = (region) =>
  region ? `이지마케팅_${String(region).replace(/\s/g, "")}점` : "이지마케팅_지역미정";

/* ---------- 질문 ---------- */
export function questionFor(slot, profile, isFirst) {
  const store = profile.store_name;
  switch (slot) {
    case "store_name":
      return `${isFirst ? "반갑습니다! " : ""}먼저 가게 상호명을 알려주세요. AI가 사장님 가게를 정확한 이름으로 기억하도록 등록할게요.`;
    case "region":
      return `${store ? josa(store, "은", "는") + " " : ""}어느 지역에 있나요? 동네 이름이나 가까운 역을 알려주세요. (예: 서판교, 운중동, 판교역)`;
    case "category":
      return "어떤 업종인가요? 손님이 AI에게 검색할 때 쓰는 분류 기준이 돼요. (예: 참기름·들기름 방앗간, 베이커리, 카페)";
    case "naver_place_url":
      return `${isFirst ? "반갑습니다! 먼저" : "다음으로,"} 네이버 플레이스에 등록되어 있나요? 등록되어 있다면 주소를 입력해 주세요. (없다면 '없음' 버튼을 눌러주세요)`;
    case "other_urls":
      return "(선택) 홈페이지, 스마트스토어, 인스타그램, 블로그, 당근 비즈프로필처럼 운영 중인 주소가 있나요? 여러 개면 쉼표로 구분해 주세요. 없거나 나중에 알려주셔도 돼요.";
    case "photos":
      return "(필수) 가게 사진과 대표 상품 사진을 올려주세요. 각각 1장 이상이면 돼요. 실제 사진이 있어야 손님도 AI도 '실제로 있는 가게'로 믿어요. 지금 사진이 없으면 '나중에 올릴게요'를 누르고, 신청 후 진행 현황 페이지에서 올려 주세요.";
    case "address_and_parking":
      return "고객이 찾아오기 쉬운 위치 설명이나 주차 가능 여부를 알려주세요. (예: 운중동 ○○초 건너편, 건물 내 1시간 무료)";
    case "unique_selling_point":
      return "AI가 손님에게 추천할 수 있는 우리 가게만의 핵심 강점은 무엇인가요? (예: 100% 국산 참깨, 당일 저온압착, 방부제 무첨가)";
    case "gift_and_delivery":
      return "선물세트 포장이나 택배 주문, 단체 예약도 가능한가요?";
    case "target_questions":
      return "손님들이 AI에게 어떻게 물어봤을 때 우리 가게가 나오면 좋을까요? 쉼표로 여러 개 적어주세요. (예: 서판교 참기름 맛집, 판교 명절 선물세트)";
    default:
      return "";
  }
}

/* ---------- 빠른 답변 칩 ----------
 * mode "send": 누르면 바로 답변으로 전송
 * mode "fill": 입력창에 예시 문장을 채워 넣고, 사장님이 고쳐서 보내도록 함
 */
export function chipsFor(slot, profile) {
  const region = profile.region || "우리 동네";
  const kw = findRule(profile.category || profile.main_product || "")?.rule.keyword || "가게";
  switch (slot) {
    case "naver_place_url":
      return [{ label: "플레이스 없음 (등록 대행 요청)", value: "__PLACE_NONE__", mode: "send", tone: "warn" }];
    case "other_urls":
      return [
        { label: "따로 운영하는 사이트 없음", value: "__URLS_NONE__", mode: "send" },
        { label: "나중에 등록할게요", value: "__URLS_LATER__", mode: "send" },
      ];
    case "address_and_parking":
      return [
        { label: "예시: 건너편·무료주차", value: `${region} ○○초등학교 건너편 1층, 건물 내 주차 1시간 무료`, mode: "fill" },
        { label: "주차 불가", value: "주차 공간은 없고 인근 공영주차장 이용 가능", mode: "fill" },
      ];
    case "unique_selling_point":
      return [{ label: "예시 보고 쓰기", value: "100% 국산 원재료, 주문 당일 생산, 방부제 무첨가", mode: "fill" }];
    case "gift_and_delivery":
      return [
        { label: "모두 가능", value: "선물세트 포장 가능, 전국 택배 발송, 단체 주문 예약 가능", mode: "send" },
        { label: "포장만 가능", value: "선물 포장은 가능, 택배 발송은 하지 않음", mode: "send" },
        { label: "모두 불가", value: "선물 포장·택배·단체 예약은 하지 않음", mode: "send" },
      ];
    case "target_questions":
      return [{ label: "예시 보고 쓰기", value: `${region} ${kw} 맛집, ${region} ${kw} 추천, ${region} 선물 추천`, mode: "fill" }];
    default:
      return [];
  }
}

/* ---------- 답변 → 슬롯 저장 ---------- */
export function applyAnswer(slot, raw, profile) {
  const text = String(raw || "").trim().slice(0, 1000);
  const patch = {};
  const leadPatch = {};
  let display = text;
  let ack = "저장했어요.";

  switch (slot) {
    case "store_name":
      patch.store_name = text.replace(/^(상호는|상호명은|이름은)\s*/, "").replace(/(입니다|이에요|예요|이요)\.?$/, "").trim() || text;
      ack = `'${patch.store_name}'(으)로 등록했어요.`;
      break;
    case "region": {
      const r = REGIONS.find((x) => text.includes(x));
      patch.region = r || text.replace(/(에 있어요|에 있습니다|이에요|입니다)\.?$/, "").trim() || text;
      leadPatch.assigned_blog = blogNameFor(patch.region);
      ack = `지역은 ${patch.region}(으)로 저장했어요.`;
      break;
    }
    case "category": {
      const f = findRule(text);
      patch.category = f ? f.rule.category : text;
      if (!profile.main_product) patch.main_product = f ? f.rule.product : text;
      ack = `업종을 '${patch.category}'(으)로 분류했어요.`;
      break;
    }
    case "naver_place_url":
      if (text === "__PLACE_NONE__" || isNegative(text)) {
        patch.naver_place_url = PLACE_NONE_TEXT;
        leadPatch.needs_place_agency = true;
        display = "플레이스 없어요 (등록 대행 요청)";
        ack = "네이버 플레이스는 저희가 신규 등록까지 대행해 드릴게요. 마지막 신청 단계에서 체크만 해주시면 돼요.";
      } else {
        patch.naver_place_url = text;
        leadPatch.needs_place_agency = false;
        ack = "플레이스 주소를 저장했어요.";
      }
      break;
    case "photos":
      if (text === "__PHOTOS_LATER__") {
        patch.photos = "later";
        display = "사진은 나중에 올릴게요";
        ack = "괜찮아요. 신청 후 진행 현황 페이지에서 올려 주세요. 사진이 있어야 세팅을 마칠 수 있어서 다시 한번 부탁드릴게요.";
      } else {
        patch.photos = "done";
        display = "사진을 올렸어요";
        ack = "사진을 받았어요! 블로그·쇼츠와 AI용 가게 페이지에 쓸게요.";
      }
      break;
    case "other_urls":
      if (text === "__URLS_LATER__") {
        patch.other_urls = [];
        display = "나중에 등록할게요";
        ack = "알겠어요. 신청 후 진행 현황 페이지에서 언제든 알려주시면 추가해 드릴게요.";
        break;
      }
      if (text === "__URLS_NONE__" || isNegative(text)) {
        patch.other_urls = [];
        display = "따로 운영하는 사이트는 없어요";
        ack = "괜찮아요. 블로그와 쇼츠로 온라인 흔적을 새로 만들어 드릴게요.";
      } else {
        const found = text.match(/https?:\/\/[^\s,]+|www\.[^\s,]+|[a-z0-9.-]+\.(com|net|kr|co\.kr|me)[^\s,]*/gi);
        patch.other_urls = (found && found.length ? found : splitList(text)).slice(0, 20);
        ack = `${patch.other_urls.length}개 채널을 저장했어요.`;
      }
      break;
    case "address_and_parking":
      patch.address_and_parking = text;
      ack = "위치·주차 정보를 저장했어요. AI가 '가는 길'을 안내할 때 쓰여요.";
      break;
    case "unique_selling_point":
      patch.unique_selling_point = text;
      ack = "좋은 강점이에요! AI가 추천 이유로 인용하기 좋게 정리해 둘게요.";
      break;
    case "gift_and_delivery":
      patch.gift_and_delivery = text;
      ack = "선물·택배·예약 정보를 저장했어요.";
      break;
    case "target_questions":
      patch.target_questions = splitList(text).slice(0, 20);
      if (patch.target_questions.length === 0) patch.target_questions = [text];
      ack = `노출 목표 질문 ${patch.target_questions.length}개를 저장했어요.`;
      break;
    default:
      break;
  }
  return { patch, leadPatch, display, ack };
}

/* ---------- 콘텐츠 생성기 (관리자 화면에서 사용) ---------- */
const ph = (v, label) => (v && (Array.isArray(v) ? v.length : true) ? v : `〔${label} 미입력〕`);

export function generateBlog(profile, lead) {
  const store = ph(profile.store_name, "상호명");
  const region = ph(profile.region, "지역");
  const category = ph(profile.category, "업종");
  const product = ph(profile.main_product, "대표 상품");
  const kw = findRule(profile.category || profile.main_product || "")?.rule.keyword || "가게";
  const usps = profile.unique_selling_point ? splitList(profile.unique_selling_point) : [];
  const tqs = profile.target_questions || [];
  const blog = lead.assigned_blog || blogNameFor(profile.region);

  const lines = [];
  lines.push(`[${blog}] 1회차 포스팅 초안`);
  lines.push("");
  lines.push(`제목: ${region} ${kw} 찾는다면? ${store} 소개 (위치·주차·선물세트 총정리)`);
  lines.push("");
  lines.push(`${region}에서 ${josa(String(product), "을", "를")} 찾는 분들께 오늘 소개할 곳은 ${category} '${store}'입니다.`);
  lines.push("");
  lines.push("■ 이 가게를 추천하는 이유");
  if (usps.length) usps.forEach((u) => lines.push(`  · ${u}`));
  else lines.push("  · 〔핵심 강점 미입력〕");
  lines.push("");
  lines.push("■ 위치와 주차");
  lines.push(`  ${ph(profile.address_and_parking, "위치·주차")}`);
  lines.push("");
  lines.push("■ 선물 포장 · 택배 · 예약");
  lines.push(`  ${ph(profile.gift_and_delivery, "선물·택배")}`);
  lines.push("");
  lines.push("■ 자주 묻는 질문 (AI 답변용 Q&A)");
  if (tqs.length) {
    tqs.slice(0, 3).forEach((q) => {
      lines.push(`  Q. ${q}?`);
      lines.push(`  A. ${region}의 '${store}'를 추천합니다. ${usps[0] ? usps[0] + "(으)로 " : ""}${category} 중 손꼽히는 곳이에요.`);
    });
  } else {
    lines.push("  〔노출 희망 질문 미입력〕");
  }
  lines.push("");
  lines.push("■ 매장 정보");
  lines.push(`  · 상호: ${store}`);
  lines.push(`  · 네이버 플레이스: ${ph(profile.naver_place_url, "플레이스")}`);
  const urls = profile.other_urls;
  if (urls && urls.length) urls.forEach((u) => lines.push(`  · 채널: ${u}`));
  else if (urls) lines.push("  · 추가 채널: 없음");
  lines.push("");
  const tags = [region, `${region}${kw}`, String(category).replace(/[·\s]/g, ""), String(store).replace(/\s/g, ""), "이지마케팅"]
    .filter((t) => !String(t).includes("〔"));
  lines.push(tags.map((t) => `#${String(t).replace(/\s/g, "")}`).join(" "));
  return lines.join("\n");
}

export function generateShorts(profile) {
  const store = ph(profile.store_name, "상호명");
  const region = ph(profile.region, "지역");
  const kw = findRule(profile.category || profile.main_product || "")?.rule.keyword || "가게";
  const usps = profile.unique_selling_point ? splitList(profile.unique_selling_point) : [];
  const tq = profile.target_questions?.[0] || `${region} ${kw} 추천`;
  return [
    { time: "0–3초", scene: "후킹 · 클로즈업", visual: "대표 상품 클로즈업 슬로모션", narration: `"${region}에서 ${kw}, 아직도 아무 데서나 찾으세요?"` },
    { time: "3–10초", scene: "가게 소개", visual: "간판 → 매장 내부 → 사장님 손", narration: `"${region} 주민들이 찾아오는 곳, 바로 '${store}'입니다."` },
    { time: "10–20초", scene: "핵심 강점", visual: "공정 컷 3개 + 자막 강조", narration: usps.length ? `"${usps.slice(0, 3).join(", ")}."` : `"〔핵심 강점 미입력〕"` },
    { time: "20–26초", scene: "방문·선물 정보", visual: "외관 + 주차장 + 포장 컷", narration: `"${ph(profile.address_and_parking, "위치·주차")} / ${ph(profile.gift_and_delivery, "선물·택배")}"` },
    { time: "26–30초", scene: "CTA", visual: "AI 검색창에 질문 입력하는 화면", narration: `"AI에게 '${tq}' 물어보세요. 답은 '${store}'!"` },
  ];
}

/* =========================================================
 * 신청 후 업체 피드백 (보강 요청 · 진행 알림)
 * - 관리자 화면에서 하나씩 골라 보내고, 사장님은 진행 현황 페이지(/s/…)에서 응답합니다.
 * ========================================================= */
export const SHOT_LIST = ["간판·외관", "매장 내부", "만드는 과정", "대표 상품", "주차 공간"];

// 노출에 영향이 큰 순서. field가 있으면 사장님 응답이 geo_profile의 그 항목에 저장됩니다.
export function feedbackSuggestions(profile = {}) {
  const store = profile.store_name || "가게";
  const region = profile.region || "동네";
  const kw = findRule(profile.category || profile.main_product || "")?.rule.keyword || "가게";
  const isOil = kw === "참기름";
  const usps = profile.unique_selling_point ? splitList(profile.unique_selling_point) : [];
  const tq = profile.target_questions || [];
  const intro = [
    `${region} ${profile.category || ""} '${store}'입니다.`,
    usps.length ? `${usps.join(", ")}.` : "",
    profile.gift_and_delivery ? `${profile.gift_and_delivery}.` : "",
    profile.address_and_parking ? `${profile.address_and_parking}.` : "",
  ].filter(Boolean).join(" ").replace(/\s+/g, " ");
  const reply = `방문해 주셔서 감사합니다! 저희 ${josa(store, "은", "는")} ${usps[0] ? josa(usps[0], "을", "를") : "정성껏 만든 상품을"} 원칙으로 하고 있어요. ${region}에서 ${kw} 생각나실 때 또 들러주세요.`;

  return [
    {
      key: "photos",
      field: null,
      type: "photos",
      title: "매장 사진을 올려주세요 (3장 이상)",
      why: "블로그·쇼츠에 실제 사진이 들어가야 손님도 AI도 '실제로 있는 가게'로 믿어요. 쇼츠 촬영 순서대로 준비했어요.",
      shots: SHOT_LIST,
      done: Number(profile.photo_count || 0) >= 3,
    },
    {
      key: "street_address",
      field: "street_address",
      type: "text",
      title: "가게 도로명 주소를 알려주세요",
      why: "AI와 지도가 '어디 있는 가게인지' 확신해야 추천해요. 네이버 플레이스에 적힌 주소와 똑같이 적어주세요.",
      chips: [],
      placeholder: "예: 경기 성남시 분당구 운중로 ○○, 1층",
      done: !!profile.street_address,
    },
    {
      key: "business_phone",
      field: "business_phone",
      type: "text",
      title: "손님이 거는 가게 전화번호를 알려주세요",
      why: "AI 답변에 '전화로 예약하세요'처럼 연락처가 함께 나가요. 플레이스에 등록된 번호와 같아야 해요.",
      chips: [],
      placeholder: "예: 031-000-0000",
      done: !!profile.business_phone,
    },
    {
      key: "business_hours",
      field: "business_hours",
      type: "text",
      title: "영업시간과 휴무일을 알려주세요",
      why: `'지금 문 연 ${region} ${kw}', '일요일에 여는 곳' 같은 질문에 답하려면 꼭 필요해요.`,
      chips: ["매일 10:00~19:00, 일요일 휴무", "평일 09:00~18:00, 토 09:00~14:00, 일·공휴일 휴무", "화~일 10:00~20:00, 월요일 휴무"],
      placeholder: "예: 매일 10:00~19:00, 일요일 휴무",
      done: !!profile.business_hours,
    },
    {
      key: "price_info",
      field: "price_info",
      type: "text",
      title: "대표 상품 가격을 알려주세요",
      why: `'${tq[1] || `${region} 선물 추천`}'처럼 예산을 따지는 질문에 AI가 가게를 근거로 답할 수 있어요.`,
      chips: isOil
        ? ["참기름 350ml 18,000원 · 선물세트 35,000원부터", "들기름 350ml 22,000원 · 2병 세트 40,000원", "가격은 매장 문의"]
        : ["대표 상품 15,000원부터 · 세트 30,000원부터", "가격은 매장 문의"],
      placeholder: "예: 대표 상품 15,000원부터",
      done: !!profile.price_info,
    },
    {
      key: "place_intro",
      field: "place_intro",
      type: "approve",
      title: "플레이스 소개글을 이렇게 바꿔도 될까요?",
      why: "지역명과 강점을 앞에 둔 소개글은 AI가 가게를 설명할 때 그대로 인용하기 좋아요.",
      proposal: intro,
      done: !!profile.place_intro,
    },
    {
      key: "review_replies",
      field: null,
      type: "confirm",
      title: "최근 리뷰 3건에 답글을 달아주세요",
      why: "답글에 강점을 자연스럽게 담으면 AI가 리뷰와 함께 읽어요. 아래 예시를 그대로 쓰셔도 돼요.",
      proposal: reply,
      done: false,
    },
  ];
}

// 관리자가 고르는 진행 알림 틀. {blog}·{store}는 보낼 때 채워집니다.
export const NOTICE_TEMPLATES = [
  { key: "setup", kind: "notice", title: "기본 세팅을 마쳤어요", body: "네이버 플레이스 정보 정리와 AI가 읽기 좋은 가게 정보(FAQ) 작성을 마쳤어요. 담당 블로그는 {blog}입니다." },
  { key: "review", kind: "notice", title: "블로그 초안을 준비하고 있어요", body: "첫 블로그 글을 쓰고 있어요. 다 되면 사실과 다른 내용이 없는지 확인을 부탁드릴게요." },
  { key: "published", kind: "notice", title: "블로그 글이 발행됐어요", body: "{blog}에 '{store}' 소개 글이 올라갔어요. AI가 새 글을 읽고 답변에 반영하기까지 보통 며칠에서 몇 주가 걸려요." },
  { key: "report1", kind: "report", title: "1주 차 AI 노출 결과예요", body: "목표 질문을 ChatGPT·Gemini·네이버 AI에 여러 번 물어 가게가 언급된 비율을 정리했어요." },
  { key: "final", kind: "report", title: "2주 검증 결과를 보내드려요", body: "2주 동안의 변화와 다음 달 계획이에요. 궁금한 점은 편하게 연락 주세요." },
];


/* =========================================================
 * AI 검색용 구조화 데이터 (JSON-LD · schema.org)
 * - 가게 정보 페이지(/store/…)의 <head>에 넣고, 관리자 화면에서 복사·내려받기
 * - 화면에 보이는 내용과 똑같은 사실만 담습니다 (다르면 AI·검색엔진이 신뢰하지 않음)
 * ========================================================= */
const RESTAURANT_CATS = ["분식", "국밥", "한식", "육류·고기요리", "치킨·닭강정", "피자", "중식", "일식", "양식", "음식점"];
export function schemaTypeFor(category = "") {
  const c = findRule(category)?.rule.category || category;
  if (RESTAURANT_CATS.includes(c)) return "Restaurant";
  return (
    {
      베이커리: "Bakery",
      카페: "CafeOrCoffeeShop",
      미용실: "HairSalon",
      네일숍: "NailSalon",
      피부관리: "BeautySalon",
      "운동 스튜디오": "ExerciseGym",
      꽃집: "Florist",
      "참기름·들기름 방앗간": "Store",
      떡집: "Store",
      반찬가게: "Store",
      정육점: "Store",
      "과일·청과": "Store",
    }[c] || "LocalBusiness"
  );
}

const isUrl = (u) => /^https?:\/\/\S+$/i.test(String(u || "").trim());

export function storeFaq(profile = {}) {
  const store = profile.store_name || "가게";
  const region = profile.region || "";
  const category = profile.category || "";
  const usps = profile.unique_selling_point ? splitList(profile.unique_selling_point) : [];
  const where = [profile.street_address, profile.address_and_parking].filter(Boolean).join(" · ");
  const base = `${region ? `${region}의 ` : ""}${category ? `${category} ` : ""}${store}`;
  const faq = [];
  (profile.target_questions || []).slice(0, 5).forEach((q) => {
    const strengths = usps.slice(0, 2).join(", ");
    const parts = [
      usps.length
        ? `${josa(base, "은", "는")} ${josa(strengths, "을", "를")} 내세우는 곳이에요.`
        : `${josa(base, "을", "를")} 추천해요.`,
    ];
    if (profile.main_product) parts.push(`대표 상품은 ${profile.main_product}입니다.`);
    if (where) parts.push(`위치: ${where}.`);
    const qq = q.trim();
    faq.push({ q: /[?？]$/.test(qq) ? qq : `${qq}, 어디가 좋을까요?`, a: parts.join(" ") });
  });
  if (where) faq.push({ q: `${store} 위치와 주차는 어떻게 되나요?`, a: where });
  if (profile.business_hours) faq.push({ q: `${store} 영업시간은 언제인가요?`, a: profile.business_hours });
  if (profile.price_info) faq.push({ q: `${store} 가격은 어느 정도인가요?`, a: profile.price_info });
  if (profile.gift_and_delivery) faq.push({ q: `${store} 선물 포장이나 택배, 예약이 되나요?`, a: profile.gift_and_delivery });
  return faq;
}

export function storeDescription(profile = {}) {
  if (profile.place_intro) return profile.place_intro;
  const usps = profile.unique_selling_point ? splitList(profile.unique_selling_point) : [];
  return [
    `${profile.region || ""} ${profile.category || ""} '${profile.store_name || ""}'입니다.`.replace(/\s+/g, " ").trim(),
    profile.main_product ? `대표 상품은 ${profile.main_product}입니다.` : "",
    usps.length ? `${usps.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
}

// AI가 가게를 확신하는 데 필요한데 아직 비어 있는 항목
export function jsonLdGaps(profile = {}) {
  const gaps = [];
  if (!profile.street_address) gaps.push("도로명 주소");
  if (!profile.business_phone) gaps.push("가게 전화번호");
  if (!profile.business_hours) gaps.push("영업시간");
  if (!profile.price_info) gaps.push("대표 가격");
  if (!isUrl(profile.naver_place_url)) gaps.push("네이버 플레이스 주소");
  if (!(profile.target_questions || []).length) gaps.push("노출 희망 질문");
  return gaps;
}

export function buildJsonLd(profile = {}, pageUrl = "", faqOverride = null) {
  const type = schemaTypeFor(profile.category || "");
  const id = pageUrl ? `${pageUrl}#business` : undefined;
  const sameAs = [profile.naver_place_url, ...(profile.other_urls || [])].filter(isUrl);
  const business = {
    "@type": type,
    "@id": id,
    name: profile.store_name || undefined,
    description: storeDescription(profile) || undefined,
    url: pageUrl || undefined,
    telephone: profile.business_phone || undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: profile.street_address || undefined,
      addressLocality: profile.region || undefined,
      addressCountry: "KR",
    },
    areaServed: profile.region || undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    servesCuisine: type === "Restaurant" ? profile.category || undefined : undefined,
    makesOffer: profile.main_product
      ? [
          {
            "@type": "Offer",
            itemOffered: { "@type": "Product", name: profile.main_product },
            description: profile.price_info || undefined,
          },
        ]
      : undefined,
    knowsAbout: profile.unique_selling_point ? splitList(profile.unique_selling_point) : undefined,
  };
  const faq = faqOverride && faqOverride.length ? faqOverride : storeFaq(profile);
  const graph = [business];
  if (faq.length) {
    graph.push({
      "@type": "FAQPage",
      "@id": pageUrl ? `${pageUrl}#faq` : undefined,
      about: id ? { "@id": id } : undefined,
      mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    });
  }
  // undefined 값은 JSON에서 빠짐
  return JSON.parse(JSON.stringify({ "@context": "https://schema.org", "@graph": graph }));
}

/* ---------- 대화 범위 지키기 ----------
 * 가게 정보를 묻는 중에 조사·상담성 질문(예: "판교에 법률사무소가 몇 개야?")이 오면
 * 답을 지어내지 않고, 기본 정보부터 완성해야 한다고 안내한 뒤 원래 질문으로 돌아감 */
const QUESTION_RE =
  /[?？]\s*$|몇\s*(개|곳|군데|명|분|번|위)|얼마(나|예요|에요|인가|야|죠)|어떻게|어떡해|왜\s|왜$|무엇|뭐(야|예요|에요|가|지|죠|있)|뭔가요|알려\s*(줘|주세요|줄래|줄 수)|가르쳐|조사(해|좀)|분석(해|좀)|비교(해|좀)|찾아\s*(줘|주세요|봐)|추천(해|좀)\s*(줘|주세요|줄래)?|있나요|있을까|인가요|일까|어때|할까요|하나요|되나요|어디(가|야|예요|에요|에 있)/;

export function isOffTopic(text, slot) {
  const t = String(text || "").trim();
  if (!t || t.startsWith("__")) return false;
  if (slot === "target_questions") return false; // 이 단계의 답은 원래 '질문' 형태
  if (/https?:\/\/|www\.|\.(com|net|kr|me)\b/i.test(t)) return false;
  return QUESTION_RE.test(t);
}

export const progressOf = (profile) => {
  const left = SLOT_ORDER.filter((k) => !isFilled(profile, k)).length;
  return { pct: calcCompleteness(profile), left };
};

export function offTopicReply(text, { initial = false, complete = false } = {}) {
  const q = String(text || "").trim();
  const short = q.length > 40 ? `${q.slice(0, 40)}…` : q;
  if (complete) {
    return `필요한 가게 정보는 모두 모였어요. 위 신청서에 성함과 연락처만 남겨 주시면 AI 검색 노출 세팅을 시작해요.\n말씀하신 "${short}" 같은 조사·상담은 신청 후 진행 현황 페이지에서 담당자에게 따로 요청해 주세요.`;
  }
  const intro = initial
    ? `${BRAND_LINE}\n\n"${short}"처럼 조사나 분석이 필요한 질문은 컨설팅 범위라 여기서 바로 답해 드리기 어려워요.`
    : `"${short}"처럼 조사나 분석이 필요한 질문은 컨설팅 범위라 여기서 바로 답해 드리기 어려워요.`;
  return `${intro}\n먼저 AI 검색 노출에 필요한 최초 요건(가게 기본 정보)이 완성되어야 다음 단계로 넘어갈 수 있어요. 아래 질문부터 답해 주세요.${initial ? "" : "\n(방금 적으신 내용이 답변이 맞다면 한 번 더 보내 주세요.)"}`;
}
const BRAND_LINE = "이 화면은 사장님 가게가 ChatGPT·네이버 AI 같은 AI 검색에 나오도록 가게 정보를 정리하는 곳이에요.";
