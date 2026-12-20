// Keeps the current view in the address.

// The address holds whatever differs from the default view, for example
// #days=7&mag=2.5&depth=shallow,mid&quake=us7000abcd
const isoMinute = (t) => new Date(t).toISOString().slice(0, 16) + "Z";
let saveTimer;

function saveLink() {
  clearTimeout(saveTimer);
  if (!state.playing) saveTimer = setTimeout(writeLink, 250);
}

function writeLink() {
  const parts = [];
  const [a, b] = state.range, [start, end] = state.extent;
  if (a !== start || b !== end) {
    const days = [1, 7].find((d) => b === end && a === end - d * DAY);
    parts.push(days ? `days=${days}` : `from=${isoMinute(a)}&to=${isoMinute(b)}`);
  }
  if (state.minMag !== 4.5) parts.push(`mag=${state.minMag}`);
  if (state.depths.size < DEPTHS.length)
    parts.push(`depth=${DEPTHS.filter((d) => state.depths.has(d.id)).map((d) => d.id).join(",")}`);
  if (state.query) parts.push(`q=${encodeURIComponent(state.query)}`);
  if (state.picked && state.selected) parts.push(`quake=${encodeURIComponent(state.selected.id)}`);
  const hash = parts.length ? `#${parts.join("&")}` : "";
  if (hash !== location.hash) history.replaceState(null, "", hash || location.pathname + location.search);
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
  setQuery((link.get("q") ?? "").slice(0, 80));
  const linked = shown.find((q) => q.id === link.get("quake"));
  state.selected = linked ?? shown[0] ?? null;
  state.picked = Boolean(linked);
  markSelected();
  drawDetail();
  if (state.selected) flyTo(state.selected);
}
