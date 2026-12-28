# Planetary dominance

How the *Dominantes* view ranks the ten planets of a chart: the rules, the formulas, the profiles that
parameterise them and how the results are checked. The engine lives in [`src/dominance`](../src/dominance);
its French texts in [`src/content/dominance.ts`](../src/content/dominance.ts).

## 1. Status

A dominant planet is one that "stands out" in a chart. Astrologers weigh the same criteria (closeness to
the angles, aspects, rulerships, dignities) but do not agree on how much each one counts, and the sites
that publish a score do not say how they compute it. The engine therefore makes every convention a
parameter of a **profile**, and the three shipped profiles are **working hypotheses to compare**, not
official methods. A score measures how much a planet satisfies the rules of a profile; it is not a
scientific measurement, and the interface and the export say so.

Design rules:

| Rule | How |
|---|---|
| Deterministic | `computeDominance(chart, profile)` is a pure function: same chart and profile, same result to the last digit. No randomness, no clock, no network. |
| Explainable | Every point comes from a *contribution* naming the rule, the planet, the points and the data the rule read (`evidence`). The total is the sum of what is listed. |
| Configurable | Orbs, points, caps, weights and the rulership system are fields of the profile; the engine holds no astrological constant except the tables of essential dignities and the mean motions, which are sourced below. |
| Traceable | A result carries the profile's id, version and a fingerprint of its scoring parameters. |
| Independent of AI | Nothing is computed by a language model. The export carries the results with a prompt asking an assistant to explain them without recomputing them. |

## 2. Pipeline

```mermaid
flowchart LR
    chart[Chart: positions, houses, angles, speeds] --> A[angularity] & B[aspects] & C[rulerships] & D[dignities]
    profile[Profile] --> A & B & C & D
    chart --> disp[dispositors] --> C
    A & B & C & D --> contributions[Contributions: planet, family, rule, points, evidence]
    contributions --> scale[Sum, floor and cap per family, weights] --> rank[Ranking]
```

The engine reads the chart the application already computes (Astronomy Engine positions checked against
the Swiss Ephemeris). It recomputes its own aspects from the positions with the profile's orbs, so the
score does not depend on the aspects chosen for display in *Réglages*.

## 3. Scoring

Notation: `p` is one of the ten planets; `d(x, y)` is the shortest angular distance between two ecliptic
longitudes, 0° to 180°; `decay(o, O)` is the share of the points kept at `o` degrees from exactness when
a rule stops at `O` degrees:

```
linear: decay(o, O) = 1 - o / O   when o <= O, else 0
step:   decay(o, O) = 1           when o <= O, else 0
(an orb O of 0 disables the rule)
```

For each family `F` (angularity, aspects, rulerships, dignities):

```
R_F(p) = sum of the points of p's contributions in F           (raw points, may be negative)
S_F(p) = clamp((R_F(p) - floor_F) / (cap_F - floor_F), 0, 1)   (normalized, chart-independent scale)
T(p)   = 100 * sum_F w_F * S_F(p) / sum_F w_F                   (total, 0 to 100)
```

- The scale is **absolute**: `floor` and `cap` belong to the profile, not to the chart, so scores of two
  charts under one profile are comparable. Raw points beyond the cap count as the cap.
- `floor` is 0 except for dignities, whose points can be negative (a profile maps, say, -15 to 0 and +15
  to 1, so a planet without any dignity sits in the middle).
- The weights `w_F` need not add up to 100: only their proportions matter. All zero gives every planet 0
  and a warning.
- Planets are ranked by decreasing total; equal totals keep the order Sun, Moon, Mercury, Venus, Mars,
  Jupiter, Saturn, Uranus, Neptune, Pluto.
- Computation is in double precision; values are rounded only for display (2 decimals) and in exports
  and reference files (4 decimals).

### 3.1 Angularity

```
closeness(p) = max over A in {ASC, MC, DSC, IC} of angleWeight_A * decay(d(p, A), maxOrb)
points       = proximityPoints * closeness(p)            rule angleProximity, evidence: angle, signed offset
             + houseBonus[kind of p's house]             rule houseAngular | houseSuccedent | houseCadent
cap          = proximityPoints + max(houseBonus)
```

Houses 1, 4, 7, 10 are angular, 2, 5, 8, 11 succedent, 3, 6, 9, 12 cadent. The offset is negative when
the planet has not reached the angle in longitude: a planet a few degrees before the Ascendant is in
house XII, cadent, yet close to the angle, which is why both measures are kept. The house only counts
here, never again among accidental dignities.

### 3.2 Aspects

For each pair of planets (and planet-Ascendant, planet-Midheaven pairs when `includeAngles` is set), the
aspect type of the profile **closest to exactness** within its orb is kept, at most one per pair:

```
points = weight_type * decay(orb, orb_type)    to both planets, rule aspect, evidence: partner, type, orb
```

Aspect figures (grand trine, T-square, grand cross, yod) are found among these aspects
(`findScoredPatterns`). The kite and the mystic rectangle, which the *Analyse* view also names, are not
scored: a kite counts as the grand trine it contains. Each member receives `patternMember` points, the apex of
a T-square or a yod `patternApex` instead. A figure needs its aspect types in the profile: a yod needs
the quincunx and the sextile.

### 3.3 Rulerships

With the profile's rulership system (*traditional*: Mars, Saturn, Jupiter rule Scorpio, Aquarius,
Pisces; *modern*: Pluto, Uranus, Neptune):

| Rule | Points to | Points |
|---|---|---|
| `ascendantRuler`, `midheavenRuler` | the ruler of the sign of the angle | per profile |
| `sunRuler`, `moonRuler` | the ruler of the sign of the luminary (its dispositor) | per profile |
| `planetDispositor` | the ruler of the sign of each other planet, once per planet disposed of; the Sun and Moon are left out, already counted above, and a planet does not dispose of itself | per planet |
| `finalDispositor` | the planet every chain ends at (see below) | per profile |
| `mutualReception` | each of two planets in the other's sign | per profile |

Dispositor chains follow "planet → ruler of its sign" from every planet. Each chain ends in a loop: a
planet in its own sign (loop of one), a mutual reception (two) or a longer loop. There is a **final
dispositor** only when all chains end in one loop of one planet. The view draws the chains in layers,
loops on top.

### 3.4 Dignities

Essential dignities ([`src/astro/dignities.ts`](../src/astro/dignities.ts)):

| Rule | Condition |
|---|---|
| `domicile`, `detriment` | in the sign it rules, or in the opposite sign (per rulership system) |
| `exaltation`, `fall` | in its exaltation sign, or the opposite one (seven traditional planets) |
| `triplicity` | ruler of the element of its sign for the chart's sect: day ruler in a diurnal chart, night ruler in a nocturnal one (Dorotheus) |
| `triplicityParticipating` | participating ruler of the element |
| `term` | ruler of the Egyptian term (bound) of its degree |
| `face` | ruler of the face (decan) of its degree, Chaldean order from Mars at 0° Aries |
| `peregrine` | none of the above, nor triplicity ruler out of sect; only for the seven traditional planets, which alone appear in the tables |

Accidental dignities:

| Rule | Condition |
|---|---|
| `stationary` | `|speed| < stationRatio * meanMotion`; takes precedence over the three below |
| `retrograde` | speed < 0 |
| `fast`, `slow` | direct, at or above the mean motion, or below it |
| `cazimi` | within `cazimiOrb` (17') of the Sun |
| `combust` | within `combustOrb` (8°30') of the Sun, cazimi excepted |
| `underBeams` | within `beamsOrb` (17°) of the Sun, combustion excepted |

The Sun takes no solar rule. Mean motions are 360° over the sidereal period for the Moon and the outer
planets, the Sun's for Mercury and Venus; for the seven traditional planets these are Lilly's values
(Saturn 2'01", Jupiter 4'59", Mars 31'27", Sun, Venus, Mercury 59'08", Moon 13°10'36").

## 4. Profiles

The profile file is JSON (`format: "sky-chart-dominance-config"`, `formatVersion: 1`), copied, downloaded
and imported from the view. Import validates every field: a missing field takes the value of the default
profile; an out-of-range or mistyped field too, and the view lists it; unknown fields are dropped. A file with
another `formatVersion` is refused; a file without one is read as version 1.

| Field | Range | Meaning |
|---|---|---|
| `id`, `label`, `version` | kebab-case, 60 characters, semver | Name of the method and its version: change the version when a convention changes |
| `rulershipSystem` | `traditional`, `modern` | Rulers used by rulerships, dispositors, domicile and detriment |
| `weights.{angularity,aspects,rulerships,dignities}` | 0 to 100 | Relative weight of each family |
| `angularity.maxOrb`, `.decay`, `.proximityPoints` | 0 to 30°, `linear`/`step`, -100 to 100 | Closeness rule |
| `angularity.angleWeights.{asc,mc,dsc,ic}` | 0 to 2 | Weight of each angle |
| `angularity.houseBonus.{angular,succedent,cadent}` | -100 to 100 | House points |
| `aspects.types.<aspect>.{orb,weight}` | 0 to 30°, 0 to 10 | Aspect types counted, among the eleven of the application |
| `aspects.decay`, `.includeAngles`, `.patternMember`, `.patternApex`, `.cap` | | See 3.2; cap 0.1 to 1000 |
| `rulerships.*` | -100 to 100, cap 0.1 to 1000 | See 3.3 |
| `dignities.*` points | -100 to 100 | See 3.4 |
| `dignities.stationRatio`, `.cazimiOrb`, `.combustOrb`, `.beamsOrb` | 0 to 1, 0 to 30° | Thresholds |
| `dignities.floor`, `.cap` | -1000 to 0, 0.1 to 1000 | Scale of the family |

Shipped profiles ([`src/dominance/config.ts`](../src/dominance/config.ts)):

| | `custom-dominance` | `traditional` | `modern` |
|---|---|---|---|
| Origin | A working hypothesis: angularity first, then aspects and rulerships, essential dignity last | Part of William Lilly's dignity points (*Christian Astrology*, 1647), with Egyptian terms and Dorothean triplicities (section 8) | Common modern practice |
| Weights A / As / R / D | 40 / 25 / 25 / 10 | 30 / 15 / 25 / 30 | 35 / 35 / 20 / 10 |
| Rulers | traditional | traditional | modern |
| Angularity | 15° linear, all angles 1, houses 5/2/0 | 10°, ASC and MC 1, DSC and IC 0.8, houses 5/3/0 | 10°, houses 4/1/0 |
| Aspects | five major, 10°, weight 1, cap 4 | five major, 8/8/7/7/5°, cap 3 | five major and quincunx, figures 1 and 2 (apex), cap 5 |
| Rulerships (ASC/MC/Sun/Moon/dispositor/final/reception, cap) | 10/8/4/4/2/4/0, 20 | 10/6/4/4/2/6/3, 20 | 10/6/6/4/1.5/4/2, 20 |
| Dignities | domicile 10, exaltation 8; 0 to 10 | domicile 5, exaltation 4, triplicity 3, term 2, face 1, detriment -5, fall -4, peregrine -5, fast 2, slow -2, retrograde -5, combust -5, under the beams -4, cazimi 5; -15 to 15 | domicile 5, exaltation 4, detriment -3, fall -2; -5 to 5 |

The rulership system stays adjustable in every profile: comparing both is part of the working hypothesis, and
modern practice sometimes keeps the traditional rulers. Only modern rulers with the dignities of the seven
traditional planets contradict each other, which the `mixedDoctrines` warning says (section 5). It reads the
parameters, not the name, so it covers edited and imported profiles.

A profile whose parameters are those of a shipped profile takes its name; a shipped profile whose parameters
change becomes `custom`. This applies to edits, to imported files and to the stored profile.

The fingerprint is the FNV-1a hash (eight hexadecimal digits) of the canonical JSON of the scoring
fields, `id`, `label` and `version` left out: two profiles with one fingerprint give the same scores.

## 5. Warnings

| Code | When | Consequence |
|---|---|---|
| `timeUnknown` | the birth time is unknown (noon used) | angularity and the rulers of the Ascendant and Midheaven are not significant |
| `polarHouses` | Placidus or Koch replaced by Porphyry inside the polar circles | house bonuses follow Porphyry |
| `nearCusp` | a planet less than 1° from a cusp | its house kind, hence its bonus, changes across the cusp |
| `noWeight` | all weights are zero | every total is 0 |
| `mixedDoctrines` | modern rulers with a non-zero dignity weight and points for triplicity, term, face or peregrine | a planet can lose its domicile to Uranus, Neptune or Pluto and become peregrine in tables that ignore them |

## 6. Reference results

[`src/dominance/fixtures`](../src/dominance/fixtures) holds the results of the three profiles for two
charts of the Swiss Ephemeris fixtures: 21 March 1905 at 23:10 UT in Sydney and 1 January 2000 at noon UT
in Paris. `make test` fails when the engine's
output drifts from them (`toMatchFileSnapshot`; CI never rewrites them). After a deliberate change of a
rule or a profile, regenerate them with `npx vitest run -u src/dominance` and review the diff in the pull
request: it shows which scores and ranks moved.

The Sydney chart also pins facts the unit tests check: Venus 0°51' after the Ascendant, in its own sign
(Taurus) and less than 1° from the cusp of house I, hence a `nearCusp` warning; the Venus-Neptune sextile
of 5°13'; Mars in Scorpio and Saturn in Aquarius, in their traditional domicile, which they lose with
modern rulers; with traditional rulers, three loops of one planet (Venus, Mars, Saturn); with modern
rulers, the loop Mercury → Mars → Pluto → Mercury and the mutual reception of Saturn and Uranus. The
Paris chart has a final dispositor with modern rulers, Uranus in Aquarius.

## 7. Interface and export

| Where | What |
|---|---|
| *Dominantes* tab | Profile choice, weight sliders, rulership system, angle orb, orbs and points of each aspect; copy, download or import a profile as JSON. Planets as stacked bars (one segment per family, its share of the total) with a table view; contributions of the selected planet; the wheel with the orb zones around the angles; the dispositor graph (loops on top, chains below, final dispositor ringed) with the same facts as sentences; the ranks and scores under another profile. |
| Export (`dominance`) | Profile, fingerprint and exact configuration; for each planet the total, the family scores, every contribution with its data (`evidence`) and its sentence (`text`), and its rank under each shipped profile (`presetRanks`); the dispositors; the warnings. `profiles` holds every shipped profile, whatever the active one: configuration, totals, family scores and dispositors, without the contributions, which would mostly repeat the same aspects and houses with other points. Results are rounded to 4 decimals, the configuration is not, so it imports back with the same fingerprint. The Markdown version writes the parameters needed to check a score as a table, *Barème du profil*: weight, floor and cap of each family, orbs of the angles and of the aspects. Two tables compare the shipped profiles, *Scores selon chaque profil* and *Conventions de chaque profil*, and the dispositors are listed for both rulership systems. It also says that these orbs differ from the display settings, so an aspect can count here and be absent from the aspect table, or the reverse. |
| Analysis prompt | Step 6 of the reading contract asks the assistant to copy the ranking unchanged and to separate the planets that hold their rank under every profile from those that depend on the weights. The chat instructions ask it not to average the profiles nor to pick the one that suits the reading, and to name what explains a gap. |

## 8. Limits

- Tropical, geocentric; the ten planets are ranked, Chiron and the calculated points are not.
- Aspects are measured in longitude only (no parallels of declination) and without applying/separating
  distinction.
- The Egyptian terms and Dorothean triplicities are one tradition among several (Ptolemaic terms, Lilly's
  triplicities differ). Lilly himself uses Ptolemy's terms and gives water to Mars by day and by night, so the
  `traditional` profile has part of his points but not his tables. The interface and the export say so.
- The `traditional` profile takes Lilly's points for the weakened states (retrograde, combust, under the beams) but
  not those for the opposite states, direct motion and freedom from the Sun's beams. These are the usual states:
  counting them would raise most planets and lower the Sun, to which neither applies. The oriental or occidental
  position is left out too.
- In the `traditional` profile Uranus, Neptune and Pluto have no essential dignity, so their dignity score starts in
  the middle of the scale (15 of 30 parts). This does not favour them on average: over 2,000 simulated charts (1930 to
  2020, random places) they get 13.4 parts, the seven traditional planets 13.1, with a spread about half as wide.
- No antiscia, no fixed stars, no hayz, no joys of the planets: each would be a new rule with its own
  points, added to a family and to the profiles.

## Sources

- Claudius Ptolemy, *Tetrabiblos*, book I: rulerships, exaltations, triplicities, terms.
- Dorotheus of Sidon, *Carmen Astrologicum*, book I: triplicity rulers by sect.
- Vettius Valens, *Anthology*, book I: Egyptian terms.
- William Lilly, *Christian Astrology* (1647), book I: table of essential and accidental fortitudes and debilities, mean motions.
