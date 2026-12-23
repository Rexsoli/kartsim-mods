# KartSim Mods

**English · [中文](README.zh.md)**

A separate toolkit for making and sharing mods for your own copy of KartSim: riders, outfits, kart paint, motions and emotes. It never edits KartSim. It reads your KartSim sources, builds its own page into `build/`, and you switch mods off by opening the normal game (or adding `?mods=off`).

> Status: early. The manifest, CLI and editor work (tested). The loader is written but not yet built against a real KartSim checkout. Our own mods are being moved in.

## Quick start

```bash
node cli/kartmod.mjs link /path/to/your/KartSim      # read only
node cli/kartmod.mjs enable hello-rider              # (examples/ → copy into mods/ first)
(cd /path/to/KartSim/client && npm install)          # once
node loader/build.mjs                                # writes ./build/ (never commit it)
```

Open `editor/index.html` (any static server, e.g. `python3 -m http.server`) to create, import, preview, validate and pack mods.

## Included mods

| mod | what | code |
|---|---|---|
| `claude-lady` | rider model, six faces, seated and finish poses (arms folded) | yes |
| `claude-paint` | recolour of three karts, mark on the body | yes |

What is and is not inside them: [docs/provenance.md](docs/provenance.md). More (dress, racing suit) are coming.

## Make a mod

1. `node cli/kartmod.mjs new my-mod`, or use the editor.
2. Edit `mods/my-mod/mod.json` (see [docs/format.md](docs/format.md)). Put pictures, models and parameters in the folder and list them under `data`.
3. `node cli/kartmod.mjs validate mods/my-mod` then `pack` → `out/my-mod-0.1.0.kartmod`.
4. Share the `.kartmod` file or the folder.

## Safety

- A mod is **data-only** (pictures, models, parameters) unless its manifest has a `code` entry. Code mods stay off until the user enables them with `--allow-code`, and the editor shows a warning on import. The editor never runs mod code.
- Unpacking refuses any path that would leave the mod folder.
- Do not upload game files. See [docs/rules.md](docs/rules.md).

## License

Code: MIT. Models and pictures: CC BY-NC 4.0. Details and exclusions (logos, KartSim): [LICENSES.md](LICENSES.md).

## Disclaimer

Fan work, unofficial, not affiliated with OpenAI, Anthropic or the game's companies. Logos and characters belong to their owners; non-commercial use only. Some pictures were generated with ChatGPT.
