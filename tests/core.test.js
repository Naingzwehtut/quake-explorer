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
