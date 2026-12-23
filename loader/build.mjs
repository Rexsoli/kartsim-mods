#!/usr/bin/env node
// node loader/build.mjs : build your KartSim client with the enabled mods. Needs `npm install` done once in <KartSim>/client.
import { spawnSync } from "node:child_process"; import { readFileSync, existsSync } from "node:fs"; import { join, resolve, dirname } from "node:path";
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
if (!existsSync(join(root, ".kartsim-link.json"))) { console.error("run first: node cli/kartmod.mjs link <your KartSim folder>"); process.exit(1); }
const { client } = JSON.parse(readFileSync(join(root, ".kartsim-link.json"), "utf8")), vite = join(client, "node_modules", ".bin", "vite");
if (!existsSync(vite)) { console.error("vite not found: run `npm install` in " + client + " first"); process.exit(1); }
process.exit(spawnSync(vite, ["build", "--config", join(root, "loader", "vite.mods.config.mjs")], { cwd: client, stdio: "inherit" }).status ?? 1);
