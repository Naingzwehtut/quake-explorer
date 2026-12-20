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
