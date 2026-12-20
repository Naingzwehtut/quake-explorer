# Quake Explorer

The last 30 days of earthquakes on a realistic, interactive globe, built with D3 and WebGL.

![Quake Explorer](screenshot.jpg)

**[Open the live site](https://naingzwehtut.github.io/quake-explorer/)**

## Run it yourself

Download the repository and open `index.html` in a browser. There is nothing to install or build.

## What it does

- Satellite Earth with terrain shading, city lights, and day and night as of the last update
- Live USGS data, checked every five minutes, with a saved copy used when the feed can't be reached
- Filters for time, magnitude and depth, plus a daily chart you can drag across
- Play replays the selected window, with a ripple as each quake happens
- The address keeps your filters and selected quake, so you can share the exact view
- Download the quakes shown as a CSV file
- Keyboard: Space plays or stops, Escape clears the selection, arrow keys turn the focused globe

## Files

- `src/`: the code, one file per part of the page. `state.js` holds what they share, and `earth.js` is the WebGL Earth.
- `style.css`: layout and colors
- `icon.svg`: the page icon
- `data/earth.js`: Earth imagery, embedded so the page also works as a local file
- `data/world.js`: land shapes, drawn only when the imagery can't be
- `data/snapshot.js`: the saved copy of the earthquake data
- `vendor/`: D3 7 (ISC) and topojson-client 3 (ISC)

## Credits

Earthquake data from the [USGS](https://earthquake.usgs.gov/earthquakes/feed/). Earth imagery from NASA, as packaged in [three-globe](https://github.com/vasturiano/three-globe) (MIT). Land shapes from [world-atlas](https://github.com/topojson/world-atlas) (ISC).
