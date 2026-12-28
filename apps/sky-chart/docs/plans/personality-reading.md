# sky-chart: guided personality reading, diagrams and MBTI comparison

Plan of the remaining work, on hold since 28 December 2026. Written against `main` at `df2ff88`, all checks green.
Nothing below is implemented. Paths are relative to `apps/sky-chart/`; line numbers are left out: search for the names.

**To resume:** read this page, check that the facts still hold, settle the open decisions of the lot, then do one lot per
pull request, starting with lot 1.

```mermaid
flowchart LR
    L1[Lot 1<br>Consistency and definitions] --> L2[Lot 2<br>Guided reading]
    L2 --> L3[Lot 3<br>Diagrams]
    L2 --> L4[Lot 4<br>MBTI type entry]
    L3 --> L5[Lot 5<br>Comparison]
    L4 --> L5
```

## Goal

Analyse a natal chart step by step, in a teaching way, with every useful synthetic information, and describe the
personality through astrology. Three requests of the owner:

1. Find missing features and check the definitions against online sources.
2. Explain personality themes with clear, short diagrams, without astrological drawings that the explanation does not need.
3. Add the MBTI personality type, compare it with the chart and show where they disagree.

## Facts established

Measured on 2,000 simulated charts (1930 to 2020, latitudes -45 to 55, default settings), or read in the code.

| # | Fact | Source |
|---|---|---|
| F1 | Building the sky has a step-by-step view (Explorer). Reading the personality has one long page (Analyse), without steps. | Published site |
| F2 | Analyse always names a dominant element and mode, counting the Ascendant and Midheaven. The reading contract counts the 10 planets and requires a lead of 2. No clear dominant element in 63.8 % of charts, mode in 53.0 %. | Simulation |
| F3 | Two elements tie for first in 23.3 % of charts (12-point count); Analyse then shows the first of the list without saying so. The export lists all tied ones. | Simulation, `chartExport.ts` |
| F4 | "Aspects les plus serrés" mixes in Chiron, the Node and Lilith: 2.5 of 8 lines on average. The contract treats them as secondary. | Simulation |
| F5 | Analyse puts the modern ruler of the Ascendant first, the contract the traditional one. They differ in 24.4 % of charts. | Simulation |
| F6 | Lesson 10, Analyse and the contract each use a different reading order. | Code |
| F7 | Lesson 9 says an outer planet moves backwards "quelques semaines". Computed for 2000 to 2020: Mars 60 to 81 days, Jupiter 117 to 124, Saturn 134 to 141, Uranus 152 to 155, Neptune 159 to 160, Pluto 158 to 162. | App engine |
| F8 | The last quarter phase is described as "Carré décroissant", but covers 45°: the sample chart is 32° away from the square. | `MOON_PHASES` |
| F9 | Kite (5.8 % of charts) and mystic rectangle (4.0 %) are not detected. The contract and [Astrotheme](https://www.astrotheme.com/files/figures-composed-aspects.php) describe both. | Simulation |
| F10 | `findPatterns` also feeds the dominance score (`aspectScore.ts`): a new figure changes the profile whose `patternMember` and `patternApex` are not 0. | Code |
| F11 | The `natal-chart-reading` skill (0.8) already derives tensions, trait links and figures in Python (`derive_tensions`, `derive_trait_links`, `figures` in `scripts/derive_facts.py`). The app does not. | Code |

Definitions compared with [Astrotheme](https://www.astrotheme.com/astrology_aspects.php): trine, square, opposition and
sextile agree. The semisextile as harmonious is debated, the quincunx as tense is a simplification; both can stay.

## Lot 1 - Consistency and definitions

| Change | Where |
|---|---|
| Clear dominant or "aucune dominante nette", from the 10-planet count, in the view and in the export | `astro/analysis.ts`, `AnalysisView.tsx`, `export/` |
| Tightest aspects: planets and angles first, secondary points apart | `AnalysisView.tsx` |
| Strength of an aspect in words, with the grid of the contract | `astro/`, `AnalysisView.tsx` |
| Traditional ruler of the Ascendant first, then the modern one when it differs | `AnalysisView.tsx` |
| One reading order, the one of the contract, in lesson 10 and Analyse | `content/lessons.ts`, `AnalysisView.tsx` |
| Real retrograde durations in lesson 9 (F7), wording of the last quarter (F8) | `content/lessons.ts`, `content/meanings.ts` |
| Kite and mystic rectangle | `astro/aspects.ts`, `content/meanings.ts` |

Trap: keep the new figures out of the dominance score, or change it on purpose with its fixtures and `docs/dominance.md`
(F10). A kite contains a grand trine: avoid counting it twice.

Acceptance criteria:

- [ ] Sample chart (Paris, 1 January 2000, 12:00): no clear dominant element (fire, earth and air have 3 planets each), fixed mode clear (5 against 3).
- [ ] A kite and a mystic rectangle are found on synthetic charts, and shown and exported.
- [ ] Dominance scores and `src/dominance/fixtures` unchanged.
- [ ] The skill's `validate_export.py` accepts the export, still in version 1.

## Lot 2 - Guided reading

- A reading in steps, following the 8 steps of `src/export/readingContract.fr.md`.
- Tensions with their counterweights, personality traits, links between traits (reinforcement or contradiction).
- The 12 life themes of the contract, each with its factors, what agrees and what disagrees.
- Texts composed from a fixed vocabulary, without AI. A written interpretation stays the role of the skill.
- Unknown birth time: leave out what depends on it, as the contract says.

## Lot 3 - Diagrams

| Diagram | Question it answers | Data |
|---|---|---|
| Map of traits | Which traits reinforce or contradict each other? | Figures, aspects between personal planets |
| Balance of tensions | Which poles pull apart, and what compensates? | Oppositions, squares, quincunxes, mediators |
| Profile of tendencies | Where does the distribution lean? | Elements, modes, hemispheres |
| Theme card, one format for the 12 themes | What converges or diverges on this theme? | Factors of the contract |

Everyday words first, the astrological support on demand; no wheel, no glyph alone. Readable at 320 px and by a screen reader.

## Lot 4 - MBTI type entry

- The user enters four letters and, if known, the strength of each axis. No built-in questionnaire: the MBTI items need the
  [written permission](https://www.themyersbriggs.com/en-US/Support/Copyright-and-Permissions) of the publisher.
- Personal data: kept in the browser, left out of the share link, exported only on explicit choice.
- Check the trademark guidelines before choosing the label shown on screen.

## Lot 5 - Comparison

Two introspection grids side by side, axis by axis, with agreements and differences. **No merged score and no claim of a more
realistic profile**: no evidence supports one. Two random types agree on at least 2 axes of 4 in 69 % of cases (11/16),
which the screen must say.

| Axis | Astrological counterpart | Strength of the link |
|---|---|---|
| S / N | Earth / Fire | Used in psychological astrology, [debated](https://www.seba.health/library/myth-and-religion/arroyo-astrology-psychology-four-elements) |
| T / F | Air / Water | Same |
| E / I | Hemispheres or polarity | Hypothesis of this plan, no source; polarity would count the elements twice |
| J / P | Modes | Hypothesis of this plan, no source; the weakest |

## Open decisions

| Before | Question | Recommendation |
|---|---|---|
| Lot 2 | Where do the rules for tensions and traits live? | In the app, exported, then read by the skill (kept in another repository, to change too). Two copies would diverge. |
| Lot 5 | Keep E / I and J / P? | Show them as "non comparables" |

## Sources not read in full

The network of the session blocked these pages; only search extracts were seen. Read them before relying on them.

- MBTI permissions and the element to function mapping: the two links above.
- [Scientific American](https://scientificamerican.com/article/personality-tests-arent-all-the-same-some-work-better-than-others): an MBTI-style test about half as accurate as the Big Five; sun signs predict nothing.
- [Discover](https://www.discovermagazine.com/how-accurate-are-zodiac-signs-heres-what-science-says-45789): 2017 study of 65,268 people, no similarity within a sign.
- Licence of the Open Extended Jungian Type Scales, a possible free questionnaire: not confirmed.
