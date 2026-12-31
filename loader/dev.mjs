#!/usr/bin/env node
// node loader/dev.mjs [port] : your KartSim client with the enabled mods, as a dev server (default port 8790).
// Start KartSim's own services first (./run-full-local.sh); this page talks to the same services. KartSim's own page on 8780 stays as it is.
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process"; import { readFileSync, existsSync } from "node:fs"; import { join, resolve, dirname } from "node:path";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(join(root, ".kartsim-link.json"))) { console.error("run first: node cli/kartmod.mjs link <your KartSim folder>"); process.exit(1); }
const { client } = JSON.parse(readFileSync(join(root, ".kartsim-link.json"), "utf8")), vite = join(client, "node_modules", "vite", "bin", "vite.js");
if (!existsSync(vite)) { console.error("vite not found: run `npm install` in " + client + " first"); process.exit(1); }
const port = process.argv[2] ?? "8790";
spawn(process.execPath, [vite, "--config", join(root, "loader", "vite.mods.config.mjs"), "--port", port, "--strictPort"], { cwd: client, stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
