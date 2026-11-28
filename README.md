# simulator-nfl-data

Weekly NFL projection boards for the Simulator NFL app (free public hosting). The app reads `board.json`, checks each file's SHA-256 and loads the newest week on its own.

- `board.json`: current board manifest
- `boards/<version>/data.json`, `models/<hash>/model.json`: immutable copies
- `index.html`, `site.*`, `sims/<version>.json`, `track.json`: the public website (GitHub Pages)
- `terms.html`, `privacy.html`: Terms of Service and Privacy Policy
- `app/`: the interactive web simulator

Updated automatically by the weekly publish. No secrets are stored here.
