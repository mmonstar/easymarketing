// 오늘 요일의 반찬을 첫 화면에 보여 줍니다. 일요일은 쉬는 날이라 월요일 반찬을 미리 보여 줍니다.
const DAYS = [null, "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
const $ = (s) => document.querySelector(s);
const buttons = [...document.querySelectorAll("[data-day]")];
const now = new Date(Date.now() + 9 * 3600e3).getUTCDay(); // 한국 시간 기준 요일

function show(day) {
  const row = $(`[data-row="${day}"]`);
  const img = buttons[day - 1].querySelector("img");
  $("[data-when]").textContent = day === now ? "오늘은" : now === 0 && day === 1 ? "내일은" : `${DAYS[day]}에는`;
  $("[data-dish]").textContent = row.querySelector("b").textContent;
  $("[data-desc]").textContent = row.querySelector(".main span").textContent;
  $("[data-photo]").src = img.src;
  $("[data-photo]").alt = row.querySelector("b").textContent;
  buttons.forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.day) === day)));
}
buttons.forEach((b) => b.addEventListener("click", () => show(Number(b.dataset.day))));
$(`[data-row="${now}"], .six [data-d="${now}"]`)?.classList.add("now");
if (buttons.length) show(now || 1); // 첫 화면이 있는 홈에서만
