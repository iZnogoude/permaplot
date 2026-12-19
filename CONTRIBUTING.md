# Contributing to Permaplot

Thank you for your interest! Whether you garden, write code or both, every bit of help
counts, and questions are welcome in the issues, **in English or French**.

## Where to start

- The [requirements document](docs/cdc.md) (in French) describes what the app should
  become, the known defects and the order of work. Requirements are numbered (F1.3, F2.5…)
  and the code refers to those numbers. If you don't read French, ask in an issue.
- Issues labelled `good first issue` are a good entry point.
- You don't need to code to help: report a bug, suggest an improvement, correct plant data
  or a companion planting entry, or proofread the documentation.

## Language

The project started in French and is moving to English step by step.

- **New code, comments, commit messages and documentation: in English.** Existing French
  code is translated when someone works on it; please don't open a pull request that only
  renames things.
- **Interface text: in French and English**, through the translation files (see
  [Translations](#translations)). Screens are being moved there one by one; on a screen that
  is still French only, keep new text consistent with what is around it. If you don't write
  French, say so in the pull request and we will translate it.
- **Keep these names in French**: database tables and fields, the keys used in
  `src/data/*.json`, and the `potager-manager` identifier in backup files. Changing them
  would break existing gardens and backups.

Words you will meet often in the code:

| French | English |
|---|---|
| `planche` | garden bed |
| `niveau` | level, terrace |
| `cuve` | water tank |
| `arbre` | tree |
| `poulailler` | chicken coop |
| `arrosage` | watering |
| `culture` | crop (a plant in a bed for a season) |
| `semis` | sowing |
| `récolte` | harvest |
| `semences` | seeds |
| `gel`, `gelée` | frost |
| `sol` | soil |
| `ravageur` | pest |
| `fruitier` | fruit tree |
| `engrais vert` | green manure |
| `sauvegarde` | backup |
| `jardinier` | gardener (the user) |
| `cle` | key, stable identifier |

## Translations

All translated text is in `src/i18n/locales/`, one JSON file per language, shipped with the
app so that it works offline.

- **In a component**: `const { t } = useTranslation()`, then `t('wizard.plot.title')`. Add
  the key to **every** language file. Never build a sentence by joining pieces: use
  placeholders (`{{name}}`) and plural forms (`_one`, `_other`).
- **Numbers, dates and sorting**: use `formatNumber`, `formatDay` (a stored `YYYY-MM-DD`
  day) and `compareText` from `src/i18n/format.js`.
- **Fixed lists** (evidence levels, journal actions…): use `labels` from
  `src/i18n/labels.js`, so that the text follows the language.
- **New language**: copy `en.json`, translate the values (not the keys or the `{{…}}`
  placeholders), then add the language to `LANGUAGES` and `resources` in
  `src/i18n/index.js`. Please only suggest a language you can proofread.
- `npm test` fails if a key, a placeholder or a plural form is missing.
- What the gardener types (names of beds, levels…) is never translated.

The **sheets** are translated apart from the interface, in `src/i18n/sheets/`, by the `cle` (or
`id`) of each entry: plant names and notes (`plants.en.json`), companion planting
(`companions.en.json`), pests, diseases and beneficial animals (`pests.en.json`), fruit trees and
perennials (`fruits.en.json`, with the words that link a tree on the plan to its sheet), green
manures (`greenManures.en.json`), sources (`sources.en.json`) and chicken breeds
(`breeds.en.json`). `src/data` and the database keep the French text, shown when a translation is
missing. When you add or change an entry in `src/data`, update its English text too: `npm test`
checks that every text is there, with the same figures.

Two things stay in their original language: the titles of the sources (`langue` in
`src/data/sources.json` gives the language when it is not English) and the official French texts
on water restrictions.

## Set up the project

You need Node.js 22 (22.12 or later) and Git.

```bash
git clone https://github.com/iZnogoude/permaplot.git
cd permaplot
npm ci
npm run dev
```

## How we work

1. Open or pick an issue before you start, so that nobody does the same work twice.
2. Create a branch from `main`: `feat/json-export`, `fix/tank-pressure`…
3. One pull request covers one topic. Fill in the template.
4. CI must pass: `npm ci`, `npm run lint`, `npm test`, `npm run build`, then the
   `npm run verifier:confidentialite` (privacy) and `npm run verifier:licences` (licences)
   checks. A pull request that fails any of them must not be merged.

## Versions

Versions are numbered 0.X.Y: X for an important step, Y for every other pull request. Each merged
pull request is one version, listed in [CHANGELOG.md](CHANGELOG.md).

The maintainer chooses the number just before merging, so you don't have to: they add the line to
the changelog, run `npm version --no-git-tag-version 0.X.Y`, then tag the merge commit `v0.X.Y`.
`npm test` checks that the changelog and `package.json` agree. The About page shows this number.

## Tests and lint

```bash
npm test            # runs the tests once (Vitest)
npm run test:watch  # reruns the tests on every change
npm run lint        # ESLint (React, hooks)
```

- Tests live next to the code (`*.test.js`, `*.test.jsx`). A simulated IndexedDB database
  (`fake-indexeddb`, loaded by `src/test/setup.js`) is available, so code that uses Dexie
  can be tested without a browser. Clear the tables at the start of each test.
- Lint still reports 22 warnings inherited from older code (unused imports and variables,
  apostrophes in JSX, three hooks rules in `GardenCanvas.jsx`). `npm run lint` fails if
  there are more: **don't raise the limit**, and lower it (`--max-warnings` in
  `package.json`) when you fix some.

`overrides` in `package.json` gives `workbox-build` a newer `glob` than the one it asks for, which
has security alerts (issue 83). Remove it once `workbox-build` asks for a fixed version itself.

## README screenshots

When a change is visible on the plan, the calendar or the watering screen, take the
screenshots again: `npm run build`, then `npm run screenshots` (needs Google Chrome or
Chromium; set `CHROME` to its path if it is not found). The script uses an example garden in
a temporary browser profile and writes to `docs/screenshots/`.

## Project rules

- **Accessibility** (requirements §5): everything outside the drawn plan works from the
  keyboard, every icon button has a label (`aria-label`), every field has a visible label or
  an `aria-label`, focus is visible, and Escape closes menus and dialogs. **Every new
  screen, tab, menu or dialog must be added to `src/a11y/pages.test.jsx`** (render it, then
  call `ok(container)`, which runs axe-core); `npm test` fails on a violation. Text colours
  come from the variables in `global.css`; their contrast (AA, 4.5:1) is checked by
  `src/a11y/contraste.test.js`, so add any new text / background pair there.
- **Data stays with the user.** Nothing is sent to a server without the user's action, and
  there are no trackers. A feature that needs the network (map, weather) must be optional,
  and the app must remain complete without it.
- **New network destination**: declare it first in `src/data/destinations-reseau.json`
  (exact host, directive, what is sent), which feeds the build's CSP, then in the table in
  `docs/reseau.md`. Nothing else is allowed: no external resource (font, image, script,
  stylesheet), no tracker, no analytics. Otherwise `npm run verifier:confidentialite` (run
  by CI after `npm run build`) fails.
- **Offline first**: anything essential must work without a network connection.
- **Data schema**: every change goes through a new Dexie version with its migration, so that
  data already saved by users keeps working. In practice, add an entry to `SCHEMAS` in
  `src/db/database.js` (never change an existing version), with an `upgrade` function if
  data must be transformed. The same migration applies to old backup files on import. A new
  table also needs its merge rule in `REGLES_FUSION` (`src/db/sauvegarde.js`); a test fails
  until it has one.
- **No hard-coded location**: climate, sowing dates and plants are set in the app.
- **Licences**: only dependencies and data compatible with AGPL-3.0. If a data source
  requires a credit, it must appear in the app. The "À propos" (About) screen takes its list
  of shipped licences from `scripts/licences.mjs`; otherwise `npm run verifier:licences`
  (run by CI after the build) fails.
- **Input limits**: the bounds of numeric fields (dimensions, altitudes, capacities,
  heights) are in `src/data/bornes.json`, not in the code. To change them, edit `min` /
  `max` on the relevant line; `npm test` checks that they are consistent.

## Gardening data

All gardening data must be reliable (requirements §5): it cites a source and a level of
evidence, which are *prouvé* (proven by studies), *reconnu* (recognised: a reference
organisation), *tradition* (not demonstrated) or *mythe* (contradicted).

- **Plants**: the catalogue is in `src/data/plantes.json` and its sources are in
  `src/data/sources.json`. Each value is an object carrying its `source` (the `id` of an
  entry in `sources.json`, which gives the level of evidence). A sheet with a value whose
  source is unknown is rejected on loading, and `npm test` fails. Leave out any value the
  source does not give: the app shows "non renseigné" (not provided) and never guesses.
  Convert units (cm, °C); sowing and planting weeks are counted from the last frost
  (negative = before).
- **New source**: add its entry (title, short name, author, URL, date read, level, rights).
- **Companion planting**: entries are in `src/data/associations.json`. Each has two groups
  of plants (by their `cle`), a relation, a mechanism if the source gives one, a level of
  evidence, the claim (`affirmation`), what the source actually shows (`constat`) and the
  source. An incomplete entry is rejected on loading. Never write a tradition as a fact:
  the screen adds "Selon la tradition (non démontré)" (according to tradition, not
  demonstrated).
- **Pests, diseases and beneficial insects**: sheets are in `src/data/ravageurs.json`. The
  text is written for this project, never copied. List only the affected plants the source
  names (by their `cle`), the `page` read at the source, and a level of evidence for each
  method. A remedy the source calls undemonstrated is a `tradition`. No mineral pesticides
  (copper, sulphur). A beneficial insect lists the pests it fights (`contre`).
- **Heat and drought advice**: themes, evidence levels and sources are in
  `src/data/chaleur.json`; the texts are in the `heat` group of the language files, under the
  same keys (`cle`).
- **Watering equipment**: types are in `src/data/materiel.json`. A range is the figure for
  one specific model, in bar, with its `source` (level "fabricant", manufacturer). Names,
  reference models and notes are in the `equipment` group of the language files; a type
  with no published figure says so in its note.

## Licence

By contributing, you agree that your contribution is released under the project's licence,
[AGPL-3.0](LICENSE).
