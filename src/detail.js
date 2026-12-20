// Everything known about the selected quake. Takes the place of the list.

const NEARBY_KM = 100;
const fmtUtc = d3.utcFormat("%Y-%m-%d %H:%M:%S UTC");
const degrees = (v, positive, negative) => `${Math.abs(v).toFixed(2)}°${v < 0 ? negative : positive}`;

function drawDetail() {
  const q = state.picked ? state.selected : null;
  $("detail").hidden = !q;
  $("browse").hidden = Boolean(q);
  if (!q) return $("detail").replaceChildren();

  const nearby = state.quakes.filter((o) => o !== q && Core.distanceKm(o, q) <= NEARBY_KM);
  const stronger = nearby.filter((o) => o.mag > q.mag).length;
  const boundary = Core.nearestBoundary(q, PLATES.lines);
  const facts = [
    ["When", `${fmtTime(q.time)} your time`, fmtUtc(q.time)],
    ["Depth", `${fmtN(Math.round(q.depth))} km`, { shallow: "Shallow", mid: "Intermediate", deep: "Deep" }[q.cls]],
    ["Plates", `${boundary.km < 1 ? "Under 1" : fmtN(Math.round(boundary.km))} km from a boundary`,
      `Between the ${boundary.plates.map((code) => PLATES.names[code]).join(" and ")} plates`],
    ["Energy", `About ${Core.formatTons(Core.energyTons(q.mag))} of TNT`, "Estimated from the magnitude"],
    ["Nearby", nearby.length ? `${plural(nearby.length)} within ${NEARBY_KM} km` : `No others within ${NEARBY_KM} km`,
      nearby.length ? `${stronger ? fmtN(stronger) : "None"} stronger than this one, in this period` : "In this period"],
    ["Felt by", q.felt ? `${fmtN(q.felt)} ${q.felt === 1 ? "person" : "people"}` : "No reports", "Reports sent to the USGS"],
    ["Location", `${degrees(q.lat, "N", "S")}, ${degrees(q.lon, "E", "W")}`],
  ];

  const root = d3.select("#detail").html("");
  root.append("button").attr("id", "back").text("← All quakes").on("click", () => { pick(null); $("search").focus(); });
  root.append("strong").attr("class", "big").text(`M${q.mag.toFixed(1)}`);
  root.append("p").attr("class", "place").text(q.place);
  const dl = root.append("dl");
  for (const [name, value, note] of facts) {
    dl.append("dt").text(name);
    const dd = dl.append("dd").text(value);
    if (note) dd.append("small").text(note);
  }
  const links = root.append("div").attr("class", "links");
  links.append("button").text("Copy link").on("click", async function () {
    writeLink();
    let done = true;
    try { await navigator.clipboard.writeText(location.href); } catch { done = false; }
    this.textContent = done ? "Copied" : "Copy it from the address bar";
  });
  if (q.url) links.append("a").attr("href", q.url).attr("target", "_blank").attr("rel", "noopener").text("USGS page");
}
