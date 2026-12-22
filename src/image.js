// Saves the globe as a picture, with a caption so it makes sense on its own.

async function saveImage() {
  // Pictures get shared, so leave out the marker for where the reader is.
  const { home } = state;
  state.home = null;
  paint(); // the WebGL picture can only be copied right after it is drawn
  const { w, h, dpr } = size, [cx, cy] = projection.translate();
  const half = Math.min(size.r + 24, w / 2, Math.max(cy, h - cy));
  const side = Math.round(2 * half * dpr), caption = Math.round(86 * dpr);
  const out = document.createElement("canvas");
  out.width = side;
  out.height = side + caption;
  const c = out.getContext("2d");
  c.fillStyle = colors.page;
  c.fillRect(0, 0, out.width, out.height);
  for (const layer of [$("earth"), canvas])
    c.drawImage(layer, (cx - half) * dpr, (cy - half) * dpr, side, side, 0, 0, side, side);
  state.home = home;
  draw();
  c.fillStyle = colors.page; // covers a zoomed-in globe behind the caption
  c.fillRect(0, side, side, caption);

  const day = fmt("%b %-d, %Y"), [from, to] = state.range.map((t) => day(t));
  const write = (text, y, px, color, weight = 400) => {
    c.font = `${weight} ${px * dpr}px system-ui, "Segoe UI", sans-serif`;
    c.fillStyle = color;
    c.fillText(text, 20 * dpr, side + y * dpr, side - 40 * dpr);
  };
  write(`${fmtN(shown.length)} ${shown.length === 1 ? "earthquake" : "earthquakes"} of M${state.minMag} or more`, 22, 18, colors.ink, 600);
  write([from === to ? from : `${from} to ${to}`, state.query && `matching “${state.query}”`,
    state.period.id === "place" && `within ${dist(Core.PLACE_KM)} of ${state.period.name}`,
    state.near && `within ${dist(NEARBY_KM)} of ${state.near.place}`].filter(Boolean).join(", "), 44, 13, colors.ink);
  write("Quake Explorer. Data: USGS. Imagery: NASA. Plates: Bird 2003, Ahlenius, Nordpil.", 66, 11, colors.ink);

  const blob = await new Promise((resolve) => out.toBlob(resolve, "image/png"));
  if (blob) saveFile(blob, "quakes.png");
  else $("notice").textContent = "The picture couldn't be made in this browser.";
}

function saveFile(blob, name) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
