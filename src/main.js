// Starts the page.

(async function start() {
  // Offline use needs a web address; a page opened from disk works offline already.
  // It downloads every file again, so it waits until the page has what it needs.
  if (!embedded && "serviceWorker" in navigator && location.protocol.startsWith("http"))
    Promise.resolve(earth?.done).then(() => navigator.serviceWorker.register("sw.js"))
      .catch((err) => console.warn("Offline use is unavailable:", err));

  readColors();
  setupGlobe();
  layoutGlobe();
  setupFilters();
  if (!embedded) setupShortcuts();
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
