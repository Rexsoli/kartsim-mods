# What must never be in this repository / 禁止上传的内容

- Original game models, textures, music, maps, archives (`.rho`, `.1s`, ...) and KartSim code or built pages.
- Training checkpoints, logs, KSV files, personal e-mail addresses, local paths, keys.
- Paint mods: store only the layers you drew or the script that generates them; the user's own game files are combined on their machine (`needsGameFiles: true`).
- Third-party trademarks and logos: do not include them unless you have the right to.

## Building against a checkout without node_modules
`link` needs a client folder where `vite` can find its packages. In a fresh KartSim run `npm install` in `client/`. The loader only reads that folder.
