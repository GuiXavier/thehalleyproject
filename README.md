# The Halley Project

Website about **Halley's Comet**, with a live countdown to its next perihelion (closest approach to the Sun) on **July 28, 2061**.

Live at [thehalleyproject.org](https://thehalleyproject.org), in English and Brazilian Portuguese.

## Pages

- **Home**: live countdown in years, days, hours, minutes and seconds.
- **History**: records of the comet from 240 BCE to 1986.
- **Observation**: when, where and how to see it in 2061.
- **About**: the project's mission and roadmap.

The Portuguese version of each page is in `pt-br/`.

## How It Works

The site is static: plain HTML, CSS and JavaScript, with no build step or dependencies to install. GitHub Pages publishes the `main` branch.

- `js/countdown.js`: the countdown. The target is 2061-07-28 17:16 UTC, the perihelion time given by [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).
- `js/stars.js`: the animated star background.
- `css/style.css`: styles for all pages.

## Running Locally

Pages use absolute paths, so open them through a local server instead of double-clicking the files:

```
python -m http.server 8000
```

Then visit <http://localhost:8000>.

## Ideas for the Future

- Interactive 3D view of the comet's orbit, showing where it is today.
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
