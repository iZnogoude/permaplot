# Permaplot

[English](README.md) · **Français**

Application libre pour concevoir et suivre un potager en permaculture : plan du terrain,
cultures et calendrier, associations de plantes, rotation, et arrosage gravitaire depuis
des cuves d'eau de pluie.

**[Ouvrir l'application](https://iznogoude.github.io/permaplot/)**

![Le plan : deux terrasses avec planches, arbres, cuves et poulailler](docs/screenshots/fr/plan.png)

- **Vos données restent chez vous** : pas de serveur, pas de compte. Tout est stocké dans
  votre navigateur (IndexedDB).
- **Hors ligne d'abord** : application web installable (PWA), utilisable au jardin sans
  réseau.
- **Des conseils sourcés** : les données de jardinage citent leur source et affichent leur
  niveau de preuve (prouvé, reconnu, tradition, mythe).
- **Libre** : licence [AGPL-3.0](LICENSE). Les contributions sont bienvenues.

> **L'application existe en français et en anglais** et s'ouvre dans la
> langue du navigateur (en anglais si ce n'est ni l'une ni l'autre). Le menu des langues permet d'en changer.
> Les textes anglais restent à relire : les corrections sont bienvenues.

> **État : en développement actif.** Votre potager vit dans votre navigateur : vider ses
> données l'efface. Exportez régulièrement une sauvegarde (*Administration › Sauvegarde*).

## Fonctionnalités

- **Plan** : carte interactive du terrain avec terrasses, planches, arbres, cuves et
  poulailler ; zones et secteurs de permaculture ; ombres des arbres selon la saison et
  l'heure.
- **Assistant de création** : observer le terrain, tester le sol, choisir et placer les
  planches, puis calculer le nombre de plants et la liste de courses.
- **Cultures** : cultures par planche et par saison, calendrier calculé depuis la dernière
  gelée, journal daté, récoltes, rotation et grainothèque.
- **Fiches** : légumes, associations, engrais verts, fruitiers et vivaces, ravageurs,
  maladies et auxiliaires.
- **Arrosage** : pression gravitaire par planche, contrôle du matériel, besoin en eau et
  autonomie des cuves.
- **Climat et météo** (facultatif, réseau requis) : dates de gelée tirées de l'historique,
  prévisions, conseils chaleur et sécheresse.
- **Sauvegarde** : export et import de toutes vos données dans un fichier JSON, ou une
  sauvegarde par jour écrite par l'application dans un dossier de votre ordinateur, que votre
  cloud peut synchroniser (Chrome, Edge). Sinon, un rappel au bout de 7 jours.

| Calendrier, depuis votre dernière gelée | Arrosage, avec la pression par planche |
|---|---|
| ![Calendrier avec les périodes de semis, de plantation et de récolte de chaque culture](docs/screenshots/fr/calendar.png) | ![Écran Arrosage : cuves, planches raccordées et pression disponible](docs/screenshots/fr/watering.png) |

*Potager d'exemple.*

Certaines fonctions en ligne ne couvrent que la **France** : relevés des stations
Météo-France, projections de jours très chauds et restrictions d'eau. Les fonctions réseau
sont facultatives et désactivées par défaut ; [docs/reseau.md](docs/reseau.md) détaille ce
que chacune envoie, et à qui.

## Lancer le projet

Prérequis : [Node.js](https://nodejs.org/) 22 (22.12 ou plus récent).

```bash
git clone https://github.com/iZnogoude/permaplot.git
cd permaplot
npm ci
npm run dev
```

Puis ouvrir l'adresse affichée (par défaut `http://localhost:5173/permaplot/`).

Construire la version de production : `npm run build` (résultat dans `dist/`).

## Versions

Ce qui a changé, version par version : [CHANGELOG.md](CHANGELOG.md) (en anglais).

## Contribuer

Jardinier, développeur ou les deux : commencez par le
[guide de contribution](CONTRIBUTING.md) (en anglais). Les bugs et les idées passent par les
[issues](https://github.com/iZnogoude/permaplot/issues), en français ou en anglais.

## Licence

[GNU Affero General Public License v3.0](LICENSE). Vous pouvez utiliser, modifier et
redistribuer ce logiciel ; toute version modifiée, y compris mise en ligne, doit être
publiée sous la même licence avec son code source.
