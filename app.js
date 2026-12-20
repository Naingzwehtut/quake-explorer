const FEED = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson";
const DAY = 864e5;
const REFRESH_MS = 5 * 60e3;
const PLAY_MS = 18000; // time taken to replay the full month
const DEPTHS = [
  { id: "shallow", label: "Shallow, under 70 km" },
  { id: "mid", label: "70–300 km" },
  { id: "deep", label: "Deep, over 300 km" },
];
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const fmtTime = d3.timeFormat("%b %-d, %H:%M");
const fmtDay = d3.timeFormat("%a, %b %-d");
const fmtN = d3.format(",");
const $ = (id) => document.getElementById(id);
const plural = (n) => `${fmtN(n)} ${n === 1 ? "quake" : "quakes"}`;

const state = {
  quakes: [], loadedAt: 0, extent: null, range: null, minMag: 4.5,
  depths: new Set(DEPTHS.map((d) => d.id)),
  selected: null, hovered: null, playing: null, listAll: false,
  picked: false, // true once the reader chooses a quake, so it belongs in the link
};
let shown = []; // quakes passing every filter
let colors = {};
const LIST_SHORT = 5, LIST_LONG = 50;

/* ---------- data ---------- */

function parse(geojson) {
  return geojson.features
    .filter((f) => f.properties.type === "earthquake" && f.properties.mag != null)
    .map((f) => {
      const [lon, lat, depth] = f.geometry.coordinates;
      const p = f.properties;
      return {
        id: f.id, lon, lat, depth: Math.max(0, depth ?? 0),
        mag: Math.round(p.mag * 10) / 10,
        place: p.place || "Unknown location", time: p.time, felt: p.felt || 0,
        url: String(p.url).startsWith("https://earthquake.usgs.gov/") ? p.url : null,
        cls: depth < 70 ? "shallow" : depth <= 300 ? "mid" : "deep",
      };
    });
}

async function fetchFeed() {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Feed returned ${res.status}`);
  return res.json();
}

// The saved copy is large, so it is only downloaded when it's needed. A script
// tag is used because fetch can't read local files.
function loadSnapshot() {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "data/snapshot.js";
    script.onload = () => resolve(window.QUAKE_SNAPSHOT);
    script.onerror = () => reject(new Error("The saved copy failed to load"));
    document.head.append(script);
  });
}

async function load() {
  let data, live = true;
  try {
    data = await fetchFeed();
  } catch (err) {
    console.warn("Live feed unavailable, using the saved copy:", err);
    data = await loadSnapshot();
    live = false;
  }
  useData(data, live);
  state.range = [...state.extent];
}

function useData(data, live) {
  const end = data.metadata.generated;
  state.quakes = parse(data);
  state.extent = [end - 30 * DAY, end];
  state.loadedAt = Date.now();
  $("status").textContent = live
    ? `Live, updated ${fmtTime(end)}.`
    : `Live feed unavailable. Showing a saved copy from ${d3.timeFormat("%b %-d, %Y")(end)}.`;
}

// Fetch new quakes without disturbing the view. Skipped while the reader is
// replaying, dragging or moving through the list; the next check picks it up.
async function refresh() {
  const busy = () => document.hidden || state.playing || canvas.classList.contains("dragging")
    || $("list").contains(document.activeElement);
  if (busy() || Date.now() - state.loadedAt < REFRESH_MS) return;
  let data;
  try {
    data = await fetchFeed();
  } catch (err) {
    return console.warn("Refresh failed, keeping the current data:", err);
  }
  if (busy() || data.metadata.generated <= state.extent[1]) return;

  const [a, b] = state.range, [, oldEnd] = state.extent;
  const selectedId = state.selected?.id;
  useData(data, true);
  const [start, end] = state.extent;
  // A window that reached "now" keeps its length and follows; a past one stays put.
  state.range = b === oldEnd ? [end - (b - a), end] : [Math.max(a, start), Math.max(b, start)];
  if (state.range[0] === state.range[1]) state.range = [start, end];
  state.selected = state.quakes.find((q) => q.id === selectedId) ?? null;
  state.hovered = null;
  $("list").replaceChildren(); // magnitudes and places may have been revised
  drawTimeline();
  update();
}

/* ---------- tooltip ---------- */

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

/* ---------- globe ---------- */

const canvas = $("globe");
const ctx = canvas.getContext("2d");
const projection = d3.geoOrthographic().clipAngle(90).precision(0.4);
const geo = d3.geoPath(projection, ctx);
const land = topojson.feature(WORLD, WORLD.objects.land); // only drawn without WebGL
const radius = (mag) => 0.8 + 0.42 * Math.max(0, mag - 2) ** 2;
let size = { w: 0, h: 0, r: 0, dpr: 1 }, zoom = 1, frame = 0;

const draw = () => { frame ||= requestAnimationFrame(paint); };
const earth = createEarth($("earth"), draw);

function layoutGlobe() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const c of [canvas, $("earth")]) { c.width = w * dpr; c.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // On wide screens leave room for the side columns and the timeline.
  const wide = matchMedia("(min-width: 901px)").matches;
  const floor = wide ? 130 : 0;
  const r = wide ? Math.max(180, Math.min(w / 2 - 336, (h - floor) / 2 - 24)) : Math.min(w, h) / 2 - 16;
  size = { w, h, r, dpr };
  projection.translate([w / 2, (h - floor) / 2]);
  setZoom(zoom);
}
function setZoom(z) {
  zoom = Math.max(1, Math.min(5, z));
  projection.scale(size.r * zoom);
  draw();
}

// Screen position, or null when the quake is on the far side of the globe.
function locate(q) {
  const [l, p] = projection.rotate();
  return d3.geoDistance([q.lon, q.lat], [-l, -p]) < Math.PI / 2 - 0.02
    ? projection([q.lon, q.lat]) : null;
}

function paint() {
  frame = 0;
  ctx.clearRect(0, 0, size.w, size.h);
  if (!earth?.draw(projection, state.extent?.[1] ?? Date.now(), size.dpr)) {
    const fill = (shape, color) => { ctx.beginPath(); geo(shape); ctx.fillStyle = color; ctx.fill(); };
    fill({ type: "Sphere" }, colors.ocean);
    if (!earth || earth.failed) fill(land, colors.land); // a plain map instead of imagery
  }

  const now = state.range?.[1];
  for (const q of shown) { // sorted strongest first, so small quakes stay on top
    const p = locate(q);
    if (!p) continue;
    const r = radius(q.mag);
    if (state.playing) { // ripple for quakes that have just happened
      const age = (now - q.time) / (1.5 * DAY);
      if (age < 1) {
        ctx.globalAlpha = 1 - age;
        ctx.beginPath(); ctx.arc(p[0], p[1], r + age * (10 + r * 1.6), 0, 7);
        ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
    ctx.fillStyle = colors[q.cls]; ctx.fill();
    ctx.strokeStyle = colors.page; ctx.lineWidth = r > 4 ? 1.25 : 0.5; ctx.stroke();
  }
  for (const q of new Set([state.selected, state.hovered])) {
    const p = q && shown.includes(q) && locate(q);
    if (!p) continue;
    ctx.beginPath(); ctx.arc(p[0], p[1], radius(q.mag) + 3, 0, 7);
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.stroke();
  }
}

function nearest(x, y) {
  let best = null, score = 14;
  for (const q of shown) {
    const p = locate(q);
    if (!p) continue;
    const d = Math.hypot(p[0] - x, p[1] - y);
    // Inside a circle counts as close, but a small quake's centre still wins.
    const s = d <= radius(q.mag) ? Math.min(d, 12) : d;
    if (s < score) { score = s; best = q; }
  }
  return best;
}

function flyTo(q) {
  const target = [-q.lon, Math.max(-60, Math.min(60, -q.lat)), 0];
  const spin = d3.select(canvas);
  if (calm.matches) { spin.interrupt(); projection.rotate(target); return draw(); }
  const from = projection.rotate();
  const turn = ((target[0] - from[0] + 540) % 360 + 360) % 360 - 180; // shortest way round
  const path = d3.interpolate(from, [from[0] + turn, target[1], 0]);
  spin.transition().duration(900).ease(d3.easeCubicInOut)
    .tween("rotate", () => (t) => { projection.rotate(path(t)); draw(); });
}

function rotateBy(dx, dy) {
  const [l, p] = projection.rotate();
  const k = 57.3 / projection.scale();
  projection.rotate([l + dx * k, Math.max(-90, Math.min(90, p - dy * k))]);
  draw();
}

function quakeTip(q, x, y) {
  showTip(x, y, `M${q.mag.toFixed(1)}`, [q.place, fmtTime(q.time), `${Math.round(q.depth)} km deep`]);
}

function setupGlobe() {
  d3.select(canvas)
    .call(d3.drag()
      .on("start", () => { d3.select(canvas).interrupt(); canvas.classList.add("dragging"); state.hovered = null; hideTip(); })
      .on("drag", (e) => rotateBy(e.dx, e.dy))
      .on("end", () => canvas.classList.remove("dragging")))
    .on("pointermove", (e) => {
      if (e.buttons) return;
      const q = nearest(...d3.pointer(e));
      if (q !== state.hovered) { state.hovered = q; draw(); }
      q ? quakeTip(q, e.clientX, e.clientY) : hideTip();
    })
    .on("pointerleave", () => { state.hovered = null; hideTip(); draw(); })
    .on("click", (e) => {
      const q = nearest(...d3.pointer(e));
      pick(q);
      if (q) quakeTip(q, e.clientX, e.clientY);
    })
    .on("keydown", (e) => {
      const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (step) rotateBy(...step);
      else if (e.key === "+" || e.key === "=") setZoom(zoom * 1.4);
      else if (e.key === "-") setZoom(zoom / 1.4);
      else return;
      e.preventDefault();
    });
  $("zoom-in").onclick = () => setZoom(zoom * 1.4);
  $("zoom-out").onclick = () => setZoom(zoom / 1.4);

  let x = 0;
  const key = d3.select("#size-key").attr("width", 150).attr("height", 56);
  for (const m of [5, 6, 7]) {
    const r = radius(m);
    key.append("circle").attr("cx", x + r + 1).attr("cy", 36 - r).attr("r", r)
      .attr("fill", "none").attr("stroke", "var(--ink-2)");
    key.append("text").attr("x", x + r + 1).attr("y", 52).attr("text-anchor", "middle").text(`M${m}`);
    x += 2 * r + 16;
  }
}

/* ---------- timeline ---------- */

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
let tx, days = [];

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
  const byDay = d3.group(pool, (q) => +d3.timeDay(q.time));
  days = d3.timeDay.range(d3.timeDay(state.extent[0]), state.extent[1]).map((d) => {
    const v = byDay.get(+d) ?? [];
    return { day: d, n: v.length, max: d3.max(v, (q) => q.mag) };
  });
  const y = d3.scaleLinear([0, d3.max(days, (d) => d.n) || 1], [base, top]);
  const bars = days.map((d) => {
    const x0 = Math.max(left, tx(d.day)), x1 = Math.min(W, tx(d3.timeDay.offset(d.day, 1)));
    const w = Math.min(10, x1 - x0 - 2);
    return d.n && w > 0 ? column((x0 + x1 - w) / 2, y(d.n), w, base - y(d.n)) : "";
  }).join("");
  tlAll.attr("d", bars);
  tlIn.attr("d", bars);

  // Labels sit under the middle of their day.
  const every = Math.ceil(days.length / Math.max(2, W / 110));
  const labelled = days.filter((d, i) => i % every === 0)
    .map((d) => ({ d: d.day, x: tx(+d.day + DAY / 2) })).filter((t) => t.x > left + 18 && t.x < W - 18);
  tlAxis.selectAll("text").data(labelled).join("text").attr("x", (t) => t.x).attr("y", H - 6)
    .attr("text-anchor", "middle").text((t) => d3.timeFormat("%b %-d")(t.d));

  brush.extent([[left, 0], [W, base]]);
  tlBrush.call(brush);
  tlBrush.on("pointermove.tip", (e) => {
    if (e.buttons) return;
    const t = +d3.timeDay(tx.invert(d3.pointer(e)[0]));
    const d = days.find((v) => +v.day === t);
    if (d) showTip(e.clientX, e.clientY, plural(d.n), [fmtDay(d.day), ...(d.n ? [`Strongest M${d.max.toFixed(1)}`] : [])]);
  }).on("pointerleave.tip", hideTip);

  d3.select("#days").selectAll("tr").data(days).join("tr").selectAll("td")
    .data((d) => [fmtDay(d.day), fmtN(d.n), d.n ? `M${d.max.toFixed(1)}` : "–"]).join("td").text((v) => v);
}

function drawRange(moveBrush) {
  const [a, b] = state.range.map(tx);
  tlClip.attr("x", a).attr("width", Math.max(0, b - a)).attr("height", TL.h);
  const full = state.range[0] <= state.extent[0] && state.range[1] >= state.extent[1];
  if (moveBrush) tlBrush.call(brush.move, full ? null : [a, b]);
  $("window").textContent = full ? "Quakes per day. Drag to choose a window"
    : `${fmtTime(state.range[0])} to ${fmtTime(state.range[1])}`;
}

/* ---------- list and summary ---------- */

function drawList() {
  const top = shown.slice(0, state.listAll ? LIST_LONG : LIST_SHORT);
  $("more").hidden = shown.length <= LIST_SHORT;
  $("more").textContent = state.listAll ? "Show fewer" : `Show top ${Math.min(LIST_LONG, shown.length)}`;
  if (!top.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No quakes match these filters.";
    return $("list").replaceChildren(li);
  }
  d3.select("#list").selectAll("li.empty").remove();
  d3.select("#list").selectAll("li").data(top, (q) => q.id).join((enter) => {
    const li = enter.append("li");
    const btn = li.append("button").on("click", (e, q) => {
      pick(q);
      flyTo(q);
    });
    btn.append("i").style("background", (q) => `var(--${q.cls})`);
    btn.append("b").text((q) => q.mag.toFixed(1));
    const text = btn.append("span").attr("title", (q) => q.place).text((q) => q.place);
    text.append("small").text((q) => `${fmtTime(q.time)}, ${Math.round(q.depth)} km deep`);
    li.filter((q) => q.url).append("a").attr("href", (q) => q.url).attr("target", "_blank").attr("rel", "noopener")
      .attr("aria-label", (q) => `USGS page for ${q.place}`).text("USGS");
    return li;
  }).order();
  markSelected();
}
const markSelected = () =>
  d3.select("#list").selectAll("li:not(.empty) button").attr("aria-current", (q) => q === state.selected);

function pick(q) {
  state.selected = q;
  state.picked = Boolean(q);
  markSelected();
  draw();
  saveLink();
}

function drawSummary() {
  $("count").textContent = fmtN(shown.length);
  $("csv").disabled = !shown.length;
  $("summary").textContent = shown.length
    ? `${shown.length === 1 ? "earthquake" : "earthquakes"} of M${state.minMag} or more. The strongest was M${shown[0].mag.toFixed(1)}.`
    : "earthquakes match these filters.";
}

/* ---------- shareable links ---------- */

// The address holds whatever differs from the default view, for example
// #days=7&mag=2.5&depth=shallow,mid&quake=us7000abcd
const isoMinute = (t) => new Date(t).toISOString().slice(0, 16) + "Z";
let saveTimer;

function saveLink() {
  clearTimeout(saveTimer);
  if (state.playing) return;
  saveTimer = setTimeout(() => {
    const parts = [];
    const [a, b] = state.range, [start, end] = state.extent;
    if (a !== start || b !== end) {
      const days = [1, 7].find((d) => b === end && a === end - d * DAY);
      parts.push(days ? `days=${days}` : `from=${isoMinute(a)}&to=${isoMinute(b)}`);
    }
    if (state.minMag !== 4.5) parts.push(`mag=${state.minMag}`);
    if (state.depths.size < DEPTHS.length)
      parts.push(`depth=${DEPTHS.filter((d) => state.depths.has(d.id)).map((d) => d.id).join(",")}`);
    if (state.picked && state.selected) parts.push(`quake=${encodeURIComponent(state.selected.id)}`);
    const hash = parts.length ? `#${parts.join("&")}` : "";
    if (hash !== location.hash) history.replaceState(null, "", hash || location.pathname + location.search);
  }, 250);
}

// Anything missing or invalid in the link falls back to the default.
function openLink() {
  const link = new URLSearchParams(location.hash.slice(1));
  const [start, end] = state.extent;
  state.range = [start, end];
  const from = Math.max(start, Date.parse(link.get("from"))), to = Math.min(end, Date.parse(link.get("to")));
  if (["1", "7"].includes(link.get("days"))) state.range = [end - link.get("days") * DAY, end];
  else if (from < to) state.range = [from, to];
  state.minMag = [2.5, 4.5, 6].includes(+link.get("mag")) ? +link.get("mag") : 4.5;
  const depths = link.get("depth")?.split(",");
  state.depths = new Set(DEPTHS.map((d) => d.id).filter((id) => !depths || depths.includes(id)));
  drawTimeline();
  update();
  const linked = shown.find((q) => q.id === link.get("quake"));
  state.selected = linked ?? shown[0] ?? null;
  state.picked = Boolean(linked);
  markSelected();
  if (state.selected) flyTo(state.selected);
}

/* ---------- filters and replay ---------- */

const passes = (q) => q.mag >= state.minMag && state.depths.has(q.cls);

function update(moveBrush = true) {
  const [a, b] = state.range;
  shown = state.quakes.filter((q) => passes(q) && q.time >= a && q.time <= b)
    .sort((p, q) => q.mag - p.mag || q.time - p.time);
  drawSummary();
  drawList();
  drawRange(moveBrush);
  d3.selectAll("#range button").attr("aria-pressed", function () {
    return b === state.extent[1] && a === b - this.dataset.days * DAY;
  });
  d3.selectAll("#mag button").attr("aria-pressed", function () { return +this.dataset.mag === state.minMag; });
  d3.selectAll("#depth button").attr("aria-pressed", (d) => state.depths.has(d.id));
  draw();
  saveLink();
}

function stopPlay() {
  state.playing?.stop();
  state.playing = null;
  $("play").textContent = "Play";
}

function play() {
  if (state.playing) { stopPlay(); state.range = state.replay; return update(); }
  const [a, b] = state.range;
  state.replay = [a, b]; // put back if the replay is stopped early
  const ms = Math.max(4000, PLAY_MS * (b - a) / (30 * DAY));
  let last = -Infinity;
  $("play").textContent = "Stop";
  state.playing = d3.timer((t) => {
    const done = t >= ms;
    if (done) stopPlay();
    state.range = [a, done ? b : a + (b - a) * t / ms];
    if (done || t - last > 80) { last = t; update(); } else draw();
  });
}

function setupFilters() {
  d3.selectAll("#range button").on("click", function () {
    stopPlay();
    state.range = [state.extent[1] - this.dataset.days * DAY, state.extent[1]];
    update();
  });
  d3.selectAll("#mag button").on("click", function () {
    state.minMag = +this.dataset.mag;
    drawTimeline();
    update();
  });
  const chip = d3.select("#depth").selectAll("button").data(DEPTHS).join("button").on("click", (e, d) => {
    state.depths.has(d.id) ? state.depths.delete(d.id) : state.depths.add(d.id);
    drawTimeline();
    update();
  });
  chip.append("i").style("background", (d) => `var(--${d.id})`);
  chip.append("span").text((d) => d.label);
  $("play").onclick = play;
  $("csv").onclick = downloadCsv;
  $("more").onclick = () => { state.listAll = !state.listAll; drawList(); };
}

function setupShortcuts() {
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Space already does something on a focused button, link or summary.
    if (e.key === " " && !e.target.closest("button, a, summary")) { e.preventDefault(); if (!e.repeat) play(); }
    else if (e.key === "Escape") { hideTip(); pick(null); }
  });
}

function downloadCsv() {
  const csv = d3.csvFormat(shown.map((q) => ({
    time_utc: new Date(q.time).toISOString(), magnitude: q.mag, depth_km: q.depth,
    latitude: q.lat, longitude: q.lon, place: q.place, usgs_url: q.url ?? "",
  })), ["time_utc", "magnitude", "depth_km", "latitude", "longitude", "place", "usgs_url"]);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv" })); // the mark makes Excel read accents correctly
  link.download = "quakes.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function readColors() {
  const css = getComputedStyle(document.documentElement);
  for (const k of ["page", "ocean", "land", "ink", "shallow", "mid", "deep"])
    colors[k] = css.getPropertyValue(`--${k}`).trim();
}

/* ---------- start ---------- */

(async function start() {
  readColors();
  setupGlobe();
  layoutGlobe();
  await load();
  setupFilters();
  setupShortcuts();
  openLink();
  addEventListener("hashchange", () => { stopPlay(); openLink(); });

  setInterval(refresh, 30e3); // only fetches once the data is old enough
  document.addEventListener("visibilitychange", refresh);

  let width = innerWidth;
  new ResizeObserver(() => layoutGlobe()).observe(canvas);
  addEventListener("resize", () => {
    if (innerWidth === width) return;
    width = innerWidth;
    drawTimeline();
    update();
  });
})();
