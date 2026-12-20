// Calculations with no page access, so they can be tested with Node.

const Core = (() => {
  const depthClass = (km) => (km < 70 ? "shallow" : km <= 300 ? "mid" : "deep");

  function parseQuakes(geojson) {
    return geojson.features
      .filter((f) => f.properties.type === "earthquake" && f.properties.mag != null)
      .map((f) => {
        const [lon, lat, rawDepth] = f.geometry.coordinates;
        const p = f.properties;
        const depth = Math.max(0, rawDepth ?? 0);
        return {
          id: f.id, lon, lat, depth, cls: depthClass(depth),
          mag: Math.round(p.mag * 10) / 10,
          place: p.place || "Unknown location", time: p.time, felt: p.felt || 0,
          url: String(p.url).startsWith("https://earthquake.usgs.gov/") ? p.url : null,
        };
      });
  }

  return { depthClass, parseQuakes };
})();

if (typeof module !== "undefined") module.exports = Core;
