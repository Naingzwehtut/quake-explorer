// Settings, formatting and the state shared by every file.
const FEED = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson";
const DAY = 864e5;
const CATALOG = "https://earthquake.usgs.gov/fdsnws/event/1/query";
const NEARBY_KM = 100;
const CATALOG_LIMIT = 20000; // the most the USGS returns at once
const ALERT_MAG = 6;
const REFRESH_MS = 5 * 60e3;
const PLAY_MS = 18000; // time taken to replay the full month
const SETTINGS_KEY = "quake-explorer-settings";
// Some browsers block storage, for example in private windows. Settings then
// last until the page is closed.
const stored = (() => { try { return localStorage.getItem(SETTINGS_KEY); } catch { return null; } })();
const settings = Core.readSettings(stored);
const saveSettings = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* see above */ } };
const dist = (km) => Core.formatDistance(km, settings.units);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

const DEPTHS = [
  { id: "shallow", label: () => `Shallow, under ${dist(70)}` },
  { id: "mid", label: () => `${settings.units === "mi" ? "43–186 mi" : "70–300 km"}` },
  { id: "deep", label: () => `Deep, over ${dist(300)}` },
];
// With ?embed in the address, only the globe and the timeline are shown, for
// use inside other websites.
const embedded = new URLSearchParams(location.search).has("embed");
document.documentElement.classList.toggle("embed", embedded);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
// Formats in the reader's time zone, or in UTC when they choose it.
const fmt = (spec) => (settings.utc ? d3.utcFormat : d3.timeFormat)(spec);
const isLive = () => state.period?.id === "live";
const fmtTime = (t) => fmt(isLive() ? "%b %-d, %H:%M" : "%b %-d, %Y, %H:%M")(t);
const fmtN = d3.format(",");
const $ = (id) => document.getElementById(id);
const plural = (n) => `${fmtN(n)} ${n === 1 ? "quake" : "quakes"}`;

const state = {
  period: null, // what is loaded, see Core.readPeriod
  quakes: [], loadedAt: 0, extent: null, range: null, minMag: 4.5,
  depths: new Set(DEPTHS.map((d) => d.id)),
  selected: null, hovered: null, playing: null, home: null, // the reader's position, kept in this page only
  near: null, // when set, only quakes around this one are shown
  listAll: false, showPlates: true,
  closeUp: false, // zoomed in on a place
  query: "", sort: "strongest",
  picked: false, // true once the reader chooses a quake, so it belongs in the link
};
let shown = []; // quakes passing every filter
let colors = {};
const LIST_SHORT = 5, LIST_LONG = 50;
