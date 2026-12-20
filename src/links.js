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
  if (!state.period) return;
  const parts = [];
  const { id, start: firstDay, end: lastDay } = state.period;
  if (id === "custom") parts.push(`start=${firstDay}&end=${lastDay}`);
  else if (id !== "live") parts.push(`period=${id}`);
  const [a, b] = state.range, [start, end] = state.extent;
  if (a !== start || b !== end) {
    const days = isLive() && [1, 7].find((d) => b === end && a === end - d * DAY);
    parts.push(days ? `days=${days}` : `from=${isoMinute(a)}&to=${isoMinute(b)}`);
  }
  if (state.minMag !== defaultMag()) parts.push(`mag=${state.minMag}`);
  if (state.depths.size < DEPTHS.length)
    parts.push(`depth=${DEPTHS.filter((d) => state.depths.has(d.id)).map((d) => d.id).join(",")}`);
  if (!state.showPlates) parts.push("plates=off");
  if (state.near) parts.push(`near=${encodeURIComponent(state.near.id)}`);
  if (state.query) parts.push(`q=${encodeURIComponent(state.query)}`);
  if (state.picked && state.selected) parts.push(`quake=${encodeURIComponent(state.selected.id)}`);
  const hash = parts.length ? `#${parts.join("&")}` : "";
  if (hash !== location.hash) history.replaceState(null, "", hash || location.pathname + location.search);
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
const samePeriod = (a, b) => a.id === b.id && a.start === b.start && a.end === b.end;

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
  state.selected = linked ?? shown.find((q) => focus && q.search.includes(focus)) ?? shown[0] ?? null;
  state.picked = Boolean(linked);
  markSelected();
  drawDetail();
  if (state.selected) flyTo(state.selected);
}
