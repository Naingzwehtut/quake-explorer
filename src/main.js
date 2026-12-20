// Starts the page.

(async function start() {
  readColors();
  setupGlobe();
  layoutGlobe();
  setupFilters();
  setupShortcuts();
  await openLink();
  addEventListener("hashchange", () => { stopPlay(); openLink(); });

  setInterval(refresh, 30e3); // only fetches once the data is old enough
  document.addEventListener("visibilitychange", refresh);

  let width = innerWidth;
  new ResizeObserver(() => layoutGlobe()).observe(canvas);
  addEventListener("resize", () => {
    if (innerWidth === width || !state.period) return;
    width = innerWidth;
    drawTimeline();
    update();
  });
})();
