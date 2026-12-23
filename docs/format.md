# Mod format 1 / mod 格式

One mod = one folder with `mod.json` (schema: [spec/mod.schema.json](../spec/mod.schema.json)). Packed = a zip named `<id>-<version>.kartmod`.

| field | meaning |
|---|---|
| `format` | always `1` |
| `id` | lowercase letters, digits, dashes |
| `name` `{en, zh?}`, `author`, `version` (x.y.z), `description`, `license` | info |
| `types` | any of `rider`, `outfit`, `kart-paint`, `motion`, `other` |
| `karts` | kart ids it is made for, `["*"]` = any |
| `data` | files without code: pictures, models, parameters |
| `code` | optional ES module run in the game page. **Presence of this field marks the mod as running code.** |
| `options` | URL switches it understands, e.g. `{"outfit":["classic","dress"]}` |
| `needsGameFiles` | built on the user's machine from their own game files by a script |

## Code mods / 代码 mod

```js
export default {
  async rider({ args, load, params, assetUrl }) { /* return a loaded rider, or undefined */ },
  onKart({ ordinary, kartId, params }) { /* called when the rider is placed on a kart */ },
};
```

Future (format stays compatible): a `source` field for a shared site; extra hook names are ignored by older loaders.
