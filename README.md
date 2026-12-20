# Quake Explorer

The last 30 days of earthquakes on a realistic, interactive globe, built with D3 and WebGL.

![Quake Explorer](screenshot.jpg)

## Run it

Download the repository and open `index.html` in a browser. There is nothing to install or build.

## What it does

- Satellite Earth with terrain shading, city lights, and day and night as of the last update
- Live USGS data, with a saved copy used when the feed can't be reached
- Filters for time, magnitude and depth, plus a daily chart you can drag across
- Play replays the selected window, with a ripple as each quake happens

## Files

- `app.js`: data, quake dots, timeline, list and filters
- `earth.js`: the WebGL Earth
- `style.css`: layout and colors
- `data/earth.js`: Earth imagery, embedded so the page also works as a local file
- `data/world.js`: land shapes, drawn only when the imagery can't be
- `data/snapshot.js`: the saved copy of the earthquake data
- `vendor/`: D3 7 (ISC) and topojson-client 3 (ISC)

## Credits

Earthquake data from the [USGS](https://earthquake.usgs.gov/earthquakes/feed/). Earth imagery from NASA, as packaged in [three-globe](https://github.com/vasturiano/three-globe) (MIT). Land shapes from [world-atlas](https://github.com/topojson/world-atlas) (ISC).
