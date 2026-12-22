// The list of quakes and the headline number, and the quakes the reader saved.

const SAVED_KEY = "quake-explorer-saved";
let saved = Core.readSaved((() => { try { return localStorage.getItem(SAVED_KEY); } catch { return null; } })());
const isSaved = (q) => saved.some((s) => s.id === q.id);

function toggleSaved(q) {
  saved = isSaved(q) ? saved.filter((s) => s.id !== q.id) : [...saved, q];
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { /* lasts until the page is closed */ }
  saved = Core.readSaved(JSON.stringify(saved)); // keeps only what is stored
  drawList();
}

// A saved quake may belong to another period, or be hidden by the filters.
async function openSaved(q) {
  const here = shown.find((o) => o.id === q.id);
  if (!here) {
    location.hash = Core.savedHash(q, Date.now()); // links.js loads it
    return;
  }
  pick(here);
  $("back").focus();
  flyTo(here);
}

// The quakes shown, in the order of the list. `shown` is already strongest first.
const ordered = () => (state.sort === "latest" ? d3.sort(shown, (q) => -q.time)
  : state.sort === "nearest" ? d3.sort(shown, (q) => Core.distanceKm(q, state.home)) : shown);

function drawList() {
  const mine = state.sort === "saved", all = mine ? d3.sort(saved, (q) => -q.time) : ordered();
  const top = all.slice(0, state.listAll ? LIST_LONG : LIST_SHORT);
  d3.selectAll("#sort button").attr("aria-pressed", function () { return this.dataset.sort === state.sort; });
  $("more").hidden = all.length <= LIST_SHORT;
  $("more").textContent = state.listAll ? "Show fewer" : `Show ${Math.min(LIST_LONG, all.length)}`;
  if (!top.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = mine ? "Nothing saved yet. Open a quake and choose Save to keep it here." : "No quakes match these filters. ";
    if (mine) return $("list").replaceChildren(li);
    const reset = document.createElement("button");
    reset.textContent = "Reset filters";
    reset.onclick = resetFilters;
    li.append(reset);
    return $("list").replaceChildren(li);
  }
  d3.select("#list").selectAll("li.empty").remove();
  d3.select("#list").selectAll("li").data(top, (q) => q.id).join((enter) => {
    const li = enter.append("li");
    const btn = li.append("button").on("click", (e, q) => {
      if (state.sort === "saved") return openSaved(q);
      pick(q);
      $("back").focus(); // the list this button sat in is now hidden
      flyTo(q);
    });
    btn.append("i").style("background", (q) => `var(--${q.cls})`);
    btn.append("b").text((q) => q.mag.toFixed(1));
    const text = btn.append("span").attr("title", (q) => q.place).text((q) => q.place);
    text.append("small");
    li.filter((q) => q.url).append("a").attr("href", (q) => q.url).attr("target", "_blank").attr("rel", "noopener")
      .attr("aria-label", (q) => `USGS page for ${q.place}`).text("USGS");
    return li;
  }).order().select("small").text((q) => `${mine ? fmt("%b %-d, %Y, %H:%M")(q.time) : fmtTime(q.time)}, ${state.sort === "nearest"
    ? `${dist(Core.distanceKm(q, state.home))} away` : `${dist(q.depth)} deep`}`);
  markSelected();
}
const markSelected = () =>
  d3.select("#list").selectAll("li:not(.empty) button").attr("aria-current", (q) => q.id === state.selected?.id);

function pick(q) {
  if (waves && waves.id !== q?.id) stopWaves();
  state.selected = q;
  state.picked = Boolean(q);
  markSelected();
  drawDetail();
  draw();
  saveLink();
}

// Moves to the next or previous quake in the list, and around at the ends.
function step(by) {
  if (!shown.length) return;
  const all = ordered(), at = all.indexOf(state.picked ? state.selected : null);
  const q = all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length];
  pick(q);
  flyTo(q);
}

function drawSummary() {
  $("count").textContent = fmtN(shown.length);
  $("csv").disabled = !shown.length;
  $("summary").textContent = shown.length
    ? `${shown.length === 1 ? "earthquake" : "earthquakes"} of M${state.minMag} or more${state.query ? ` matching “${state.query}”` : ""}${state.period.id === "place" ? ` within ${dist(Core.PLACE_KM)} of ${state.period.name} since 1900` : ""}. The strongest was M${shown[0].mag.toFixed(1)}.`
    : "earthquakes match these filters.";
  if (embedded) $("credit-text").textContent = `${$("count").textContent} ${$("summary").textContent}`;
}
