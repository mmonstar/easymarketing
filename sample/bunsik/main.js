// 메뉴를 누르면 주문 메모에 적습니다. 이름과 가격은 data-item, data-price 에서 읽고, 홈과 메뉴 페이지가 같은 메모를 씁니다.
const KEY = "bunsik-memo";
const picked = new Map(JSON.parse(sessionStorage.getItem(KEY) || "[]")); // 이름 → { price, n }
const list = document.querySelector("[data-list]");
const count = document.querySelector("[data-count]"); // 홈에만 있습니다
const sum = document.querySelector("[data-sum]");
const empty = document.querySelector("[data-empty]");
const cells = [...document.querySelectorAll("[data-item]")];
const icons = document.querySelector("use").getAttribute("href").split("#")[0];
const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="${icons}#${id}"/></svg>`;
const won = (n) => n.toLocaleString("ko-KR") + "원";

function draw() {
  let total = 0, all = 0;
  list.replaceChildren(...[...picked].map(([name, { price, n }]) => {
    total += price * n; all += n;
    const li = document.createElement("li");
    li.innerHTML = `<span>${name}</span><div><button type="button" data-less="${name}" aria-label="${name} 하나 빼기">${icon("minus")}</button><b class="num">${n}</b><button type="button" data-more="${name}" aria-label="${name} 하나 더">${icon("plus")}</button></div><i class="num">${won(price * n)}</i>`;
    return li;
  }));
  empty.hidden = all > 0;
  sum.hidden = all === 0;
  sum.querySelector("b").textContent = won(total);
  if (count) { count.hidden = all === 0; count.textContent = all; }
  cells.forEach((c) => {
    const n = picked.get(c.dataset.item)?.n || 0;
    c.classList.toggle("on", n > 0);
    c.querySelector("em").innerHTML = n ? `<b class="num">${n}</b>` : icon("plus");
  });
}
const add = (name, d, price) => {
  const old = picked.get(name) || { price, n: 0 };
  old.n + d > 0 ? picked.set(name, { price: old.price, n: old.n + d }) : picked.delete(name);
  sessionStorage.setItem(KEY, JSON.stringify([...picked]));
  draw();
};
cells.forEach((c) => c.addEventListener("click", () => add(c.dataset.item, 1, Number(c.dataset.price))));
list.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const name = b.dataset.more || b.dataset.less;
  const kind = b.dataset.more ? "more" : "less";
  add(name, kind === "more" ? 1 : -1);
  list.querySelector(`[data-${kind}="${name}"]`)?.focus();
});
draw();
