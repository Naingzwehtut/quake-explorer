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

  // Countries the USGS names differently from what people may search for.
  const OTHER_NAMES = { Turkey: "Türkiye", Myanmar: "Burma", Eswatini: "Swaziland", Czechia: "Czech Republic" };

  // The USGS catalogue has lost some letters, so Ōfunato arrives as "?funato".
  // These are the real names; anything not listed is left as it came.
  const REPAIRS = new Map(("Shizunai-furukawachō|Shingū|Onagawa Chō|Ōfunato|Ōarai|Ōhara|Itō|Tōgane|Narutō|Ōme|Ōyama|Ōtsuchi|Tōno|Honchō|Maebaru-chūō|"
    + "Tōkamachi|Tennō|Shinjō|Chōfu|Kōya|Kukichūō|Yōkaichiba|Ryōtsu-minato|Jōetsu|Shōbara|Fukuechō|Ōtsuki|Ōiso|Sŭngjibaegam|Imphāl|"
    + "Nurdağı|Doğanyol|Sultandağı|Doğubayazıt|Altınoluk|Taraklı|Ayvacık|Bayındır|Kaş|Khāsh|Zābol|Dārāb|Kangāvar|Harsīn|Bābol|Dāmghān|Salmās|"
    + "Farkhār|Rustāq|Khandūd|Nahrīn|Bāmyān|Muzaffarābād|Uttarkāshi|Joshīmath|Kohīma|Manāli|Pāsighāt|Bāgeshwar|Dhamār|Kēng Tung")
    .split("|").map((name) => [name.replace(/[^\x00-\xff]/g, "?"), name]));
  const repair = (place) => (place.includes("?")
    ? place.replace(/^(.* of )?([^,]+)/, (all, before = "", name) => before + (REPAIRS.get(name) ?? name)) : place);

  function parseQuakes(geojson) {
    return geojson.features
      .filter((f) => f.properties.type === "earthquake" && f.properties.mag != null)
      .map((f) => {
        const [lon, lat, rawDepth] = f.geometry.coordinates;
        const p = f.properties;
        const depth = Math.max(0, rawDepth ?? 0);
        const place = repair(p.place || "Unknown location");
        const region = regionOf(place);
        return {
          id: f.id, lon, lat, depth, cls: depthClass(depth),
          mag: Math.round(p.mag * 10) / 10,
          alert: ["green", "yellow", "orange", "red"].includes(p.alert) ? p.alert : null,
          tsunami: p.tsunami === 1,
          mmi: p.mmi ?? null, cdi: p.cdi ?? null,
          place, region, search: fold(`${place} ${region ?? ""} ${OTHER_NAMES[region] ?? ""}`), time: p.time, felt: p.felt || 0,
          url: String(p.url).startsWith("https://earthquake.usgs.gov/") ? p.url : null,
        };
      });
  }

  function formatDistance(km, units) {
    const value = units === "mi" ? km / 1.609344 : km;
    return value < 1 ? `under 1 ${units}` : `${Math.round(value).toLocaleString("en-US")} ${units}`;
  }

  // Settings saved in the browser, with anything unknown replaced by the default.
  const SPEEDS = [0.5, 1, 2, 4]; // for the replay
  function readSettings(text) {
    let saved = {};
    try { saved = JSON.parse(text) ?? {}; } catch { /* keep the defaults */ }
    return {
      units: saved.units === "mi" ? "mi" : "km",
      utc: saved.utc === true,
      alerts: saved.alerts === true,
      speed: SPEEDS.includes(saved.speed) ? saved.speed : 1,
    };
  }

  // Modified Mercalli intensity, as the USGS words it.
  const SHAKING = ["not felt", "weak", "weak", "light", "moderate", "strong", "very strong", "severe", "violent", "extreme"];
  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  function shakingLabel(mmi) {
    if (mmi == null) return null;
    const level = Math.min(10, Math.max(1, Math.round(mmi)));
    return `${ROMAN[level - 1]}, ${SHAKING[level - 1]}`;
  }

  // Radiated energy from the Gutenberg-Richter relation, in tons of TNT.
  const energyTons = (mag) => 10 ** (1.5 * mag + 4.8) / 4.184e9;

  // How a quake's energy compares with the 2011 Tōhoku quake, in words.
  const TOHOKU = 9.1;
  function compareEnergy(mag) {
    const times = 10 ** (1.5 * Math.abs(mag - TOHOKU));
    if (times < 1.05) return null;
    const rounded = times < 10 ? Number(times.toFixed(1)) : Number(times.toPrecision(2));
    const text = rounded >= 1e9 ? `${rounded / 1e9} billion` : rounded >= 1e6 ? `${rounded / 1e6} million` : rounded.toLocaleString("en-US");
    return mag < TOHOKU ? `Tōhoku 2011 (M9.1) released ${text} times more` : `${text} times more than Tōhoku 2011 (M9.1)`;
  }

  function formatTons(tons) {
    if (tons < 1) return "under 1 ton";
    const rounded = tons < 1000 ? Math.round(tons) : Number(tons.toPrecision(2));
    if (rounded === 1) return "1 ton";
    if (rounded >= 1e9) return `${rounded / 1e9} billion tons`;
    if (rounded >= 1e6) return `${rounded / 1e6} million tons`;
    return `${rounded.toLocaleString("en-US")} tons`;
  }

  const distanceKm = (a, b) => d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371;

  // Seconds for the first P and S waves to travel this many degrees over the
  // surface, from a shallow quake. Calculated by tracing rays through the IASP91
  // Earth model (Kennett and Engdahl, 1991). Past 98° the core blocks direct waves.
  const WAVES = {
    degrees: [0, 2, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 98],
    P: [0, 35, 76, 145, 213, 274, 325, 370, 414, 456, 497, 536, 573, 608, 642, 673, 703, 731, 757, 781, 804, 818],
    S: [0, 62, 136, 259, 381, 501, 591, 670, 748, 824, 897, 969, 1037, 1103, 1166, 1226, 1283, 1337, 1388, 1436, 1480, 1506],
  };
  const KM_PER_DEGREE = 6371 * Math.PI / 180;
  const waveScale = Object.fromEntries(["P", "S"].map((kind) => [kind, d3.scaleLinear(WAVES.degrees, WAVES[kind])]));

  // How far a wave has got, in degrees, or null once the core blocks it.
  const waveReach = (kind, seconds) => (seconds > WAVES[kind].at(-1) ? null : waveScale[kind].invert(seconds));
  // Seconds until it arrives at a distance, or null in the core's shadow.
  const waveArrival = (kind, km) => (km / KM_PER_DEGREE > 98 ? null : waveScale[kind](km / KM_PER_DEGREE));

  // The closest plate boundary to a place: { plates, km }.
  function nearestBoundary({ lon, lat }, lines) {
    const rad = Math.PI / 180;
    const vector = ([l, p]) => [Math.cos(p * rad) * Math.cos(l * rad), Math.cos(p * rad) * Math.sin(l * rad), Math.sin(p * rad)];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
    const p = vector([lon, lat]);
    let best = null, least = Infinity;
    for (const line of lines) {
      const points = line.points.map(vector);
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], n = cross(a, b), size = Math.hypot(...n);
        // Beside the segment: distance to its great circle. Otherwise: to the nearer end.
        const beside = size > 0 && dot(cross(n, a), p) > 0 && dot(cross(b, n), p) > 0;
        const d = beside ? Math.asin(Math.min(1, Math.abs(dot(p, n)) / size)) : Math.min(angle(p, a), angle(p, b));
        if (d < least) { least = d; best = line; }
      }
    }
    return best && { plates: best.plates, km: least * 6371 };
  }

  // Days are UTC, and the end day is included. An end of null means today.
  // The ones without a floor get it from their length. `focus` names the place to
  // show first when the strongest quake of the period happened somewhere else.
  const PERIODS = [
    { id: "live", label: "Past 30 days, live" },
    { id: "turkiye-2023", label: "Türkiye and Syria, 2023", start: "2023-02-01", end: "2023-03-02" },
    { id: "ridgecrest-2019", label: "Ridgecrest, California, 2019", start: "2019-07-01", end: "2019-07-31", focus: "ridgecrest" },
    { id: "tohoku-2011", label: "Tōhoku, Japan, 2011", start: "2011-03-01", end: "2011-04-15", floor: 4.5 },
    { id: "maule-2010", label: "Maule, Chile, 2010", start: "2010-02-15", end: "2010-03-31", floor: 4.5 },
    { id: "sumatra-2004", label: "Sumatra, Indonesia, 2004", start: "2004-12-15", end: "2005-01-31", floor: 4.5 },
    { id: "m6-2000", label: "M6 and over since 2000", start: "2000-01-01", end: null, floor: 6 },
    { id: "m7-1900", label: "M7 and over since 1900", start: "1900-01-01", end: null, floor: 7 },
  ];
  const DAY_MS = 864e5;

  // Smallest magnitude to ask for, so a period stays within a few thousand quakes.
  const floorFor = (days) => (days <= 45 ? 2.5 : days <= 400 ? 4.5 : days <= 31 * 366 ? 6 : 7);
  const magnitudeChoices = (floor) => ({ 2.5: [2.5, 4.5, 6], 4.5: [4.5, 6, 7], 5: [5, 6, 7], 6: [6, 7, 8], 7: [7, 7.5, 8] })[floor];

  // "2011-03-01" -> milliseconds, or NaN. Rejects dates such as February 31.
  function parseDay(text) {
    const t = /^\d{4}-\d\d-\d\d$/.test(text ?? "") ? Date.parse(`${text}T00:00Z`) : NaN;
    return Number.isFinite(t) && new Date(t).toISOString().startsWith(text) ? t : NaN;
  }

  function makePeriod({ id = "custom", label, start, end, floor, focus }, now) {
    const from = parseDay(start), to = end === null ? now : Math.min(now, parseDay(end) + DAY_MS);
    if (!(from >= Date.UTC(1900, 0, 1) && from < to)) return null;
    return { id, focus, label: label ?? `${start} to ${end}`, start, end, from, to, floor: floor ?? floorFor((to - from) / DAY_MS) };
  }

  // Everything known around one place, since 1900. The floor of M5 is about what
  // seismographs worldwide have caught reliably since the 1970s.
  const PLACE_KM = 300;
  function makePlace(at, name, now) {
    const [lat, lon] = (at ?? "").split(",").map((v) => (v.trim() ? Number(v) : NaN));
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null;
    const label = (name ?? "").trim().slice(0, 60) || `${lat}, ${lon}`;
    return { id: "place", lat, lon, name: label, label: `quakes near ${label}`, start: "1900-01-01", end: null,
      from: Date.UTC(1900, 0, 1), to: now, floor: 5 };
  }

  // Finds a city by name, with or without the country, or reads "35.7, 139.7".
  function findPlace(text, cities) {
    const wanted = fold(text);
    if (!wanted) return null;
    const [, lat, lon] = wanted.match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/) ?? [];
    if (lat) return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { name: "", lat: Number(lat), lon: Number(lon) } : null;
    const names = cities.map((city) => [fold(city.name), city]);
    return (names.find(([name]) => name === wanted) ?? names.find(([name]) => name.split(",")[0] === wanted)
      ?? names.find(([name]) => name.startsWith(wanted)))?.[1] ?? null;
  }

  // How often strong quakes have come, in a sentence. Counts from 1973, when
  // worldwide records become dependable at this size.
  function pastRate(quakes, now, mag = 6) {
    const n = quakes.filter((q) => q.mag >= mag && q.time >= Date.UTC(1973, 0, 1)).length;
    const years = (now - Date.UTC(1973, 0, 1)) / (365.25 * DAY_MS);
    if (n === 0) return `No quake of M${mag} or more since 1973.`;
    if (n === 1) return `One quake of M${mag} or more since 1973.`;
    const gap = years / n;
    const often = gap < 0.75 ? `about ${Math.round(n / years)} times a year`
      : Math.round(gap) === 1 ? "about once a year" : `about once every ${Math.round(gap)} years`;
    return `${n} quakes of M${mag} or more since 1973, ${often} on average.`;
  }

  // Reads ?period=... or ?start=...&end=... and falls back to the live feed.
  function readPeriod(params, now) {
    const live = { ...PERIODS[0], floor: 2.5 };
    if (params.get("place")) return makePlace(params.get("place"), params.get("name"), now) ?? live;
    const known = PERIODS.find((p) => p.id === params.get("period"));
    if (known) return known.start ? makePeriod(known, now) : live;
    return makePeriod({ start: params.get("start"), end: params.get("end") ?? "" }, now) ?? live;
  }

  // Saved quakes, as stored in the browser. Skips anything damaged.
  function readSaved(text) {
    let saved = [];
    try { saved = JSON.parse(text); } catch { /* none */ }
    if (!Array.isArray(saved)) return [];
    return saved.filter((q) => q && typeof q.id === "string" && typeof q.place === "string"
      && [q.mag, q.time, q.depth, q.lat, q.lon].every(Number.isFinite))
      .map(({ id, place, mag, time, depth, lat, lon }) => ({ id, place, mag, time, depth, lat, lon, cls: depthClass(depth) }));
  }

  // The address that opens a saved quake: the live page if it is recent,
  // otherwise the week either side of it.
  function savedHash(q, now) {
    const quake = `mag=2.5&quake=${encodeURIComponent(q.id)}`;
    if (now - q.time < 29 * DAY_MS) return `#${quake}`;
    const day = (t) => new Date(Math.max(Date.UTC(1900, 0, 1), t)).toISOString().slice(0, 10);
    return `#start=${day(q.time - 7 * DAY_MS)}&end=${day(q.time + 7 * DAY_MS)}&${quake}`;
  }

  // HTML for showing a view on another website.
  function embedCode(url, title) {
    const safe = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    return `<iframe src="${safe(url)}" title="${safe(title)}" width="100%" height="480" style="border:0" loading="lazy"></iframe>`;
  }

  // The address for a view, holding only what differs from the default, for
  // example #days=7&mag=2.5&depth=shallow,mid&quake=us7000abcd
  function viewHash(v) {
    const minute = (t) => `${new Date(t).toISOString().slice(0, 16)}Z`;
    const parts = [];
    if (v.period.id === "custom") parts.push(`start=${v.period.start}&end=${v.period.end}`);
    else if (v.period.id === "place") parts.push(`place=${v.period.lat},${v.period.lon}&name=${encodeURIComponent(v.period.name)}`);
    else if (v.period.id !== "live") parts.push(`period=${v.period.id}`);
    const [a, b] = v.range, [start, end] = v.extent;
    if (a !== start || b !== end) {
      const days = v.live && [1, 7].find((d) => b === end && a === end - d * DAY_MS);
      parts.push(days ? `days=${days}` : `from=${minute(a)}&to=${minute(b)}`);
    }
    if (v.minMag !== v.defaultMag) parts.push(`mag=${v.minMag}`);
    if (v.depths.length < v.allDepths) parts.push(`depth=${v.depths.join(",")}`);
    if (!v.showPlates) parts.push("plates=off");
    for (const [name, value] of [["near", v.near], ["q", v.query], ["quake", v.quake]])
      if (value) parts.push(`${name}=${encodeURIComponent(value)}`);
    return parts.length ? `#${parts.join("&")}` : "";
  }

  // How to group a period for the bar chart. History uses UTC, live uses local time.
  function binFor(days, utc = true) {
    const pick = (unit, name, tick, full) => ({
      unit, interval: d3[(utc ? "utc" : "time") + name],
      tick: (utc ? d3.utcFormat : d3.timeFormat)(tick), full: (utc ? d3.utcFormat : d3.timeFormat)(full),
    });
    if (days <= 62) return pick("day", "Day", "%b %-d", utc ? "%a, %b %-d, %Y" : "%a, %b %-d");
    if (days <= 400) return pick("week", "Week", "%b %-d", "Week of %b %-d, %Y");
    if (days <= 12 * 366) return pick("month", "Month", "%b %Y", "%B %Y");
    return pick("year", "Year", "%Y", "%Y");
  }

  // Counts per half magnitude, from `min` to one step past the strongest
  // quake, and at least five steps.
  function magnitudeBins(quakes, min) {
    const step = (m) => Math.floor(m * 2 + 1e-6) / 2;
    const counts = d3.rollup(quakes, (v) => v.length, (q) => step(q.mag));
    const top = Math.max(min + 2, step(d3.max(quakes, (q) => q.mag) ?? min));
    return d3.range(min, top + 0.25, 0.5).map((from) => ({ from, n: counts.get(from) ?? 0 }));
  }

  // Number of quakes at or above each tenth of a magnitude.
  function cumulativeCounts(quakes, min) {
    const tenth = (m) => Math.round(m * 10) / 10;
    const top = tenth(d3.max(quakes, (q) => q.mag) ?? min);
    const mags = quakes.map((q) => tenth(q.mag)).sort(d3.ascending);
    return d3.range(Math.round(min * 10), Math.round(top * 10) + 1).map((t) => t / 10)
      .map((mag) => ({ mag, n: mags.length - d3.bisectLeft(mags, mag - 1e-9) }));
  }

  // The Gutenberg-Richter b-value: how fast quakes get rarer as they get
  // stronger. Aki's (1965) maximum likelihood estimate, with magnitudes in
  // tenths, assuming every quake from the minimum up is in the catalogue.
  function bValue(quakes, min) {
    const used = quakes.filter((q) => q.mag >= min - 1e-9);
    if (used.length < 50) return null;
    const b = Math.LOG10E / (d3.mean(used, (q) => q.mag) - (min - 0.05));
    return { b, a: Math.log10(used.length) + b * min, n: used.length, error: b / Math.sqrt(used.length) };
  }

  function topRegions(quakes, limit) {
    const groups = d3.rollups(quakes.filter((q) => q.region), (v) => ({ n: v.length, max: d3.max(v, (q) => q.mag) }), (q) => q.region);
    return groups.map(([region, v]) => ({ region, ...v }))
      .sort((a, b) => b.n - a.n || b.max - a.max).slice(0, limit);
  }

  // Running total of energy, in tons of TNT.
  function energySteps(quakes) {
    let total = 0;
    return d3.sort(quakes, (q) => q.time).map((quake) => ({ quake, time: quake.time, total: (total += energyTons(quake.mag)) }));
  }

  return { embedCode, PLACE_KM, findPlace, pastRate, SPEEDS, readSaved, savedHash, KM_PER_DEGREE, waveReach, waveArrival, compareEnergy, cumulativeCounts, bValue, formatDistance, readSettings, viewHash, shakingLabel, nearestBoundary, magnitudeBins, topRegions, energySteps, PERIODS, floorFor, magnitudeChoices, readPeriod, binFor, energyTons, formatTons, distanceKm, depthClass, fold, regionOf, parseQuakes };
})();

if (typeof module !== "undefined") module.exports = Core;
