// Filters, replay, shortcuts and the CSV download.

// Matches the controls to the loaded period.
function showPeriod() {
  const { id, floor, start, end } = state.period;
  $("period").value = id;
  drawSizeKey();
  $("range").hidden = !isLive();
  $("dates").hidden = id !== "custom";
  $("place-form").hidden = id !== "place";
  if (id === "place") $("place").value = state.period.name;
  $("place-note").textContent = id === "place" ? `${Core.pastRate(state.quakes, state.extent[1])} This is a record of the past, not a forecast.` : "";
  if (id === "custom") { $("start").value = start; $("end").value = end; }
  d3.select("#mag").selectAll("button").data(Core.magnitudeChoices(floor)).join("button")
    .text((m) => `M${m}+`).attr("title", (m) => `Only quakes of magnitude ${m} or more`)
    .on("click", (e, m) => { state.minMag = m; drawTimeline(); update(); });
}

async function choosePeriod(link) {
  if (await loadPeriod(Core.readPeriod(link, Date.now()))) showView(new URLSearchParams());
  else if (state.period && !document.body.classList.contains("loading")) showPeriod();
}

const passes = (q) => q.mag >= state.minMag && state.depths.has(q.cls)
  && (!state.near || Core.distanceKm(q, state.near) <= NEARBY_KM)
  && (!state.query || q.search.includes(Core.fold(state.query)));

function filtered() {
  const [a, b] = state.playing ? state.replay : state.range;
  return a !== state.extent[0] || b !== state.extent[1] || state.minMag !== defaultMag()
    || state.depths.size < DEPTHS.length || Boolean(state.near || state.query);
}

function resetFilters() {
  stopPlay();
  state.range = [...state.extent];
  state.minMag = defaultMag();
  state.depths = new Set(DEPTHS.map((d) => d.id));
  state.near = null;
  setQuery("");
}

function setSort(sort) {
  if (sort === "nearest" && !state.home) return findHome();
  state.sort = sort;
  drawList();
}

// Asks the browser where the reader is. The position never leaves the page.
function findHome() {
  const failed = (reason) => { $("notice").textContent = `Can't sort by nearest: ${reason}`; };
  if (!navigator.geolocation) return failed("this browser can't share your location.");
  $("notice").textContent = "Finding your location…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    $("notice").textContent = "";
    state.home = { lon: coords.longitude, lat: coords.latitude };
    setSort("nearest");
    drawDetail();
    flyTo(state.home);
  }, (err) => failed(err.code === 1 ? "location access is blocked for this page." : "your location couldn't be found."),
  { timeout: 15000, maximumAge: 600000 });
}

function changeSetting(name, value) {
  settings[name] = value;
  saveSettings();
  drawTimeline();
  update();
  drawDetail();
}

function setNear(q) {
  state.near = q;
  drawTimeline();
  update();
  drawDetail();
}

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
  drawPosition();
  drawRange(moveBrush);
  drawAnalysis();
  d3.selectAll("#range button").attr("aria-pressed", function () {
    return b === state.extent[1] && a === b - this.dataset.days * DAY;
  });
  d3.selectAll("#mag button").attr("aria-pressed", (m) => m === state.minMag);
  d3.selectAll("#depth button").attr("aria-pressed", (d) => state.depths.has(d.id))
    .attr("title", (d) => (state.depths.has(d.id) ? "Click to hide these" : "Click to show these"));
  d3.selectAll("#zone button").attr("aria-pressed", function () { return (this.dataset.utc === "true") === settings.utc; });
  d3.selectAll("#units button").attr("aria-pressed", function () { return this.dataset.units === settings.units; });
  $("reset").hidden = !filtered();
  $("near").hidden = !state.near;
  if (state.near) $("near-place").textContent = `Within ${dist(NEARBY_KM)} of the M${state.near.mag.toFixed(1)}, ${state.near.place}`;
  d3.selectAll("#depth button span").text((d) => d.label());
  $("plates").setAttribute("aria-pressed", state.showPlates);
  $("plates").title = state.showPlates ? "Click to hide these" : "Click to show these";
  draw();
  saveLink();
}

function stopPlay() {
  state.playing?.stop();
  state.playing = null;
  $("play").textContent = "Play";
}

function play() {
  if (!state.period) return;
  if (state.playing) { stopPlay(); state.range = state.replay; return update(); }
  stopWaves();
  const [a, b] = state.range;
  state.replay = [a, b]; // put back if the replay is stopped early
  const ms = Math.max(4000, PLAY_MS * (b - a) / (state.extent[1] - state.extent[0]));
  let last = -Infinity, before = 0, at = 0; // `at` runs from 0 to 1
  $("play").textContent = "Stop";
  state.playing = d3.timer((t) => {
    at += (t - before) / ms * settings.speed; // so the speed can change on the way
    before = t;
    const done = at >= 1;
    if (done) stopPlay();
    state.range = [a, done ? b : a + (b - a) * at];
    if (done || t - last > 80) { last = t; update(); } else draw();
  });
}

function drawSpeed() {
  $("speed").textContent = `${settings.speed === 0.5 ? "½" : settings.speed}×`;
  $("speed").setAttribute("aria-label", `Replay speed: ${settings.speed} times`);
}

function setupFilters() {
  drawSpeed();
  $("speed").onclick = () => {
    settings.speed = Core.SPEEDS[(Core.SPEEDS.indexOf(settings.speed) + 1) % Core.SPEEDS.length];
    saveSettings();
    drawSpeed();
  };
  d3.selectAll("#range button").on("click", function () {
    stopPlay();
    state.range = [state.extent[1] - this.dataset.days * DAY, state.extent[1]];
    update();
  });
  const today = new Date().toISOString().slice(0, 10);
  $("start").max = $("end").max = today;
  d3.select("#period").selectAll("option").data([Core.PERIODS[0], { id: "place", label: "Near a city, since 1900…" }, ...Core.PERIODS.slice(1), { id: "custom", label: "Choose dates…" }]).join("option")
    .attr("value", (p) => p.id).text((p) => p.label);
  $("period").onchange = (e) => {
    $("dates").hidden = e.target.value !== "custom";
    $("place-form").hidden = e.target.value !== "place";
    if (e.target.value === "custom") $("start").focus();
    else if (e.target.value === "place") { $("place").value = ""; $("place").focus(); }
    else choosePeriod(new URLSearchParams({ period: e.target.value }));
  };
  $("cities").replaceChildren(...CITIES.map((city) => new Option(city.name)));
  $("place-form").onsubmit = (e) => {
    e.preventDefault();
    const found = Core.findPlace($("place").value, CITIES);
    if (!found) {
      $("notice").textContent = "That place isn't in the list. Try the nearest large city, or a latitude and longitude such as 35.7, 139.7.";
      return;
    }
    choosePeriod(new URLSearchParams({ place: `${found.lat},${found.lon}`, name: found.name }));
  };
  $("dates").onsubmit = (e) => {
    e.preventDefault();
    const start = $("start").value, end = $("end").value;
    if (start > end) { $("notice").textContent = "The first date must come before the last."; return; }
    choosePeriod(new URLSearchParams({ start, end }));
  };
  const chip = d3.select("#depth").selectAll("button").data(DEPTHS).join("button").on("click", (e, d) => {
    state.depths.has(d.id) ? state.depths.delete(d.id) : state.depths.add(d.id);
    drawTimeline();
    update();
  });
  chip.append("i").style("background", (d) => `var(--${d.id})`);
  chip.append("span");
  $("near-clear").onclick = () => setNear(null);
  d3.selectAll("#alerts button").on("click", function () { setAlerts(this.dataset.alerts === "true"); });
  showAlertNote("");
  d3.selectAll("#zone button").on("click", function () { changeSetting("utc", this.dataset.utc === "true"); });
  d3.selectAll("#units button").on("click", function () { changeSetting("units", this.dataset.units); });
  $("plates").onclick = () => { state.showPlates = !state.showPlates; update(); };
  $("reset").onclick = resetFilters;
  $("play").onclick = play;
  $("search").oninput = (e) => setQuery(e.target.value);
  d3.selectAll("#sort button").on("click", function () { setSort(this.dataset.sort); });
  $("csv").onclick = downloadCsv;
  $("geojson").onclick = downloadGeoJson;
  $("share").onclick = function () { shareView(this, `Quake Explorer: ${$("count").textContent} ${$("summary").textContent}`); };
  $("image").onclick = saveImage;
  for (const id of ["help", "safety", "embed"]) {
    $(`${id}-open`).onclick = id === "embed" ? openEmbed : () => $(id).showModal();
    $(id).onclick = (e) => { if (e.target === $(id)) $(id).close(); }; // a click outside the panel
  }
  $("embed-copy").onclick = copyEmbed;
  $("charts-link").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    $("analysis").scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
  };
  $("more").onclick = () => { state.listAll = !state.listAll; drawList(); };
}

function setupShortcuts() {
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
    const typing = e.target.closest("input, select, textarea");
    if (!typing && e.key === "?") { e.preventDefault(); $("help").showModal(); return; }
    // The search box is hidden while a quake is open, so go back to the list first.
    if (!typing && e.key === "/") { e.preventDefault(); if (state.picked) pick(null); $("search").focus(); return; }
    if (!typing && (e.key === "s" || e.key === "S")) { setSpin(!spinner); return; }
    if (!typing && (e.key === "f" || e.key === "F")) { toggleFull(); return; }
    if (!typing && (e.key === "n" || e.key === "N")) { step(1); return; }
    if (!typing && (e.key === "p" || e.key === "P")) { step(-1); return; }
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
  saveFile(new Blob(["\ufeff", csv], { type: "text/csv" }), "quakes.csv"); // the mark makes Excel read accents correctly
}

// The same quakes as GeoJSON, for mapping tools such as QGIS or geojson.io.
function downloadGeoJson() {
  const features = shown.map((q) => ({
    type: "Feature", id: q.id,
    geometry: { type: "Point", coordinates: [q.lon, q.lat, -q.depth] },
    properties: { mag: q.mag, place: q.place, time: new Date(q.time).toISOString(), depth_km: q.depth, url: q.url ?? null },
  }));
  saveFile(new Blob([JSON.stringify({ type: "FeatureCollection", features })], { type: "application/geo+json" }), "quakes.geojson");
}

function readColors() {
  const css = getComputedStyle(document.documentElement);
  for (const k of ["page", "ocean", "land", "plate", "ink", "shallow", "mid", "deep"])
    colors[k] = css.getPropertyValue(`--${k}`).trim();
}
