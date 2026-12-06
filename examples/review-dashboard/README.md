# Fictional review dashboard

Open [the dashboard](site/index.html) or rebuild it from this directory with `python3 tools/build.py` (Python 3.9+). The static viewer includes 240 invented findings, six fictional dossier pages, evidence, goals, project and roster views, local follow-up status, planning and CSV/JSON exports. The twelve-profile starter runs from the repository root.

The fixtures in `sample/` are self-contained. `python3 tools/generate_sample.py` regenerates the fictional network data. Test the renderer with `python3 -m unittest discover -s tools/incremental_network`. Run the JavaScript checks from this directory with `node tests/goals.cjs`, `node tests/filters.cjs`, `node tests/browse.cjs` and `node tests/incremental-resource-links.cjs`.
