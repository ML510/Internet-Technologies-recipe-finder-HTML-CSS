# 🍲 Recipe Finder

A responsive recipe web app built with plain **HTML, CSS and vanilla JavaScript**, powered by the free [TheMealDB API](https://www.themealdb.com/api.php). No build step, no dependencies.

## Features

| Feature | API endpoint |
| --- | --- |
| Search meals by name | `search.php?s=` |
| Discover a random meal | `random.php` |
| Browse by category | `filter.php?c=` |
| Browse by area / cuisine | `filter.php?a=` |
| Filter by main ingredient | `filter.php?i=` |
| Dynamic category & area dropdowns | `list.php?c=list`, `list.php?a=list` |
| Full recipe details | `lookup.php?i=` |

Also included: loading skeletons, empty and error states with retry, stale-response protection, a details dialog (ingredients + measures, numbered steps, image, YouTube/source links), dark mode, keyboard and screen-reader support.

> TheMealDB's free API can only apply **one filter at a time**, so choosing a new filter clears the others.

## Project structure

```
recipe-finder/
├── index.html          # Page structure and the details <dialog>
├── css/
│   └── styles.css      # Design tokens, layout, components, responsive rules
├── js/
│   ├── utils.js        # Pure helpers (escaping, ingredient/step parsing)
│   ├── api.js          # All TheMealDB requests
│   ├── state.js        # Request tracking + details cache
│   ├── render.js       # DOM rendering
│   └── app.js          # Event handlers and start-up
├── .nojekyll           # Tells GitHub Pages to serve files as-is
└── README.md
```

Scripts are loaded in that order from `index.html`; each file only depends on the ones before it.

## Run locally

Just open `index.html` in a browser. Or, for a local server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a new GitHub repository and push these files to the `main` branch (the repo root should contain `index.html`).
2. In the repository go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
4. After a minute your site is live at `https://<your-username>.github.io/<repository-name>/`.

All asset paths are relative, so it works from that sub-path without changes.
