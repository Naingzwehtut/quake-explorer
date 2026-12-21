// The bar chart of quakes over time, with a draggable window.

// Column with a rounded top and a square base.
function column(x, y, w, h) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}v${r - h}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`;
}

const tl = d3.select("#timeline");
const tlClip = tl.append("clipPath").attr("id", "in-range").append("rect");
const tlAll = tl.append("path").attr("fill", "var(--bar-off)");
const tlIn = tl.append("path").attr("fill", "var(--bar)").attr("clip-path", "url(#in-range)");
const tlAxis = tl.append("g");
const tlBrush = tl.append("g").attr("class", "brush");
const TL = { h: 74, top: 2, bottom: 20, left: 0 };
let tx, bin, bins = [];

const brush = d3.brushX().on("start brush end", (e) => {
  if (!e.sourceEvent) return; // moved by code, not by the reader
  hideTip();
  stopPlay();
  if (e.selection) state.range = e.selection.map((v) => +tx.invert(v));
  else if (e.type === "end") state.range = [...state.extent];
  else return;
  update(e.type === "end" && !e.selection);
});

function drawTimeline() {
  const W = tl.node().clientWidth, { h: H, top, bottom, left } = TL, base = H - bottom;
  tl.attr("height", H);
  tx = d3.scaleTime(state.extent, [left, W]);
  const pool = state.quakes.filter(passes);
  bin = Core.binFor((state.extent[1] - state.extent[0]) / DAY, !isLive() || settings.utc);
  const groups = d3.group(pool, (q) => +bin.interval(q.time));
  bins = bin.interval.range(bin.interval(state.extent[0]), state.extent[1]).map((start) => {
    const v = groups.get(+start) ?? [];
    return { start, end: bin.interval.offset(start, 1), n: v.length, max: d3.max(v, (q) => q.mag) };
  });
  const y = d3.scaleLinear([0, d3.max(bins, (d) => d.n) || 1], [base, top]);
  const bars = bins.map((d) => {
    const x0 = Math.max(left, tx(d.start)), x1 = Math.min(W, tx(d.end));
    const w = Math.min(10, x1 - x0 - (W / bins.length > 5 ? 2 : 0.5));
    return d.n && w > 0 ? column((x0 + x1 - w) / 2, y(d.n), w, base - y(d.n)) : "";
  }).join("");
  tlAll.attr("d", bars);
  tlIn.attr("d", bars);

  // Labels sit under the middle of their bar.
  const every = Math.ceil(bins.length / Math.max(2, W / 110));
  const labelled = bins.filter((d, i) => i % every === 0)
    .map((d) => ({ d: d.start, x: (tx(d.start) + tx(d.end)) / 2 })).filter((t) => t.x > left + 18 && t.x < W - 18);
  tlAxis.selectAll("text").data(labelled).join("text").attr("x", (t) => t.x).attr("y", H - 6)
    .attr("text-anchor", "middle").text((t) => bin.tick(t.d));

  brush.extent([[left, 0], [W, base]]);
  tlBrush.call(brush);
  tlBrush.on("pointermove.tip", (e) => {
    if (e.buttons) return;
    const t = +bin.interval(tx.invert(d3.pointer(e)[0]));
    const d = bins.find((v) => +v.start === t);
    if (d) showTip(e.clientX, e.clientY, plural(d.n), [bin.full(d.start), ...(d.n ? [`Strongest M${d.max.toFixed(1)}`] : [])]);
  }).on("pointerleave.tip", hideTip);

  $("bin-name").textContent = `${bin.unit[0].toUpperCase()}${bin.unit.slice(1)}`;
  d3.select("#bins").selectAll("tr").data(bins).join("tr").selectAll("td")
    .data((d) => [bin.full(d.start), fmtN(d.n), d.n ? `M${d.max.toFixed(1)}` : "–"]).join("td").text((v) => v);
}

function drawRange(moveBrush) {
  const [a, b] = state.range.map(tx);
  tlClip.attr("x", a).attr("width", Math.max(0, b - a)).attr("height", TL.h);
  const full = state.range[0] <= state.extent[0] && state.range[1] >= state.extent[1];
  if (moveBrush) tlBrush.call(brush.move, full ? null : [a, b]);
  $("window").textContent = full ? `Quakes per ${bin.unit}. Drag to choose a window`
    : `${fmtTime(state.range[0])} to ${fmtTime(state.range[1])}`;
}
