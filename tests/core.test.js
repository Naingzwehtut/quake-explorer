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
