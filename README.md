# simulator-nfl-data

Weekly NFL projection boards for the Simulator NFL app (free public hosting). The app reads `board.json`, checks each file's SHA-256 and loads the newest week on its own.

- `board.json`: current board manifest
- `boards/<version>/data.json`, `models/<hash>/model.json`: immutable copies
- The rest is the static site, so GitHub Pages can serve it if turned on.

Updated automatically by the weekly publish. No secrets are stored here.
