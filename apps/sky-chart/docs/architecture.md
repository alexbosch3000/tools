# sky-chart architecture

How the natal chart application is designed: the need it answers, its views and modules, how data
flows through them, and the technical choices behind them. Read this before adding a feature. What each view does, rule
by rule, is in [functional-specification.md](functional-specification.md).

## 1. Problem and design drivers

Understanding a natal chart means seeing how it is built (a sky seen from a place at an instant),
reading it (signs, houses, aspects) and watching it change with time. Each need turns into a
feature:

| Need | Why it matters | Feature |
|---|---|---|
| See where the chart comes from | A chart is a projection of the sky on a sphere: without the 3D picture, houses and aspects stay abstract | Explorer: the celestial sphere built in six steps, with the same explanations computed from the chart |
| Trust the numbers | A reading built on a wrong Ascendant is worthless | Astronomy Engine for the sky, houses ported from published formulas, both checked against the Swiss Ephemeris (section 8) |
| Move through time | Houses turn in a day, planets cross signs in weeks or years | Time bar from one minute to one year per step, 1900 to 2030; recast chart or transits over the natal chart |
| Check how sure the birth time is | A few minutes can change the Ascendant sign | Evolution: sensitivity of the Ascendant, Midheaven, Moon and houses to the time |
| Read a chart in a sensible order | Beginners drown in 13 bodies and 20 aspects | Analysis: a guided reading, from the personality traits to eight steps and twelve life themes, each statement with the facts it rests on; course and glossary |
| See what links the planets | A wheel draws some twenty aspects at once, and a line says neither the signs nor the houses it joins | Aspects: the lines of one body, or only those between the bodies picked, each with a card that gives signs, houses and meaning |
| Know which planets stand out, and why | "Dominant planet" claims are usually opaque and change with the method | Dominantes: a deterministic score with explicit, adjustable weights, each point traced to a rule and the data it used; profiles compared side by side |
| Keep a chart for later | Analysis often happens elsewhere, by hand or with an AI assistant | Export of the whole chart as Markdown or JSON, saved charts, share link |

Constraints that shape everything else:

- **Private by construction**: birth data is personal. There is no backend, no account, no analytics; every computation runs in the browser.
- **Hosted anywhere static files can be served**: GitHub Pages, a NAS, a container platform.
- **Readable by people who never saw a chart**: texts must describe what the picture shows (section 3, "Texts follow the scene").

Non-goals: sidereal zodiac, asteroids other than Chiron, predictions presented as facts, multi-user features, a server.

## 2. Views and modules

| View (tab) | Responsibility |
|---|---|
| Explorer en 3D | Six construction steps on the celestial sphere (Three.js) next to the wheel; legend and layer switches |
| Carte du ciel | Wheel (SVG), positions, angles and cusps, aspect grid; bi-wheel in transit mode |
| Aspects | Choice of one or several points, wheel limited to their aspects, figures, one card per aspect with signs and houses |
| Système solaire | Heliocentric view with orbits, the Moon's orbit, the zodiac ring and lines of sight (retrograde motion) |
| Analyse | Guided reading in the order of the reading contract: personality traits and their links, eight steps, twelve life themes, with diagrams in everyday words |
| Dominantes | Planets ranked by a configurable profile: stacked bars, contributions of the selected planet, angle orbs on the wheel, dispositor graph, comparison with another profile |
| Évolution | Birth-time sensitivity, longitudes over time, dated events |
| Apprendre | Course, glossary, precision and limits |

| Directory | Responsibility | Depends on |
|---|---|---|
| `src/astro` | Pure computation: ephemeris, Chiron (interpolated JPL Horizons table in `astro/data`), sidereal time and houses, aspects and figures, analysis, time zones, places, timeline events | `astronomy-engine` only |
| `src/dominance` | Pure dominance engine: profiles and their validation, the four scoring families, dispositors, ranking, layout of the dispositor graph, comparison of two results ([dominance.md](dominance.md)) | `astro` |
| `src/reading` | Pure reading of a chart, as data without words: aspects and figures that count, board of the aspects, ranks and roles, tendencies, tensions with their counterweights, traits, their links and the layout of their map, life themes | `astro`, `dominance` |
| `src/state` | Birth input and validation, browser persistence, share link, time-travel model and its one React hook | `astro`, `dominance/config` |
| `src/content` | French texts (meanings, lessons, glossary, explanations of the dominance rules, relations between signs, sentences of the guided reading, levels of the data), the 3D legend and the step explanations built from it, colour names | `astro`, `dominance` (types), `reading`, `format`, `state` (types), `three/sceneAspects` |
| `src/export` | The export data set, the level of its fields, its dominance and reading sections, its Markdown writer, the AI prompt, file names | `astro`, `dominance`, `reading`, `content`, `state`, `format` |
| `src/wheel` | Geometry of the chart wheel (label spreading) | `astro` |
| `src/three` | Three.js scenes: `SkyScene` (camera, controls, render loop, picking) assembled from layer builders (`skyLayers`, `skyOverlays`, `skyBodies`, `lines`), and `SolarScene`; pure geometry and selections (`geometry`, `sceneAspects`, `camera`) | `astro`, `content/legend`, `state` (types) |
| `src/components` | React views and dialogs; no astronomy of their own | all of the above |
| `src/format.ts`, `src/App.tsx`, `src/main.tsx` | French display formats; the application shell (state, navigation, dialogs); entry point | |
| `scripts` | Build plugins (list of places, CSP meta tag), the import cycle check, and the offline generators of the Swiss Ephemeris fixtures, of the Chiron table, of the time zone history before 1970 and of the zones of cities near a border | none |
| `e2e` | Browser tests run by `make test`; comparison of a running site with the reference charts (`make compare-site`) | `content/legend` (colours), `astro` (fixtures) |

## 3. Architecture

```mermaid
flowchart TB
    subgraph Browser
        subgraph React[React components]
            views[Views, dialogs, time bar]
        end
        subgraph Scenes[Three.js scenes]
            sky[SkyScene]
            solar[SolarScene]
        end
        subgraph Pure[Modules without React, DOM or WebGL, unit-tested]
            astro[astro: ephemeris, houses, aspects, analysis, time, places, timeline]
            state[state: birth, storage, time travel model]
            content[content: meanings, lessons, legend, steps]
            dom[dominance: profiles, scoring, dispositors]
            read[reading: facts, tendencies, tensions, traits, themes]
            exp[export: data set, Markdown, file names]
            geo[three/geometry, sceneAspects]
            wheel[wheel layout]
        end
    end
    views --> sky & solar
    views --> astro & state & content & exp & wheel & dom & read
    sky & solar --> geo
    solar --> astro
    content --> astro
    exp --> astro & content & dom & read
    dom --> astro
    read --> astro & dom
    content --> dom & read
    state --> astro & dom
    storage[(localStorage<br>sky-chart:v1)] <--> state
```

`astro` is a leaf: it knows nothing of React, Three.js or the DOM, so it is tested in Node and could
run in a worker. Components hold no astronomy; the scenes only draw, and what they say about
the picture lives in `content`. No source file imports another that imports it back: `make lint`
fails on an import cycle (`scripts/import-cycles.js`).

### Main flows

```mermaid
sequenceDiagram
    actor U as User
    participant App as App (state)
    participant A as astro (pure)
    participant V as Views
    U->>App: birth data (date, time, place, zone)
    App->>A: resolveBirth: local time to UTC instant
    App->>A: computeChart(UTC, place, settings)
    A-->>App: Chart: points, houses, aspects, figures
    App->>V: natal chart and displayed chart
    U->>App: moves the time bar
    App->>A: computeChart(UTC + offset, place, settings, natal houses in transit mode)
    A-->>V: chart of the displayed moment
    V-->>U: sphere, wheel, tables updated
```

- **Birth to chart**: the local civil time is converted to a UTC instant with the historical IANA offset of the place (daylight-saving gaps and overlaps are reported), a manual offset or local mean time. Before 1970 the offset is read from `astro/data/zone-history.json` when the zone is in it, otherwise from the browser. `state/legalTime.ts` points out the French births that did not follow the clocks of Paris; it proposes an offset and never applies it alone, because no data says which side of the demarcation line a town was on. Everything downstream works in UTC.
- **Time travel**: the displayed chart is recomputed for `birth + offset`. In *recast* mode the whole chart follows (houses included); in *transit* mode the natal chart stays and the moving planets are read against its houses, with orbs reduced to 30 %. Playback quantises the costly views (evolution) to half a second of simulated time.
- **Time bar**: `App` owns its state and hands the same element to the view, which places it right under its animated picture (Explorer, Carte du ciel, Aspects, Système solaire), or shows it along the bottom of the screen (Analyse, Dominantes, Évolution). It is `position: sticky` towards both edges of the screen, so playback can be stopped from any scroll position; the height of the scenes and of the wheel leaves room for it. Its layout depends on its own width (container query), because the column of a view can be narrow on a wide screen.
- **Place search**: the list of places (about 530 kB compressed) and the time-zone lookup (about 30 kB) are separate chunks loaded when the birth form first needs them.
- **Share and storage**: the share link carries the birth as base64url JSON in the URL fragment, read once and removed from the address bar; saved charts and preferences live in `localStorage` under `sky-chart:v1`. Both go through the same validators as any untrusted input.
- **Dominants**: `computeDominance(chart, profile)` turns the chart into contributions (planet, family, rule, points, data used), scales each family between the profile's floor and cap, weights and ranks. It reads its own orbs from the profile, never the display settings, so a result depends on the chart and the profile only, identified by a fingerprint. The view recomputes on every slider move (a few milliseconds); the comparator runs a second profile on the same chart.
- **Export**: `buildExport` assembles one data set from the charts already computed, then `keepLevels` removes the fields above the level asked for; `toMarkdown` or `JSON.stringify` renders it. The file is built in the browser and never sent anywhere.

### Texts follow the scene

The 3D legend (`content/legend.ts`) is the single source of the colours, the layer names and their
meanings. The scene draws with its colours, the legend chips display them and the step explanations
(`content/steps.ts`) quote them by name, computed from the colour value (`content/colors.ts`). The
aspects drawn on the sphere and the aspects counted in the text come from one function
(`three/sceneAspects.ts`). Tests fail when a text and the picture diverge, which a hand-written
description cannot guarantee.

## 4. Data model

| Data | Shape | Kept |
|---|---|---|
| Birth input | name, local date and time, time known or not, place label, latitude, longitude, zone mode (IANA, manual offset or local mean time) | `localStorage`, share link |
| Chart | UTC instant, place, sky (sidereal time, obliquity), houses (cusps, angles, system used), points (longitude, latitude, speed, house, altitude...), aspects with orb and phase, figures | memory only: recomputed on demand |
| Preferences | house system, node type, orb set and factor, aspects, displayed bodies, wheel orientation, 3D layers, latitude exaggeration, dominance profile and the profile compared with | `localStorage` |
| Dominance profile | versioned (`format: "sky-chart-dominance-config"`, `formatVersion: 1`): id, label, version, rulership system, family weights and the parameters of each family; no birth data. A fingerprint (FNV-1a of the canonical JSON, without id, label and version) identifies the parameters | `localStorage`, file chosen by the user |
| Export | versioned data set (`format: "sky-chart-export"`, `version: 1`) with the reading conventions and the [level](functional-specification.md#levels-of-the-data) of each field inside, and the quincunxes and tensions derived by the reading; optional traits and words of the application (level 4), dominance section (active profile, ranking, contributions, dispositors, scores and conventions of each shipped profile) | file chosen by the user |

A chart is never stored: it is a pure function of the birth input, the place and the settings, so
there is nothing to migrate when a formula is corrected.

## 5. Technical choices

| Choice | Why | Alternative rejected |
|---|---|---|
| Computation in the browser, no backend | Birth data stays private; free to host; works offline once loaded | Server-side ephemeris: needs hosting and receives personal data |
| Astronomy Engine (VSOP87, Brown lunar theory, Pluto by numerical integration) | Pure TypeScript, small, MIT, accuracy of an arc minute over 1900 to 2030 | Swiss Ephemeris: reference quality, but a native or WebAssembly build with its own licence; used offline only, to produce the reference values of the tests |
| Chiron from a JPL Horizons table (every 10 days, cubic interpolation), bundled | No analytical theory covers Chiron and Astronomy Engine has none; Horizons is the reference source and its quantity 31 matches the app's convention (Mars agrees to the arc second); about 21 kB compressed | Swiss Ephemeris asteroid files: not shipped with the app, licence of their own |
| Houses ported from published formulas (Placidus, Koch, Porphyry, Regiomontanus, Campanus, equal, whole sign) | No dependency, tested against the Swiss Ephemeris, polar fallback explained to the user | A library that does not cover the polar cases |
| Three.js with render-on-demand and `OrbitControls` | The sphere is the point of the app; idle scenes cost no battery | A canvas 2D projection: no real camera, no depth |
| Aspects in a tab of their own, with their own choice of points | Several points can be picked; the other views share one selection, which opens the detail card. The wheel is the same component | A longer *Carte du ciel*: it already stacks the wheel, the detail card and three tables |
| Signs and houses on each card, no text for each pair of planets | The sign explains the aspect, the house names the domains that it links; both are facts of the chart | A written meaning for each combination: thousands of texts to maintain, and a personal interpretation that the application does not give |
| SVG wheel | Crisp at any size, accessible (roles, titles), printable | Canvas: no accessibility tree |
| IANA zones through `Intl` plus `@photostructure/tz-lookup` | Historical offsets without shipping a time-zone database | Fixed offsets: wrong before 1970 in many places |
| Bundled history of 108 zones before 1970 (about 5 kB compressed) | Browsers are built without the `backzone` file of the database and give these zones the past of a neighbour: 91 of them are half an hour or more away from their own legal time at some date, two hours for Stockholm in July 1945, where Astrotheme and Astro.com confirm the separate history | A full time-zone library: the other zones are right in the browser |
| Zone corrections for 357 places, in the list itself | The boundaries of the light lookup are simplified and put these places in the zone next door | Precise boundaries: tens of megabytes; the nearest place of the same country: 69 places still wrong |
| Three orb sets, the app's own by default | There is no reference table of orbs; the figures (grand trine, T-square) and every saved chart depend on the default | The table of a site as the default: a convention of that site, not a correction |
| A body stays in the house its longitude gives; the export flags it within 1° of a cusp | The houses match the cusps displayed | Astrotheme's rule, which moves it to the next house: a convention of one site |
| GeoNames embedded at build time (Vite virtual module), loaded lazily | No geocoding service to call or to pay, no leak of the birth place | An online geocoder: sends the place of birth to a third party |
| Dominance profiles as typed TypeScript presets plus a validated JSON import and export | `tsc` checks the presets; a file shares a method without code; the fingerprint ties a result to its exact parameters | Rule files loaded at run time with JSON Schemas: a second description of the types to keep in step, and no consumer for the schemas |
| The rules of the reading (traits, links, tensions, themes) in one module, the tensions exported with their results | The view, the export and any assistant start from the same facts; the module holds no text, so a rule is tested without reading a sentence | Rules kept in each assistant: two copies that drift apart. Texts written by a model in the page: see the next row |
| The prompt assembled from the content of the export, with blocks in one Markdown file | The application knows what it exports: the assistant gets one instruction for its case, not conditions to evaluate; a test checks every combination | One text with "if this section is present": longer, and a condition can be misread. One file for each case: the common text would be copied |
| The words of the application (level 4) left out of the export unless asked for | The assistant interprets the data, not an interpretation; the reader can tell the two apart. The price: the traits can differ from those of *Analyse*, and from one assistant to another | Always exporting them: every assistant repeats the same traits, but starts from words instead of facts. Never exporting them: a reading that says the same as the application would no longer be possible |
| The level of each field in one map, which also prunes the export | One place to read and to change; a test compares it with a full export, so that a new section without a level fails | A level beside each value: every field becomes an object, the format breaks and the file grows |
| The diagrams of the reading as HTML text and bars, with one SVG for the map of traits, laid out by a pure function | Text wraps on a phone and is read as it is by a screen reader; the layout is tested without a browser: no crossed lines, nothing over a box | A chart library: a dependency for one graph of six boxes. A wheel: it needs the vocabulary that the diagrams avoid |
| No call to an AI model from the page; the export carries the results and a prompt | Birth data stays in the browser and the CSP stays `'self'`; any assistant can read the file; the prompt forbids recomputing the scores | An API key in the browser or a backend: leaks a secret or the birth data, ties the app to one vendor |
| The prompt in two files: a reading contract shared with the `natal-chart-reading` skill, and the chat instructions | The same chart gets the same plan and the same rules with and without the skill; this repository is public, so the skill can read the contract without a credential | One prompt per tool: the plans, the dominant element and the rule for an unknown birth time had drifted apart. A prompt loaded at run time: a request that can fail, and no test that it matches the export |
| One legend module shared by scene, legend and texts | Texts cannot drift from colours (section 3) | Hand-written descriptions |
| TypeScript 5.9, Vite, Vitest, ESLint (flat config) | Same toolchain as the other front ends of the repository | A different bundler or test runner |
| NGINX unprivileged image and GitHub Pages | Static hosting; one `BASE_PATH` build serves both | A Node server |

## 6. Security

| Concern | Measure |
|---|---|
| Personal data | Never leaves the browser. The share link and the export contain the birth data and say so; the fragment of the link is not sent to a server |
| Untrusted input | Storage, share link, imported dominance profiles and form values go through validators (`parseBirth`, `parseStoredState`, `parseDominanceConfig`, which bounds every number and reports what it replaced) that return defaults on any anomaly; coordinates, dates and zones are range-checked |
| Injection | React escapes text; the Markdown export escapes backslashes, pipes and line breaks in table cells and keeps the title on one line; no HTML is built from strings |
| Content Security Policy | `default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'` in `nginx/security-headers.conf`; on GitHub Pages, which sends no headers, the build writes the same policy (without `frame-ancestors`) in a `<meta>` tag. A test keeps both in step |
| Container | Unprivileged NGINX (UID 101), read-only root filesystem, no capabilities, base images pinned by digest, Grype scan, build provenance attestation |
| Dependencies | Locked in `package-lock.json`, `make audit` fails on high or critical findings, Dependabot weekly, dependency review on pull requests, CodeQL |
| Secrets | None: no key, no token, no environment variable at run time |

## 7. Runtime and operations

This is a *user interface*: it owes the port (`8080`), `GET /healthz`, JSON access logs, a non-root
user and a read-only root filesystem; metrics, traces and graceful shutdown do not apply (see
[app contract](../../../docs/development/app-contract.md#app-kinds)).

| Quality | How it is met |
|---|---|
| Operability | The standard `Makefile` targets; one image, no runtime configuration (`BASE_PATH` is a build-time choice) |
| Observability | NGINX writes one JSON object per request on stdout. The page sends nothing to any server, so there is deliberately no client telemetry: usage and errors are not observable, which is the price of the privacy constraint |
| Availability | Static files: any number of replicas behind a load balancer, no state, no warm-up. The weight of the first load is in the [README](../README.md#operations); the 3D views need WebGL and say so when it is missing, the other views keep working |
| Disaster recovery | Nothing to restore server-side. The site is rebuilt from `main` (image by digest, Pages by workflow). The only data worth keeping is on the user's side: an export or a share link recreates a chart anywhere |
| Auditability | Every image carries OCI labels and a provenance attestation; the numbers are traceable to a documented source and tolerance (README, *Accuracy*) |

## 8. Testing strategy

Unit tests run in Node with `TZ=UTC` and no network; `make ci` runs them with lint, audit and build.

| Area | What is checked |
|---|---|
| Ephemeris and houses | Reference values from the Swiss Ephemeris (`src/astro/fixtures/swisseph.json`, 1905 to 2029, both hemispheres, both polar circles) within 0.02° for planets and the altitude of the Sun, and 0.01° for houses; regenerated offline by `scripts/swisseph-fixtures.py` |
| Comparison with Astrotheme | Nine charts of fictitious people, copied by hand from the site (`src/astro/fixtures/astrotheme.json`): longitudes, retrogrades, cusps, houses, orbs, and the list of aspects with the orb set of the site. The accepted differences of convention are named in `src/astro/fixtures/compare.ts`, any other one fails the test |
| Comparison with Astro.com | Data sheets of five of these people (`src/astro/fixtures/astrodienst.json`), to the arc second: longitudes, latitudes, declinations, speeds, cusps, houses, and the list of aspects with their phase |
| Published site | The same charts and tolerances, from the birth form to the JSON export, on the site just deployed (`make compare-site`, outside `make ci` because it needs the network). `make test` replays two of them on the current code, so that a change of the interface cannot break the comparison unnoticed |
| Legal time | From the local date, time and place typed on both sites to the instant they show; every change of the bundled history, on both sides of it |
| Time zones | Historical offsets, daylight-saving gaps and overlaps, local mean time, with explicit zones |
| Horizon and sect | The sect follows the altitude of the Sun at every reference instant, Midheaven below the horizon included; hemispheres do not depend on the house system |
| Aspects, figures, analysis | Orbs, applying and separating, grand trine, T-square, grand cross, yod, kite, mystic rectangle, dignities, balances and their clear dominant |
| Scene geometry | The ecliptic frame lands on the right directions; the cache check builds on first use; label anchors keep clear of bodies |
| 3D rendering | In a real browser (software WebGL), each construction step draws the colours of its legend: equator, ring of signs, meridian, aspect chords. The test fails with the former cache bug that left the ecliptic undrawn |
| Time bar | In a real browser, from a phone to a desktop, and with a wide font: the play button is visible and not covered in every view and at every scroll position, the bar touches the picture and fits on the screen with it, its height does not change with the date displayed, a phone unfolds the secondary controls |
| Phone width | In a real browser, no view, sections unfolded, is wider than a screen of 390, 360 or 320 px, nor with the text spacing of WCAG 1.4.12; only the tables and the charts scroll sideways, inside their own frame. The map of traits keeps its text above 11 px at 320 px, each name inside its box |
| Birth form | In a real browser, a place typed over the chosen one blocks the form until an option is chosen, an unreadable offset blocks it too, and Escape closes the list of places before the form |
| Aspects view | What a pick shows, signs and houses of both ends, relation written for each pair of signs against their elements and modes, conjunctions drawn on this wheel only, nothing from the hour without a birth time |
| Views | In a real browser: detail of a body hidden in the settings, aspects shown for one body, several bodies and a figure, Space on a body of the wheel, mode set by the sensitivity chart, thickness of the retrograde parts, refusal of a profile in another version of the format, scale of the levels opened from a label, levels ticked in the export |
| Plain HTTP | In a real browser, on another host than localhost: a chart is saved, and the link, the export and the dominance profile are copied, without the functions that browsers reserve to secure pages |
| Chiron | Within 0.0005° of JPL Horizons between the table rows; speed, range, continuity across 0° |
| Reading contract | The grid of strengths, the lead of a clear dominant, the titles and the order of the steps and themes of *Analyse*, the factors of each theme and the order of the last lesson are those of `readingContract.fr.md` |
| Guided reading | The traits, links and tensions of the example, which are those of the reading skill; each rule on a chart whose only aspects are those of the test; limits and wording on simulated charts; without a birth time, no sentence on the angles, the houses or what depends on them. Diagrams: the list of links matches the drawing, bars share one scale, no astrological term before the part to unfold, no glyph without its name, no crossed lines for any set of five links |
| Texts | Colours named in the explanations match the legend; counts match what is drawn; whole-sign and polar cases |
| Dignity tables | Terms cover each sign once with the Egyptian totals, faces follow the Chaldean order from Mars at 0° Aries, triplicity rulers by sect, known cases |
| Dominance engine | Each family on synthetic charts and on two charts of the Swiss Ephemeris fixtures (angles, aspects, dispositor loops and mutual reception, domiciles by rulership system), bounds, weights, tie-break, determinism, monotony; results of three profiles on two charts compared with reviewed files (`src/dominance/fixtures`, never rewritten in CI); profile validation, fingerprint, graph layout, comparison |
| Export | Data matches the chart, survives a JSON round trip, Markdown tables stay rectangular and escaped; every section has a level, a level left out removes its fields and changes no other, and no word of the application remains below level 4; the dialog includes the analysis prompt by default; the prompt ends with the whole reading contract, names only sections that the export holds, gives the tables of the application when the doctrine is left out, and leaves the data unchanged; the contract plans the portrait and the personality first, with the links between traits and their source, then eight steps and twelve themes, and gives the factors of each theme; the dominance section matches the engine, its scale is enough to find the parts again from the points, its profiles import back with the same fingerprint, and the comparison of the shipped profiles does not depend on the active one |
| State | Validation of stored and shared data, time-travel arithmetic |

The rendering test checks that layers are drawn, not that they are drawn in the right place: what can
be computed (frames, anchors, selections, colours) is extracted into pure modules and tested, and the
picture is still checked by eye (camera presets, the solar view, mobile) before a change to a scene.

## 9. Limits and possible evolutions

- Tropical zodiac and geocentric positions only; Placidus and Koch are undefined inside the polar circles (Porphyry is used and the interface says so).
- The true Lilith depends on the Moon's instantaneous distance and velocity, which a truncated lunar theory gives less precisely: 0.7' from the Swiss Ephemeris in general, 5' at most. The mean Lilith, the default, is not affected.
- The IANA database only guarantees, before 1970, the time of the city that names a zone: another region of the country can have followed another clock. France has a notice; elsewhere the form shows the UT instant and offers a manual offset.
- The IANA database describes its `backzone` file, the source of the bundled history, as less reliable than the rest. Two sites confirm it for Stockholm; the other zones have no second source.
- Time zones were compared with the reference in Chromium and Node, not in Firefox or Safari. The bundled history does not depend on the browser; the other zones do.
- Files stay small by rule: the largest ones (`SkyScene`, `EvolutionView`, `chartExport`) are about as long as the largest of the other apps (about 340 lines). A new layer goes into its own builder, not into `SkyScene`.
- Dominance scores rank planets under explicit weights; they are not validated against anything and the interface says so. The method and its limits are in [dominance.md](dominance.md).
- Possible next steps: progressions and solar returns, synastry (two charts), a printable report, a worker for the evolution scans.

## Sources

- Astronomy Engine: <https://github.com/cosinekitty/astronomy>
- Meeus, *Astronomical Algorithms*, for the lunar nodes and the mean apogee.
- GeoNames: <https://www.geonames.org> (CC BY 4.0); Natural Earth: <https://www.naturalearthdata.com>.
- Content Security Policy: <https://developer.mozilla.org/docs/Web/HTTP/CSP>.
