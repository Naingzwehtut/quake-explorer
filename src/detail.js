// Everything known about the selected quake. Takes the place of the list.

// What each level of the USGS PAGER alert estimates.
const ALERTS = {
  green: "Little or no damage or loss of life expected",
  yellow: "Some damage and deaths possible",
  orange: "Significant damage and deaths likely",
  red: "Extensive damage and many deaths probable",
};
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
    ["When", settings.utc ? fmtUtc(q.time) : `${fmtTime(q.time)} your time`,
      settings.utc ? `${d3.timeFormat("%b %-d, %Y, %H:%M")(q.time)} your time` : fmtUtc(q.time)],
    ["Depth", dist(q.depth), { shallow: "Shallow", mid: "Intermediate", deep: "Deep" }[q.cls]],
    ["Plates", `${capital(dist(boundary.km))} from a boundary`,
      `Between the ${boundary.plates.map((code) => PLATES.names[code]).join(" and ")} plates`],
    ...(q.alert ? [["Impact", `${q.alert[0].toUpperCase()}${q.alert.slice(1)} alert`, ALERTS[q.alert]]] : []),
    ...(q.tsunami ? [["Tsunami", "Flagged by the USGS", "It links to tsunami warning centres. This doesn't mean a tsunami happened."]] : []),
    ["Energy", `About ${Core.formatTons(Core.energyTons(q.mag))} of TNT`, ["Estimated from the magnitude", Core.compareEnergy(q.mag)].filter(Boolean).join(". ")],
    ["Nearby", nearby.length ? `${plural(nearby.length)} within ${dist(NEARBY_KM)}` : `No others within ${dist(NEARBY_KM)}`,
      nearby.length ? `${stronger ? fmtN(stronger) : "None"} stronger than this one, in this period` : "In this period"],
    ...(q.mmi ?? q.cdi) != null ? [["Shaking", Core.shakingLabel(q.mmi ?? q.cdi),
      q.mmi != null ? "Strongest estimated by the USGS (Mercalli scale)" : "Strongest reported by people who felt it"]] : [],
    ["Felt by", q.felt ? `${fmtN(q.felt)} ${q.felt === 1 ? "person" : "people"}` : "No reports", "Reports sent to the USGS"],
    ...(state.home ? [["From you", capital(dist(Core.distanceKm(q, state.home))), arrivalNote(Core.distanceKm(q, state.home))]] : []),
    ["Location", `${degrees(q.lat, "N", "S")}, ${degrees(q.lon, "E", "W")}`],
  ];

  const root = d3.select("#detail").html("");
  const bar = root.append("div").attr("class", "bar");
  bar.append("button").attr("id", "back").text("← All quakes").on("click", () => { pick(null); $("search").focus(); });
  bar.append("span").attr("id", "position");
  for (const [id, by, sign, label] of [["previous", -1, "‹", "Previous quake"], ["next", 1, "›", "Next quake"]])
    bar.append("button").attr("id", id).attr("aria-label", label).attr("title", `${label} in the list`).text(sign)
      .on("click", () => { step(by); $(id).focus(); }); // the button is drawn again for the new quake
  drawPosition();
  root.append("strong").attr("class", "big").text(`M${q.mag.toFixed(1)}`);
  root.append("p").attr("class", "place").text(q.place);
  const dl = root.append("dl");
  for (const [name, value, note] of facts) {
    dl.append("dt").text(name);
    const dd = dl.append("dd").text(value);
    if (note) dd.append("small").text(note);
  }
  const wave = root.append("div").attr("class", "nearby");
  wave.append("p").attr("id", "wave-note");
  wave.append("button").attr("id", "wave-play").on("click", () => (waves?.id === q.id ? stopWaves() : startWaves(q)));
  drawWaveNote();
  if (nearby.length) drawNearby(root, q, nearby);

  const links = root.append("div").attr("class", "links");
  links.append("button").attr("aria-pressed", isSaved(q)).text(isSaved(q) ? "Saved" : "Save")
    .attr("title", "Keeps this quake in the Saved list, in this browser only")
    .on("click", function () {
      toggleSaved(q);
      d3.select(this).attr("aria-pressed", isSaved(q)).text(isSaved(q) ? "Saved" : "Save");
    });
  links.append("button").text(canShare ? "Share" : "Copy link")
    .on("click", function () { shareView(this, `M${q.mag.toFixed(1)} earthquake, ${q.place}`); });
  if (q.url) {
    links.append("a").attr("href", q.url).attr("target", "_blank").attr("rel", "noopener").text("USGS page");
    // The USGS collects "Did you feel it?" reports for every event, old ones included.
    links.append("a").attr("href", `${q.url}/tellus`).attr("target", "_blank").attr("rel", "noopener").text("Felt it? Tell the USGS");
  }
}

function arrivalNote(km) {
  const seconds = Core.waveArrival("P", km);
  if (seconds == null) return "In the shadow of the Earth's core, where direct waves don't arrive";
  return `First waves arrive after about ${seconds < 90 ? `${Math.round(seconds)} seconds` : `${Math.round(seconds / 60)} minutes`}`;
}

// "3 of 494", or nothing when the filters leave this quake out.
function drawPosition() {
  if (!$("position")) return;
  const at = ordered().indexOf(state.selected);
  $("position").textContent = at < 0 ? "" : `${fmtN(at + 1)} of ${fmtN(shown.length)}`;
  $("previous").disabled = $("next").disabled = !shown.length || (at === 0 && shown.length === 1);
}

// When the surrounding quakes happened: foreshocks to the left of the marker,
// aftershocks to the right. Uses the same bars as the main timeline.
function drawNearby(root, q, nearby) {
  const W = $("detail").clientWidth, H = 78, base = H - 18, top = 4;
  const box = root.append("div").attr("class", "nearby");
  box.append("p").text(`Nearby quakes per ${bin.unit}. The line marks this quake.`);
  const counts = d3.rollup([q, ...nearby], (v) => v.length, (o) => +bin.interval(o.time));
  const x = d3.scaleTime(state.extent, [0, W]);
  const y = d3.scaleLinear([0, d3.max(counts.values())], [base, top]);
  const svg = box.append("svg").attr("width", W).attr("height", H).attr("role", "img")
    .attr("aria-label", `Nearby quakes per ${bin.unit}`);
  svg.append("path").attr("fill", "var(--bar)").attr("d", bins.map((b) => {
    const n = counts.get(+b.start) ?? 0, x0 = Math.max(0, x(b.start)), x1 = Math.min(W, x(b.end));
    const w = Math.max(0.5, Math.min(10, x1 - x0 - 1));
    return n ? column((x0 + x1 - w) / 2, y(n), w, base - y(n)) : "";
  }).join(""));
  svg.append("line").attr("class", "cross").attr("x1", x(q.time)).attr("x2", x(q.time)).attr("y1", 0).attr("y2", base);
  svg.append("line").attr("class", "rule").attr("x2", W).attr("y1", base).attr("y2", base);
  for (const [at, anchor, i] of [[0, "start", 0], [W, "end", bins.length - 1]])
    svg.append("text").attr("x", at).attr("y", H - 2).attr("text-anchor", anchor).text(bin.tick(bins[i].start));
  svg.append("rect").attr("width", W).attr("height", H).attr("fill", "transparent").on("pointermove", (e) => {
    const start = +bin.interval(x.invert(d3.pointer(e)[0])), b = bins.find((v) => +v.start === start);
    if (b) showTip(e.clientX, e.clientY, plural(counts.get(start) ?? 0), [bin.full(b.start)]);
  }).on("pointerleave", hideTip);
  const on = state.near === q;
  box.append("button").attr("aria-pressed", on).text(on ? "Show all quakes again" : "Show only these quakes")
    .on("click", () => { setNear(on ? null : q); $("back").focus(); });
}
