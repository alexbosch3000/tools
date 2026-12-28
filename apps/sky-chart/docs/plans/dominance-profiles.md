# sky-chart: consistent dominance profiles and export of every profile

Implementation plan, written against `main` at `45d9e07`. Two independent lots, one pull request each.
Paths are relative to `apps/sky-chart/`. Line numbers are left out on purpose: search for the names.

```mermaid
flowchart LR
    subgraph L1[Lot 1 - profile consistency]
        A1[Name restored when a preset is found again]
        A2[Warning when doctrines are mixed]
        A3[Clearer section title]
    end
    subgraph L2[Lot 2 - export of every profile]
        B1[JSON: dominance.profiles] --> B2[Markdown: comparison tables] --> B3[Prompt: rules to compare]
    end
    L1 -. recommended first, not required .-> L2
```

## Facts established

| # | Fact | How it was checked |
|---|---|---|
| F1 | Changing only the rulership system changes the first planet in 29 % (hypothesis), 34 % (traditional) and 24 % (modern) of charts. | 2,000 simulated charts, 1930 to 2020, random places |
| F2 | With Lilly's points and modern rulers, a planet that had its domicile becomes peregrine (+5 to -5) in 5.3 % of charts. | Same simulation |
| F3 | Traditional, then modern rulers, then traditional again: the list shows "Traditionnel", the title and the export keep "Personnalisé (d'après Traditionnel...)", with the preset's fingerprint `06ad2005`. | Reproduced on the deployed site |
| F4 | The export already gives the rank of each planet under the three profiles (`presetRanks`, "Rang, ..." columns). | Deployed site, three profiles, Markdown and JSON |
| F5 | Scores, parts per criterion, scale, contributions and dispositors are exported for the active profile only. | Same exports |
| F6 | Everything outside the dominance section is identical whatever the active profile. | Diff of two exports |
| F7 | The three profiles agree on the first planet in 40.5 % of charts; 83.4 % of charts have at least one planet whose rank moves by 4 places or more. | 2,000 simulated charts |
| F8 | The final dispositor differs between traditional and modern rulers in 18.1 % of charts. | Same simulation |
| F9 | The JSON schema and the validator of the `natal-chart-reading` skill (0.8) accept an extra `dominance.profiles` field. | Validator run on a prototype export |

Example (the application's sample chart, Paris, 1 January 2000, 12:00). Uranus is 9th, 8th and 2nd. Today an export made
with the hypothesis profile shows the "2" of the modern profile but not its causes: aspects 24.3 (apex of a T-square),
rulerships 7.0 (final dispositor), dignities 10.0 (domicile in Aquarius).

---

## Lot 1 - Profile consistency

Branch `fix/sky-chart-dominance-profile-consistency`.

### 1.1 Give a preset its name back

`src/dominance/config.ts`, `renameIfEdited`:

```ts
export function renameIfEdited(config: DominanceConfig): DominanceConfig {
  const same = matchingPreset(config)
  if (same) return same.id === config.id ? config : same
  const preset = presetById(config.id)
  if (!preset) return config
  return { ...config, id: 'custom', label: `Personnalisé (d’après ${preset.label})` }
}
```

Update its doc comment: the function also returns the preset when the parameters are those of a preset.

In `DominanceConfigPanel.tsx`, `apply` passes the imported profile without this check. A file with `id: "traditional"` and
other parameters therefore keeps the name of the preset (read in the code, not reproduced). Use one
`const imported = renameIfEdited(parsed.config)` for both `onChange` and the toast.

### 1.2 Warn when doctrines are mixed

The setting stays available: modern astrologers do use traditional rulers, and comparing both is useful with the
hypothesis profile. Only one direction is inconsistent. The test reads the parameters, not the profile name, so it covers
edited and imported profiles.

`src/dominance/config.ts`:

```ts
const TRADITIONAL_ONLY = ['triplicity', 'triplicityParticipating', 'term', 'face', 'peregrine'] as const

/** Modern rulers combined with dignities that only exist in the doctrine of the seven traditional planets. */
export const mixesDoctrines = (config: DominanceConfig): boolean =>
  config.rulershipSystem === 'modern' && config.weights.dignities > 0 && TRADITIONAL_ONLY.some((rule) => config.dignities[rule] !== 0)
```

| File | Change |
|---|---|
| `src/dominance/engine.ts` | `WarningCode` gains `mixedDoctrines`; `warningsFor` receives the config and pushes it |
| `src/content/dominance.ts` | `WARNING_TEXTS.mixedDoctrines`: "Maîtrises modernes avec des dignités de la tradition (triplicités, termes, décans, pérégrin) : ces dignités ne connaissent ni Uranus, ni Neptune, ni Pluton. Le classement mélange deux doctrines." |

The view and both export formats already print every warning: nothing else to change there.

### 1.3 Rename the section

`DominanceConfigPanel.tsx`: legend and `aria-label` "Maîtrises" become "Système de maîtrises". The weight slider of the
same panel is already called "Maîtrises". Add a hint below: "Qui gouverne le Scorpion, le Verseau et les Poissons. Agit
sur les maîtrises, les domiciles et exils, et les dispositeurs."

### Tests and documentation

- `config.test.ts`: traditional, modern, traditional again gives back the preset, `id` and `label` included.
- `config.test.ts`: with modern rulers, `mixesDoctrines` is true for `traditional` only; with traditional rulers, for none.
- `dominance.test.ts`: the warning is present for Lilly with modern rulers, absent for the three presets.
- `content/dominance.test.ts`: the warning text.
- `docs/dominance.md`: section 5 (new code), section 4 (why the setting stays and which mix is flagged).

### Acceptance criteria

- [x] Traditional, modern rulers, back: list, title and export all say "Traditionnel (points de Lilly)".
- [x] Traditional with modern rulers: the warning shows in the view and in the export.
- [x] Modern with traditional rulers, and hypothesis with either system: no warning.
- [x] Scores, fingerprints and `src/dominance/fixtures` unchanged.

Already tried on a copy: 1.1 and the logic of 1.2 compile, and the 2,628 tests of `src/` pass. The import change of 1.1
and 1.3 were not tried.

---

## Lot 2 - Export of every profile

Branch `feat/sky-chart-export-all-profiles`.

### Decision

| Option | Content for the profiles that are not active | Markdown | JSON |
|---|---|---|---|
| A - today | Rank | 18.2 kB (34.2 with prompt) | 62.1 kB |
| **B - recommended** | Rank, score, part of each criterion, conventions, dispositors | +2.7 kB | +32.5 kB |
| C - everything | B, plus every contribution | +13.7 kB | +103.7 kB |

Averages over 100 charts, measured on a prototype.

B answers "how much does it change and because of which criterion" for 8 % more text in a chat. C mostly repeats the same
aspects and houses with other points, and drowns the rest of the chart. Move to C only if real readings show that B is not
enough.

The active profile keeps its detailed section: it is the user's choice, and the only place where a customized profile
appears.

### 2.1 Data

`src/export/exportTypes.ts`, in `ExportDominance`:

```ts
/** Every shipped profile applied to this chart, in the order of `presets`: what `presetRanks` alone does not explain. */
profiles: {
  id: string
  label: string
  version: string
  fingerprint: string
  config: DominanceConfig
  /** Ranked, the most dominant first. */
  planets: { id: string; rank: number; total: number; families: Record<Family, { raw: number; normalized: number; weighted: number }> }[]
  dispositors: ExportDominance['dispositors']
}[]
```

`src/export/dominanceExport.ts`: compute the presets once, and derive both `presetRanks` and `profiles` from the results.
Extract one function for the dispositors, used by the active profile and by `profiles`. Round the results to 4 decimals,
never the configurations.

The field is an addition: keep `EXPORT_VERSION` at 1 and every existing field.

### 2.2 Markdown

`src/export/markdown.ts`, after the ranking table and the scale of the active profile:

1. `### Scores selon chaque profil`: one row per planet, one column per profile, cell `4. 27.38 (10.0 + 3.4 + 9.0 + 5.0)`,
   preceded by one sentence giving the order of the parts: angularité, aspects, maîtrises, dignités.
2. `### Conventions de chaque profil`: rulers; weight, floor and cap of each criterion; orb of the angles; orbs of the aspects.
3. `### Dispositeurs (maîtrises ...)`: print the system that the active profile does not use as well.

Reuse `ASPECTS`, `FAMILY_INFO`, `weightShares` and `familyBounds`. Keep the "Rang, ..." columns, which the prompt and the
contract refer to.

### 2.3 Prompt

Change only item 4 of `src/export/aiPrompt.fr.md`. Do not touch `readingContract.fr.md`: the skill, in another repository,
holds a copy of it. Its existing rule (compare the ranks under the profiles provided and under the active one) still applies.

Proposed text:

> 4. **Dominantes** : les rangs selon les profils sont les colonnes « Rang » de la section « Dominantes planétaires ». Le
> tableau « Scores selon chaque profil » donne les scores et leurs parts, « Conventions de chaque profil » ce qui les sépare.
> Le profil actif est celui choisi dans l'application : il n'est pas plus juste que les autres. Ne fais pas de moyenne entre
> profils et ne retiens pas un profil parce qu'il convient mieux à la lecture. Pour une planète dépendante du profil, nomme le
> critère qui l'explique (part, maîtrises, dispositeurs). Le profil « Hypothèse » est une pondération de travail, pas une
> école : seuls les profils « Traditionnel » et « Moderne » peuvent appuyer les étiquettes `Tradition :` et `Lecture
> moderne :`. Si cette section est absente, écris « non disponible dans l'export » à l'étape 6 et garde les rôles structurels.

Without these rules, more data gives the assistant more room to pick the ranking that suits its story.

### 2.4 Texts

- `ExportDialog.tsx`: "Dominantes planétaires du thème natal : détail du profil « ... », scores et rangs selon chaque profil fourni".
- `readingNotes.ts`: the note on `dominance` also describes `profiles`.

### Tests and documentation

- `chartExport.test.ts`: `profiles` follows the order of `PRESETS`; ranks and totals equal `computeDominance`; ranks equal
  `presetRanks`; each configuration imports back with the same fingerprint; the content is the same whatever the active
  profile; with a customized active profile, the three presets are still there.
- `markdown.test.ts`: both tables are present and rectangular; both dispositor blocks are present; add the two titles to the
  test "names sections that exist in the export".
- `docs/dominance.md` section 7 and `README.md`: content of the export.

### Acceptance criteria

- [ ] Two exports of one chart with two active presets have the same `dominance.profiles`.
- [ ] In the sample chart, Uranus shows 9th (12.66), 8th (22.34) and 2nd (41.26) with their parts.
- [ ] The skill's `validate_export.py` accepts the new JSON.
- [ ] The Markdown export of the sample chart with its prompt stays under 40 kB.
- [ ] The dominance option unchecked: no dominance section, as today.

### Manual check

1. Export the sample chart with the prompt, before and after the change.
2. Paste each one in a new conversation of the same assistant.
3. Compare step 6: the cause of the Uranus gap must be named and no average computed.

---

## Risks

| Risk | Mitigation |
|---|---|
| The assistant picks the convenient profile | Rules of 2.3, manual check |
| A longer text in assistants with a small context | Option B, size limit in the acceptance criteria |
| The skill ignores `profiles` | No regression: it keeps using the ranks. Using the scores is a later change in its own repository |
| Lot 1 changes the name of an imported profile that copies a preset's id | Intended: a result must not claim a method it does not follow |

## Out of scope, seen during the analysis

In the traditional profile the dignities scale runs from -15 to 15. Uranus, Neptune and Pluto can be neither peregrine nor in
fall there, so they start at 15 of the 30 points, while an undignified traditional planet loses 5 raw points. In the sample chart
they get 17 of 30, more than any traditional planet. To examine separately: a fix changes scores, fixtures and the profile version.

## Finish each lot

1. Run `make ci` in `apps/sky-chart`.
2. Review the diff of `src/dominance/fixtures`: none expected.
3. Commit: `fix(sky-chart): ...` for lot 1, `feat(sky-chart): ...` for lot 2.
