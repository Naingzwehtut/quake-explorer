// The tooltip shared by the globe and the charts.

function showTip(x, y, title, lines) {
  const tip = $("tip");
  const strong = document.createElement("strong");
  strong.textContent = title;
  tip.replaceChildren(strong, ...lines.map((t) => {
    const div = document.createElement("div");
    div.textContent = t;
    return div;
  }));
  tip.hidden = false;
  const { width, height } = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, x + 16 + width > innerWidth ? x - width - 16 : x + 16)}px`;
  tip.style.top = `${Math.max(8, Math.min(y + 12, innerHeight - height - 8))}px`;
}
const hideTip = () => { $("tip").hidden = true; };
