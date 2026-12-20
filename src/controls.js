// Filters, replay, shortcuts and the CSV download.

const passes = (q) => q.mag >= state.minMag && state.depths.has(q.cls)
  && (!state.query || q.search.includes(Core.fold(state.query)));

function setQuery(text) {
  state.query = text.trim();
  if ($("search").value.trim() !== state.query) $("search").value = state.query;
  drawTimeline();
  update();
}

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
  $("search").oninput = (e) => setQuery(e.target.value);
  d3.selectAll("#sort button").on("click", function () { state.sort = this.dataset.sort; drawList(); });
  $("csv").onclick = downloadCsv;
  $("more").onclick = () => { state.listAll = !state.listAll; drawList(); };
}

function setupShortcuts() {
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // Space already does something on a focused button, link or summary.
    if (e.key === " " && !e.target.closest("button, a, summary, input, select")) { e.preventDefault(); if (!e.repeat) play(); }
    else if (e.key === "Escape" && e.target.id !== "search") { hideTip(); pick(null); }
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
