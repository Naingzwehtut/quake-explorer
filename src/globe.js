// Quake dots, rotation and zoom, drawn over the Earth.

const canvas = $("globe");
const ctx = canvas.getContext("2d");
const projection = d3.geoOrthographic().clipAngle(90).precision(0.4);
const geo = d3.geoPath(projection, ctx);
const land = topojson.feature(WORLD, WORLD.objects.land); // drawn until the imagery arrives, or without WebGL
const plateLines = { type: "MultiLineString", coordinates: PLATES.lines.map((line) => line.points) };

// Periods that hold only large quakes use smaller dots, or they would all overlap.
const dotScale = () => ({ 5: 0.7, 6: 0.7, 7: 0.5 })[state.period?.floor] ?? 1;
const radius = (mag) => (0.8 + 0.42 * Math.max(0, mag - 2) ** 2) * dotScale();
let size = { w: 0, h: 0, r: 0, dpr: 1 }, zoom = 1, frame = 0;

const MAX_ZOOM = 8;
const draw = () => { frame ||= requestAnimationFrame(paint); };
const earth = createEarth($("earth"), draw);

function layoutGlobe() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  for (const c of [canvas, $("earth")]) { c.width = w * dpr; c.height = h * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // On wide screens leave room for the side columns and the timeline.
  const wide = matchMedia("(min-width: 901px)").matches;
  const floor = embedded ? 120 : wide ? 130 : 0;
  const r = embedded ? Math.max(60, Math.min(w, h - floor - 28) / 2 - 12) : wide ? Math.max(180, Math.min(w / 2 - 336, (h - floor) / 2 - 24)) : Math.min(w, h) / 2 - 16;
  size = { w, h, r, dpr };
  projection.translate([w / 2, (h - floor) / 2 + (embedded ? 18 : 0)]);
  setZoom(zoom);
}
function setZoom(z) {
  zoom = Math.max(1, Math.min(MAX_ZOOM, z));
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
    fill(land, colors.land);
  }

  if (state.showPlates) {
    ctx.beginPath(); geo(plateLines);
    ctx.strokeStyle = colors.plate; ctx.lineWidth = 1.25; ctx.lineJoin = "round"; ctx.stroke();
  }

  const now = state.range?.[1];
  for (const q of shown) { // sorted strongest first, so small quakes stay on top
    const p = locate(q);
    if (!p) continue;
    const r = radius(q.mag);
    if (state.playing) { // ripple for quakes that have just happened
      const age = (now - q.time) / ((state.extent[1] - state.extent[0]) / 20);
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
  drawWaves();
  if (state.period?.id === "place") { // the edge of the search
    ctx.beginPath();
    geo(d3.geoCircle().center([state.period.lon, state.period.lat]).radius(Core.PLACE_KM / Core.KM_PER_DEGREE)());
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const spot of [state.home, state.period?.id === "place" && state.period]) {
    const home = spot && locate(spot);
    if (!home) continue; // a small cross, so it can't be mistaken for a quake
    ctx.beginPath();
    ctx.moveTo(home[0] - 7, home[1]); ctx.lineTo(home[0] + 7, home[1]);
    ctx.moveTo(home[0], home[1] - 7); ctx.lineTo(home[0], home[1] + 7);
    ctx.lineCap = "round";
    ctx.strokeStyle = colors.page; ctx.lineWidth = 5; ctx.stroke();
    ctx.strokeStyle = colors.ink; ctx.lineWidth = 2; ctx.stroke();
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

// Turns the globe slowly until the reader takes over.
let spinner = null;
function setSpin(on) {
  spinner?.stop();
  spinner = null;
  if (on) {
    let last = 0;
    spinner = d3.timer((t) => {
      const [l, p] = projection.rotate();
      projection.rotate([l + ((t - last) / 1000) * (6 / zoom), p]);
      last = t;
      draw();
    });
  }
  $("spin").setAttribute("aria-pressed", on);
}

function toggleFull() {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) document.exitFullscreen();
  else document.querySelector("main").requestFullscreen().catch(() => {});
}

function flyTo(q) {
  setSpin(false);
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
  showTip(x, y, `M${q.mag.toFixed(1)}`, [q.place, fmtTime(q.time), `${dist(q.depth)} deep`]);
}

// The wheel zooms over the globe and scrolls the page everywhere else. Each
// scroll gesture does one or the other from start to end, so the page doesn't
// jump when the zoom reaches its limit. Fully zoomed out, scrolling down moves
// the page as usual, so the globe never traps the reader.
function setupWheel() {
  let last = -Infinity, zooming = false;
  addEventListener("wheel", (e) => {
    const pinch = e.ctrlKey; // how browsers report a pinch on a trackpad
    if (e.timeStamp - last > 200) {
      const [x, y] = d3.pointer(e, canvas), [cx, cy] = projection.translate();
      const onGlobe = e.target === canvas && Math.hypot(x - cx, y - cy) <= projection.scale();
      // Inside another page, plain scrolling always moves that page.
      zooming = onGlobe && (pinch || (!embedded && (e.deltaY > 0 ? zoom > 1 : e.deltaY < 0 && zoom < MAX_ZOOM && scrollY < 1)));
    }
    last = e.timeStamp;
    if (!zooming) return;
    hideHint();
    e.preventDefault();
    const pixels = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    d3.select(canvas).interrupt();
    state.hovered = null;
    hideTip();
    setZoom(zoom * Math.exp(-Math.max(-150, Math.min(150, pixels)) * (pinch ? 0.01 : 0.002)));
  }, { passive: false });
}

// A one-line tip for first-time visitors, gone for good once they use the globe.
const HINT_KEY = "quake-explorer-hint-seen";
function showHint() {
  try { if (localStorage.getItem(HINT_KEY)) return; } catch { /* storage is blocked, so show it */ }
  $("hint").textContent = matchMedia("(pointer: coarse)").matches
    ? "Drag sideways to turn, pinch to zoom, tap a dot"
    : "Drag to turn, scroll to zoom, click a dot for details";
  $("hint").hidden = false;
}
function hideHint() {
  if ($("hint").hidden || $("hint").classList.contains("seen")) return;
  $("hint").classList.add("seen"); // keeps its space, so the globe doesn't jump
  try { localStorage.setItem(HINT_KEY, "1"); } catch { /* see above */ }
}

// Two fingers zoom on a touchscreen. One finger still turns the globe or scrolls.
let pinching = false;
function setupPinch() {
  let from = 0, zoomFrom = 1;
  const spread = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  canvas.addEventListener("touchstart", (e) => {
    pinching = e.targetTouches.length === 2;
    if (!pinching) return;
    e.preventDefault();
    hideHint();
    setSpin(false);
    from = spread(e.targetTouches);
    zoomFrom = zoom;
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    if (!pinching || e.targetTouches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    setZoom(zoomFrom * spread(e.targetTouches) / Math.max(1, from));
  }, { passive: false });
  // Stays on until every finger is up, or the globe would jump to the last one.
  const end = (e) => { if (!e.touches.length) pinching = false; };
  canvas.addEventListener("touchend", end);
  canvas.addEventListener("touchcancel", end);
}

function setupGlobe() {
  showHint();
  setupPinch(); // before d3.drag, which stops touch events from reaching later listeners
  d3.select(canvas)
    .call(d3.drag()
      .on("start", () => { d3.select(canvas).interrupt(); setSpin(false); canvas.classList.add("dragging"); state.hovered = null; hideTip(); })
      .on("drag", (e) => { if (pinching) return; hideHint(); rotateBy(e.dx, e.dy); })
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
      if (q) hideHint();
      if (q) quakeTip(q, e.clientX, e.clientY);
    })
    .on("keydown", (e) => {
      const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
      if (step) { setSpin(false); rotateBy(...step); }
      else if (e.key === "+" || e.key === "=") setZoom(zoom * 1.4);
      else if (e.key === "-") setZoom(zoom / 1.4);
      else return;
      e.preventDefault();
    });
  setupWheel();
  $("spin").onclick = () => setSpin(!spinner);
  // Not every browser can show part of a page full screen, iPhones among them.
  $("full").hidden = !document.fullscreenEnabled;
  $("full").onclick = toggleFull;
  document.addEventListener("fullscreenchange", () => {
    const label = document.fullscreenElement ? "Leave full screen" : "Full screen";
    $("full").setAttribute("aria-label", label);
    $("full").title = label;
  });
  $("zoom-in").onclick = () => setZoom(zoom * 1.4);
  $("zoom-out").onclick = () => setZoom(zoom / 1.4);
}

// The legend for dot sizes, which depend on the loaded period.
function drawSizeKey() {
  const svg = d3.select("#size-key").attr("width", 150).attr("height", 56).html("");
  let x = 0;
  for (const m of state.period.floor >= 6 ? [7, 8, 9] : [5, 6, 7]) {
    const r = radius(m), gap = Math.max(r, 10); // leaves room for the label
    svg.append("circle").attr("cx", x + gap).attr("cy", 36 - r).attr("r", r).attr("fill", "none").attr("stroke", "var(--ink-2)");
    svg.append("text").attr("x", x + gap).attr("y", 52).attr("text-anchor", "middle").text(`M${m}`);
    x += 2 * gap + 12;
  }
}
