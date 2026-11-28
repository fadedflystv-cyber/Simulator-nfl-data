# simulator-nfl-data

Public files for the Simulator NFL site and app (free hosting). The full weekly projection board is members-only (simulatornfl.pages.dev); when the members-only gate is on, this repo carries only the schedule teaser and the files below that exist.

- `board.json`: current board manifest
- `boards/<version>/data.json`, `models/<hash>/model.json`: immutable copies
- `index.html`, `site.*`, `sims/<version>.json`, `track.json`: the public website (GitHub Pages)
- `terms.html`, `privacy.html`: Terms of Service and Privacy Policy
- `app/`: the interactive web simulator

Updated automatically by the weekly publish. No secrets are stored here.
