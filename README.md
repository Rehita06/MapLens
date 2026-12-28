# MapLens

Search for a place, see it on a map, and find out which details OpenStreetMap has recorded and which are missing.

## Features
- Search places by name, with results on an interactive map
- Find food, health, education or outdoor places within 1.5 km of a search
- A checklist of recorded and missing details that suits the type of place
- Save, review and delete suggestions in your browser
- Loading, empty and error states, phone layout and keyboard use

## Run
MapLens is plain HTML, CSS and JavaScript with no build step. It uses JavaScript modules, so open it through a local server, not by double-clicking the file:

```bash
python3 -m http.server 8000   # then open http://localhost:8000
npm test                      # needs Node 18+
```

## Publish with GitHub Pages
In the repository, open Settings, then Pages. Choose "Deploy from a branch", pick `main` and `/ (root)`, and save.

## Structure
- `js/app.js`: page state and events
- `js/api.js`: Nominatim and Overpass requests
- `js/places.js`: place format, categories and checklists
- `js/map.js`: Leaflet map
- `js/reports.js`: saved suggestions

## Credits
Map data © OpenStreetMap contributors (ODbL). Place search by Nominatim, nearby search by the Overpass API, map display by Leaflet (BSD 2-Clause, loaded from unpkg). The public services are for light use only.
