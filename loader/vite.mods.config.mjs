// Builds YOUR copy of the KartSim client with the enabled mods hooked in.
// Nothing inside the KartSim folder is changed: sources are read, the page is written to ./build/ here.
// The result contains KartSim code, so build/ is git-ignored and must never be uploaded.
import { readFileSync, existsSync, readdirSync, cpSync, mkdirSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "..");
const { client, config } = JSON.parse(readFileSync(join(root, ".kartsim-link.json"), "utf8"));
const local = existsSync(join(root, "mods.local.json")) ? JSON.parse(readFileSync(join(root, "mods.local.json"), "utf8")) : { enabled: [], codeAllowed: [] };
const mods = local.enabled.map((id) => ({ id, dir: join(root, "mods", id), m: JSON.parse(readFileSync(join(root, "mods", id, "mod.json"), "utf8")) }))
  .filter(({ id, m }) => !m.code || local.codeAllowed?.includes(id));   // code mods only with explicit consent

// hook points in the client sources: each must be found exactly once, or the build stops
const RIDER = "/client/src/vehicle/load-character-asset.ts", RIDER_FIND = 'if (!ops) throw new Error("Character asset dependencies are required.");';
const KART = "/client/src/vehicle/load-vehicle-asset.ts", KART_FIND = "    return {\n      kartItem, imported: runtime.imported, visual: runtime.visual,";
const SEAT = "/client/src/vehicle/race-character-loading.ts", SEAT_FIND = "ordinary.scene.object.visible = !kartItem.hideChar;";

function plugin() {
  const done = new Set();
  return { name: "kartmods", enforce: "pre",
    async resolveId(id, importer, opts) {
      if (id === "virtual:kartmods") return "\0kartmods";
      // mod code may import packages the game uses (e.g. three): look them up in the game's own node_modules
      if (importer && importer.replaceAll("\\", "/").startsWith(join(root, "mods").replaceAll("\\", "/") + "/") && /^[@a-z]/.test(id) && !id.startsWith("virtual:")) return this.resolve(id, join(client, "package.json"), { ...opts, skipSelf: true });
      return null;
    },
    load(id) {
      if (id !== "\0kartmods") return null;
      const imports = mods.filter(({ m }) => m.code).map(({ id, m }, i) => `import mod${i} from ${JSON.stringify(join(root, "mods", id, m.code).replaceAll("\\", "/"))};`).join("\n");
      const list = mods.map(({ id, m }, i) => `{ id: ${JSON.stringify(id)}, manifest: ${JSON.stringify(m)}, code: ${m.code ? "mod" + mods.filter(x => x.m.code).findIndex(x => x.id === id) : "null"} }`).join(",");
      return `${imports}
const mods = [${list}];
globalThis.__kartmods = mods.map(m => ({ id: m.id, ...m.manifest }));
const params = new URLSearchParams(location.search);
const off = params.get("mods") === "off";
/** a mod's rider hook may return a loaded rider, or undefined to let the next mod / the game's own rider load */
export async function skinnedRider(load, args) { if (off) return undefined; for (const m of mods) { const r = await m.code?.rider?.({ args, load, params, assetUrl: p => new URL("mods/" + m.id + "/" + p, document.baseURI).href }); if (r) return r; } return undefined; }
export function onKart(ordinary, kartId) { if (off) return; for (const m of mods) m.code?.onKart?.({ ordinary, kartId, params }); }
/** a mod's kart hook paints the kart's picture once the kart is assembled, before its first frame */
export async function dressedKart(imported, kartItem) { if (off) return; for (const m of mods) await m.code?.kart?.({ imported, kartItem, params }); }
export const loaded = mods.map(m => m.id);`;
    },
    transform(code, id) {
      code = code.replaceAll("\r\n", "\n");
      const p = id.split("?")[0].replace(/\\/g, "/");
      if (p.endsWith(RIDER)) { if (code.split(RIDER_FIND).length !== 2) this.error("rider hook: place not found once (KartSim changed?)"); done.add("rider");
        return { code: `import { skinnedRider } from "virtual:kartmods";\n` + code.replace(RIDER_FIND, `${RIDER_FIND}\n  const dressed = await skinnedRider(loadCharacterAsset, [owner, path, item, motionSource, animationType, includeF54, environment, stageBinding, linkMode, profile, outlineBatch, award, ops]);\n  if (dressed) return dressed;`), map: null }; }
      if (p.endsWith(KART)) { if (code.split(KART_FIND).length !== 2) this.error("kart hook: place not found once (KartSim changed?)"); done.add("kart");
        return { code: `import { dressedKart } from "virtual:kartmods";\n` + code.replace(KART_FIND, `    await dressedKart(runtime.imported, kartItem);\n` + KART_FIND), map: null }; }
      if (p.endsWith(SEAT)) { if (code.split(SEAT_FIND).length !== 2) this.error("seat hook: place not found once (KartSim changed?)"); done.add("seat");
        return { code: `import { onKart } from "virtual:kartmods";\n` + code.replace(SEAT_FIND, `${SEAT_FIND} onKart(ordinary, kartItem.itemId);`), map: null }; }
      return null;
    },
    buildEnd() { for (const n of ["rider", "seat", "kart"]) if (!done.has(n)) this.error("hook not reached: " + n); },
    // dev server: the enabled mods' data is served from the mods folder
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/mods\/([a-z0-9-]+)\/(.+?)(?:\?.*)?$/.exec(req.url ?? ""); const mod = m && mods.find((x) => x.id === m[1]);
        const rel = m && decodeURIComponent(m[2]); if (!mod || !rel || rel.split("/").includes("..") || !(mod.m.data ?? []).includes(rel)) return next();
        const f = join(mod.dir, rel); if (!existsSync(f)) return next();
        res.setHeader("Content-Type", /\.ttf$/.test(f) ? "font/ttf" : /\.png$/.test(f) ? "image/png" : /\.jpg$/.test(f) ? "image/jpeg" : "application/octet-stream"); res.end(readFileSync(f));
      });
    },
    // data files of the enabled mods are served next to the page
    closeBundle() {
      for (const { id, m } of mods) for (const f of m.data ?? []) {
        const to = join(root, "build", "mods", id, f);
        mkdirSync(dirname(to), { recursive: true });
        cpSync(join(root, "mods", id, f), to);
      }
    },
  };
}
const { default: base } = await import(pathToFileURL(join(client, config)).href);
const merged = typeof base === "function" ? base({ command: "build", mode: "production" }) : base;
export default { ...merged, plugins: [...(merged.plugins ?? []), plugin()], resolve: { ...(merged.resolve ?? {}), dedupe: [...(merged.resolve?.dedupe ?? []), "three"] }, build: { ...(merged.build ?? {}), outDir: join(root, "build"), emptyOutDir: true } };
