# How the loader was checked (2026-12-23)
Built against a real KartSim client (vite 8) with `hello-code` enabled; page served on a spare port; logged in with the offline test account; started a time attack.
- mods on: console shows `[hello-code] rider hook reached` and `[hello-code] kart 0` when the race loads.
- `?mods=off`: no hook output, original game.
- Nothing inside the KartSim folders was changed. `build/` contains KartSim code and stays git-ignored.
Not yet checked: a mod that actually replaces the rider or paints a kart.
