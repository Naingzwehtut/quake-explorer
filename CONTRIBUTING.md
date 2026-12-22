# Contributing

Problems, ideas and pull requests are all welcome.

## Report a problem or suggest something

[Open an issue](https://github.com/Naingzwehtut/quake-explorer/issues/new/choose). For a problem, include the link from the address bar, because it holds the exact view.

## Change the code

1. Fork and clone the repository. There is nothing to install or build.
2. Open `index.html` in a browser, or serve the folder with `python -m http.server`.
3. Run the tests with `npm test`. They need Node 22 or later.
4. Open a pull request that says what changes for the person using the page.

The table in the [README](README.md#how-the-code-is-organised) shows what each file does. A few things to know:

- The files are plain scripts that share one scope, so the page also works when opened from disk. The order in `index.html` matters.
- Calculations go in `src/core.js`, without touching the page, and need a test.
- A new script must be listed in both `index.html` and `sw.js`. A test checks this.
- Everything must work with a keyboard and on a phone.
- There are no runtime dependencies beyond the copies of D3 and topojson-client in `vendor/`.

## Add a city

Add a line to `data/cities.js` with the name, country, latitude and longitude.
