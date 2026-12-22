// The seismic waves of one quake, spreading over the globe.

const WAVE_SPEED = 100; // times faster than real
let waves = null; // { id, center, seconds, timer }

function stopWaves() {
  if (!waves) return;
  waves.timer.stop();
  waves = null;
  drawWaveNote();
  draw();
}

function startWaves(q) {
  stopWaves();
  stopPlay();
  setZoom(1); // the waves soon leave a zoomed-in view
  flyTo(q);
  // On a phone the button sits below the globe.
  if (canvas.getBoundingClientRect().top < -40)
    canvas.scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
  waves = { id: q.id, center: [q.lon, q.lat], seconds: 0 };
  waves.timer = d3.timer((t) => {
    waves.seconds = Math.max(0, t - 900) / 1000 * WAVE_SPEED; // waits for the globe to turn
    if (Core.waveReach("S", waves.seconds) == null) return stopWaves();
    drawWaveNote();
    draw();
  });
  drawWaveNote();
}

// Rings where each wave is now, P ahead of S, with a letter at the top.
function drawWaves() {
  if (!waves) return;
  for (const kind of ["P", "S"]) {
    const reach = Core.waveReach(kind, waves.seconds);
    if (!reach) continue;
    ctx.beginPath();
    geo(d3.geoCircle().center(waves.center).radius(reach).precision(3)());
    ctx.strokeStyle = colors.ink;
    ctx.lineWidth = kind === "S" ? 3 : 1.25; // S waves shake harder
    ctx.stroke();
    const [x, y] = projection(waves.center), top = y - projection.scale() * Math.sin(Math.min(90, reach) * Math.PI / 180);
    if (reach > 6 && reach < 85 && locate({ lon: waves.center[0], lat: waves.center[1] })) {
      ctx.font = "600 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = colors.page;
      ctx.strokeText(kind, x, top - 6);
      ctx.fillStyle = colors.ink;
      ctx.fillText(kind, x, top - 6);
    }
  }
}

function drawWaveNote() {
  if (!$("wave-note")) return;
  const on = waves?.id === state.selected?.id;
  $("wave-play").textContent = on ? "Stop the waves" : "Watch its waves spread";
  $("wave-play").setAttribute("aria-pressed", on);
  if (!on) {
    $("wave-note").textContent = "P waves arrive first. S waves are slower and shake harder.";
    return;
  }
  const far = (kind) => {
    const reach = Core.waveReach(kind, waves.seconds);
    return reach == null ? "blocked by the core" : dist(reach * Core.KM_PER_DEGREE);
  };
  const s = Math.floor(waves.seconds);
  $("wave-note").textContent = `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s: P ${far("P")}, S ${far("S")}`;
}
