# The Halley Project

Website about **Halley's Comet**, with a live countdown to its next perihelion (closest approach to the Sun) on **July 28, 2061**.

Live at [thehalleyproject.org](https://thehalleyproject.org), in English, Brazilian Portuguese and Spanish.

## Pages

- **Home**: live countdown in years, days, hours, minutes and seconds.
- **History**: records of the comet from 240 BCE to 1986.
- **Observation**: when, where and how to see it in 2061.
- **Orbit**: interactive 3D view of the comet and the planets from 1985 to 2062.
- **About**: the project's mission and roadmap.

English pages are at the root. The other languages are in `pt-br/` and `es/`.

## How It Works

The site is static: plain HTML, CSS and JavaScript, with no dependencies to install. GitHub Pages publishes the `main` branch as it is, so the generated pages are committed too.

- `build.py`: generates every page in every language, and `sitemap.xml`, from the files in `_src/`.
- `js/countdown.js`: the countdown. The target is 2061-07-28 17:16 UTC, the perihelion time given by [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).
- `js/orbit.js`: the 3D orbit page. Halley's positions are in `js/halley-ephemeris.js` and the planets' orbits in `js/planet-ephemeris.js`, both sampled from JPL Horizons (within about 0.0001 AU for Halley and 0.0003 AU for the planets).
- `js/vendor/three.min.js`: the parts of [Three.js](https://threejs.org) 0.188.0 that the orbit page uses, bundled with esbuild (MIT license).
- `js/stars.js`: the animated star background. `js/menu.js`: closes the language menu.
- `css/style.css`: styles for all pages. `css/orbit.css` adds the orbit page.

## Changing Pages and Texts

Do not edit the HTML pages directly: `build.py` would overwrite them. Edit the sources and run it (Python 3.8 or later):

```
python build.py
```

- `_src/text/`: the texts, one file per language.
- `_src/pages/`: the structure of each page, shared by all languages.
- `_src/layout.html`: the parts common to all pages, such as the menu and footer.
- `_src/site.json`: languages, pages and the date each page was last updated.

It writes nothing if a text is missing in some language, if tags do not match the English text, or if a link is broken. Run it after changing CSS or JavaScript too, because page addresses for those files include their version.

To add a language:

1. Copy `_src/text/en.json` to `_src/text/<code>.json` (lowercase, such as `fr.json`) and translate the values, not the keys.
2. Add the language to `_src/site.json`.
3. Run `python build.py`.

In `observation`, `places` can have its own content in each language, because what people can see in 2061 depends on where they live.

## Running Locally

Pages use absolute paths, so open them through a local server instead of double-clicking the files:

```
python -m http.server 8000
```

Then visit <http://localhost:8000>.

## Ideas for the Future

- Timeline of its historical appearances.

## License

This project is licensed under the **Creative Commons Attribution 4.0 International License (CC BY 4.0)**.

You are free to:

- **Share** — copy and redistribute the material in any medium, format, or medium.
- **Adapt** — remix, transform, and build upon the material for any purpose, even commercially.

Under the following terms:

- **Attribution** — You must give appropriate credit, provide a link to the license, and indicate if changes were made. You may do so in any reasonable manner, but not in any way that suggests the licensor endorses you or your use.

For more information, visit [Creative Commons Attribution 4.0 International License (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

![CC BY 4.0](https://mirrors.creativecommons.org/presskit/icons/by.svg) ![CC 4.0](https://mirrors.creativecommons.org/presskit/icons/cc.svg)

Additionally, the metadata for this project is embedded in an **XMP file**, which includes information about the **license** and **attribution**. This XMP file is included with the project to further specify the terms of the license and credit the author, **Paulo Xavier**.

## Contributing

Feel free to fork this project, create a branch, make your changes, and open a pull request if you want to contribute to expanding the project!

---

For questions or suggestions, please open an issue in the GitHub repository.
