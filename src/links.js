// Keeps the current view in the address.

let saveTimer;

function saveLink() {
  clearTimeout(saveTimer);
  if (!state.playing) saveTimer = setTimeout(writeLink, 250);
}

function writeLink() {
  if (!state.period) return;
  const hash = Core.viewHash({
    period: state.period, extent: state.extent, range: state.range, live: isLive(),
    minMag: state.minMag, defaultMag: defaultMag(),
    depths: DEPTHS.map((d) => d.id).filter((id) => state.depths.has(id)), allDepths: DEPTHS.length,
    showPlates: state.showPlates, near: state.near?.id, query: state.query,
    quake: state.picked ? state.selected?.id : null,
  });
  if (embedded) $("credit-link").href = location.pathname + hash; // this view, on the full page
  if (hash !== location.hash) history.replaceState(null, "", hash || location.pathname + location.search);
}

// Phones and some computers offer the system share sheet. Elsewhere the
// link is copied instead.
const canShare = typeof navigator.share === "function";

async function shareView(button, title) {
  writeLink();
  if (canShare) {
    try { await navigator.share({ title, url: location.href }); } catch { /* closed without sharing */ }
    return;
  }
  const label = button.textContent;
  let done = true;
  try { await navigator.clipboard.writeText(location.href); } catch { done = false; }
  button.textContent = done ? "Link copied" : "Copy it from the address bar";
  setTimeout(() => { button.textContent = label; }, 2500);
}

function openEmbed() {
  writeLink();
  const url = `${location.origin}${location.pathname}?embed${location.hash}`;
  $("embed-code").value = Core.embedCode(url, "Quake Explorer: earthquakes on an interactive globe");
  $("embed-copy").textContent = "Copy the code";
  $("embed").showModal();
}

async function copyEmbed() {
  $("embed-code").select();
  try {
    await navigator.clipboard.writeText($("embed-code").value);
    $("embed-copy").textContent = "Copied";
  } catch {
    $("embed-copy").textContent = "Press Ctrl+C to copy";
  }
}

// Anything missing or invalid in the link falls back to the default.
async function openLink() {
  const link = new URLSearchParams(location.hash.slice(1));
  const period = Core.readPeriod(link, Date.now());
  const loaded = state.period && samePeriod(period, state.period);
  if (loaded || await loadPeriod(period)) return showView(link);
  // A link to the past that won't load still gets a working page.
  if (!state.period && !document.body.classList.contains("loading")) {
    const notice = $("notice").textContent;
    if (period.id !== "live" && await loadPeriod(Core.readPeriod(new URLSearchParams(), Date.now()))) {
      showView(new URLSearchParams());
      $("notice").textContent = notice;
    }
  }
}
const samePeriod = (a, b) => a.id === b.id && a.start === b.start && a.end === b.end && a.lat === b.lat && a.lon === b.lon;

const defaultMag = () => (isLive() ? 4.5 : state.period.floor);

function showView(link) {
  const [start, end] = state.extent;
  state.range = [start, end];
  const from = Math.max(start, Date.parse(link.get("from"))), to = Math.min(end, Date.parse(link.get("to")));
  if (isLive() && ["1", "7"].includes(link.get("days"))) state.range = [end - link.get("days") * DAY, end];
  else if (from < to) state.range = [from, to];
  const mag = Number(link.get("mag"));
  state.minMag = Core.magnitudeChoices(state.period.floor).includes(mag) ? mag : defaultMag();
  const depths = link.get("depth")?.split(",");
  state.depths = new Set(DEPTHS.map((d) => d.id).filter((id) => !depths || depths.includes(id)));
  state.near = state.quakes.find((q) => q.id === link.get("near")) ?? null;
  state.showPlates = link.get("plates") !== "off";
  state.hovered = null;
  $("list").replaceChildren();
  showPeriod();
  setQuery((link.get("q") ?? "").slice(0, 80));
  const linked = shown.find((q) => q.id === link.get("quake"));
  const { focus } = state.period;
  if (link.get("quake") && !linked) $("notice").textContent = "The quake in this link isn't among the ones shown.";
  state.selected = linked ?? shown.find((q) => focus && q.search.includes(focus)) ?? shown[0] ?? null;
  state.picked = Boolean(linked);
  markSelected();
  drawDetail();
  // A place is only a small part of the globe, so go closer, and back out after.
  const place = state.period.id === "place";
  if (place) setZoom(6);
  else if (state.closeUp) setZoom(1);
  state.closeUp = place;
  if (place && !linked) flyTo(state.period);
  else if (state.selected) flyTo(state.selected);
}
