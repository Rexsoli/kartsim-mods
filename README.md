# KartSim Mods

[![Forest Forager and Sunny Streetwear character sheets](docs/wardrobe.jpg)](https://track-lookbook.awakebeak256.chatgpt.site)

**Track Lookbook · 赛道衣橱**　<https://track-lookbook.awakebeak256.chatgpt.site>

Click the character sheet above to browse all 10 outfits. [Choose and install an outfit](docs/wardrobe.md)

**English · [中文](README.zh.md)**

**You need your own KartSim source checkout set up and running; Docker images and hosted websites are not supported yet.**

A separate toolkit for making and sharing mods for your own copy of KartSim: riders, outfits, kart paint, motions and emotes. It never edits KartSim. It reads your KartSim sources, runs its own page on a separate port (or builds it into `build/`), and you switch mods off by opening the normal game (or adding `?mods=off`).

> Status: early. Tested: manifest, CLI, editor, and the loader (dev server and build) against a real KartSim client, with the riders, outfits and kart paint seen in a race. Not yet tested by us: KartSim's own login backend (we used its offline replay page). See [docs/testing.md](docs/testing.md).

## Quick start

Full steps, with a no-code tutorial: **[docs/GETTING-STARTED.md](docs/GETTING-STARTED.md)** (中文: [docs/GETTING-STARTED.zh.md](docs/GETTING-STARTED.zh.md)).

```bash
node cli/kartmod.mjs link /path/to/your/KartSim            # read only
node cli/kartmod.mjs enable claude-lady --allow-code
node loader/dev.mjs                                        # with KartSim's own services running; opens on :8790
```

## Included mods

| mod | what | code |
|---|---|---|
| `claude-lady` | rider model, six faces, seated and finish poses (arms folded) | yes |
| `claude-paint` | recolour of three karts, mark on the body | yes |
| `claude-lady-dress`, `claude-lady-racing` | outfits for claude-lady (data only; one is worn at a time) | no |
| `claude-lady-pirate`, `claude-lady-captain` | Pirate and Captain with a shared tricorn | no |
| `claude-lady-alchemist`, `claude-lady-steampunk`, `claude-lady-estate` | Alchemist, Steampunk and Emerald Gown | yes |
| `claude-lady-city-wave`, `claude-lady-forest` | Sunny Streetwear and Forest Forager | yes |
| `claude-lady-finish` | optional tea action | no |

What is and is not inside them: [docs/provenance.md](docs/provenance.md).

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
