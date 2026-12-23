# How the loader was checked (2026-12-23)
Built against a real KartSim client (vite 8) with `hello-code` enabled; page served on a spare port; logged in with the offline test account; started a time attack.
- mods on: console shows `[hello-code] rider hook reached` and `[hello-code] kart 0` when the race loads.
- `?mods=off`: no hook output, original game.
- Nothing inside the KartSim folders was changed. `build/` contains KartSim code and stays git-ignored.
Not yet checked: a mod that actually replaces the rider or paints a kart.

## Update (2026-12-23)
- Kart paint seen in a race on 白色骑士 (1636) and 等離子 FXT-R (51501); the bass cannon V1 (1449) run was not repeated (no key file at hand).
- Outfits: `claude-lady-dress` and `claude-lady-racing` load from their own mods; with both enabled the page warns and uses the first; `?outfit=racing` loads the other. The back view hides the outfit, so only the requests and the warning were checked, not a front picture.
- Face pack (`slot: faces`) compiles and is loaded when enabled; not yet seen in a race.
- `node loader/dev.mjs`: dev page starts, hooks are injected, mod files are served. Not run against KartSim's login backend.
- Editor: New, Add files, rename, remove, validate, pack, import .kartmod; round trip checked in a browser.
- Needs Node 22.2+ (`zlib.crc32`).

## Clean-clone check (2026-12-23, macOS, no Docker/Go/MySQL/Redis/git-lfs installed)
From a fresh `git clone` of this repo and a fresh sparse clone of kbl13350/KartSim (client/ and mirror/ without LFS), `npm install` in client/, then the steps of GETTING-STARTED: link, enable (3 mods), `node loader/dev.mjs`: the page returns 200, mod files are served, hooks are injected. Stopped there: a real login needs KartSim's backend (MySQL, Redis, Go) and the game containers (Git LFS), which were not available on this Mac.
Also seen in a race: bass cannon V1 with the paint and the rider lying forward; the face-pack example's `face-2.png` is requested and loaded (its laughing face was not looked at in a picture).
KartSim's `vite.config.ts` needs `mirror/__p3553/resources`, so a checkout without `mirror/` fails at start.
