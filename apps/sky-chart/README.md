# sky-chart

Calculate, visualise in 3D and understand a natal chart (astral chart) for any date between 1 January 1900 and 31 December 2030. Static single-page application: every computation runs in the browser, no backend, no data sent anywhere. The interface is in French. Behaviour, rule by rule: [docs/functional-specification.md](docs/functional-specification.md). Design and rationale: [docs/architecture.md](docs/architecture.md).

| | |
|---|---|
| Stack | Node.js 26, TypeScript, React 19, Vite, Three.js, Astronomy Engine, Vitest, ESLint |
| Runtime | NGINX (unprivileged) serving static files on port `8080` |
| Image | `ghcr.io/alexbosch3000/tools/sky-chart` |
| Live | https://alexbosch3000.github.io/tools/ (GitHub Pages, deployed from `main`) |
| CI/CD | [`.github/workflows/app-sky-chart.yml`](../../.github/workflows/app-sky-chart.yml) |

## Features

| View | What it shows |
|---|---|
| Explorer en 3D | The celestial sphere around the Earth, built in six steps (bodies, ecliptic and zodiac, horizon and angles, houses, aspects, free view) with explanations computed from the chart. Every circle is named in the scene (equator, ecliptic, horizon, meridian) and a legend under the view gives the colour of each layer; in the free view the legend toggles the layers. Camera presets: overview, facing the ecliptic, from the birth place; sky-fixed or horizon-fixed frame. |
| Carte du ciel | Chart wheel, positions to the arc second (sign, house, speed, altitude, dignity), angles and cusps, aspect grid. A body less than 1° from a cusp is flagged (`III ≈ IV`): programs place it differently. Bi-wheel in transit mode. |
| Aspects | The aspects of one body, or only those that link the bodies picked, in a list or on the wheel, which then draws nothing else. One card per aspect, tightest first: strength, orb, sign and house of both ends, how the two signs relate, meaning; it flags an aspect out of sign and a body close to a cusp. The figures of the chart (T-square, grand trine...) pick their planets in one click. |
| Système solaire | Heliocentric view with one coloured orbit per planet (to scale), the Moon's orbit around the Earth (distance exaggerated 60 times), the zodiac ring and the geocentric lines of sight: retrograde motion as a perspective effect. Legend under the view. |
| Analyse | A guided reading in the order of the reading contract, without AI. First the personality traits, each with the facts it rests on, and a map of those that contradict or reinforce each other. Then eight steps, from the reliability of the data to the synthesis: angles, ruler of the chart, Sun, Moon and Ascendant, balances, dominants, planets with their aspects and figures. Then twelve life themes: what colours each one, what agrees and what disagrees, and the tensions of the chart with what balances them. The diagrams speak in everyday words and unfold the astrological facts on demand. Without a birth time, each section says what it leaves out. |
| Dominantes | Planets ranked by a weighted, explainable score over four families: angularity (distance to the angles, house type), aspects (orb decay, figures), rulerships (rulers of the angles and luminaries, dispositors, mutual receptions) and dignities (domicile, exaltation, triplicity, term, face, debilities, motion, Sun). Three profiles (40/25/25/10 hypothesis, traditional with Lilly's points, modern), weight sliders and the main orbs; a profile is copied, downloaded or imported as validated JSON and identified by a fingerprint. Stacked bars with a table view, every contribution with its data, the angle orbs on the wheel, the dispositor graph and a comparison with another profile. Method: [docs/dominance.md](docs/dominance.md). |
| Évolution | Sensitivity of the Ascendant, Midheaven, Moon and houses to the birth time; planetary longitudes over time with retrograde loops; dated events (ingresses, stations, angle changes, house ingresses and exact transits). |
| Apprendre | The five levels of the data, from what is declared to what is interpreted, followed on the Sun of the chart; A-to-Z course linked to the views, glossary, precision and limits. |
| Exporter (header button) | The whole chart as Markdown (to read or paste into an AI assistant) or JSON, copied or downloaded: birth data and time zone, angles, cusps with their rulers, positions (sign, degree, house, speed, latitude, declination, distance, altitude, dignity), aspects with orb and phase, figures, elements, modes and hemispheres, Moon phase, ruler of the Ascendant, tensions with what balances them, reading conventions. Each value carries its [level](docs/functional-specification.md#levels-of-the-data). Options: the levels exported (the words of the application, level 4, are left out by default, so that the assistant interprets the data itself), the dominant planets of the natal chart with the current profile (contributions, scale of the profile, dispositors) and their scores under each shipped profile, the displayed moment read against the natal houses, transit events for the next 3 or 12 months, an analysis prompt for an AI assistant, included by default, that imposes one plan (a portrait of the person and their personality traits first, each trait with the figure or the aspect it rests on, and the traits that contradict or reinforce each other, each link with the figure or the aspect it comes from, then a reading in eight steps and twelve themes), covers the natal chart only and forbids recomputing any value: see [Analysis prompt](#analysis-prompt). |

The time bar moves the displayed moment by steps (minute to year), plays it forward or backward at 1 min/s to 1 year/s, or jumps to a date. It is attached under the animated picture (sphere, wheels, solar system) and stays on screen when the page scrolls; in the other views it runs along the bottom of the screen. On a phone, *Options* unfolds the secondary controls: range of the slider, mode, jump to a date. Two modes: *Thème recalculé* recomputes the whole chart for the moment at the birth place (the houses turn once a day); *Transits* keeps the natal chart and moves the current planets around it. Keyboard: `Space` play/pause, `←`/`→` one step, `Home` back to birth.

Birth input: *Nouveau thème* opens a blank form (the summary in the header edits the current birth instead); place search over GeoNames (cities over 15,000 inhabitants worldwide, over 1,000 in French-speaking countries) or coordinates (`48.85, 2.35`, `48°51'N 2°21'E`); time zone detected from the coordinates, historical IANA offsets with daylight-saving gaps and overlaps reported, manual UTC offset or local mean time when the database is wrong for the period. A notice proposes the right offset for births in Alsace and Moselle before 1919 and in the unoccupied zone of France from 1940 to 1942, which did not follow the clocks of Paris.

Settings: house system (Placidus, Koch, Porphyry, Regiomontanus, Campanus, equal, whole sign), true or mean node, mean or true Lilith, displayed bodies and points (planets, Chiron, node, Lilith, Part of Fortune), aspects, orb set (SkyChart's own, Astrotheme's or Astro.com's) and tolerance, wheel orientation, 3D layers and latitude exaggeration.

## Usage

```bash
make install     # npm ci
make run         # dev server on http://localhost:5173
make ci          # lint (tsc, ESLint, import cycles), test, audit, build: same checks as CI
make compare-site  # compare the published site with Astrotheme and Astro.com
make image       # build the container image sky-chart:local
make image-run   # serve the image on http://localhost:8080
make smoke       # start the hardened image and check /healthz
```

`make test` includes seven browser tests: the 3D rendering ([`e2e/render.test.js`](e2e/render.test.js)), which counts the pixels of the legend colours at each construction step, so that a layer that stops being drawn fails the build; the time bar ([`e2e/timebar.test.js`](e2e/timebar.test.js)), whose play button must stay on screen from phone to desktop; the width of the pages ([`e2e/phone.test.js`](e2e/phone.test.js)), which must not exceed the screen of a phone; the birth form ([`e2e/birthForm.test.js`](e2e/birthForm.test.js)), whose place and offset must be the ones written in it; what the texts of the views announce ([`e2e/views.test.js`](e2e/views.test.js)); saving and copying over plain HTTP ([`e2e/plainHttp.test.js`](e2e/plainHttp.test.js)), as on a NAS; and the comparison below on two charts. They use `CHROME_PATH`, or an installed Chrome; without a browser they are skipped, except in CI (`CI=true`), where GitHub's Ubuntu runners provide Chrome.

## Configuration

| Variable | Scope | Default | Description |
|---|---|---|---|
| `BASE_PATH` | build time (`make build BASE_PATH=/tools/`) | `/` | Public path the app is served from, for a deployment under a sub-path. |
| `IMAGE_TAG` | `docker-compose.yml` | `latest` | Image tag to run; use a `sha-<commit>` tag to pin a version. |
| `HOST_PORT` | `docker-compose.yml` | `8083` | Port published on the Docker host. |

## Installation

[`docker-compose.yml`](docker-compose.yml) runs the published image with the same hardening as `make image-run` (read-only filesystem, no capabilities, log rotation). Install it on a Synology NAS as [docs/installation.md](../../docs/installation.md) describes; no folder needs to be created. It then answers on `http://<nas>:8083` (`HOST_PORT`), and Docker reports its health in Container Manager from `GET /healthz`. To reach it from outside the local network, follow [Expose an app over HTTPS](../../docs/installation.md#expose-an-app-over-https), to port `8083`.

The same site is published on GitHub Pages (https://alexbosch3000.github.io/tools/). Charts and settings stay in each browser's `localStorage`, separately for the NAS and for GitHub Pages.

## Operations

| Endpoint | Purpose |
|---|---|
| `GET /healthz` | Liveness and readiness probe, returns `{"status":"UP"}`. Not logged. |
| `GET /*` | Application; unknown paths fall back to `index.html`. |

- Access logs: one JSON object per request on stdout; errors on stderr.
- The container runs as UID `101` and works with a read-only root filesystem when `/tmp` is writable (`emptyDir` on Kubernetes).
- Security headers (CSP without inline scripts, `nosniff`, referrer and permissions policies) are defined in [`nginx/security-headers.conf`](nginx/security-headers.conf). Text assets are served gzip-compressed.
- GitHub Pages sends none of these headers: the build also writes the same Content Security Policy, without `frame-ancestors`, into a `<meta>` tag of `index.html` ([`scripts/csp-plugin.js`](scripts/csp-plugin.js)). The `app-sky-chart` workflow owns the repository's Pages site; see [Hand over GitHub Pages](../../docs/deployment.md#hand-over-github-pages).
- Fingerprinted files under `/assets/` are cached for one year; `index.html` is always revalidated, so a new deployment is picked up on the next page load.
- First load: about 380 kB compressed for the application, Chiron's table and the history of the time zones included; the list of places (about 530 kB compressed) and the time-zone lookup (about 30 kB) load only when the birth form needs them. On a first visit this form opens by itself, so the list of places loads at once. The 3D views need WebGL; without it they show a notice and the other views keep working.

## Data

- The current chart, the saved charts and the settings, including the dominance profile and the profile compared with, live in the browser under the `localStorage` key `sky-chart:v1`, validated on every read. Clearing site data deletes them; they are not shared across browsers or devices.
- *Exporter* builds the file in the browser and sends it nowhere; it contains the birth data, so handle it like the link below. The JSON layout is versioned (`format: "sky-chart-export"`, `version: 1`) and the reading conventions travel inside the file (`notes`), so an export stays interpretable on its own.
- A dominance profile file (`format: "sky-chart-dominance-config"`, `version: 1`) holds only method parameters, never birth data; an imported file is validated field by field and out-of-range values are reported and replaced by the defaults.
- *Partager* copies a link carrying the birth data in the URL fragment (`#t=...`, base64url JSON). Browsers never send the fragment to the server, but whoever receives the link reads the birth data: share it knowingly. The fragment is removed from the address bar once read.

## Analysis prompt

The prompt sent with an export is made of two files, joined when the export is built:

| File | Content | Change it when |
|---|---|---|
| [`readingContract.fr.md`](src/export/readingContract.fr.md) | Plan of the reading, rules, thresholds, factors of each theme | The reading itself must change, for every assistant |
| [`aiPrompt.fr.md`](src/export/aiPrompt.fr.md) | How to read this export in a chat: section names, what may be counted, format, glyphs. Blocks between `<!-- with doctrine -->` or `<!-- without doctrine -->` and `<!-- end -->` are sent only when they match the export | The export or the way a chat handles it changes |

The contract is shared with the `natal-chart-reading` skill, kept in another repository, which holds a copy of the file and compares it with the one on `main`. After a change to the contract, update that copy. The skill also takes the tensions and the figures from the export (`reading`, `patterns`), and the traits and their links when level 4 is ticked. From its version 0.11, it accepts the default export and needs level 3. After a change to these fields, update its copy of the schema.

An assistant with the skill reads the Markdown export or the JSON one, and ignores the prompt; any other assistant reads the Markdown export with the prompt. The skill finds the Markdown tables by the titles of their sections and columns: after a change to one of them, update its reader, `scripts/markdown_export.py`.

The prompt follows the options of the export, so the assistant never has to find out what it received:

| Option | Ticked | Not ticked |
|---|---|---|
| Level 4, interpretation | Start from the traits, the links and the words of the application | Method to draw them from the facts, with the rules of the contract |
| Level 3, doctrine | Copy the rulers, the balances and the order of the tensions | Tables of the signs, rulers and exaltations, and the rules to rank the tensions |
| Dominants | How to compare the profiles | No ranking: write that it is not available, invent no score |
| Displayed moment, events | Leave these sections out of the reading | Nothing |

## Accuracy

| Quantity | Source | Checked against the Swiss Ephemeris |
|---|---|---|
| Sun, Moon, planets (apparent geocentric, true ecliptic of date) | [Astronomy Engine](https://github.com/cosinekitty/astronomy) (VSOP87, Brown lunar theory, Pluto by numerical integration) | within 0.33' (0.006°) |
| True node (osculating), mean node, mean Lilith (mean apogee projected on the ecliptic) | Lunar state vector; Meeus, *Astronomical Algorithms*, with nutation | within 0.7', 0.01', 0.02' |
| True Lilith (apogee of the osculating lunar orbit) | Lunar state vector of Astronomy Engine, its distance scaled to JPL DE421 | median 0.7', 3' in 99 % of cases, maximum 4.9' (median 0.5' against DE421 itself): the osculating apogee magnifies the small differences between lunar theories, so sites can show an arcminute or two more or less |
| Chiron | [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) table every 10 days, cubic interpolation | within 0.0005° of Horizons between the table rows (not in the Swiss Ephemeris fixtures) |
| Ascendant, Midheaven, cusps of every house system | Formulas of the Swiss Ephemeris, ported | within 0.05' (0.001°) |
| Dates of events | Search on the longitudes above | Written to the minute, to the hour or as a date alone, from the speed of the body at that moment. Median and largest gap: 0.3 and 9 minutes, 5 and 54 minutes, half an hour and 8 hours (Neptune) |

Gaps are the largest ones over 3,000 random charts from 1900 to 2030, 585 of them inside the polar circles, over 20,000 instants for the true Lilith and over 2,800 events for the dates.

The reference values in [`src/astro/fixtures/swisseph.json`](src/astro/fixtures/swisseph.json) cover 1905 to 2029 and both hemispheres, including both polar circles. They were produced with pyswisseph 2.10.3.2 by [`scripts/swisseph-fixtures.py`](scripts/swisseph-fixtures.py), an offline tool that CI does not run: `uv run --no-project --with pyswisseph==2.10.3.2 python scripts/swisseph-fixtures.py > src/astro/fixtures/swisseph.json` regenerates the file identically.

Charts of fictitious people check the same quantities against two sites in wide use. Each file keeps the request (name, local date and time, place) and everything the site displayed:

| Site | Charts | Result |
|---|---|---|
| Astrotheme ([`astrotheme.json`](src/astro/fixtures/astrotheme.json)) | 9, copied by hand | Same UT instant (for Lyon in 1940 and Strasbourg in 1905 once the notice is accepted), positions and cusps within the rounding of the site, same houses once its rule is applied (a body is counted in the next house from 1° before it, 2° before the Ascendant and the Midheaven), same 280 aspects with its orb set. One difference: inside the polar circle the site shows the setting point as the Ascendant |
| Astro.com ([`astrodienst.json`](src/astro/fixtures/astrodienst.json)) | 5, from its data sheets | Same UT instant, with the same reserve, and same houses, longitudes within 11", cusps within 0.5", same 248 aspects with its orb set, all applying or separating as the site says |

`make test` compares the calculations with these charts. `make compare-site` replays them on a running site, in less than a minute: it fills the birth form, chooses the settings of the reference site, reads the JSON export and prints a report. Each chart is entered twice:

- with the coordinates and the UTC offset of the reference site: every value must agree;
- with the city chosen in the list, as a user does: the UT instant and the bodies must agree. The list does not put a city exactly where the reference site does (up to 4.4' for Buenos Aires), which moves the cusps by up to 7' (Tromsø). One minute of birth time moves the Midheaven by about 15'.

```bash
make compare-site                                    # the published site
make compare-site SITE_URL=http://localhost:5173/    # the current code, with `make run` in another terminal
```

`node e2e/compare-site.js <url>` exits with 0 when every chart agrees, 1 when a value differs, 2 when the comparison could not run (no browser, site unreachable, interface changed). It needs `make install` and a browser, as the browser tests do. The `compare` job of the `app-sky-chart` workflow runs it after each deployment and shows the report in the summary of the run; *Re-run jobs* on that job replays it without a workstation.

To add a reference chart: copy what the site displays into its fixture, with a fictitious person, then name its city in `PLACES` ([`e2e/siteComparison.js`](e2e/siteComparison.js)). Tolerances and conventions are in [`src/astro/fixtures/compare.ts`](src/astro/fixtures/compare.ts).

Limits:

- Tropical zodiac and geocentric positions only; no sidereal zodiac, no asteroids other than Chiron.
- Positions are truncated (to the minute on the wheel, to the second in the tables), as in printed ephemerides: a site that rounds to the minute can show one minute more.
- Placidus and Koch are undefined inside the polar circles: Porphyry is used and the interface says so.
- Legal time comes from the IANA database: the browser's, and before 1970 the complete history of the 108 zones that browsers merge with a neighbour (Stockholm with Berlin, for example), generated by [`scripts/zone-history.py`](scripts/zone-history.py). The database describes one city per zone: before 1970 a region of the same country can have followed another time. France has a notice; elsewhere (Poland, Romania, Ukraine, local daylight time in the United States), check the UT instant shown in the birth form and use a manual offset when needed.
- The time zone of typed coordinates comes from simplified boundaries, which can be wrong near a border: check the zone shown. The places of the list do not have this limit ([`scripts/city-zones.mjs`](scripts/city-zones.mjs) corrects 357 of them).
- In 3D, latitudes are exaggerated by default (setting), the Moon's distance and planet sizes are not to scale, and the far star field is decorative; the 40 bright stars are placed from their J2000 coordinates, precessed to the date.
- Astrology is a symbolic tradition without demonstrated predictive power; the texts are traditional keywords, not personalised interpretations.

## Third-party data

| Data | Licence |
|---|---|
| Places: [GeoNames](https://www.geonames.org) via `all-the-cities`, embedded at build time | CC BY 4.0, credited in the page footer |
| Time zone boundaries: `@photostructure/tz-lookup`, and `geo-tz` for the corrections of `scripts/city-zones.json` (timezone-boundary-builder) | CC0 / ODbL data, MIT code |
| Time zone history before 1970: [IANA time zone database](https://www.iana.org/time-zones), `backzone` included, tabulated into `src/astro/data/zone-history.json` | Public domain |
| Land outlines: [Natural Earth](https://www.naturalearthdata.com) via `world-atlas` | Public domain |
| Positions of Chiron: [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) (NASA), tabulated by [`scripts/chiron-table.mjs`](scripts/chiron-table.mjs) into `src/astro/data/chiron.json` | NASA/JPL data, credited in the course |

## Layout

```
src/
├── astro/        # pure computation: ephemeris, houses, time zones, aspects, dignity tables, analysis, timeline; *.test.ts
├── state/        # birth input, persistence, time travel
├── content/      # French texts: meanings, lessons, glossary, guided reading; the 3D legend and the step explanations built from it
├── dominance/    # pure dominance engine: profiles, scoring families, dispositors, graph layout; reference results in fixtures/
├── reading/      # pure guided reading: facts, board of the aspects, tendencies, tensions, personality traits and their map, life themes
├── export/       # chart export: data set, dominance and reading sections, Markdown writer, AI prompt, file names
├── wheel/        # chart wheel geometry
├── three/        # Three.js scenes (celestial sphere, solar system) and their pure geometry
└── components/   # React views and dialogs
docs/             # functional-specification.md: behaviour of each view, rules, limits; architecture.md: design drivers,
                  # structure, choices, security, tests; dominance.md: scoring method
e2e/              # browser tests run by `make test` (3D rendering, time bar, phone width, birth form, views, plain HTTP, comparison); comparison of a running site (`make compare-site`)
scripts/          # Vite plugins (list of places, CSP meta tag); import cycle check; offline generators of the
                  # Swiss Ephemeris fixtures, the Chiron table, the time zone history and the zones of cities
nginx/            # runtime web server configuration
```
