const test = require("node:test");
const assert = require("node:assert/strict");
globalThis.d3 = require("../vendor/d3.min.js");
const Core = require("../src/core.js");

const feature = (properties = {}, coordinates = [142.4, 38.3, 29]) => ({
  id: "x1", geometry: { coordinates },
  properties: { mag: 5, place: "Somewhere", time: 0, type: "earthquake", url: "https://earthquake.usgs.gov/x", ...properties },
});
const parse = (...features) => Core.parseQuakes({ features });

test("parseQuakes keeps only earthquakes that have a magnitude", () => {
  assert.equal(parse(feature(), feature({ type: "explosion" }), feature({ mag: null })).length, 1);
});

test("parseQuakes rounds magnitudes and fills in missing values", () => {
  const [q] = parse(feature({ mag: 4.4699, place: null, felt: null }, [1, 2, null]));
  assert.deepEqual([q.mag, q.place, q.felt, q.depth], [4.5, "Unknown location", 0, 0]);
});

test("parseQuakes drops links that don't go to the USGS", () => {
  assert.equal(parse(feature({ url: "javascript:alert(1)" }))[0].url, null);
});

test("depthClass splits at 70 and 300 km", () => {
  assert.deepEqual([0, 69.9, 70, 300, 300.1].map(Core.depthClass), ["shallow", "shallow", "mid", "mid", "deep"]);
});

test("regionOf finds the country, state or sea", () => {
  const cases = {
    "295 km ESE of Attu Station, Alaska": "Alaska",
    "10 km NE of The Geysers, CA": "California",
    "near the east coast of Honshu, Japan": "Japan",
    "Fiji region": "Fiji",
    "south of the Fiji Islands": "Fiji Islands",
    "southern East Pacific Rise": "southern East Pacific Rise",
    "12 km S of Delta, B.C., MX": "Mexico",
    "Unknown location": null,
  };
  for (const [place, region] of Object.entries(cases)) assert.equal(Core.regionOf(place), region, place);
});

test("search ignores case and accents and understands state names", () => {
  const [q] = parse(feature({ place: "10 km NE of Pāhala, CA" }));
  assert.ok(q.search.includes(Core.fold("PAHALA")));
  assert.ok(q.search.includes(Core.fold("California")));
});

test("energy grows about 32 times for each whole magnitude", () => {
  assert.ok(Math.abs(Core.energyTons(7) / Core.energyTons(6) - 31.62) < 0.01);
});

test("formatTons uses plain words", () => {
  assert.equal(Core.formatTons(0.42), "under 1 ton");
  assert.equal(Core.formatTons(1), "1 ton");
  assert.equal(Core.formatTons(850), "850 tons");
  assert.equal(Core.formatTons(15_080), "15,000 tons");
  assert.equal(Core.formatTons(1_898_000), "1.9 million tons");
  assert.equal(Core.formatTons(478_000_000), "480 million tons");
});

test("distanceKm matches a known distance", () => {
  const tokyo = { lon: 139.69, lat: 35.69 }, osaka = { lon: 135.5, lat: 34.69 };
  assert.ok(Math.abs(Core.distanceKm(tokyo, osaka) - 397) < 5);
});

const NOW = Date.parse("2026-12-21T10:00Z");
const period = (text) => Core.readPeriod(new URLSearchParams(text), NOW);

test("readPeriod falls back to live for anything invalid", () => {
  for (const text of ["", "period=nope", "start=2011-01-01", "start=x&end=y", "start=2012-01-01&end=2011-01-01",
    "start=1850-01-01&end=1900-01-01", "start=2011-02-31&end=2011-04-01", "start=2030-01-01&end=2031-01-01"])
    assert.equal(period(text).id, "live", text);
});

test("readPeriod includes the whole end day and stops at now", () => {
  const past = period("start=2011-03-01&end=2011-03-31");
  assert.deepEqual([past.id, past.from, past.to], ["custom", Date.parse("2011-03-01Z"), Date.parse("2011-04-01Z")]);
  assert.equal(period("start=2026-12-01&end=2026-12-21").to, NOW);
});

test("every built-in period can be opened from its link", () => {
  for (const { id } of Core.PERIODS) assert.equal(period(`period=${id}`).id, id);
});

test("longer periods start from larger quakes", () => {
  assert.deepEqual([30, 365, 3650, 40000].map(Core.floorFor), [2.5, 4.5, 6, 7]);
});

test("bins get wider as the period grows", () => {
  assert.deepEqual([30, 365, 3650, 40000].map((d) => Core.binFor(d).unit), ["day", "week", "month", "year"]);
});

test("magnitudeBins covers half-magnitude steps without gaps", () => {
  const quakes = [4.5, 4.9, 5, 6.2].map((mag) => ({ mag }));
  assert.deepEqual(Core.magnitudeBins(quakes, 4.5).map((b) => [b.from, b.n]),
    [[4.5, 2], [5, 1], [5.5, 0], [6, 1], [6.5, 0]]);
});

test("topRegions counts regions and skips unknown ones", () => {
  const quakes = ["Japan", "Chile", "Japan", null].map((region) => ({ region, mag: 5 }));
  assert.deepEqual(Core.topRegions(quakes, 5).map((r) => [r.region, r.n]), [["Japan", 2], ["Chile", 1]]);
});

test("energySteps adds up in time order", () => {
  const steps = Core.energySteps([{ time: 2, mag: 6 }, { time: 1, mag: 5 }]);
  assert.deepEqual(steps.map((s) => s.time), [1, 2]);
  assert.ok(Math.abs(steps[1].total - Core.energyTons(5) - Core.energyTons(6)) < 1e-6);
});

test("nearestBoundary measures to the line, not just its points", () => {
  const lines = [{ plates: ["A", "B"], points: [[-10, 0], [10, 0]] }, { plates: ["C", "D"], points: [[0, 40], [5, 40]] }];
  const near = Core.nearestBoundary({ lon: 0, lat: 1 }, lines);
  assert.deepEqual(near.plates, ["A", "B"]);
  assert.ok(Math.abs(near.km - 111.2) < 0.5);
  // Past the end of a line, the distance is to its last point.
  assert.ok(Math.abs(Core.nearestBoundary({ lon: 12, lat: 0 }, lines).km - 222.4) < 0.5);
});

test("the plate data is complete and puts Tohoku near the Pacific boundary", () => {
  globalThis.window = {};
  require("../data/plates.js");
  const { names, lines } = window.PLATES;
  for (const line of lines) for (const code of line.plates) assert.ok(names[code], code);
  const near = Core.nearestBoundary({ lon: 142.37, lat: 38.3 }, lines);
  assert.ok(near.plates.includes("PA") && near.km < 250);
});

test("the offline file list matches the scripts on the page", () => {
  const { readFileSync, existsSync } = require("node:fs");
  const root = `${__dirname}/../`;
  const source = readFileSync(`${root}sw.js`, "utf8");
  const files = new Function("self", `${source}; return FILES;`)({ addEventListener() {} });
  const scripts = [...readFileSync(`${root}index.html`, "utf8").matchAll(/<script src="(.+?)"/g)].map((m) => m[1]);
  for (const script of scripts) assert.ok(files.includes(script), `${script} is missing from sw.js`);
  for (const file of files) assert.ok(existsSync(root + file), `${file} doesn't exist`);
});

test("parseQuakes keeps only known alert levels", () => {
  const [a, b, c] = parse(feature({ alert: "red", tsunami: 1 }), feature({ alert: "<b>", tsunami: 0 }), feature());
  assert.deepEqual([a.alert, a.tsunami, b.alert, b.tsunami, c.alert], ["red", true, null, false, null]);
});

test("shakingLabel names the Mercalli intensity", () => {
  assert.equal(Core.shakingLabel(8.18), "VIII, severe");
  assert.equal(Core.shakingLabel(1.2), "I, not felt");
  assert.equal(Core.shakingLabel(10.4), "X, extreme");
  assert.equal(Core.shakingLabel(null), null);
});

const view = (changes = {}) => ({
  period: { id: "live" }, extent: [0, 30 * 864e5], range: [0, 30 * 864e5], live: true,
  minMag: 4.5, defaultMag: 4.5, depths: ["shallow", "mid", "deep"], allDepths: 3,
  showPlates: true, near: null, query: "", quake: null, ...changes,
});

test("viewHash is empty for the default view", () => {
  assert.equal(Core.viewHash(view()), "");
});

test("viewHash writes only what differs from the default", () => {
  const end = 30 * 864e5;
  assert.equal(Core.viewHash(view({ range: [end - 7 * 864e5, end] })), "#days=7");
  assert.equal(Core.viewHash(view({ range: [864e5, 2 * 864e5] })), "#from=1970-01-02T00:00Z&to=1970-01-03T00:00Z");
  assert.equal(Core.viewHash(view({ minMag: 6, depths: ["deep"], showPlates: false })), "#mag=6&depth=deep&plates=off");
  assert.equal(Core.viewHash(view({ query: "Pāhala & co", quake: "us1" })), "#q=P%C4%81hala%20%26%20co&quake=us1");
});

test("viewHash names the period, and a custom one by its dates", () => {
  const past = { extent: [1, 2], range: [1, 2], live: false };
  assert.equal(Core.viewHash(view({ ...past, period: { id: "tohoku-2011" } })), "#period=tohoku-2011");
  assert.equal(Core.viewHash(view({ ...past, period: { id: "custom", start: "2010-06-01", end: "2010-06-10" } })),
    "#start=2010-06-01&end=2010-06-10");
});

test("a link written by viewHash reads back as the same period", () => {
  const custom = { id: "custom", start: "2010-06-01", end: "2010-06-10" };
  const hash = Core.viewHash(view({ period: custom, extent: [1, 2], range: [1, 2], live: false }));
  const read = Core.readPeriod(new URLSearchParams(hash.slice(1)), NOW);
  assert.deepEqual([read.id, read.start, read.end], ["custom", "2010-06-01", "2010-06-10"]);
});

test("every script on the page exists and is valid JavaScript", () => {
  const { readFileSync } = require("node:fs");
  const { Script } = require("node:vm");
  const root = `${__dirname}/../`;
  const scripts = [...readFileSync(`${root}index.html`, "utf8").matchAll(/<script src="(.+?)"/g)].map((m) => m[1]);
  assert.ok(scripts.length > 10);
  for (const file of [...scripts, "sw.js"]) assert.doesNotThrow(() => new Script(readFileSync(root + file, "utf8"), { filename: file }), file);
});

test("shared files load before the files that use them", () => {
  const { readFileSync } = require("node:fs");
  const order = [...readFileSync(`${__dirname}/../index.html`, "utf8").matchAll(/<script src="(.+?)"/g)].map((m) => m[1]);
  const before = (a, b) => assert.ok(order.indexOf(a) < order.indexOf(b), `${a} must come before ${b}`);
  for (const file of order.filter((f) => f.startsWith("src/") && f !== "src/core.js")) before("src/core.js", file);
  before("vendor/d3.min.js", "src/core.js");
  before("src/state.js", "src/globe.js");
  before("data/plates.js", "src/globe.js");
  assert.equal(order.at(-1), "src/main.js");
});

test("search finds countries by their current and former names", () => {
  const [turkey, burma] = parse(feature({ place: "26 km ENE of Nurdağı, Turkey" }), feature({ place: "Myanmar" }));
  assert.ok(turkey.search.includes(Core.fold("Türkiye")) && turkey.search.includes("turkey"));
  assert.ok(burma.search.includes("burma"));
});

test("formatDistance rounds and converts to miles", () => {
  assert.equal(Core.formatDistance(1234.4, "km"), "1,234 km");
  assert.equal(Core.formatDistance(100, "mi"), "62 mi");
  assert.equal(Core.formatDistance(0.4, "km"), "under 1 km");
});

test("readSettings keeps only valid choices", () => {
  assert.deepEqual(Core.readSettings('{"units":"mi","utc":true,"alerts":true}'), { units: "mi", utc: true, alerts: true, speed: 1 });
  assert.deepEqual(Core.readSettings('{"units":"feet","utc":"yes"}'), { units: "km", utc: false, alerts: false, speed: 1 });
  assert.deepEqual(Core.readSettings("not json"), { units: "km", utc: false, alerts: false, speed: 1 });
  assert.deepEqual(Core.readSettings(null), { units: "km", utc: false, alerts: false, speed: 1 });
});

test("readSettings keeps a replay speed the page offers", () => {
  assert.equal(Core.readSettings('{"speed":4}').speed, 4);
  assert.equal(Core.readSettings('{"speed":1000}').speed, 1);
});

test("bValue recovers the slope of a Gutenberg-Richter sample", () => {
  // Ten times fewer quakes for each step up in magnitude means b = 1.
  const quakes = [];
  for (let m = 4.5; m < 7.05; m += 0.1) {
    const n = Math.round(10000 * 10 ** -(m - 4.5)) - Math.round(10000 * 10 ** -(m + 0.1 - 4.5));
    for (let i = 0; i < n; i++) quakes.push({ mag: Math.round(m * 10) / 10 });
  }
  const b = Core.bValue(quakes, 4.5);
  assert.ok(Math.abs(b.b - 1) < 0.05, `b was ${b.b}`);
  assert.equal(b.n, quakes.length);
});

test("bValue needs enough quakes", () => {
  assert.equal(Core.bValue([{ mag: 5 }, { mag: 6 }], 4.5), null);
});

test("cumulativeCounts counts quakes at or above each step", () => {
  const rows = Core.cumulativeCounts([{ mag: 4.5 }, { mag: 4.6 }, { mag: 5.04 }], 4.5);
  assert.deepEqual(rows.slice(0, 2), [{ mag: 4.5, n: 3 }, { mag: 4.6, n: 2 }]);
  assert.deepEqual(rows.at(-1), { mag: 5, n: 1 });
});

test("compareEnergy puts a quake beside Tōhoku 2011", () => {
  assert.equal(Core.compareEnergy(9.1), null);
  assert.equal(Core.compareEnergy(7.1), "Tōhoku 2011 (M9.1) released 1,000 times more");
  assert.equal(Core.compareEnergy(5.1), "Tōhoku 2011 (M9.1) released 1 million times more");
  assert.equal(Core.compareEnergy(9.5), "4 times more than Tōhoku 2011 (M9.1)");
});

test("waves reach further with time, and stop at the core's shadow", () => {
  assert.equal(Core.waveReach("P", 0), 0);
  assert.equal(Math.round(Core.waveReach("P", 608)), 60);
  assert.equal(Math.round(Core.waveReach("S", 1103)), 60);
  assert.equal(Core.waveReach("P", 900), null);
  for (let t = 10; t < 800; t += 10) {
    assert.ok(Core.waveReach("P", t) > Core.waveReach("P", t - 10));
    assert.ok(Core.waveReach("P", t) > Core.waveReach("S", t));
  }
});

test("waveArrival is the reverse of waveReach", () => {
  const km = 60 * Core.KM_PER_DEGREE;
  assert.equal(Math.round(Core.waveArrival("P", km)), 608);
  assert.equal(Core.waveArrival("P", 15000), null);
});

test("readSaved skips damaged entries and fills in the depth class", () => {
  const good = { id: "us1", place: "Somewhere", mag: 6, time: 1e12, depth: 100, lat: 1, lon: 2 };
  assert.deepEqual(Core.readSaved(JSON.stringify([good, { id: "us2" }, null])), [{ ...good, cls: "mid" }]);
  for (const text of [null, "not json", "{}", "null"]) assert.deepEqual(Core.readSaved(text), []);
});

test("savedHash opens a period that holds the quake", () => {
  const now = Date.UTC(2026, 11, 22);
  assert.equal(Core.savedHash({ id: "us1", time: now - 864e5 }, now), "#mag=2.5&quake=us1");
  const old = Core.savedHash({ id: "a b", time: Date.UTC(2011, 2, 11) }, now);
  assert.equal(old, "#start=2011-03-04&end=2011-03-18&mag=2.5&quake=a%20b");
  const first = Core.savedHash({ id: "x", time: Date.UTC(1900, 0, 3) }, now);
  assert.ok(Core.readPeriod(new URLSearchParams(first.slice(1)), now).id === "custom");
});

test("findPlace accepts a city with or without its country, accents or coordinates", () => {
  globalThis.window = {};
  require("../data/cities.js");
  const { CITIES } = window;
  assert.equal(Core.findPlace("tokyo", CITIES).name, "Tokyo, Japan");
  assert.equal(Core.findPlace("Lima, Peru", CITIES).name, "Lima, Peru");
  assert.equal(Core.findPlace("bogota", CITIES).name, "Bogotá, Colombia");
  assert.deepEqual(Core.findPlace("-12.5, 100", CITIES), { name: "", lat: -12.5, lon: 100 });
  for (const text of ["", "Atlantis", "95, 10"]) assert.equal(Core.findPlace(text, CITIES), null);
  assert.equal(new Set(CITIES.map((c) => c.name)).size, CITIES.length);
  for (const c of CITIES) assert.ok(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180, c.name);
});

test("a place in a link survives a round trip, and a bad one is ignored", () => {
  const place = Core.readPeriod(new URLSearchParams({ place: "35.68,139.69", name: "Tokyo, Japan" }), NOW);
  assert.deepEqual([place.id, place.floor, place.lat, place.name], ["place", 5, 35.68, "Tokyo, Japan"]);
  const hash = Core.viewHash(view({ period: place, live: false, minMag: 5, defaultMag: 5 }));
  assert.deepEqual(Core.readPeriod(new URLSearchParams(hash.slice(1)), NOW), place);
  for (const bad of ["91,0", "1", "a,b", ","]) assert.equal(Core.readPeriod(new URLSearchParams({ place: bad }), NOW).id, "live");
});

test("pastRate says how often strong quakes came", () => {
  const now = Date.UTC(2023, 0, 1), at = (year, mag = 6) => ({ mag, time: Date.UTC(year, 5, 1) });
  assert.equal(Core.pastRate([at(1950), at(2000, 5.9)], now), "No quake of M6 or more since 1973.");
  assert.equal(Core.pastRate([at(1990)], now), "One quake of M6 or more since 1973.");
  assert.equal(Core.pastRate([at(1980), at(1990), at(2000), at(2010), at(2020)], now), "5 quakes of M6 or more since 1973, about once every 10 years on average.");
  assert.equal(Core.pastRate(Array.from({ length: 150 }, () => at(2000)), now), "150 quakes of M6 or more since 1973, about 3 times a year on average.");
});

test("embedCode can't be broken by what is in the address", () => {
  const code = Core.embedCode('https://x.test/?embed#q=a&b="><script>', "T");
  assert.ok(code.includes('src="https://x.test/?embed#q=a&amp;b=&quot;>&lt;script>"'));
});

test("damaged place names are repaired only when they are known", () => {
  const name = (place) => parse(feature({ place }))[0];
  assert.equal(name("5 km SSE of ?iso, Japan").place, "5 km SSE of Ōiso, Japan");
  assert.equal(name("?funato, Japan").place, "Ōfunato, Japan");
  assert.ok(name("26 km ENE of Nurda??, Turkey").search.includes("nurdag"));
  assert.equal(name("9 km W of Zz?z, Japan").place, "9 km W of Zz?z, Japan");
  assert.equal(name("Is this near Lima, Peru").place, "Is this near Lima, Peru");
});
