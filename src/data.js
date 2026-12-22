// Loads earthquakes from the USGS, with a saved copy as a fallback.

async function fetchFeed() {
  const res = await fetch(FEED, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Feed returned ${res.status}`);
  return res.json();
}

// The saved copy is large, so it is only downloaded when it's needed.
const loadSnapshot = () => loadScript("data/snapshot.js").then(() => window.QUAKE_SNAPSHOT);

async function fetchLive() {
  try {
    return { data: await fetchFeed(), saved: false };
  } catch (err) {
    console.warn("Live feed unavailable, using the saved copy:", err);
    return { data: await loadSnapshot(), saved: true };
  }
}

const pastPeriods = new Map(); // history doesn't change, so keep what was fetched
async function fetchHistory(period) {
  const iso = (t) => new Date(t).toISOString().slice(0, 19);
  const key = `${period.start}/${period.end}/${period.floor}/${period.lat}/${period.lon}`;
  if (!pastPeriods.has(key)) {
    const query = new URLSearchParams({
      format: "geojson", eventtype: "earthquake", orderby: "magnitude", limit: CATALOG_LIMIT,
      starttime: iso(period.from), endtime: iso(period.to), minmagnitude: period.floor,
      ...(period.id === "place" ? { latitude: period.lat, longitude: period.lon, maxradiuskm: Core.PLACE_KM } : {}),
    });
    const res = await fetch(`${CATALOG}?${query}`, { signal: AbortSignal.timeout(45000) });
    if (!res.ok) throw new Error(`The USGS catalogue returned ${res.status}`);
    pastPeriods.set(key, await res.json());
  }
  return pastPeriods.get(key);
}

// Loads a period and makes it current. Returns false if it failed or the reader
// has since asked for another one; the previous data then stays in place.
let loadCount = 0;
async function loadPeriod(period) {
  const turn = ++loadCount;
  stopPlay();
  stopWaves();
  document.body.classList.add("loading");
  $("summary").textContent = `Loading ${period.label}…`;
  $("notice").textContent = "";
  try {
    const result = period.id === "live" ? await fetchLive() : { data: await fetchHistory(period), saved: false };
    if (turn !== loadCount) return false;
    useData(result.data, period, result.saved);
    return true;
  } catch (err) {
    if (turn !== loadCount) return false;
    console.error("Loading failed:", err);
    $("notice").textContent = `Couldn't load ${period.label}. Check your connection and try again.`;
    if (state.period) drawSummary();
    else $("summary").textContent = "No earthquakes loaded.";
    return false;
  } finally {
    if (turn === loadCount) document.body.classList.remove("loading");
  }
}

function useData(data, period, saved) {
  const { generated } = data.metadata;
  state.period = period;
  state.quakes = Core.parseQuakes(data);
  state.extent = isLive() ? [generated - 30 * DAY, generated] : [period.from, period.to];
  state.loadedAt = Date.now();
  $("status").textContent = saved
    ? `Live feed unavailable. Showing a saved copy from ${d3.timeFormat("%b %-d, %Y")(generated)}.`
    : isLive() ? `Live, updated ${fmtTime(generated)}${settings.utc ? " UTC" : ""}.`
      : period.id === "place" ? `Quakes of M${period.floor} or more within ${dist(Core.PLACE_KM)} of ${period.name} from the USGS catalogue. Records before the 1970s miss many smaller quakes.`
      : `${period.label}: quakes of M${period.floor} or more from the USGS catalogue.`
        + (data.features.length >= CATALOG_LIMIT ? ` Only the strongest ${fmtN(CATALOG_LIMIT)} are included.` : "");
}

// Fetch new quakes without disturbing the view. Skipped while the reader is
// replaying, dragging or moving through the list; the next check picks it up.
async function refresh() {
  // A hidden page still checks when alerts are on, since that is when they matter.
  const busy = () => !isLive() || document.body.classList.contains("loading") || (document.hidden && !alertsOn()) || state.playing || canvas.classList.contains("dragging")
    || document.querySelector(".list").contains(document.activeElement);
  if (busy() || Date.now() - state.loadedAt < REFRESH_MS) return;
  let data;
  try {
    data = await fetchFeed();
  } catch (err) {
    return console.warn("Refresh failed, keeping the current data:", err);
  }
  if (busy() || data.metadata.generated <= state.extent[1]) return;

  const [a, b] = state.range, [, oldEnd] = state.extent;
  const selectedId = state.selected?.id, known = new Set(state.quakes.map((q) => q.id));
  useData(data, state.period, false);
  const [start, end] = state.extent;
  // A window that reached "now" keeps its length and follows; a past one stays put.
  state.range = b === oldEnd ? [end - (b - a), end] : [Math.max(a, start), Math.max(b, start)];
  if (state.range[0] === state.range[1]) state.range = [start, end];
  state.selected = state.quakes.find((q) => q.id === selectedId) ?? null;
  state.near = state.quakes.find((q) => q.id === state.near?.id) ?? null;
  state.hovered = null;
  $("list").replaceChildren(); // magnitudes and places may have been revised
  if (!state.selected) state.picked = false;
  drawTimeline();
  update();
  drawDetail();
  announce(state.quakes.filter((q) => !known.has(q.id) && q.mag >= ALERT_MAG && q.time > oldEnd - 3600e3));
}

/* Alerts: a system notification for each strong new quake, while the page is open. */

const alertsOn = () => settings.alerts && "Notification" in window && Notification.permission === "granted";

async function setAlerts(on) {
  if (on && !("Notification" in window)) return showAlertNote("This browser can't show alerts.");
  if (on && Notification.permission !== "granted" && await Notification.requestPermission() !== "granted")
    return showAlertNote("Alerts are blocked for this page in your browser settings.");
  settings.alerts = on;
  saveSettings();
  showAlertNote(on ? `You'll get an alert for each new quake of M${ALERT_MAG} or more while this page is open.` : "");
}

function showAlertNote(text) {
  $("alert-note").textContent = text;
  d3.selectAll("#alerts button").attr("aria-pressed", function () { return (this.dataset.alerts === "true") === alertsOn(); });
}

function announce(quakes) {
  if (!alertsOn()) return;
  for (const q of quakes.slice(0, 3)) {
    const note = new Notification(`M${q.mag.toFixed(1)} earthquake`, {
      body: `${q.place}\n${fmtTime(q.time)}, ${dist(q.depth)} deep`, tag: q.id, icon: "icon-192.png",
    });
    note.onclick = () => { window.focus(); pick(q); flyTo(q); note.close(); };
  }
}
