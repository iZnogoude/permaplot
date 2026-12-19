# Permaplot

**English** · [Français](README.fr.md)

A free and open source app to design and run a permaculture kitchen garden: a map of your
plot, what grows where and when, companion planting, crop rotation, and gravity-fed
watering from rainwater tanks.

**[Open the app](https://iznogoude.github.io/permaplot/)**

![The plan: two terraces with beds, trees, water tanks and a chicken coop](docs/screenshots/en/plan.png)

- **Your data stays with you**: no server, no account. Everything is stored in your
  browser (IndexedDB).
- **Offline first**: an installable web app (PWA) that works in the garden without a
  network connection.
- **Sourced advice**: gardening data cites its source and shows how strong the evidence is
  (proven, recognised, tradition, myth).
- **Free software**: [AGPL-3.0](LICENSE). Contributions are welcome.

> **The app is available in French and English.** It opens in your
> browser's language, or in English if that is neither; you can switch in the language menu. The English texts still need proofreading: corrections are welcome.

> **Status: under active development.** Your garden lives in your browser: clearing the
> browser's data erases it. Export a backup regularly (*Administration › Backup*).

## Features

- **Plan**: an interactive map of the plot with terraces, beds, trees, water tanks and a
  chicken coop; permaculture zones and sectors; tree shadows by season and time of day.
- **Creation guide**: observe the site, test the soil, choose and place the beds, then work
  out plant numbers and a shopping list.
- **Crops**: crops per bed and season, a calendar based on your last frost date, a dated
  journal, harvests, crop rotation and a seed inventory.
- **Reference sheets**: vegetables, companion planting, green manures, fruit trees and
  perennials, pests, diseases and beneficial insects.
- **Watering**: gravity pressure for each bed, equipment check, water needs and how long
  the tanks will last.
- **Climate and weather** (optional, needs a network connection): frost dates from past
  weather, forecasts, heat and drought advice.
- **Backup**: export and import all your data as a JSON file, or let the app write a backup a
  day to a folder of your computer, which your own cloud can synchronise (Chrome, Edge).
  Otherwise, a reminder after 7 days.

| Calendar, from your last frost date | Watering, with the pressure for each bed |
|---|---|
| ![Calendar with the sowing, planting and harvest periods of each crop](docs/screenshots/en/calendar.png) | ![Watering screen: tanks, connected beds and available pressure](docs/screenshots/en/watering.png) |

*Example garden.*

Some online features only cover **France**: Météo-France station records, projections of
very hot days, and water restrictions. Network features are optional and off by default;
[docs/reseau.md](docs/reseau.md) (in French) lists exactly what each one sends and to whom.

## Run it locally

You need [Node.js](https://nodejs.org/) 22 (22.12 or later).

```bash
git clone https://github.com/iZnogoude/permaplot.git
cd permaplot
npm ci
npm run dev
```

Then open the address shown (by default `http://localhost:5173/permaplot/`).

To build for production, run `npm run build`; the result goes to `dist/`.

## Code layout

```
src/
├── App.jsx, AppContext.jsx  # Screen switching, global state
├── *.js                     # Calculations: watering, calendar, rotation, soil, shadows…
├── components/              # React screens, one folder per screen
├── catalogue/               # Loading and checking the gardening data
├── data/                    # Gardening data and its sources (JSON)
├── i18n/                    # Interface languages and translation files
├── db/                      # Database schema, migrations, backups (Dexie / IndexedDB)
├── climat/, meteo/, eau/    # Optional network features
└── styles/                  # CSS
```

File names and identifiers are in French for historical reasons. The
[contributing guide](CONTRIBUTING.md#language) has a short glossary.

## Versions

What changed, version by version: [CHANGELOG.md](CHANGELOG.md).

## Contributing

Gardener, developer or both: start with the [contributing guide](CONTRIBUTING.md). Bugs and
ideas go through the [issues](https://github.com/iZnogoude/permaplot/issues), in English or
French.

## Licence

[GNU Affero General Public License v3.0](LICENSE). You may use, modify and redistribute
this software; any modified version, including one offered over a network, must be released
under the same licence with its source code.
