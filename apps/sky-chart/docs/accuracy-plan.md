# Accuracy fix plan

What to correct in SkyChart so that its charts are as exact as the reference tools, in which order, and
how each correction is proved. Delete this file once every lot is merged: the results then live in
[README, Accuracy](../README.md#accuracy) and in the tests.

## 1. How the gaps were found

| Reference | Used for | Sample |
|---|---|---|
| Swiss Ephemeris 2.10.3.2 (Moshier mode) | planets, lunar points, angles, cusps, altitude | 3,000 random charts, 1900 to 2030, 585 of them inside the polar circles |
| JPL DE421 | the Moon's distance, true node, true Lilith | the same 3,000 instants, then 16,000 (half to fit, half to validate) |
| IANA time zone database built with `backzone` (2026f) | legal time before 1970 | 418 zones, two dates a month, 1900 to 1970, read in Chromium |
| Astrotheme, copied by hand | what a widely used site displays | nine fictitious charts, 280 aspects |
| Astro.com, data sheets | the same, to the arc second, from a site that uses the Swiss Ephemeris | five of these charts, 248 aspects |

## 2. What is already right

No change is planned here; the tests must keep it so.

| Quantity | Result |
|---|---|
| Ten planets | at most 0.33' from the Swiss Ephemeris; no sign, house or direction of motion differs in 3,000 charts |
| Ascendant, Midheaven, cusps of the seven house systems | at most 0.05' |
| Ascendant inside the polar circles | always the rising point. Astrotheme shows the setting point for Tromsø, 17 January 1990: not to be imitated |
| Placidus and Koch inside the polar circles | replaced by Porphyry, as in the Swiss Ephemeris |
| Nine Astrotheme charts | planets, Chiron and node 108 of 108 within the rounding of the site; every house outside the polar circle, once Astrotheme's "jump" is applied (two bodies: Moon in Rome, Sun in Stockholm) |
| Five Astro.com charts | longitudes within 11", cusps within 0.5", every house, the Ascendant of Tromsø included |

## 3. Gaps

| # | Gap | Extent | Kind | Lot |
|---|---|---|---|---|
| G1 | Diurnal or nocturnal chart taken from the zodiac order, which assumes the Midheaven above the horizon | wrong for 167 of 585 polar charts; none elsewhere. Also wrong then: Part of Fortune, triplicity ruler | bug | 1 |
| G2 | "Above", "below", "east" and "west" counted from house numbers | with whole-sign houses, 42 % of charts have a planet on the wrong side of the horizon and 58 % on the wrong side of the meridian; 40 % for the meridian with equal houses; polar charts | bug | 1 |
| G3 | Legal time before 1970: browsers ship merged zones and lose the history of the smaller one | 98 of 418 zones. Stockholm, July 1945: two hours, so the Ascendant is in Virgo instead of Libra. Also Amsterdam, Copenhagen, Oslo, Luxembourg, Monaco, Dakar, Antananarivo, Guadeloupe, Reykjavik | wrong data | 2 |
| G4 | `Europe/Paris` stands for all of France | unoccupied zone from June 1940, Alsace and Moselle until 1918: up to one hour | missing warning | 2 |
| G5 | True Lilith | median 3.3', maximum 11' from JPL; wrong sign in 12 of 3,000 charts | bug, one constant | 3 |
| G6 | Mean node and mean Lilith without nutation, while everything else is on the true equinox | up to 0.31'; below 0.01' once added | bug | 3 |
| G7 | Orbs cannot follow another tool; orbs to the angles are reduced to 60 % | 103 of Astrotheme's 179 aspects are shown by default | convention | 4 |
| G8 | Dates of events refined to 10 minutes (ingresses) or one hour (stations) but shown to the minute | up to 12 minutes for an ingress up to Jupiter, 65 minutes for a station, 3.5 hours for Neptune's ingress | false precision | 5 |
| G9 | Reading note on cusps mentions 1° only | Astrotheme uses 2° before the Ascendant and the Midheaven | text | 5 |
| G10 | The profile "Traditionnel (points de Lilly)" combines Lilly's points with Egyptian terms and Dorotheus' triplicities | Lilly gives water to Mars by day and by night | text | 5 |
| G11 | Time zone of a place near a border: the light lookup gives the zone next door | 357 of the 34,096 places of the list, 58 of them with a zone of their own country. Saint-Pierre-et-Miquelon, Delémont, Ville-la-Grand, Dili | wrong data | 2 |
| G12 | Minor aspects: Astrotheme lists wider ones than its published table | 10 of 280 aspects missing with that table | convention | 4 |

```mermaid
flowchart LR
    L0[Lot 0<br>reference charts] --> L1[Lot 1<br>horizon and sect]
    L0 --> L2[Lot 2<br>legal time]
    L0 --> L3[Lot 3<br>lunar points]
    L0 --> L4[Lot 4<br>orb sets]
    L1 & L2 & L3 & L4 --> L5[Lot 5<br>events, texts, accuracy table]
```

One commit per lot, each with its tests and its documentation, `make ci` passing.

## 4. Lots

### Lot 0 - Reference charts

- `src/astro/fixtures/astrotheme.json`: the fictitious charts, six at first and nine since lot 2, with the request typed on the site, the source, its settings, the coordinates it used, and the positions, houses and aspects it displayed. No interpretation text.
- `src/astro/astrotheme.test.ts`: one table of tests per chart. Every accepted difference is named in the test with its reason, so that a new one fails.
- `scripts/swisseph-fixtures.py` and `swisseph.json`: three polar instants with the Midheaven below the horizon, north and south, and the altitude of the Sun for every instant.

| Chart (UTC) | Place | What it tests |
|---|---|---|
| 1987-06-14 06:25 | Lyon | reference case, all houses equal |
| 1962-11-03 22:40 | Brest | winter time, UTC+1 |
| 1975-03-21 04:10 | Rome | Sun at 29°55' Pisces, Moon 0.88° before cusp 5 ("jump") |
| 1994-08-09 17:55 | Buenos Aires | southern hemisphere |
| 2021-07-19 23:05 | New Jersey, 40°50' N 74°06' W | daylight time, coordinates typed by hand |
| 1990-01-17 10:20 | Tromsø | polar circle, Midheaven at -1.75°, Sun at -0.61° |

Tolerances: 0.85' for planets, Chiron and the node (Astrotheme rounds to the minute), 1.5' for the true Lilith after lot 3, 1.25' for angles and cusps and 1.5' for orbs (the coordinates displayed are rounded too).

### Lot 1 - Horizon and sect (G1, G2)

- `houses.ts`: the houses say whether the Midheaven is above the horizon.
- `chart.ts`: `isAboveHorizon` takes that side into account. This rule gives the right sect for all 585 polar charts. No refraction: the angles do not take it either.
- `analysis.ts`: `hemispheres` separates planets by the Ascendant-Descendant and Midheaven-Imum Coeli axes, not by house numbers. Nothing changes for the quadrant systems outside the polar circles.
- Texts that state "houses 7 to 12 are above the horizon": `markdown.ts`, `steps.ts`, `meanings.ts`. The lesson keeps the general case.

Accepted when:

- Tromsø 1990 is nocturnal, its Part of Fortune is at 17°13' Taurus;
- the sect agrees with the Sun's altitude for a grid of latitudes from -89° to 89°;
- with whole-sign houses, a planet between the start of house 7 and the Descendant is counted below;
- the reference results of the dominance engine do not move.

### Lot 2 - Legal time (G3, G4)

- `scripts/zone-history.py`, offline: writes `src/astro/data/zone-history.json` from a database built with `backzone`, for the 108 names that differ (98 zones that browsers offer, 10 older names), before 1970 only. 18 kB, 5 kB compressed. The file records the database version.
- `time.ts`: `zoneOffsetMinutes` reads this table first, then the browser. The result no longer depends on the browser for these zones.
- `BirthDialog.tsx`: a notice, not an automatic correction, for France from 14 June 1940 to 8 March 1942, and before 1919 for Bas-Rhin, Haut-Rhin and Moselle. It proposes the manual offset. Sources disagree on the dates of the unoccupied zone, and the exact demarcation line is not in the data. The export carries the same notice for a chart saved earlier.
- `scripts/city-zones.mjs`, offline: writes `scripts/city-zones.json`, the places of the list whose zone the lookup gets wrong against precise boundaries; the build adds their zone to the list (G11).

Accepted when:

- no zone differs from the reference by one second or more from 1900 to 2030 in Chromium (98 before);
- the requests of the nine Astrotheme and the five Astro.com charts give the instant these sites show;
- Stockholm 1945-07-01 12:00 gives UTC+01:00 and an Ascendant at 7°40' Libra;
- Paris, New York and Sydney keep their present results.

Risks:

- IANA describes `backzone` as less reliable than its main data. The control chart of Stockholm (section 6) confirms it for that zone; the others are not confirmed by a second source.
- Saved charts and shared links keep the birth data, not the positions: affected charts change when reopened. The release note must say so.

### Lot 3 - Lunar points (G5, G6)

- `ephemeris.ts`, `trueApogee`: Astronomy Engine places the Moon 10.5 km too near on average (2.73e-5 of its distance). Position and velocity are multiplied by `1 + 2.73e-5` before the apogee is computed. The Moon's longitude does not change.
- `ephemeris.ts`: nutation in longitude is added to the mean node and the mean apogee.
- The limit of 12' in `architecture.md`, the README and the reading notes is updated.

| True Lilith against JPL DE421 (8,000 instants not used for the fit) | Median | 99 % | Maximum |
|---|---|---|---|
| Today | 3.28' | 8.6' | 11.3' |
| With the constant | 0.46' | 2.1' | 3.7' |

On the first six Astrotheme charts the largest gap falls from 6.0' to 1.2'. A series of 40 lunar terms would only
gain another 0.2' on the median: not worth its complexity.

Accepted when the fixtures pass with 0.07° for the true Lilith (0.15° today) and 0.0005° for the mean node and the mean Lilith (0.01° and 0.05° today).

### Lot 4 - Orb sets (G7)

There is no right orb: this lot adds a choice, it does not correct an error.

- `orbs.ts`: named orb sets. `skychart` is the present table. `astrotheme` is the one [Astrotheme publishes](https://www.astrotheme.com/astrology_aspects.php): conjunction 10.5, opposition 10, trine 8.3, square 7.8, sextile 6.1, quincunx 2.7, sesquisquare 2.5, semisquare 1.5, semisextile 1, quintile and biquintile 0.8; 0.3° more for each luminary; at most 3° for the nodes and Lilith; no reduction for the angles.
- `astrodienst`, for Astro.com: 10 for the four main aspects, 6 for the sextile, 3 for the minor ones, 2 for the quintiles, half for the nodes and Lilith. The site does not publish it in its sheets: it is deduced from the widest aspect listed and the closest one left out, in five charts.
- `astrotheme` follows the lists of the site where they contradict its table (G12): semisextile 1.4, quintile and biquintile 1.2.
- Settings, storage validation, export (`settings.orbSet`) and reading notes carry the set.
- The dominance profiles keep their own orbs.

Accepted when each set, with minor aspects, gives the lists of its site, no more and no less, but for the two aspects to Astrotheme's reversed Ascendant in Tromsø (that site does not list the aspects of Chiron and of the calculated points).

### Lot 5 - Events and texts (G8, G9, G10)

- `timeline.ts`: refine ingresses, house entries and transits to half a minute, stations to five. Each event carries the precision it is shown with (minute, hour or date only), from the speed of the body at that moment: 0.3' is more than three hours of Neptune's motion.
- `readingNotes.ts`: add the 2° threshold before the Ascendant and the Midheaven.
- `dominance.md`, the profile panel and the reading notes: say that the terms are Egyptian and the triplicities those of Dorotheus. No score changes.
- README, *Accuracy*: replace the figures with those of section 1.

## 5. Decisions

| Question | Proposal | Reason |
|---|---|---|
| Default orb set | keep `skychart` | the figures (grand trine, T-square) and every existing chart depend on it |
| Default Lilith | keep the mean one | both are correct; the label already names the variant |
| "Jump" of a body to the next house | do not apply it, keep the `nearCusp` flag | convention of one site; the houses would no longer match the cusps displayed |
| Reversed polar Ascendant of Astrotheme | do not imitate | it is the Descendant |

## 6. Control charts

Both sites were asked for the same births. The question was whether a widely used site applies the same legal time.

| Place | Local date and time | SkyChart before lot 2 | Astrotheme | Astro.com | SkyChart |
|---|---|---|---|---|---|
| Stockholm | 1945-07-01 12:00 | 09:00 UT, Ascendant 18°45' Virgo | 11:00 UT, 7°41' Libra | 11:00 UT, 7°40' Libra | the same |
| Lyon | 1940-12-15 12:00 | 10:00 UT, 5°56' Aquarius | 11:00 UT, 29°26' Aquarius | 11:00 UT, 29°27' Aquarius | the same once the notice is accepted |
| Strasbourg | 1905-06-01 12:00 | 11:51 UT, 18°49' Virgo | 11:00 UT, 9°35' Virgo | 11:00 UT, 9°35' Virgo | the same once the notice is accepted |
| Tromsø | 1990-01-17 11:20 | Ascendant 1°25' Aquarius | 1°25' Leo, the setting point | 1°25' Aquarius | 1°25' Aquarius |

## 7. Not covered

- Astrotheme's dominant planets: the site does not publish its formula and no result was compared.
- Astro-Seek: not compared.
- Firefox and Safari: time zones were measured in Chromium and Node only. Before 1970 the 108 bundled names no longer depend on the browser; the others do.
- Legal time before 1970 away from the city that names a zone, outside France: Kraków, Cluj, Lviv, local daylight time in the United States. The IANA database does not record it.
- Zone of coordinates typed near a border: simplified boundaries.
- `backzone` beyond Stockholm: no second source was asked for Amsterdam, Dakar or Antananarivo.
- Ceres, Pallas, Juno, Vesta: absent from SkyChart; a feature, not a correction.
