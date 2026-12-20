// Calculations with no page access, so they can be tested with Node.

const Core = (() => {
  const depthClass = (km) => (km < 70 ? "shallow" : km <= 300 ? "mid" : "deep");

  // Lower case without accents, so "Pahala" finds "Pāhala".
  const fold = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

  // "295 km ESE of Attu Station, Alaska" -> "Alaska"
  const ABBREVIATIONS = { CA: "California", MX: "Mexico" };
  function regionOf(place) {
    if (!place || place === "Unknown location") return null;
    const last = place.split(",").pop().trim()
      .replace(/^\d+ km [NSEW]+ of /i, "")
      .replace(/^(north|south|east|west|northeast|northwest|southeast|southwest) of (the )?/i, "")
      .replace(/ region$/i, "");
    return ABBREVIATIONS[last] ?? last;
  }

  function parseQuakes(geojson) {
    return geojson.features
      .filter((f) => f.properties.type === "earthquake" && f.properties.mag != null)
      .map((f) => {
        const [lon, lat, rawDepth] = f.geometry.coordinates;
        const p = f.properties;
        const depth = Math.max(0, rawDepth ?? 0);
        const place = p.place || "Unknown location";
        const region = regionOf(place);
        return {
          id: f.id, lon, lat, depth, cls: depthClass(depth),
          mag: Math.round(p.mag * 10) / 10,
          place, region, search: fold(`${place} ${region ?? ""}`), time: p.time, felt: p.felt || 0,
          url: String(p.url).startsWith("https://earthquake.usgs.gov/") ? p.url : null,
        };
      });
  }

  // Radiated energy from the Gutenberg-Richter relation, in tons of TNT.
  const energyTons = (mag) => 10 ** (1.5 * mag + 4.8) / 4.184e9;

  function formatTons(tons) {
    if (tons < 1) return "under 1 ton";
    const rounded = tons < 1000 ? Math.round(tons) : Number(tons.toPrecision(2));
    if (rounded === 1) return "1 ton";
    if (rounded >= 1e9) return `${rounded / 1e9} billion tons`;
    if (rounded >= 1e6) return `${rounded / 1e6} million tons`;
    return `${rounded.toLocaleString("en-US")} tons`;
  }

  const distanceKm = (a, b) => d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371;

  return { energyTons, formatTons, distanceKm, depthClass, fold, regionOf, parseQuakes };
})();

if (typeof module !== "undefined") module.exports = Core;
