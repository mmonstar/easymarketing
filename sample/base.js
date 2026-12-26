// 전화, 예약, 길찾기 단추: 샘플이라 연결하지 않고 안내 창을 엽니다.
const box = document.createElement("dialog");
box.setAttribute("aria-labelledby", "box-title");
box.innerHTML = `<h2 id="box-title"></h2><p></p><button class="btn" type="button">닫기</button>`;
document.body.append(box);
const TEXT = {
  call: ["전화는 연결되지 않습니다", "가상의 가게라 받을 전화가 없습니다. 실제 홈페이지에서는 누르면 바로 가게로 전화가 걸립니다."],
  map: ["지도는 연결되지 않습니다", "가상의 가게라 주소가 없습니다. 실제 홈페이지에서는 누르면 네이버 지도나 카카오맵이 길을 안내합니다."],
  book: ["예약은 접수되지 않습니다", "샘플 화면입니다. 실제 홈페이지에서는 전화, 네이버 예약, 카카오톡 가운데 가게가 쓰는 방법으로 연결됩니다."],
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-book]");
  if (!b) return;
  const [title, text] = TEXT[b.dataset.book] || TEXT.book;
  box.querySelector("h2").textContent = title;
  box.querySelector("p").textContent = text;
  box.showModal();
});
box.querySelector("button").addEventListener("click", () => box.close());
box.addEventListener("click", (e) => e.target === box && box.close());

// 휴대폰 메뉴 여닫기
const toggle = document.querySelector(".open"), nav = document.getElementById("nav");
const setNav = (on) => {
  nav.classList.toggle("on", on);
  toggle.setAttribute("aria-expanded", String(on));
  toggle.setAttribute("aria-label", on ? "메뉴 닫기" : "메뉴 열기");
};
toggle?.addEventListener("click", () => setNav(!nav.classList.contains("on")));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && nav?.classList.contains("on")) { setNav(false); toggle.focus(); }
});
// 영업시간 표에서 오늘 줄을 표시합니다(한국 시간).
document.querySelector(`.when [data-d="${new Date(Date.now() + 9 * 3600e3).getUTCDay()}"]`)?.classList.add("now");
// 첫 화면을 지나면 떠 있는 단추를 보여 줍니다.
const float = document.querySelector(".float");
if (float) {
  const show = () => float.classList.toggle("on", scrollY > innerHeight * 0.7);
  addEventListener("scroll", show, { passive: true });
  show();
}
