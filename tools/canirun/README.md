# Can I run it? data

Rebuilds `src/_data/canirunSteam.json` (games) and `src/_data/canirunParts.json` (parts and scores)
from official Steam requirements.

1. `candidates.json` lists Steam app IDs to include. Add IDs to include more games.
2. `python tools/canirun/fetch.py tools/canirun` downloads each game's requirements (cached in `details/`, about 1.6 s per game).
3. `python tools/canirun/parse.py tools/canirun src/_data` matches requirements to parts in `hardware.py`
   and keeps only games whose minimum processor and graphics card both match.

Hand-checked games stay in `src/_data/canirun.yaml` and take priority over Steam ones with the same name.
