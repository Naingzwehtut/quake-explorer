// The charts below the globe. They always describe the quakes being shown.

const CHART_H = 220;
const compactTons = (v) => d3.format(".3~s")(v).replace("G", "B").replace("k", "K");

// Draws or updates text elements from { x, y, text, anchor, cls }.
const labels = (g, name, data) => g.selectAll(`text.${name}`).data(data).join("text")
  .attr("class", (d) => `${name} ${d.cls ?? ""}`).attr("x", (d) => d.x).attr("y", (d) => d.y)
  .attr("dy", (d) => d.dy ?? 0).attr("text-anchor", (d) => d.anchor ?? "middle").text((d) => d.text);
const rules = (g, data) => g.selectAll("line.rule").data(data).join("line").attr("class", "rule")
  .attr("x1", (d) => d.x1).attr("x2", (d) => d.x2).attr("y1", (d) => d.y).attr("y2", (d) => d.y);

function chart(id, height = CHART_H) {
  const svg = d3.select(id);
  svg.attr("height", height);
  return [svg, svg.node().clientWidth, height];
}

function drawAnalysis() {
  if (embedded) return;
  if (state.playing) return; // drawn once when the replay ends
  $("analysis").hidden = $("charts-link").hidden = !shown.length;
  if (!shown.length) return;
  drawMagnitudes();
  drawRegions();
  drawDepths();
  drawEnergy();
  drawFrequency();
}

function drawMagnitudes() {
  const [svg, W, H] = chart("#magnitudes"), base = H - 22;
  const bins = Core.magnitudeBins(shown, state.minMag);
  const x = d3.scaleBand(bins.map((b) => b.from), [0, W]);
  const y = d3.scaleLinear([0, d3.max(bins, (b) => b.n)], [0, base - 22]);
  const mid = (b) => x(b.from) + x.bandwidth() / 2, w = Math.min(24, x.bandwidth() - 2);
  rules(svg, [{ x1: 0, x2: W, y: base }]);
  svg.selectAll("path").data(bins).join("path").attr("fill", "var(--bar)")
    .attr("d", (b) => (b.n ? column(mid(b) - w / 2, base - y(b.n), w, y(b.n)) : null));
  labels(svg, "val", bins.map((b) => ({ x: mid(b), y: base - y(b.n) - 6, text: fmtN(b.n) })));
  labels(svg, "tick", bins.map((b) => ({ x: mid(b), y: H - 4, text: b.from.toFixed(1) })));
  svg.selectAll("rect").data(bins).join("rect").attr("fill", "transparent")
    .attr("x", (b) => x(b.from)).attr("width", x.bandwidth()).attr("height", H)
    .on("pointermove", (e, b) => showTip(e.clientX, e.clientY, plural(b.n), [`M${b.from.toFixed(1)} to M${(b.from + 0.4).toFixed(1)}`]))
    .on("pointerleave", hideTip);
}

function drawRegions() {
  const rows = Core.topRegions(shown, 7), most = rows[0]?.n ?? 1;
  d3.select("#regions").selectAll("button").data(rows, (d) => d.region).join((enter) => {
    const b = enter.append("button");
    b.append("span");
    b.append("i").append("i");
    b.append("b");
    return b;
  }).order().attr("title", (d) => `Show only ${d.region}`).each(function (d) {
    const b = d3.select(this);
    b.select("span").text(d.region);
    b.select("i i").style("width", `${(100 * d.n) / most}%`);
    b.select("b").text(fmtN(d.n));
  }).on("click", (e, d) => { hideTip(); setQuery(d.region); scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); })
    .on("pointermove", (e, d) => showTip(e.clientX, e.clientY, plural(d.n), [d.region, `Strongest M${d.max.toFixed(1)}`]))
    .on("pointerleave", hideTip);
}

function drawDepths() {
  const [svg, W, H] = chart("#depths"), left = 44, top = 8, base = H - 22;
  const x = d3.scaleLinear([state.minMag, Math.max(state.minMag + 2, shown[0].mag + 0.2)], [left + 8, W - 8]);
  const y = d3.scaleLinear([0, 700], [top, base]);
  // Ticks fall on round numbers of whichever unit is chosen.
  const perUnit = settings.units === "mi" ? 1.609344 : 1;
  const ticks = (settings.units === "mi" ? [0, 100, 200, 300, 400] : [0, 200, 400, 600]).map((v) => ({ v, km: v * perUnit }));
  rules(svg, ticks.map((t) => ({ x1: left, x2: W, y: y(t.km) })));
  labels(svg, "ytick", ticks.map((t) => ({ x: left - 8, y: y(t.km), dy: "0.35em", anchor: "end", text: t.v ? t.v : `0 ${settings.units}` })));
  labels(svg, "tick", x.ticks(6).map((m) => ({ x: x(m), y: H - 4, text: `M${m}` })));
  // One path per depth class: thousands of dots stay cheap as zero-length
  // strokes with round ends. The page color underneath separates them.
  const dots = (list) => list.map((q) => `M${x(q.mag).toFixed(1)},${y(q.depth).toFixed(1)}h0`).join("");
  const groups = DEPTHS.map(({ id }) => ({ id, d: dots(shown.filter((q) => q.cls === id)) }));
  svg.selectAll("path.dots").data(groups.flatMap((g) => [{ ...g, ring: true }, g])).join("path").attr("class", "dots")
    .attr("d", (g) => g.d).attr("fill", "none").attr("stroke-linecap", "round")
    .attr("stroke-width", (g) => (g.ring ? 9 : 7)).attr("stroke", (g) => (g.ring ? "var(--page)" : `var(--${g.id})`));
  const ring = svg.selectAll("circle").data([0]).join("circle").attr("r", 7).attr("fill", "none")
    .attr("stroke", "var(--ink)").attr("stroke-width", 2).attr("visibility", "hidden").raise();
  const finder = d3.Delaunay.from(shown, (q) => x(q.mag), (q) => y(q.depth));
  const near = (e) => {
    const [px, py] = d3.pointer(e, svg.node()), q = shown[finder.find(px, py)];
    return Math.hypot(x(q.mag) - px, y(q.depth) - py) < 24 ? q : null;
  };
  const leave = () => { ring.attr("visibility", "hidden"); hideTip(); };
  svg.on("pointermove", (e) => {
    const q = near(e);
    if (!q) return leave();
    ring.attr("cx", x(q.mag)).attr("cy", y(q.depth)).attr("visibility", "visible");
    quakeTip(q, e.clientX, e.clientY);
  }).on("pointerleave", leave).on("click", (e) => { const q = near(e); if (q) openFromChart(q); });
}

function drawEnergy() {
  const [svg, W, H] = chart("#energy"), left = 44, top = 8, base = H - 22;
  const steps = Core.energySteps(shown), total = steps.at(-1).total;
  const x = d3.scaleTime(state.range, [left, W - 4]);
  const y = d3.scaleLinear([0, total], [base, top]).nice(4);
  const ticks = y.ticks(4);
  rules(svg, ticks.map((t) => ({ x1: left, x2: W, y: y(t) })));
  labels(svg, "ytick", ticks.map((t) => ({ x: left - 8, y: y(t), dy: "0.35em", anchor: "end", text: compactTons(t) })));
  const span = (state.range[1] - state.range[0]) / DAY;
  const tick = fmt(span > 4 * 365 ? "%Y" : span > 120 ? "%b %Y" : span > 3 ? "%b %-d" : "%H:%M");
  const at = x.ticks(Math.max(2, Math.floor(W / 90))).filter((t) => x(t) > left + 16 && x(t) < W - 22);
  labels(svg, "tick", at.map((t) => ({ x: x(t), y: H - 4, text: tick(t) })));
  const line = d3.line((s) => x(s.time), (s) => y(s.total)).curve(d3.curveStepAfter);
  svg.selectAll("path").data([0]).join("path").attr("fill", "none").attr("stroke", "var(--bar)").attr("stroke-width", 2)
    .attr("stroke-linejoin", "round")
    .attr("d", line([{ time: state.range[0], total: 0 }, ...steps, { time: state.range[1], total }]));
  const cross = svg.selectAll("line.cross").data([0]).join("line").attr("class", "cross")
    .attr("y1", top).attr("y2", base).attr("visibility", "hidden").raise();

  const biggest = shown[0], share = Core.energyTons(biggest.mag) / total;
  $("energy-note").textContent = shown.length > 1
    ? `The strongest quake alone released ${share > 0.995 ? "nearly all" : `${Math.max(1, Math.round(share * 100))}%`} of it.` : "";

  const find = d3.bisector((s) => s.time).right;
  svg.on("pointermove", (e) => {
    const px = d3.pointer(e, svg.node())[0];
    const i = find(steps, +x.invert(px)) - 1;
    if (i < 0 || px < left) { cross.attr("visibility", "hidden"); return hideTip(); }
    const s = steps[i];
    cross.attr("x1", x(s.time)).attr("x2", x(s.time)).attr("visibility", "visible");
    showTip(e.clientX, e.clientY, `${Core.formatTons(s.total)} of TNT`,
      [`Total after ${fmtTime(s.time)}`, `M${s.quake.mag.toFixed(1)}, ${s.quake.place}`]);
  }).on("pointerleave", () => { cross.attr("visibility", "hidden"); hideTip(); });
}

// Quakes at or above each magnitude, on a log scale, where the Gutenberg-Richter
// law is a straight line. Its slope, the b-value, is close to 1 worldwide.
function drawFrequency() {
  const [svg, W, H] = chart("#frequency"), left = 44, base = H - 22;
  const rows = Core.cumulativeCounts(shown, state.minMag), fit = Core.bValue(shown, state.minMag);
  const x = d3.scaleLinear([state.minMag, Math.max(state.minMag + 2, rows.at(-1).mag)], [left + 6, W - 6]);
  const top = 10 ** Math.ceil(Math.log10(Math.max(10, rows[0].n)));
  const y = d3.scaleLog([1, top], [base, 8]).clamp(true);
  const ticks = d3.range(0, Math.log10(top) + 1).map((p) => 10 ** p);
  rules(svg, ticks.map((t) => ({ x1: left, x2: W, y: y(t) })));
  labels(svg, "ytick", ticks.map((t) => ({ x: left - 8, y: y(t), dy: "0.35em", anchor: "end", text: compactTons(t) })));
  labels(svg, "tick", x.ticks(5).filter(Number.isInteger).concat(x.ticks(5).filter((m) => !Number.isInteger(m)))
    .map((m) => ({ x: x(m), y: H - 4, text: `M${m}` })));
  const [m0, m1] = x.domain(), line = fit ? [[m0, fit.a - fit.b * m0], [m1, Math.max(0, fit.a - fit.b * m1)]] : [];
  svg.selectAll("path.fit").data(fit ? [line] : []).join("path").attr("class", "fit")
    .attr("d", (d) => d3.line((p) => x(p[0]), (p) => y(10 ** p[1]))(d));
  svg.selectAll("circle").data(rows.filter((r) => r.n), (r) => r.mag).join("circle")
    .attr("cx", (r) => x(r.mag)).attr("cy", (r) => y(r.n)).attr("r", 3).attr("fill", "var(--bar)")
    .on("pointermove", (e, r) => showTip(e.clientX, e.clientY, plural(r.n), [`M${r.mag.toFixed(1)} or more`]))
    .on("pointerleave", hideTip);
  $("frequency-note").textContent = fit
    ? `The fitted line falls by a factor of ${(10 ** fit.b).toFixed(1)} per magnitude: b = ${fit.b.toFixed(2)} ± ${fit.error.toFixed(2)}, against about 1 worldwide.`
    : "Too few quakes to fit a line.";
}

function openFromChart(q) {
  hideTip();
  pick(q);
  flyTo(q);
  scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
}
