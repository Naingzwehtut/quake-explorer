# Quake Explorer

Earthquakes since 1900 on a realistic, interactive globe, built with D3 and WebGL.

[![Tests](https://github.com/Naingzwehtut/quake-explorer/actions/workflows/test.yml/badge.svg)](https://github.com/Naingzwehtut/quake-explorer/actions/workflows/test.yml)

**[Open the live site](https://naingzwehtut.github.io/quake-explorer/)**

![The 2011 Tōhoku earthquake in Quake Explorer](screenshot.jpg)

## Who it's for

- **Anyone curious about where they live:** see every M5+ quake recorded within 300 km of a city since 1900, such as [Tokyo](https://naingzwehtut.github.io/quake-explorer/#place=35.68,139.69&name=Tokyo%2C%20Japan)
- **Teachers and students:** plate boundaries, seismic waves, aftershocks and the Gutenberg-Richter law, all with real data
- **Writers and website owners:** link to an exact view, save a picture, or [embed the globe](#embed-it)

It is free, has no ads or tracking, and needs no account.

> Quake Explorer shows earthquakes after they happen. It is not a warning system, and past quakes don't predict future ones. For warnings, follow your local authorities.

## What it does

- **Live:** the past 30 days from the USGS, checked for new quakes every five minutes
- **History:** any dates since 1900, with famous earthquakes such as [Tōhoku 2011](https://naingzwehtut.github.io/quake-explorer/#period=tohoku-2011) and [every M7 since 1900](https://naingzwehtut.github.io/quake-explorer/#period=m7-1900) built in
- **Near a city:** the earthquake history around 295 cities, or any latitude and longitude, and how often strong quakes have come
- **Safety:** what to do during and after an earthquake, based on official guidance
- **Globe:** satellite Earth with terrain shading, city lights, and day and night
- **Plates:** tectonic plate boundaries, which can be switched off
- **Details:** energy, nearest plate boundary, depth, nearby quakes and felt reports for any quake
- **Aftershocks:** a chart of the quakes around any quake, and a filter to show only those
- **Seismic waves:** watch a quake's P and S waves spread over the globe, timed with the IASP91 Earth model
- **Saved quakes:** keep a list of your own, stored only in your browser
- **Nearest to you:** sort by distance from your location, which never leaves the page
- **Alerts:** a notification for each new M6+ quake while the page is open
- **Settings:** kilometres or miles, your time zone or UTC, remembered between visits
- **Gutenberg-Richter chart:** how quickly quakes get rarer with size, with the b-value estimated from the data
- **Analysis:** charts of magnitude, place, depth and energy for the quakes being shown
- **Filters:** search by place, or narrow by time, magnitude and depth
- **Replay:** Play runs through the selected window at the speed you choose, with a ripple as each quake happens
- **Sharing:** the address always holds the exact view, and the quakes shown can be saved as CSV, or the globe as an image
- **App:** install it from the browser; it also opens without a connection, with saved data

Keyboard: press <kbd>?</kbd> on the page for help and the full list of shortcuts.

## Embed it

Set up the view you want, then choose **Embed on your website** at the bottom of the page and paste the code. It looks like this:

```html
<iframe src="https://naingzwehtut.github.io/quake-explorer/?embed#period=tohoku-2011" title="Quake Explorer" width="100%" height="480" style="border:0" loading="lazy"></iframe>
```

## How accurate it is

- Magnitudes, places, depths and alerts come straight from the [USGS](https://earthquake.usgs.gov/). The USGS often revises recent quakes.
- Worldwide records are dependable for M5 and over from about the 1970s. Before that, many smaller quakes are missing.
- Energy is estimated from the magnitude alone.
- Wave times come from the IASP91 Earth model and assume a shallow quake, so they are less exact for deep ones.

## Run it yourself

Download the repository and open `index.html` in a browser. There is nothing to install or build.

To run the tests, use Node 22 or later:

```
npm test
```

## Contribute

Problems and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## How the code is organised

| File | What it holds |
| --- | --- |
| `src/core.js` | Calculations with no page access, covered by `tests/` |
| `src/state.js` | Settings and the state the other files share |
| `src/data.js` | Loading from the USGS, refreshing, and the offline fallback |
| `src/earth.js` | The WebGL Earth |
| `src/globe.js` | Quake dots, rotation and zoom |
| `src/waves.js` | The seismic waves of one quake |
| `src/timeline.js` | The bar chart and its draggable window |
| `src/list.js`, `src/detail.js` | The right-hand column |
| `src/analysis.js` | The charts below the globe |
| `src/image.js` | Saving the globe as a picture |
| `src/links.js` | Reading and writing the address |
| `src/controls.js` | Filters, replay, shortcuts, location and CSV |
| `sw.js` | Offline use. List any new script here; a test checks it. |

The files are plain scripts rather than modules, because browsers block modules on pages opened from disk.

`data/` holds the Earth imagery, plate boundaries, land shapes for browsers without WebGL 2, and a saved copy of the live feed. `vendor/` holds D3 7 and topojson-client 3.

## About the data

- Quakes smaller than about M4.5 are reported mostly for the United States.
- Longer periods start from larger quakes, to keep them to a few thousand.
- Records from the early 1900s are less complete and less precise than recent ones.
- Energy is estimated from the magnitude with the Gutenberg-Richter relation.

## Credits

Earthquake data from the [USGS](https://earthquake.usgs.gov/). Earth imagery from NASA, as packaged in [three-globe](https://github.com/vasturiano/three-globe) (MIT). Plate boundaries from the PB2002 model by Peter Bird (2003), [converted by Hugo Ahlenius, Nordpil](https://github.com/fraxen/tectonicplates), under the [Open Data Commons Attribution License](https://opendatacommons.org/licenses/by/1-0/). Land shapes from [world-atlas](https://github.com/topojson/world-atlas) (ISC). D3 and topojson-client are ISC.

## License

The code is under the [MIT License](LICENSE). The data and libraries in `data/` and `vendor/` keep their own licenses, listed under Credits.
