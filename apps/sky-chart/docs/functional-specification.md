# sky-chart functional specification

What the application does, screen by screen and rule by rule, written from the source code and from the published
site run in a browser.

| Reader | Start with |
|---|---|
| User | [Purpose](#1-purpose-and-scope), [Navigation](#3-navigation-and-shared-state), then the section of the view |
| Maintainer | The section of the area to change, then [Traceability](#19-traceability) |
| AI agent | [How to use this document](#how-to-use-this-document), then as a maintainer |

This document holds behaviour only. Other subjects live elsewhere:

| Subject | Document |
|---|---|
| Design, modules, technical choices | [architecture.md](architecture.md) |
| Scoring rules of the dominant planets | [dominance.md](dominance.md) |
| Build, configuration, installation, operations, measured accuracy | [README.md](../README.md) |

### How to use this document

- Every rule has a stable identifier (`BIRTH-04`). Quote it in an issue, a test name, a commit or a prompt.
- A change of behaviour updates its rule in the same pull request. A new rule takes the next number of its area; the
  number of a removed rule is not reused.
- Texts between quotes are the French labels of the interface, copied from the source.
- Rules describe the implemented behaviour. A place where the result differs from what
  the interface says or offers is an observation, not a rule to preserve: it goes to section
  [18](#18-observed-differences-between-texts-and-behaviour).

## Contents

1. [Purpose and scope](#1-purpose-and-scope)
2. [Vocabulary](#2-vocabulary)
3. [Navigation and shared state](#3-navigation-and-shared-state)
4. [Birth data](#4-birth-data)
5. [Time bar](#5-time-bar)
6. [Calculation rules](#6-calculation-rules)
7. [Explorer en 3D](#7-explorer-en-3d)
8. [Carte du ciel](#8-carte-du-ciel)
9. [Aspects](#9-aspects)
10. [Système solaire](#10-système-solaire)
11. [Analyse](#11-analyse)
12. [Dominantes](#12-dominantes)
13. [Évolution](#13-évolution)
14. [Apprendre](#14-apprendre)
15. [Réglages](#15-réglages)
16. [Saved charts, sharing and export](#16-saved-charts-sharing-and-export)
17. [Cross-cutting rules](#17-cross-cutting-rules)
18. [Observed differences between texts and behaviour](#18-observed-differences-between-texts-and-behaviour)
19. [Traceability](#19-traceability)

## 1. Purpose and scope

The user enters the date, time and place of a birth. The application calculates the sky at that instant and shows it as
an astronomical scene, an astrological chart, a set of readings and a course. Every result can be replayed at another
moment between 1900 and 2030.

```mermaid
flowchart LR
    birth[Birth: date, time, place, legal time] --> instant[UT instant]
    instant --> chart[Chart: positions, angles, houses, aspects]
    settings[Réglages] --> chart
    timebar[Time bar] --> chart
    chart --> astro[Astronomy: Explorer en 3D, Système solaire]
    chart --> wheel[Astrology: Carte du ciel, Aspects, Analyse, Dominantes]
    chart --> time[Time: Évolution]
    learn[Course: Apprendre] --- astro & wheel & time
    chart --> out[Export, link, saved charts]
```

| User goal | Where |
|---|---|
| Understand how a chart is built from the sky | Explorer en 3D, Apprendre |
| Read exact positions, houses and aspects | Carte du ciel |
| See what links one body to the others, or several bodies together | Aspects |
| Understand retrograde motion | Système solaire |
| Read a chart step by step: personality traits, tensions, life themes | Analyse |
| Know which planets stand out, and why | Dominantes |
| Check how much the birth time matters; date the events | Évolution |
| Compare the sky of another day with the birth chart | Time bar, mode "Transits" |
| Keep a chart, send it, or have it read by an AI assistant | "Enregistrés", "Partager", "Exporter" |

Out of scope: sidereal zodiac, asteroids other than Chiron, comparison of two people's charts, solar returns,
progressions, predictions, user accounts, server-side storage.

## 2. Vocabulary

| Interface | Code | Meaning |
|---|---|---|
| "Thème" | `Chart` | Positions, angles, houses and aspects for one instant and one place |
| Natal chart | `natal` | Chart of the birth instant |
| "Moment affiché" | `currentMs` | Instant chosen with the time bar |
| "Thème recalculé" | mode `recast` | The whole chart, houses included, is calculated for the displayed moment |
| "Transits" | mode `transit` | The natal chart stays; the bodies of the displayed moment are placed in its houses |
| "Astres" | `BodyId` | Ten planets (Sun and Moon included), Chiron, and three calculated points |
| Planets | `PLANET_IDS` | Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto |
| "Points calculés" | kind `point` | "Nœud Nord", "Lilith", "Part de Fortune" |
| AS, MC, DS, FC | `asc`, `mc`, `dsc`, `ic` | Ascendant, Midheaven, Descendant, Imum Coeli |
| "Orbe" | `orb` | Gap between an aspect and its exact angle |
| "appliquant", "séparant" | `applying` | The orb is closing, or opening |
| "Exemple" | `EXAMPLE_BIRTH` | Paris, 1 January 2000, 12:00 (`Europe/Paris`) |

## 3. Navigation and shared state

```mermaid
stateDiagram-v2
    [*] --> Shared: valid link #t=...
    [*] --> Stored: a chart is stored
    [*] --> Example: neither
    Shared --> Explorer
    Stored --> Explorer
    Example --> BirthForm: opens by itself
    BirthForm --> Explorer: Calculer le thème
    BirthForm --> Explorer: Voir un exemple, Annuler
    state Explorer {
        [*] --> Step6
    }
```

| ID | Rule |
|---|---|
| NAV-01 | Eight tabs, always visible: "Explorer en 3D", "Carte du ciel", "Aspects", "Système solaire", "Analyse", "Dominantes", "Évolution", "Apprendre". Changing tab scrolls to the top of the page. |
| NAV-02 | The application opens on "Explorer en 3D", step 6 ("Vue libre"), at the birth instant, mode "Thème recalculé". The tab, the step and the state of the time bar are not kept on reload and are not in the address. |
| NAV-03 | Chart shown at load, by priority: the birth carried by the link, the last chart entered, the example. An unreadable link is ignored without a message. |
| NAV-04 | The birth form opens by itself only when the example is shown because nothing is stored. |
| NAV-05 | The header shows the current chart: name (or "Thème", or "Exemple"), local date and time (or the date and "(heure inconnue)"), place. A click opens the form with these values; over the example it opens a blank form. |
| NAV-06 | Header actions: "Nouveau thème" (blank form), "Enregistrés" with the number of saved charts, "Partager", "Exporter", "Réglages". |
| NAV-07 | While the example is shown, every view but "Apprendre" has a banner "Thème d’exemple (Paris, 1er janvier 2000 à midi)." with the link "Saisir une naissance". |
| NAV-08 | One selected body or angle is shared by "Explorer en 3D", "Carte du ciel" and "Système solaire". Selecting it again clears it. "Dominantes" has its own selection, and "Aspects" its own choice of one or several points (ASP-02). |
| NAV-09 | Entering a birth or opening a saved chart stops playback, returns to the birth instant and clears the selection and the choice of "Aspects". |
| NAV-10 | Short messages appear for 2.5 seconds, over an open dialog too (`role="status"`). |
| NAV-11 | The footer credits the data sources and states "Calculs effectués dans le navigateur, aucune donnée transmise." |

Chart read by each view, once the displayed moment differs from the birth:

| View | "Thème recalculé" | "Transits" |
|---|---|---|
| Explorer en 3D, sphere and explanations | chart of the moment | bodies of the moment, natal houses and angles |
| Explorer en 3D, wheel | chart of the moment | natal chart with the outer ring of transits |
| Carte du ciel | chart of the moment | natal chart with the outer ring of transits |
| Système solaire | sky of the moment | sky of the moment |
| Aspects | chart of the moment | natal chart, said by a notice |
| Analyse, Dominantes | chart of the moment, announced by a notice | natal chart |
| Évolution | windows centred on the moment | same, with events read against the natal chart |

At the birth instant both modes show the natal chart.

## 4. Birth data

Dialog "Données de naissance".

| Field | Rule |
|---|---|
| "Nom ou libellé (facultatif)" | Up to 80 characters |
| "Date" | 1900-01-01 to 2030-12-31 |
| "Heure locale" | `HH:MM`, required unless the time is unknown |
| "Heure inconnue (calcul à midi, maisons et Ascendant non significatifs)" | Sets 12:00 and disables the time field |
| "Lieu de naissance" | A place of the list, or coordinates |
| "Heure légale" | "Fuseau historique" (default), "Décalage manuel" or "Heure solaire locale" |

### Form

| ID | Rule |
|---|---|
| BIRTH-01 | "Calculer le thème" is disabled while the data is invalid. One message is shown, in this order: "Date ou heure invalide.", "La date doit être comprise entre le 1er janvier 1900 et le 31 décembre 2030.", "Choisissez un lieu dans la liste ou saisissez des coordonnées.", "Fuseau horaire ou décalage invalide." It appears once a date is typed. |
| BIRTH-02 | As soon as the data is valid, "Instant calculé :" gives the UT instant and the UTC offset used, updated at each change. |
| BIRTH-03 | "Voir un exemple" loads the example. "Annuler", the close button and Escape leave the current chart unchanged. |
| BIRTH-04 | A blank form starts with the zone `Europe/Paris` and no place. |

### Place

| ID | Rule |
|---|---|
| BIRTH-10 | The list holds the cities over 15,000 inhabitants worldwide and over 1,000 in French-speaking countries. It loads when the form opens ("Chargement de la liste des lieux…"). |
| BIRTH-11 | Search starts at 2 characters and returns 12 results at most: exact names, then names that start with the text, then names that contain it (from 3 characters). Population breaks ties. |
| BIRTH-12 | Search ignores case, accents and punctuation, reads `St` and `Ste` as `Saint` and `Sainte`, and knows French names of foreign cities. Letters without an accent-free decomposition, such as `ø`, must be typed. |
| BIRTH-13 | A last word can narrow the search to a department, region or country code: `Paris 75`, `Springfield US`. |
| BIRTH-14 | Coordinates are accepted as decimals (`48.85, 2.35`, `-33.87 151.21`) or as whole degrees, optional minutes and seconds, with letters (`48°51'N 2°21'E`, `48 51 N, 2 21 E`). West is `O` or `W`. Decimals combined with letters are not read. |
| BIRTH-15 | Arrow keys move in the list, Enter chooses, Escape closes the list and keeps the form open. |
| BIRTH-16 | Without a result: "Aucun lieu trouvé. Essayez une ville proche, ou saisissez des coordonnées." |
| BIRTH-17 | The place counts once chosen. While the text differs from the chosen place, the form asks for a choice and cannot be submitted; typing the chosen text back restores the place. The line under the field shows the coordinates of the chosen place. |

### Legal time

```mermaid
flowchart TD
    place[Place chosen] --> mode{Heure légale}
    mode -->|Fuseau historique| zone[Zone detected from the place, editable list]
    mode -->|Décalage manuel| offset[Manual offset]
    mode -->|Heure solaire locale| lmt[4 minutes per degree of longitude]
    zone --> iana[Offset in force at the date, IANA history]
    iana --> notice{French birth on another clock than Paris?}
    notice -->|possible| propose[Notice and button Utiliser UTC...]
    propose -->|accepted| offset
    notice -->|no| ut[UT instant]
    propose -->|ignored| ut
    offset --> ut
    lmt --> ut
```

| ID | Rule |
|---|---|
| BIRTH-20 | In mode "Fuseau historique", choosing a place sets the zone; the user can choose another one. In the other modes the place does not change the mode. |
| BIRTH-21 | A local time skipped by a clock change is read with the offset in force before the jump; a warning says that it did not exist. |
| BIRTH-22 | A local time that occurred twice takes the first occurrence; a warning says to use a manual offset for the second. |
| BIRTH-23 | Before 1970 a hint says that the IANA database only guarantees the time of the city that names the zone. |
| BIRTH-24 | A manual offset is written `+2`, `-3:30` or `+05:45`, within 14 hours of UTC. The default is `+01:00`. While the text cannot be read, the form shows "Fuseau horaire ou décalage invalide." and cannot be submitted. |
| BIRTH-25 | A notice proposes another offset for a birth in France in the zone `Europe/Paris` when the offsets differ: departments 57, 67 and 68 up to 31 December 1918 (time of Berlin); departments south of the demarcation line, or crossed by it, from 14 June 1940 to 31 October 1942. |
| BIRTH-26 | The notice of BIRTH-25 never applies by itself. Its button switches to "Décalage manuel" with the proposed offset. It is also shown for typed coordinates in the zone `Europe/Paris`, whose department is unknown. |

### Unknown time

| ID | Rule |
|---|---|
| BIRTH-30 | Noon is used. Warnings appear in "Explorer en 3D" (steps 3 to 5), "Carte du ciel", "Aspects" (ASP-08), "Analyse" (Moon within ±6°; each section says what it leaves out, ANA-22) and "Dominantes". |
| BIRTH-31 | Angles and houses stay displayed for noon, except in "Aspects" (ASP-08). |

## 5. Time bar

The bar ("Voyage dans le temps") sets the displayed moment. It is attached under the scene or the wheel in "Explorer en
3D", "Carte du ciel", "Aspects" and "Système solaire", runs along the bottom of the screen in "Analyse", "Dominantes" and
"Évolution", and is absent from "Apprendre".

| Control | Values | Default |
|---|---|---|
| Step | "1 min", "10 min", "1 h", "1 jour", "1 sem.", "1 mois", "1 an" | "1 h" |
| Playback speed | "1 min/s", "10 min/s", "1 h/s", "6 h/s", "1 jour/s", "1 sem./s", "1 mois/s", "1 an/s" | "1 h/s" |
| Playback direction | future, past | future |
| Range of the slider | "±3 h", "±2 j", "±2 mois", "±2 ans" around the birth, or "1900-2030" | "±2 j" |
| Mode | "Thème recalculé", "Transits" | "Thème recalculé" |
| Jumps | "Naissance", "Maintenant", a date and a time | |

| ID | Rule |
|---|---|
| TIME-01 | The moment is limited to 1899-12-31 00:00 UT - 2031-01-01 23:59 UT. Playback stops at a limit; "Maintenant" is brought back into it. |
| TIME-02 | The moment is displayed in the legal time of the birth place, with the UTC offset in force at that moment and the UT instant. |
| TIME-03 | A badge gives the distance from the birth: years and months, or days and hours, or hours and minutes; "naissance" below 30 seconds. |
| TIME-04 | Month and year steps follow the calendar in UT and keep the day when it exists (31 January plus one month gives the last day of February). |
| TIME-05 | A step, the slider, a jump or a date stops playback. Changing the speed, the direction or the mode does not. |
| TIME-06 | The slider keeps its range when the moment leaves it: its thumb then stays at the end. |
| TIME-07 | The date field reads the typed date and time in the legal time mode of the birth. |
| TIME-08 | Keyboard: Space plays or pauses, the left and right arrows move by one step, Home returns to the birth. The keys are ignored while a dialog is open, in a text field, a list or a slider, and with Alt, Ctrl or Meta; Space on a focused button activates the button. |
| TIME-09 | When the bar is 680 px wide or less, or the screen 500 px high or less, "Options" unfolds the secondary controls: range, UT line, mode, jumps. |
| TIME-10 | The settings of the bar are shared by all views. |

## 6. Calculation rules

### Bodies and signs

| ID | Rule |
|---|---|
| CALC-01 | Tropical zodiac, apparent geocentric positions, true ecliptic of the date. |
| CALC-02 | 14 bodies: ten planets, Chiron, the lunar node (true or mean), Lilith (mean or true), the Part of Fortune. |
| CALC-03 | Part of Fortune: Ascendant + Moon - Sun by day, Ascendant + Sun - Moon by night. Day means that the Sun is above the horizon, whatever the house system. |
| CALC-04 | A body is retrograde when its longitude decreases. Calculated points are never marked retrograde. |
| CALC-05 | Displayed positions are truncated, not rounded: to the minute on the wheel, to the second in the tables and details. |

| Sign | Element | Mode | Ruler | Traditional ruler if different | Exaltation |
|---|---|---|---|---|---|
| "Bélier" | Fire | Cardinal | Mars | | Sun |
| "Taureau" | Earth | Fixed | Venus | | Moon |
| "Gémeaux" | Air | Mutable | Mercury | | |
| "Cancer" | Water | Cardinal | Moon | | Jupiter |
| "Lion" | Fire | Fixed | Sun | | |
| "Vierge" | Earth | Mutable | Mercury | | Mercury |
| "Balance" | Air | Cardinal | Venus | | Saturn |
| "Scorpion" | Water | Fixed | Pluto | Mars | |
| "Sagittaire" | Fire | Mutable | Jupiter | | |
| "Capricorne" | Earth | Cardinal | Saturn | | Mars |
| "Verseau" | Air | Fixed | Uranus | Saturn | |
| "Poissons" | Water | Mutable | Neptune | Jupiter | Venus |

### Houses

| ID | Rule |
|---|---|
| CALC-10 | Systems: "Placidus" (default), "Koch", "Porphyre", "Regiomontanus", "Campanus", "Maisons égales", "Signes entiers". |
| CALC-11 | Inside the polar circles Placidus and Koch are replaced by Porphyry, as is any other system whose cusps are not in order there. The table of the houses and step 4 of the explorer say so. |
| CALC-12 | A body less than 1° from a cusp is flagged with the neighbouring house: `VIII ≈ VII`. Its house does not change. |

### Aspects

| ID | Rule |
|---|---|
| CALC-20 | Five major aspects (ticked by default) and six minor ones. A pair has one aspect at most, the closest to exactness. |
| CALC-21 | Allowed orb = orb of the set, adjusted to the two bodies, multiplied by the tolerance. |
| CALC-22 | Transit aspects use 30 % of the allowed orb. They link a moving body (ten planets, Chiron, node) to a natal point (the same, Lilith, Ascendant, Midheaven). |
| CALC-23 | An aspect with an angle is neither applying nor separating. |
| CALC-24 | Strength of an aspect by its orb: "très fort" below 1°, "fort" below 3°, "notable" below 5°, "secondaire" below 8°, "à relativiser" from 8°. |

| Aspect | Angle | Nature | "SkyChart" | "Astrothème" | "Astro.com" |
|---|---|---|---|---|---|
| "Conjonction" | 0° | neutral | 8° | 10.5° | 10° |
| "Opposition" | 180° | tense | 8° | 10° | 10° |
| "Trigone" | 120° | harmonious | 7° | 8.3° | 10° |
| "Carré" | 90° | tense | 7° | 7.8° | 10° |
| "Sextile" | 60° | harmonious | 5° | 6.1° | 6° |
| "Quinconce" | 150° | tense | 3° | 2.7° | 3° |
| "Semi-sextile" | 30° | harmonious | 2° | 1.4° | 3° |
| "Semi-carré" | 45° | tense | 2° | 1.5° | 3° |
| "Sesqui-carré" | 135° | tense | 2° | 2.5° | 3° |
| "Quintile" | 72° | harmonious | 1.5° | 1.2° | 2° |
| "Biquintile" | 144° | harmonious | 1.5° | 1.2° | 2° |

| Set | Adjustment | Pairs left out |
|---|---|---|
| "SkyChart" | Major aspects with the Sun or the Moon: +2° (+1° for the sextile). With Chiron, a calculated point or an angle: ×0.6 | Pairs without a planet |
| "Astrothème" | +0.3° for each of Sun and Moon. With Chiron or a calculated point: 3° at most | Pairs without a planet |
| "Astro.com" | With a calculated point: half | Ascendant with Midheaven |

### Synthesis

| ID | Rule |
|---|---|
| CALC-30 | Figures of the chart are searched among the ten planets with the five major aspects and the quincunx, whatever aspects are ticked, with the current orb set and tolerance: grand trine, T-square, grand cross, yod, kite, mystic rectangle. A grand cross replaces the T-squares it contains, a kite the grand trine it contains. |
| CALC-31 | A stellium is three planets or more in one sign or in one house. |
| CALC-32 | Balance of elements and modes: the ten planets, the Ascendant and the Midheaven, one point each. |
| CALC-33 | Dignity of a planet, first match: domicile (modern or traditional ruler), exaltation, exile, fall. |
| CALC-34 | Hemispheres are read on the ecliptic. East runs from the Midheaven to the Imum Coeli through the Ascendant. |
| CALC-35 | Moon phase: eight phases of 45° from the elongation of the Moon to the Sun. |
| CALC-36 | An element or a mode is a clear dominant when it holds at least two planets more than the next one, among the ten planets, Ascendant and Midheaven left out. |
| CALC-37 | An element or a mode is weak when it holds one planet of the ten, or none. |

### Guided reading

Used by "Analyse" and by the field `reading` of the export. The thresholds are those of the
[reading contract](../src/export/readingContract.fr.md).

| ID | Rule |
|---|---|
| CALC-40 | Aspects of the reading: conjunction, opposition, trine, square, sextile and quincunx, whatever aspects are ticked, with the current orb set and tolerance. An aspect is "hors signe" when its signs are not at the distance that it implies. |
| CALC-41 | Figures of the reading: those of CALC-30, searched among the ten planets and, when the birth time is known, the Ascendant and the Midheaven. The widest orb of a figure gives its strength (CALC-24). |
| CALC-42 | A body is near an angle (Ascendant, Midheaven, Descendant, Imum Coeli) up to 8° before or after it. |
| CALC-43 | The rank of a planet is robust when it moves by two places at most between the current profile and the shipped ones, and depends on the profile when it moves by four or more. |
| CALC-44 | Roles of a planet: traditional ruler of the Ascendant, luminary of the sect, dispositor of the Sun or of the Moon, final dispositor (traditional rulers), near an angle, apex of a figure, aspect below 1° with a planet or an angle. |
| CALC-45 | Tensions: oppositions, squares and quincunxes between planets or with an angle, except between Uranus, Neptune and Pluto. Score: 4 to 0 from "très fort" to "à relativiser"; +1 for each role of each pole (luminary, angle, traditional ruler of the Ascendant, planet ranked first or second by more than half of the shipped profiles, whatever the current one); -1 for a quincunx; -1 out of sign; never below 0. Order: score, then orb. |
| CALC-46 | Counterweights of a tension. A mediator is in trine or sextile with both poles. A support is in trine or sextile below 3° with one pole: three at most for each pole. |
| CALC-47 | Tense aspects of Chiron or of a calculated point are listed apart, without a score. |
| CALC-48 | Tensions of the distribution: seven planets or more on one side of the horizon or of the meridian; both angles in one mode and both luminaries in another; Ascendant and Sun in elements of opposite polarity (fire and air, earth and water); planet near an angle, in a cadent house. |
| CALC-49 | Factors that can give a trait: Sun, Moon, Mercury, Venus, Mars, Ascendant, traditional ruler of the Ascendant. |
| CALC-50 | A trait names the quality of a planet, or of the sign of a stellium. It rests on one support or more: a figure that holds a factor; an aspect below 3° between a factor and another planet or an angle; a planet near an angle; a stellium by sign that holds a factor. Chiron and the calculated points give none. |
| CALC-51 | Six traits at most, by the strength of their best support, then by their number of supports, then by orb. A stellium counts as "fort" from four planets, "notable" with three. |
| CALC-52 | Links between two traits: the aspect between their planets, or between the factors that they mark, or two aspects that mark the same factor. One opposition, square or quincunx makes a contradiction; otherwise the two traits reinforce each other. An aspect makes one link; five links at most, tightest first. |
| CALC-53 | Aspects of a theme: below 5°, with a planet or an angle, of the planets and angles that the theme reads. Conjunctions, trines and sextiles agree; oppositions, squares and quincunxes disagree. Four at most on each side. |
| CALC-54 | Without a birth time, nothing uses the Ascendant, the Midheaven, the houses, the ruler of the Ascendant, the sect, the hemispheres, the ranks of the dominants or the Part of Fortune. |

## 7. Explorer en 3D

Goal: build the chart on the celestial sphere, one notion at a time.

| Step | Title | Layers added | Explanation, calculated from the chart |
|---|---|---|---|
| 1 "Astres" | "Les astres sur la sphère céleste" | Earth, stars, celestial equator | Altitude of the Sun, day or night chart, planets above the horizon |
| 2 "Zodiaque" | "L’écliptique et le zodiaque" | Ecliptic, signs, projections | Obliquity, signs of the Sun and the Moon, planet farthest from the ecliptic |
| 3 "Angles" | "L’horizon et les angles" | Horizon, meridian, angles; the equator is hidden from here on | Positions of the Ascendant and the Midheaven |
| 4 "Maisons" | "Les maisons" | Houses, tinted by quadrant | House system used, busiest houses |
| 5 "Aspects" | "Les aspects" | Aspect chords | Number of aspects drawn, the tightest one, the figures |
| 6 "Libre" | "Vue libre" | Layers chosen by the user | How to use the free view |

| ID | Rule |
|---|---|
| SKY-01 | Steps are reached in any order, or with "← Précédent" and "Suivant →". |
| SKY-02 | The compact wheel beside the scene follows the step: angles from step 3, houses from step 4, aspects from step 5. |
| SKY-03 | Camera: "Vue d’ensemble", "Face à l’écliptique", "Depuis le lieu" (ground view from the birth place, facing south, without zoom). |
| SKY-04 | Reference frame: "Ciel fixe" (the Earth and the horizon turn) or "Horizon fixe" (the sky turns). The choice is hidden in "Depuis le lieu", which always keeps the horizon fixed. |
| SKY-05 | Dragging turns the view; the wheel or a pinch zooms; a click on a body selects it and opens its detail card. Hovering shows name, position, house and altitude. |
| SKY-06 | The legend under the scene lists what is drawn, with "Détail de la légende". In step 6 its entries switch the layers on and off, and the choice is kept (SET-05). |
| SKY-07 | Ecliptic latitudes are exaggerated (×4 by default) to make them visible. |
| SKY-08 | Conjunctions are not drawn. The thickness of a chord follows the tightness of the aspect; minor aspects are dashed. |
| SKY-09 | Colours named in the explanations are those of the scene and the legend. |

### Detail card

Shared with "Carte du ciel". It opens for a displayed body, the Ascendant or the Midheaven.

| ID | Rule |
|---|---|
| CARD-01 | Content: position, house, retrograde motion, closeness to a cusp, latitude, declination, altitude, distance, speed, traditional meaning of the body, sign and house, dignity, aspects. For a body hidden in "Réglages", the card says that it is not drawn. |
| CARD-02 | In "Explorer en 3D" the card describes the displayed moment and the aspects between bodies of that moment. |
| CARD-03 | In "Carte du ciel", mode "Transits", it describes the moving body in the natal houses and lists the transit aspects in which this body takes part, as the moving body or as the natal point. |

## 8. Carte du ciel

Goal: read the chart as astrologers draw it, with exact values.

| ID | Rule |
|---|---|
| WHEEL-01 | The wheel shows the signs coloured by element, the houses in Roman numerals, the four angles, the bodies with degree and minute, "℞" for retrograde motion, and the aspects as lines. Close bodies are spread apart; a tick marks the exact position. |
| WHEEL-02 | Orientation: Ascendant on the left (default) or 0° Aries on the left. |
| WHEEL-03 | Hovering or focusing a body dims the others and their aspects. A click, Enter or Space selects it; a click on the background clears the selection. |
| WHEEL-04 | Line colour gives the nature of the aspect, thickness its tightness, dashes a minor aspect. Conjunctions are not drawn between natal bodies; "Aspects" draws them (ASP-04). |
| WHEEL-05 | In mode "Transits" an outer ring holds the moving bodies, linked to the natal points by dotted lines. The labels of the angles are hidden. |
| WHEEL-06 | "Positions" lists the displayed bodies: position to the second, house (with the flag of CALC-12), speed per day, altitude and dignity. In mode "Transits" the column "En transit" replaces the dignity. A row selects its body. |
| WHEEL-07 | "Angles et maisons" lists the twelve cusps and names the house system used. A cusp bears the name of an angle only when it is that angle; the other angles have their own row: the Midheaven and the Imum Coeli with "Maisons égales", the four angles with "Signes entiers". |
| WHEEL-08 | "Aspects" ("Aspects natals" in mode "Transits") is a triangular grid of the displayed bodies, the Ascendant and the Midheaven: symbol, orb, "a" for applying, "s" for separating. |

## 9. Aspects

Goal: read the aspects of one body, or those that link several bodies, with the signs and the houses they bring together.

```mermaid
flowchart LR
    pick[Points picked] --> none[None: every aspect]
    pick --> one[One: its aspects]
    pick --> several[Several: only the aspects between them]
    none & one & several --> wheel[Lines of the wheel] & figures[Figures] & cards[One card per aspect]
```

| ID | Rule |
|---|---|
| ASP-01 | The points are the displayed bodies, the Ascendant and the Midheaven. The aspects are those between them that "Réglages" ticks, with the current orb set and tolerance: the ones of the grid of "Carte du ciel". |
| ASP-02 | Points are picked and released in the list "Astres" or, for the bodies, on the wheel. "Tout afficher" and a click on the background of the wheel release them all. The choice is kept when the tab changes, not on reload. |
| ASP-03 | Without a pick, every aspect is shown; with one point, its aspects; with several, only the aspects whose two points are picked. The title gives the points and the number of aspects. |
| ASP-04 | The wheel draws the aspects shown, conjunctions included, as arcs inside the ring of the aspects. The bodies that take no part in them are dimmed. |
| ASP-05 | Card of an aspect, tightest first: name, strength (CALC-24), orb, "appliquant" or "séparant"; for each point, its everyday word, its sign with element and mode, its house with its domain; the relation between the two signs; the traditional meaning of the aspect. An angle has no house. |
| ASP-06 | A card warns about a body less than 1° from a cusp (CALC-12), and about an aspect out of sign: its angle is right but its signs are not at the distance that it implies. Only the aspects of a whole number of signs (0°, 30°, 60°, 90°, 120°, 150°, 180°) can be out of sign. |
| ASP-07 | "Figures" lists the figures of CALC-41 whose points are all displayed, under the rule of ASP-03. A click picks the points of the figure. When a figure rests on aspects that are not ticked, the list names them. |
| ASP-08 | Without a birth time, the Ascendant, the Midheaven, the Part of Fortune and the houses are left out, and the wheel starts from 0° Aries. A notice says so, and that the aspects of the Moon are to be checked. |

| Signs apart | Relation written on the card |
|---|---|
| 0 | "le même signe" |
| 1 | "deux signes voisins, sans élément ni mode commun" |
| 2 | "deux signes d’éléments compatibles" |
| 3 | "deux signes de même mode" |
| 4 | "deux signes de même élément" |
| 5 | "deux signes sans élément ni mode commun" |
| 6 | "deux signes opposés, de même mode" |

## 10. Système solaire

Goal: show that retrograde motion is an effect of perspective.

| ID | Rule |
|---|---|
| SOLAR-01 | Heliocentric scene of the displayed moment: one orbit per displayed planet, the Earth, the zodiac ring centred on the Earth, and a line of sight from the Earth to each displayed body. |
| SOLAR-02 | Lines of sight are dashed for retrograde planets. |
| SOLAR-03 | "Planètes intérieures" (default) or "Système complet" sets the scale. |
| SOLAR-04 | Distances and orbits are to scale. Planet sizes are not; the distance of the Moon is multiplied by 60. The scene says so. |
| SOLAR-05 | "Lire cette vue" explains the scene and lists the retrograde planets of the moment, hidden ones included. |
| SOLAR-06 | A body selected elsewhere is highlighted. Bodies cannot be selected in this scene. |

## 11. Analyse

Goal: read the chart step by step in the order of the [reading contract](../src/export/readingContract.fr.md), from the
facts to what they can say. Titles and their order are those of the contract.

```mermaid
flowchart LR
    traits["Personnalité<br>traits and their links"] --> steps["Lecture en 8 étapes"] --> themes["Thématiques<br>12 life themes"]
```

| ID | Block | Content |
|---|---|---|
| ANA-01 | Notices | Chart recalculated for another moment; unknown birth time |
| ANA-12 | "Personnalité" | Open. The sentence that calls the traits a symbolic reading, then each trait (CALC-50): name, strength, side of the personality, resource, possible excess, facts it rests on. Then "Liens entre ces traits" (CALC-52), as a map (ANA-23). |
| ANA-13 | "Lecture en 8 étapes" | Eight folded sections. The title and a one-line summary stay visible; the body opens on a sentence that says what the step looks for. |
| ANA-14 | "Thématiques" | Twelve folded sections. The title and the question of the theme stay visible. |

| Step | Content |
|---|---|
| "Étape 1 - Données et fiabilité" | Planets less than 1° from a cusp; Ascendant or Midheaven less than 3° from another sign, Moon less than 1°, or 6° without a birth time; Porphyry in place of the chosen houses; calculation settings |
| "Étape 2 - Angles" | Ascendant and Midheaven (ANA-02), planets near an angle (CALC-42), aspects to the angles |
| "Étape 3 - Maître du thème" | ANA-03 |
| "Étape 4 - Trio de base" | Sun, Moon and Ascendant (ANA-02), aspect between Sun and Moon, sect, Moon phase (ANA-06) |
| "Étape 5 - Répartitions" | Profile of tendencies (ANA-04, ANA-05), then "Concentrations": stelliums (CALC-31) |
| "Étape 6 - Dominantes" | For each planet: rank under the current profile, "robuste", "intermédiaire" or "dépend du profil" (CALC-43), roles (CALC-44) |
| "Étape 7 - Planète par planète" | ANA-11, ANA-09, secondary points, figures (CALC-41), ANA-10 |
| "Étape 8 - Synthèse" | "Ce qui revient": up to four planets with two reasons or more, a robust rank among the first three counting as one. "Ce qui se contredit": the traits that contradict each other, then the tensions of the distribution (CALC-48). |

| ID | Element | Content |
|---|---|---|
| ANA-02 | Ascendant, Midheaven, Sun, Moon | Sign, position, house, keywords. A click selects the point and opens "Carte du ciel" with its detail card, even for a body hidden in "Réglages". |
| ANA-03 | "Maître d’Ascendant" | Traditional ruler: sign, house, dignity, domain, aspects. Then the same for the modern ruler when it differs. |
| ANA-04 | "Tempérament", "Rythme" | Elements and modes as bars, all at the same scale. Everyday word, then name: énergie (Feu), sens du concret (Terre), idées (Air), émotions (Eau); initier (Cardinal), maintenir (Fixe), adapter (Mutable). Number of planets, then the count of CALC-32 in brackets when it differs. "Dominante nette" or "Aucune dominante nette" (CALC-36); weak categories (CALC-37) |
| ANA-05 | "Vie extérieure ou intime", "Soi ou les autres" | Hemispheres (CALC-34) as the same bars: above and below the horizon, east and west. "Dominante nette" from seven planets on one side |
| ANA-06 | "Phase de la Lune natale" | Drawing, name, elongation, illuminated share, meaning |
| ANA-09 | "Aspects les plus serrés" | Aspects of the reading (CALC-40), tightest first, with their strength (CALC-24): eight between planets and angles, then, apart, four that involve Chiron, the North Node or Lilith. The Part of Fortune is left out. |
| ANA-10 | "Maîtres des maisons" | For each house: sign of the cusp, traditional ruler and where it stands, the same for the modern ruler when it differs, domain |
| ANA-11 | Planets | One paragraph per planet, assembled from the keywords of planet, sign and house, with dignity and retrograde motion |

The twelve themes, with the factors of the contract:

| Theme | Content |
|---|---|
| The first eleven | Card of the theme (ANA-24). |
| "Tensions et ressources" | The six heaviest tensions (CALC-45), each as a balance (ANA-25). Then the tensions of the distribution and those of secondary points (CALC-47, CALC-48). |

The diagrams of the reading:

| ID | Diagram | Content |
|---|---|---|
| ANA-23 | Map of traits | The traits as boxes, the best supported one first. A numbered line for each link: dashed red for a contradiction, solid blue for a reinforcement. No two lines cross. Beside it, the numbered list of the links in words and what each kind means. No map without a link. |
| ANA-24 | Card of a theme | "Ce qui colore ce thème": planets, angles, houses, element, each with an everyday word and keywords. "Ce qui s’accorde" and "Ce qui se contrarie": the aspects of CALC-53 as pairs of everyday words, each with a bar and a word for its strength (CALC-24). |
| ANA-25 | Balance of a tension | The two poles in everyday words, an arrow that pulls them apart, the strength. Below, "Relie les deux" (mediators) and "Soutien" under the pole supported (CALC-46), or "Aucun contrepoids". |

| ID | Rule |
|---|---|
| ANA-20 | The bodies hidden in "Réglages" and the aspects ticked there change nothing in this view. |
| ANA-21 | The texts are traditional keywords and fixed sentences, assembled from the chart without AI. The view states that they are not a personal interpretation and that astrology has no scientific validation. |
| ANA-22 | Without a birth time, every section stays. It says "Heure de naissance inconnue. Non interprété ici :", then what it leaves out (CALC-54). |
| ANA-26 | Each diagram ends with "Voir l’appui astrologique", folded: the positions, aspects, orbs, figures, roles and members that it rests on. ANA-24 and ANA-25 use no astrological term outside this part. |
| ANA-27 | A diagram gives a screen reader the same information as text: the map is hidden from it, since the list beside it says the same; the other diagrams are text. |
| ANA-28 | No planet, sign or aspect glyph appears in this view without its name. |

## 12. Dominantes

Goal: rank the ten planets with a score whose every point can be explained. Scoring rules, formulas, shipped profiles and
warnings are specified in [dominance.md](dominance.md).

| ID | Rule |
|---|---|
| DOM-01 | The ten planets are always ranked, whatever is displayed. The first one is selected by default. |
| DOM-02 | Main panel: stacked bars, one segment per family ("Angularité", "Aspects", "Maîtrises", "Dignités"), and "Voir le tableau des scores" for the numbers. The header gives the profile, its version and its fingerprint. |
| DOM-03 | Detail of the selected planet: for each family, raw points, scale, and each contribution with the data it used. |
| DOM-04 | "Angularité" shows the orb zones of the angles on the wheel and rings the planets inside them. |
| DOM-05 | "Dispositeurs" draws an arrow from each planet to the ruler of its sign, and states the same facts as sentences. |
| DOM-06 | "Comparer les profils" sets the current profile against a shipped one: rank, score, difference, and the planets that move by two places or more. |
| DOM-07 | The orbs of a profile are independent of those of "Réglages". |

"Profil d’analyse":

| Control | Values |
|---|---|
| "Profil" | "Hypothèse 40/25/25/10" (default), "Traditionnel (points de Lilly)", "Moderne" |
| "Pondérations" | 0 to 100 by 5 for each family; the share of the total is shown beside it |
| "Système de maîtrises" | Modern or traditional rulers |
| "Orbe des angles" | 1° to 30° |
| "Aspects comptés, orbes et points" | Orb 0 to 30 (0: not counted), points 0 to 10, for each aspect |

| ID | Rule |
|---|---|
| DOM-20 | Each change recalculates the ranking at once and is kept in the browser. |
| DOM-21 | A shipped profile that is edited is renamed "Personnalisé (d’après ...)"; it takes its name back when its values are restored. |
| DOM-22 | A profile is copied ("Copier le JSON"), downloaded (`profil-dominantes-<id>.json`) or imported from a file of 100,000 bytes at most or from pasted text. The other parameters of the method are only editable in that JSON. |
| DOM-23 | An imported profile is checked field by field. Out-of-range values take those of the default profile and are listed under "Valeurs remplacées par celles du profil par défaut :". Missing fields take the default value, and unknown fields are dropped, without a message. |
| DOM-24 | Import errors: "Ce texte n’est pas du JSON valide.", "Ce fichier n’est pas un profil de dominantes.", "Ce profil est écrit dans une autre version du format : seule la version 1 est lue." (a file without `formatVersion` is accepted), "Fichier trop volumineux pour un profil (100 Ko au plus).", "Lecture du fichier impossible." |

## 13. Évolution

Goal: see what changes with time. A click in either chart, or on an event, sets the displayed moment and stops
playback. The first chart also selects the mode "Thème recalculé"; the other two keep the current mode.

### "Sensibilité à l’heure de naissance"

| ID | Rule |
|---|---|
| EVO-01 | Range around the birth: "±30 min", "±2 h" (default), "±6 h", "±12 h". |
| EVO-02 | Thirteen rows: sign of the Ascendant, of the Midheaven and of the Moon, then house of each of the ten planets, hidden ones included. |
| EVO-03 | The text above the chart gives the sign of the Ascendant, how much earlier or later it changes within the range, and the planets that change house within ±20 minutes. |
| EVO-04 | The chart is always centred on the birth. |

### "Longitudes dans le temps"

| ID | Rule |
|---|---|
| EVO-10 | Window around the displayed moment: "±7 j", "±1 mois", "±6 mois", "±1 an" (default), "±5 ans", "±20 ans", cut at the limits of TIME-01. |
| EVO-11 | One curve per displayed planet. The Moon is drawn up to "±1 mois" only. Retrograde parts are thicker. |
| EVO-12 | Hovering gives the date and the positions of that moment. Lines mark the birth and the displayed moment. |

### "Événements autour du moment affiché"

| ID | Rule |
|---|---|
| EVO-20 | Window: "±1 jour", "±7 jours" (default), "±30 jours", "±1 an". The Moon is left out of "±1 an". |
| EVO-21 | Only displayed planets are searched, and at most 400 events are listed, in order of time. The chips filter by kind and give the number of events. |
| EVO-22 | A date is given to the minute, to the hour ("vers 14 h") or to the day, according to the speed of the body at that moment. Stations are given to the hour. |

| Kind | "Thème recalculé" | "Transits" |
|---|---|---|
| "Changements de signe" | yes | yes |
| "Stations" (turns retrograde or direct) | yes | yes |
| "Angles" (Ascendant and Midheaven change sign) | "±1 jour" only | no |
| "Entrées en maison" (natal house entered) | no | yes |
| "Aspects exacts" (to the ten natal planets, the Ascendant and the Midheaven) | no | ticked major aspects |

| ID | Rule |
|---|---|
| EVO-23 | Aspects of a planet to its own natal position (planetary returns included) are not searched. |

## 14. Apprendre

| ID | Rule |
|---|---|
| LEARN-04 | "Avant de commencer : cinq niveaux de données", before the first lesson: the scale of [Levels of the data](#levels-of-the-data), with what the current chart says of its Sun at each level, and three remarks (reproducible is not factual, a convention moves no body, an error on the birth reaches every level). |
| LEARN-01 | "Comprendre un thème astral, de A à Z": ten lessons, each with a button to the view, and the step, where it can be practised. |
| LEARN-02 | "Glossaire": definitions of the terms used by the interface. |
| LEARN-03 | "Précision et limites": sources, conventions, privacy, and the status of astrology as a symbolic tradition without demonstrated predictive power. |

| Lesson | Opens |
|---|---|
| "1. Le ciel vu depuis la Terre" | Explorer en 3D, step 1 |
| "2. Écliptique et zodiaque" | Explorer en 3D, step 2 |
| "3. Planètes et points calculés" | Explorer en 3D, step 1 |
| "4. Horizon, Ascendant et Milieu du Ciel" | Explorer en 3D, step 3 |
| "5. Les maisons" | Explorer en 3D, step 4 |
| "6. Les aspects" | Explorer en 3D, step 5 |
| "7. Dignités et maîtrises" | Analyse |
| "8. Planètes dominantes" | Dominantes |
| "9. Le temps qui passe" | Évolution |
| "10. Lire un thème, de A à Z" | Analyse |

## 15. Réglages

| Section | Setting | Values | Default |
|---|---|---|---|
| "Calcul" | "Système de maisons" | Seven systems (CALC-10) | "Placidus" |
| | "Nœud lunaire" | True, mean | True |
| | "Lilith (Lune noire)" | Mean, true | Mean |
| "Astres et points affichés" | 14 bodies, by category | On, off | All but "Part de Fortune" |
| "Aspects" | Five major, six minor | On, off | Major aspects |
| | "Jeu d’orbes" | "SkyChart", "Astrothème", "Astro.com" | "SkyChart" |
| | "Tolérance des orbes" | ×0.5 to ×1.5 by 0.05 | ×1 |
| "Roue" | Orientation | "Ascendant à gauche", "0° Bélier à gauche" | "Ascendant à gauche" |
| "Vue 3D (vue libre)" | Nine layers | On, off | All but "Équateur céleste" |
| | Exaggeration of the latitudes | ×1 to ×8 | ×4 |

| ID | Rule |
|---|---|
| SET-01 | A change applies at once to the views behind the dialog and is kept in the browser. There is no cancel. |
| SET-02 | Hiding a body removes it from the scenes, the wheel, the tables, "Aspects", the longitudes and the events. It stays in "Analyse", "Dominantes", the sensitivity chart and the export. |
| SET-03 | The settings belong to the browser, not to a chart: they apply to every saved chart and are not in the shared link. |
| SET-04 | "Réglages par défaut" resets every setting, the profile of "Dominantes" included, without confirmation. |
| SET-05 | The layers set here and those of the legend in step 6 of the explorer are the same. |

## 16. Saved charts, sharing and export

### Saved charts

| ID | Rule |
|---|---|
| SAVE-01 | The last chart entered is kept and shown again at the next visit. The example is not kept as the last chart. |
| SAVE-02 | "Enregistrer" adds the current chart, the example included, to the list; the button is disabled when an identical chart is there. |
| SAVE-03 | "Ouvrir" loads a chart (NAV-09). "Supprimer" removes it without confirmation. |
| SAVE-04 | Charts are kept in this browser only. |

### Sharing

| ID | Rule |
|---|---|
| SHARE-01 | "Partager" copies a link that carries the birth data in its fragment (`#t=...`), and says so: "Lien copié : il contient les données de naissance." |
| SHARE-02 | The recipient sees the chart with the recipient's own settings, at the birth instant. The fragment is removed from the address once read. |
| SHARE-03 | The birth of an opened link becomes the last chart of that browser. |

### Export

Dialog "Exporter le thème". Opening it stops playback; the content is frozen at that moment.

| Option | Values | Default |
|---|---|---|
| "Format" | "Markdown (lisible, à coller dans une IA)", "JSON (structuré)" | Markdown |
| "Niveaux de données" | The five levels. 0 to 2 are always exported; 4 needs 3: ticking 4 ticks 3, clearing 3 clears 4 | 0 to 3 |
| "Moment affiché" | Available when the displayed moment differs from the birth; read with the natal houses | On when available |
| "Événements de transit après le moment affiché" | "Aucun", "3 mois", "1 an" | "Aucun" |
| "Dominantes planétaires du thème natal" | Detail of the current profile, scores under each shipped profile; unavailable without level 3 | On |
| "Ajouter une consigne d’analyse pour un assistant IA" | Adds the prompt described in the [README](../README.md#analysis-prompt) | On |

| ID | Rule |
|---|---|
| EXP-01 | "Aperçu" shows the exact text and its size. "Copier" copies it; the download button saves `theme-<name>-<date>.md` or `.json`. |
| EXP-02 | The export describes the natal chart with the calculation settings in use. Every body is exported, hidden ones included. |
| EXP-03 | Exported events start at the displayed moment and stop at the limit of TIME-01. They cover the planets without the Moon: sign changes, stations, entries in natal houses, exact major aspects to the natal points. |
| EXP-04 | JSON is identified by `format: "sky-chart-export"` and `version: 1`. Its fields are defined and commented in [`exportTypes.ts`](../src/export/exportTypes.ts). `prompt`, `dominance`, `moment` and `events` depend on the options, and the fields of levels 3 and 4 on the levels ticked. An export with the five levels has every field. |
| EXP-05 | Every export carries `notes`: the conventions needed to read its numbers. |
| EXP-06 | The export declares a dominant element or mode only when it is clear (CALC-36). The Markdown export gives the count of the planets and the count of CALC-32. |
| EXP-07 | `reading` carries the reading (CALC-40 to CALC-52), as data and as sentences: the quincunxes (level 2), the tensions (level 3), the traits, their links and the words of the tensions (level 4). The Markdown export has the first two under "Tensions et quinconces", the last under "Interprétation de SkyChart". `patterns` holds the figures of CALC-41. |
| EXP-08 | Each value has its level (LEVEL-01). In JSON, `levels.scale` defines the levels, `levels.fields` gives the level of each field, a field not listed having that of the field that holds it, and `levels.max` is the highest one exported. In Markdown, the level is in the title of the column, in a "Niveau" column or at the head of the section. |
| EXP-09 | A level left out removes its fields, columns and sections, and changes no other value. |
| EXP-10 | The prompt depends on the content of the export, as the [README](../README.md#analysis-prompt) says: it names only sections that the export holds, and gives the method for what is left to the assistant. |

## 17. Cross-cutting rules

### Levels of the data

One question sorts the data: can the value be checked by observing the sky, without choosing a convention? The levels, their
names and their definitions are in [`content/levels.ts`](../src/content/levels.ts), the level of each exported field in
[`export/fieldLevels.ts`](../src/export/fieldLevels.ts).

| Level | Name | Content |
|---|---|---|
| 0 | "Déclaré" | Birth date, time and place, legal time |
| 1 | "Physique" | Longitude, speed and altitude of the bodies, horizon, day or night |
| 2 | "Convention" | Signs, houses, aspects and orbs, figures |
| 3 | "Doctrine" | Rulers, dignities, elements, dominants, weight of the tensions |
| 4 | "Interprétation" | Keywords, personality traits, meaning of an aspect |

| ID | Rule |
|---|---|
| LEVEL-01 | A value has the level of the highest rule it needs. Two exceptions within one list: the Part of Fortune, a formula, is level 2 for all its values, and a station is level 1 among the events. |
| LEVEL-02 | A panel that shows data of one level has its label beside its title; a panel that mixes levels has a line under its title saying what is shown at each of them. Without a birth time (BIRTH), this line leaves out what is not shown. In "Dominantes", the label of the ranking holds for the whole view. |
| LEVEL-03 | The label gives the number and the name; the colour repeats them. In a view, it opens "Cinq niveaux de données", the scale with examples, over the view. |

### Data and privacy

| ID | Rule |
|---|---|
| DATA-01 | Calculations run in the browser. The application only requests its own files. |
| DATA-02 | `localStorage`, key `sky-chart:v1`, holds the last chart (`current`), the saved charts (`saved`) and the settings (`preferences`). Nothing else is stored; charts are calculated again from the birth. |
| DATA-03 | Stored data and shared links are checked field by field. An invalid birth is dropped; an invalid setting takes its default. |
| DATA-04 | Up to 200 saved charts are read back. A name is cut at 80 characters, a place at 120. |
| DATA-05 | When storage is unavailable or full, the application works without keeping anything and shows no message. |
| DATA-06 | A shared link and an export contain birth data; the interface says so for both. |

### Texts

| ID | Rule |
|---|---|
| TEXT-01 | The interface is in French. Numbers, dates and units follow French usage. |
| TEXT-02 | Explanations are calculated from the chart on screen and name what is drawn. |
| TEXT-03 | Readings use traditional keywords, never predictions. "Analyse", "Dominantes", "Apprendre" and the export state the symbolic status of astrology. |

### Browser and screen

| ID | Rule |
|---|---|
| ENV-01 | Without WebGL the two 3D scenes are replaced by a notice. The wheel, the tables, the time bar and the other views keep working. |
| ENV-02 | No view is wider than a screen of 320 px. Wide tables and charts scroll inside their own frame. |
| ENV-03 | Up to 1100 px wide, views use one column. The play button stays on screen in every view that has the time bar. |
| ENV-04 | Bodies of the wheel, table rows and events are reachable with the keyboard. Selecting a body in the 3D scene needs a pointer; the wheel beside it offers the same selection. The two time charts of "Évolution" need a pointer too; the time bar and the events reach the same moments. |
| ENV-05 | Dialogs close with Escape or their close button. |
| ENV-06 | CSS transitions are disabled when the system asks for reduced motion. |
| ENV-07 | Saving and copying also work on a page served over plain HTTP, as on a NAS. When a copy fails, a message says so. |

## 18. Observed differences between texts and behaviour

None is known. An entry gives an identifier (`OBS-`, numbered from 11), what the text or the feature leads to expect, and
what is observed. It is removed once both agree, and its number is not reused.

## 19. Traceability

Paths are relative to [`src/`](../src) unless they start with `e2e/`.

| Area | Source | Tests |
|---|---|---|
| NAV | `App.tsx` | `e2e/timebar.test.js`, `e2e/phone.test.js` |
| BIRTH | `components/BirthDialog.tsx`, `components/PlaceSearch.tsx`, `state/birth.ts`, `state/legalTime.ts`, `astro/places.ts`, `astro/time.ts` | `state/state.test.ts`, `state/legalTime.test.ts`, `astro/places.test.ts`, `astro/time.test.ts`, `e2e/birthForm.test.js`, `e2e/siteComparison.test.js` |
| TIME | `components/TimeBar.tsx`, `state/timeTravel.ts`, `state/useTimeTravel.ts` | `state/timeTravel.test.ts`, `e2e/timebar.test.js` |
| CALC | `astro/chart.ts`, `astro/ephemeris.ts`, `astro/chiron.ts`, `astro/houses.ts`, `astro/orbs.ts`, `astro/aspects.ts`, `astro/analysis.ts`, `astro/zodiac.ts`, `reading/` | `astro/chart.test.ts`, `astro/ephemeris.test.ts`, `astro/chiron.test.ts`, `astro/houses.test.ts`, `astro/astrotheme.test.ts`, `astro/astrodienst.test.ts`, `reading/*.test.ts` |
| SKY, CARD | `components/ExplorerView.tsx`, `components/SkyView.tsx`, `components/SceneLegend.tsx`, `components/BodyDetails.tsx`, `content/steps.ts`, `content/legend.ts`, `three/SkyScene.ts` | `content/steps.test.ts`, `content/legend.test.ts`, `content/colors.test.ts`, `three/*.test.ts`, `e2e/render.test.js` |
| WHEEL | `components/ChartView.tsx`, `components/ChartWheel.tsx`, `components/Tables.tsx`, `wheel/layout.ts` | `wheel/layout.test.ts`, `format.test.ts`, `components/angles.test.ts` |
| ASP | `components/AspectsView.tsx`, `components/ChartWheel.tsx`, `reading/aspectBoard.ts`, `content/aspects.ts` | `components/AspectsView.test.ts`, `reading/aspectBoard.test.ts`, `content/aspects.test.ts`, `e2e/views.test.js` |
| SOLAR | `components/SolarView.tsx`, `three/SolarScene.ts` | `content/legend.test.ts` |
| ANA | `components/AnalysisView.tsx`, `components/AnalysisParts.tsx`, `components/ReadingSteps.tsx`, `components/ReadingThemes.tsx`, `components/ReadingDiagrams.tsx`, `reading/`, `content/reading.ts`, `content/meanings.ts` | `components/AnalysisView.test.ts`, `components/ReadingDiagrams.test.ts`, `content/reading.test.ts`, `reading/*.test.ts`, `e2e/views.test.js`, `e2e/phone.test.js` |
| DOM | `components/Dominance*.tsx`, `components/DispositorGraph.tsx`, `dominance/`, `content/dominance.ts` | `dominance/*.test.ts`, `content/dominance.test.ts`, `astro/dignities.test.ts`, `e2e/views.test.js` |
| EVO | `components/EvolutionView.tsx`, `astro/timeline.ts` | `astro/timeline.test.ts`, `e2e/views.test.js` |
| LEARN | `components/LearnView.tsx`, `content/lessons.ts`, `content/levels.ts`, `content/meanings.ts` | `content/lessons.test.ts`, `content/levels.test.ts`, `content/meanings.test.ts` |
| SET, SAVE, DATA | `components/SettingsDialog.tsx`, `components/SavedDialog.tsx`, `state/storage.ts` | `state/state.test.ts`, `e2e/plainHttp.test.js` |
| SHARE | `App.tsx`, `state/birth.ts`, `components/clipboard.ts` | `state/state.test.ts`, `e2e/plainHttp.test.js` |
| EXP | `components/ExportDialog.tsx`, `export/` | `components/ExportDialog.test.ts`, `export/*.test.ts`, `e2e/siteComparison.test.js`, `e2e/views.test.js` |
| LEVEL | `components/DataLevels.tsx`, `content/levels.ts`, `export/fieldLevels.ts` | `content/levels.test.ts`, `export/chartExport.test.ts`, `e2e/views.test.js` |
| TEXT, ENV | `format.ts`, `styles.css`, `content/`, `components/clipboard.ts` | `format.test.ts`, `e2e/phone.test.js`, `e2e/plainHttp.test.js` |

The settings dialog, the solar scene and the keyboard shortcuts have no dedicated interface test; the
comparison of a running site goes through the birth form, the settings and the JSON export.
