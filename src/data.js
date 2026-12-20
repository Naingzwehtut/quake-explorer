// Loads earthquakes from the USGS, with a saved copy as a fallback.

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
