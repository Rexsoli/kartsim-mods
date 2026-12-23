# Getting started (English) · [中文](GETTING-STARTED.zh.md)

KartSim Mods adds riders, outfits, kart paint and face packs to **your own copy of KartSim**. It never edits KartSim and contains no game files.

## What you need
- A **source checkout** of KartSim, a community rebuild of the web game: <https://github.com/kbl13350/KartSim> (public; the repository has no license file, so this project never copies any of it). Follow its README: Git LFS, Node.js 22+, Go, MySQL 8.4, Redis 7. Start it with `./run-full-local.sh`, and run `npm install` once inside its `client/` folder.
- Only have KartSim's Docker images or a hosted copy? Those are not supported yet: the mod loader needs the client *source* (it adds three small hooks while building) and talks to the backend on port 8787, which Docker does not expose.
- Node.js **22.2 or newer** for the tools here.

## Install and see it in the game (5 steps)
1. Get this repository: `git clone https://github.com/Rexsoli/kartsim-mods && cd kartsim-mods`
2. Point it at your KartSim (read only): `node cli/kartmod.mjs link /path/to/KartSim`
3. Turn mods on. Mods with code (`claude-lady`, `claude-paint`) must be allowed on purpose, after you have looked at their `mod.ts`:
   ```
   node cli/kartmod.mjs enable claude-lady --allow-code
   node cli/kartmod.mjs enable claude-paint --allow-code
   node cli/kartmod.mjs enable claude-lady-racing      # or claude-lady-dress
   ```
4. Start KartSim's own services as usual (`./run-full-local.sh` in the KartSim folder), then in another terminal here: `node loader/dev.mjs` (opens on port 8790).
5. Open <http://127.0.0.1:8790/>, log in, start a race. Your rider is Lady Claude; the three karts (white knight, plasma FXT-R, bass cannon V1) get the orange paint.

**Switch off / go back:** add `?mods=off` to the address, or just open KartSim's own page (port 8780). Nothing of KartSim was changed. `node cli/kartmod.mjs disable claude-lady` removes a mod from the list.

Two outfits at once? Only one is worn. The first enabled one is used and the page tells you; pick with `?outfit=dress` / `?outfit=racing` / `?outfit=classic`.

Want a file instead of a dev server? `node loader/build.mjs` writes a build to `./build/` (it contains KartSim code: never upload it).

## Make your own mod without writing code
Example: swap one face picture of Lady Claude.
1. Open `editor/index.html` in a browser (`python3 -m http.server` in this folder, then <http://127.0.0.1:8000/editor/index.html>).
2. Press **New**. Fill in id (`my-face`), your name, author. Types: `rider`. Requires: `claude-lady`. Slot: `faces`.
3. **Add files** → pick your PNG. It must be named like the original, e.g. `face-2.png` (2048×2048; the originals are in `mods/claude-lady/claude/`: 0 everyday, 1 proud, 2 laughing, 3 sad, 9 half-closed eyes, 10 closed eyes, 11 new record). Use **rename** if needed.
4. **Validate**, then **Pack**: you get `my-face-0.1.0.kartmod`.
5. `node cli/kartmod.mjs unpack my-face-0.1.0.kartmod` (it goes to `mods/my-face`), `node cli/kartmod.mjs enable my-face`, restart `node loader/dev.mjs`. Her laughing face is now yours.
6. Share the `.kartmod` file. Someone who gets one with a `code` entry sees a warning: it runs code in the game page, so read it first.

More: [format](format.md) · [what is inside each mod](provenance.md) · [rules](rules.md).
