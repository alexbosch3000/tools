# sky-chart: guided personality reading and diagrams

The three lots are implemented. Paths are relative to `apps/sky-chart/`; line numbers are left out: search for the names.
Identifiers such as `ANA-04` are the rules of the [functional specification](../functional-specification.md); "the
contract" is [`src/export/readingContract.fr.md`](../../src/export/readingContract.fr.md).

**Left to do, in the repository of the skill:** make `natal-chart-reading` read the tensions and traits of the export (`EXP-07`) in place of its own derivation.

```mermaid
flowchart LR
    L1[Lot 1, done<br>Consistency and definitions] --> L2[Lot 2, done<br>Guided reading]
    L2 --> L3[Lot 3, done<br>Diagrams]
```

## Goal

Analyse a natal chart step by step, in a teaching way, with every useful synthetic information, and describe the
personality through astrology. Two requests of the owner:

1. Find missing features and check the definitions against online sources.
2. Explain personality themes with clear, short diagrams, without astrological drawings that the explanation does not need.

## Facts established before lot 1

They describe `main` at `98edaea`; the lots changed what F1 to F9, F11, F12 and F14 describe. Measured on 10,000 simulated charts (1930 to 2020, latitudes -45 to 55, default settings), or read in the code. A sample of
2,000 charts moves the percentages by one or two points.

| # | Fact | Source |
|---|---|---|
| F1 | Building the sky has a step-by-step view (Explorer). Reading the personality has one long page (Analyse), without steps. | Code |
| F2 | Analyse always names a dominant element and mode, counting the Ascendant and Midheaven. The contract counts the 10 planets and requires a lead of 2. No clear dominant element in 63 % of charts, mode in 52 %. | Simulation |
| F3 | In the 12-point count of Analyse, the first element is tied in 22 % of charts and leads by only 1 in 36 %. Analyse and the export name every tied element (`ANA-04`, `EXP-06`), but call an element that leads by 1 dominant. | Simulation, code |
| F4 | "Aspects les plus serrés" mixes in Chiron, the Node and Lilith: 2.5 of 8 lines on average. The contract treats them as secondary. | Simulation |
| F5 | Analyse puts the modern ruler of the Ascendant first, the contract the traditional one. They differ in 24 % of charts. "Maîtres des maisons" gives the modern rulers only (`ANA-10`). | Simulation, code |
| F6 | Lesson 10, Analyse and the contract each use a different reading order, although lesson 10 says that Analyse follows its own. | Code |
| F7 | Lesson 9 says an outer planet moves backwards "quelques semaines". Computed for 2000 to 2020: Mars 60 to 81 days, Jupiter 117 to 124, Saturn 134 to 141, Uranus 152 to 154, Neptune 159 to 160, Pluto 158 to 162. | App engine |
| F8 | Four phases of the Moon are described by the exact aspect that opens them ("Soleil et Lune réunis", "Carré croissant", "Opposition", "Carré décroissant"), but each covers the 45° that follow: the sample chart, "Dernier quartier", is 32° past the square. | `MOON_PHASES`, `moonPhase` |
| F9 | Kite (5.3 % of charts) and mystic rectangle (3.4 %) are not detected. The contract names both, and [Astrotheme](https://www.astrotheme.com/files/figures-composed-aspects.php) describes both. | Simulation |
| F10 | `findPatterns` also feeds the dominance score (`aspectScore.ts`): a new figure changes the scores of the `modern` profile, the only shipped one whose `patternMember` and `patternApex` are not 0, and those of edited profiles. | Code |
| F11 | The `natal-chart-reading` skill (0.8, kept in another repository) already derives tensions, trait links and figures in Python (`derive_tensions`, `derive_trait_links`, `figures` in `scripts/derive_facts.py`). The app does not derive tensions or trait links. | Code |
| F12 | The app searches figures among the 10 planets (`CALC-30`). The skill also uses the angles and the calculated points, and the contract lets a figure that holds the Ascendant give a trait. | Code |
| F13 | The skill holds a copy of the contract, identical today: a change to the contract has to be made in both. | Comparison of the files |
| F14 | The validator and the fact sheet of the skill accept an export, still in version 1, with a kite, a mystic rectangle, no dominant element and an extra field. The Markdown export then writes "Élément dominant : ." | Prototype export |

Definitions compared with [Astrotheme](https://www.astrotheme.com/astrology_aspects.php): trine, square, opposition and
sextile agree. Astrotheme finds the semisextile "rather harmonious" but delicate, and says that the quincunx takes after
both the trine and the square: calling the first harmonious and the second tense is a simplification; both can stay.

## Lot 1 - Consistency and definitions

| Change | Where | Rules |
|---|---|---|
| Clear dominant or "aucune dominante nette", from the 10-planet count, with both counts shown, in the view and in the export | `astro/analysis.ts`, `AnalysisView.tsx`, `export/` | `ANA-04`, `EXP-06` |
| Tightest aspects: planets and angles first, secondary points apart | `AnalysisView.tsx` | `ANA-09` |
| Strength of an aspect in words, with the grid of the contract | `astro/`, `AnalysisView.tsx` | `ANA-09` |
| Traditional ruler of the Ascendant first, then the modern one when it differs | `AnalysisView.tsx` | `ANA-03` |
| One reading order, the one of the contract, in lesson 10 and Analyse | `content/lessons.ts`, `AnalysisView.tsx` | Section 10 |
| Real retrograde durations in lesson 9 (F7), wording of the four phases (F8) | `content/lessons.ts`, `content/meanings.ts` | None |
| Kite and mystic rectangle, lesson 6 included | `astro/aspects.ts`, `content/meanings.ts`, `content/lessons.ts` | `CALC-30` |

Traps:

- **Dominance score:** keep the new figures out of it, or change it on purpose with its fixtures (F10). Either way,
  `docs/dominance.md` says that the score and Analyse use the same function: update it.
- **Kite:** it contains a grand trine. Show the kite in its place, as a grand cross replaces its T-squares.
- **Export:** `dominantElements` and `dominantModalities` become empty lists when nothing is clear. The counts keep
  the 12 points. Four texts depend on this and change with it: the Markdown export (F14), its prompt (`aiPrompt.fr.md`,
  rule 2), the note on the counts (`readingNotes.ts`) and `EXP-06`.
- **Tests:** `AnalysisView.test.ts` and `chartExport.test.ts` expect a dominant element for the sample chart.

Acceptance criteria:

- [x] Sample chart (Paris, 1 January 2000, 12:00): no clear dominant element (fire, earth and air have 3 planets each), fixed mode clear (5 against 3).
- [x] The main list of the tightest aspects never holds Chiron, a node or Lilith.
- [x] The words and limits of the strength grid are those of the contract: a test reads them from the file.
- [x] A kite and a mystic rectangle are found on synthetic charts, and shown and exported; the grand trine of the kite is not listed again.
- [x] Dominance scores and `src/dominance/fixtures` unchanged.
- [x] The skill's `validate_export.py` accepts the export, still in version 1.

## Lot 2 - Guided reading

- A reading in steps, following the 8 steps of the contract.
- Tensions with their counterweights, personality traits, links between traits (reinforcement or contradiction).
- The 12 life themes of the contract. Eleven have the same form: factors, what agrees, what disagrees. The twelfth,
  "Tensions et ressources", is the table of the tensions and their counterweights.
- Quincunxes count as tensions in the contract, but the default settings do not tick them: compute them apart from the
  settings, as the figures already do (`CALC-30`).
- Texts composed from a fixed vocabulary, without AI. A written interpretation stays the role of the skill.
- Unknown birth time: keep every section and say in it what is not interpreted, as the contract asks.

Acceptance criteria:

- [x] The titles and the order of the steps and of the themes are those of the contract: a test reads them from the file.
- [x] Sample chart: the tensions and the trait links are those of the skill's fact sheet, or the difference is a recorded decision.
- [x] Unknown birth time: no text interprets the Ascendant, the Midheaven, the houses or what depends on them, and each section concerned says so.

## Lot 3 - Diagrams

| Diagram | Question it answers | Data |
|---|---|---|
| Map of traits | Which traits reinforce or contradict each other? | Figures, and aspects between the factors that give a trait: Sun, Moon, Mercury, Venus, Mars, Ascendant, chart ruler |
| Balance of tensions | Which poles pull apart, and what compensates? | Oppositions, squares, quincunxes, mediators, supports. Also the diagram of the twelfth theme |
| Profile of tendencies | Where does the distribution lean? | Elements, modes, hemispheres |
| Theme card, one format for the other 11 themes | What converges or diverges on this theme? | Factors of the contract |

Everyday words first, the astrological support on demand; no wheel, no glyph alone.

Acceptance criteria:

- [x] Each diagram is readable on a screen of 320 px (`ENV-02`).
- [x] A screen reader gets the same information as text.
- [x] No glyph appears without the name it stands for.

## Decisions

| Lot | Question | Decision |
|---|---|---|
| Lot 2 | Where do the rules for tensions and traits live? | In the app, exported, then read by the skill, to change too: two copies would diverge. |
| Lot 2 | Where does the guided reading appear? | In Analyse, whose blocks go under the steps: one reading order (F6) and no eighth tab. |
| Lot 2 | Do the figures of the reading include the Ascendant and the Midheaven (F12)? | Yes when the birth time is known, as the contract and the skill do. The dominance score keeps the 10 planets. |
| Lot 2 | Which ruler do the themes use for a house (F5)? The contract only settles the Ascendant. | The traditional one, then the modern one when it differs, as for the Ascendant. |
| Lot 2 | What does the view show first? | The personality traits, open, as the contract plans them before the steps. Steps and themes are folded, each with a summary or a question. The portrait and the main signatures need written prose: they stay the role of the skill. |
| Lot 2 | How many traits does one planet give? | One, with every fact that supports it (`CALC-50`): the same word twice would read as two traits. |
| Lot 2 | Are the tensions that share a pole merged, as the contract suggests? | No: one line for each aspect keeps its orb, its strength and its counterweights together. The assistant may merge them. |
| Lot 2 | Where do the app and the fact sheet of the skill (0.8) differ? | See below. |
| Lot 3 | Where does each diagram go? | Where its question is asked, once: the map under the traits, the profile in step 5 in place of the bars with glyphs, the cards and the balances in the themes. |
| Lot 3 | How does the astrology stay on demand? | "Voir l’appui astrologique", folded, under each diagram (`ANA-26`). The traits keep their facts in view: the contract asks each one to cite them. |
| Lot 3 | How does a screen reader read the map? | It reads the numbered list beside it (`ANA-27`): a description of the drawing would say the same twice. |
| Lot 3 | Does the profile keep both counts, which the contract asks for? | Yes, at the end of each bar. The hemispheres hold planets only: one count. |
| After lot 3 | Which planet counts as a dominant in a tension? | The one that more than half of the shipped profiles rank first or second, as the skill does since 0.9: the ranking of the tensions no longer changes with the profile in use (`CALC-45`). |

### Comparison with the skill (0.8)

Sample chart: same tensions, scores, counterweights, tensions of the distribution and candidate aspects for the trait links.
On 200 more simulated charts with a known birth time, exported and read by `derive_facts.py`, the only differences are these:

| Difference | App | Skill | Reason |
|---|---|---|---|
| Two tensions of equal score whose orbs differ by less than 0.01° (once in 1,377) | Exact orb | Orb rounded to 0.01° | The app has the exact value |
| Quincunx between an angle and Chiron or a calculated point | Left out | Derived | The orb set in use leaves these pairs out (section 6 of the specification) |
| Figures that hold Chiron or a calculated point | Left out | Listed, with a mark | The contract gives them no trait and no conclusion of their own |
| T-squares inside a grand cross | Left out | Listed | `CALC-30` |

Without a birth time, the skill still counts the ruler of the Ascendant and the dominants in the scores; the app does not (`CALC-54`).
The app does not derive the solar phase of a planet, nor its place in the sect.
