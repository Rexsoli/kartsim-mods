#!/usr/bin/env node
// kartmod: new / validate / pack / unpack / link / enable / disable. No dependencies.
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve, relative, dirname, sep, isAbsolute } from "node:path";
import { zipSync, unzipSync } from "./zip.mjs";

import {fileURLToPath,pathToFileURL} from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TYPES = ["rider", "outfit", "kart-paint", "motion", "other"];
const out = (s) => process.stdout.write(s + "\n");
const die = (s) => { process.stderr.write("error: " + s + "\n"); process.exit(1); };

/** a path that stays inside base (no .., no absolute, no drive letters, no backslashes) */
export function safeRel(p) {
  if (typeof p !== "string" || !p || isAbsolute(p) || /^[a-zA-Z]:/.test(p) || p.includes("\\") || p.includes("\0")) return false;
  return !p.split("/").some((s) => s === ".." || s === "" || s === ".");
}

export function validate(dir) {
  const errors = [], warnings = [];
  const file = join(dir, "mod.json");
  if (!existsSync(file)) return { errors: ["mod.json not found"], warnings, manifest: null };
  let m; try { m = JSON.parse(readFileSync(file, "utf8")); } catch (e) { return { errors: ["mod.json is not valid JSON: " + e.message], warnings, manifest: null }; }
  if (m.format !== 1) errors.push("format must be 1");
  if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(m.id ?? "")) errors.push("id: lowercase letters, digits, dashes, 2-41 chars");
  if (!m.name?.en) errors.push("name.en is required");
  if (!m.author) errors.push("author is required");
  if (!/^\d+\.\d+\.\d+$/.test(m.version ?? "")) errors.push("version must look like 1.0.0");
  if (!Array.isArray(m.types) || !m.types.length || m.types.some((t) => !TYPES.includes(t))) errors.push("types: non-empty list from " + TYPES.join(", "));
  for (const p of [...(m.data ?? []), ...(m.code ? [m.code] : [])]) {
    if (!safeRel(p)) errors.push("unsafe path: " + p); else if (!existsSync(join(dir, p))) errors.push("missing file: " + p);
  }
  if (m.code) warnings.push("this mod runs code (" + m.code + "); users are asked before it is used");
  if (!m.license) warnings.push("no license given");
  if (!m.code && !(m.data ?? []).length) warnings.push("mod has neither data nor code");
  return { errors, warnings, manifest: m };
}

function walk(dir, base = dir) { return readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p, base) : [relative(base, p).split(sep).join("/")]; }); }

const cmd = process.argv[2], arg = process.argv[3];
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

function main() {
  if (cmd === "new") {
    if (!arg) die("usage: kartmod new <id>");
    const dir = resolve("mods", arg); if (existsSync(dir)) die(dir + " exists");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "mod.json"), JSON.stringify({ format: 1, id: arg, name: { en: arg, zh: arg }, author: "you", version: "0.1.0", description: { en: "", zh: "" }, license: "CC-BY-4.0", types: ["rider"], karts: ["*"], data: [], code: null }, null, 2) + "\n");
    out("created " + dir);
  } else if (cmd === "validate") {
    const r = validate(resolve(arg ?? "."));
    r.warnings.forEach((w) => out("warning: " + w)); r.errors.forEach((e) => out("error: " + e));
    out(r.errors.length ? "INVALID" : "OK"); process.exit(r.errors.length ? 1 : 0);
  } else if (cmd === "pack") {
    const dir = resolve(arg ?? "."), r = validate(dir); if (r.errors.length) die(r.errors.join("; "));
    const files = {}; for (const f of walk(dir)) if (!f.startsWith(".")) files[f] = readFileSync(join(dir, f));
    mkdirSync(resolve("out"), { recursive: true });
    const name = resolve("out", `${r.manifest.id}-${r.manifest.version}.kartmod`);
    writeFileSync(name, zipSync(files)); out("wrote " + name);
  } else if (cmd === "unpack") {
    const dest = process.argv[4] ?? "mods", files = unzipSync(readFileSync(resolve(arg)));
    const m = JSON.parse(Buffer.from(files["mod.json"] ?? die("no mod.json in archive")).toString());
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(m.id ?? "")) die("bad id");
    const target = resolve(dest, m.id);
    for (const [p, data] of Object.entries(files)) {
      if (!safeRel(p)) die("refusing path outside the mod folder: " + p);
      const f = resolve(target, p); if (!f.startsWith(target + sep)) die("refusing path outside the mod folder: " + p);
      mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, data);
    }
    out("unpacked to " + target + (m.code ? "\nNOTE: this mod runs code (" + m.code + "). It stays off until you enable it with: kartmod enable " + m.id + " --allow-code" : ""));
  } else if (cmd === "enable" || cmd === "disable") {
    const f = join(root, "mods.local.json"), s = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : { enabled: [], codeAllowed: [] };
    const dir = join(root, "mods", arg ?? ""); const r = validate(dir); if (r.errors.length) die(r.errors.join("; "));
    s.enabled = s.enabled.filter((x) => x !== arg);
    if (cmd === "enable") {
      if (r.manifest.code && !process.argv.includes("--allow-code")) die("this mod runs code. Read it, then add --allow-code to enable it.");
      for (const need of r.manifest.requires ?? []) if (!s.enabled.includes(need)) out(`note: ${arg} needs ${need}; enable it too (kartmod enable ${need}).`);
      if (r.manifest.slot) for (const other of s.enabled) { const o = validate(join(root, "mods", other)).manifest; if (o?.slot === r.manifest.slot) out(`WARNING: ${other} and ${arg} both fill the "${r.manifest.slot}" slot. Only the first one is used by default; the address can pick with ?${r.manifest.slot}=<name>.`); }
      s.enabled.push(arg); if (r.manifest.code) s.codeAllowed = [...new Set([...(s.codeAllowed ?? []), arg])];
    }
    writeFileSync(f, JSON.stringify(s, null, 2) + "\n"); out(cmd + "d " + arg);
  } else if (cmd === "link") {
    if (!arg) die("usage: kartmod link <path to your KartSim folder>");
    const k = resolve(arg), client = existsSync(join(k, "client", "vite.config.ts")) ? join(k, "client") : existsSync(join(k, "vite.config.ts")) ? k : die("no client/vite.config.ts in " + k);
    const ci = process.argv.indexOf("--config"), config = ci > 0 ? process.argv[ci + 1] : "vite.config.ts";
    if (!existsSync(join(client, config))) die("no " + config + " in " + client);
    writeFileSync(join(root, ".kartsim-link.json"), JSON.stringify({ client, config }, null, 2) + "\n");
    out("linked " + client + " (read only: nothing in it is changed). Next: node loader/build.mjs");
  } else out("kartmod new|validate|pack|unpack|enable|disable|link");
}
