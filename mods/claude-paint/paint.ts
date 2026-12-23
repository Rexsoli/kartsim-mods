// The colours of 克劳德大小姐: hair orange (about 20°), warm ivory white, black, gold. The kart's blue, cyan and green lights and trims become the orange; the white body turns warm ivory;
// black and gold stay. One pass over the pixels, brightness is kept so that the shading of the model stays.
const ORANGE = 22;  // degrees, the hair's orange

function rgb2hsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min; let h = 0;
  if (d > 0) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max / 255];
}
function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [f(5) * 255, f(3) * 255, f(1) * 255];
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (x: number, a: number, b: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));

/** brighten: for karts whose body is dark (低音炮 V1): the dark greys become light ivory, with the shading kept; near-black parts (tyres, engine gaps) stay black */
export function recolor(source: Uint8Array, brighten = false, width = 0, bold = false): Uint8Array {
  const out = new Uint8Array(source.length);
  // brighten: close small dark specks (the grime of the original paint) in the brightness, a 3x3 closing; big dark parts (tyres, gaps) stay
  const n = source.length / 4, closed = new Float32Array(n);
  if (brighten && width) {
    const br = new Float32Array(n), er = new Float32Array(n), hh = n / width;
    for (let i = 0; i < n; i++) br[i] = Math.max(source[4 * i]!, source[4 * i + 1]!, source[4 * i + 2]!) / 255;
    const win = (src: Float32Array, dst: Float32Array, pick: (a: number, b: number) => number) => { for (let y = 0; y < hh; y++) for (let x = 0; x < width; x++) { let m = src[y * width + x]!; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < hh && xx >= 0 && xx < width) m = pick(m, src[yy * width + xx]!); } dst[y * width + x] = m; } };
    const t2 = new Float32Array(n), t3 = new Float32Array(n); win(br, er, Math.min); win(er, t2, Math.max); win(t2, t3, Math.max); win(t3, closed, Math.min);
  }
  for (let i = 0; i < source.length; i += 4) {
    let [h, s, v] = rgb2hsv(source[i]!, source[i + 1]!, source[i + 2]!);
    if (brighten && width && s < .3) v = Math.max(v, closed[i / 4]!);
    // pale, slightly bluish / greenish whites and greys of the body (incl. its pastel sheen): warm ivory (the white of the reference), shading kept.
    // Colours are mixed as colours, not as hue angles: a hue angle from cyan to orange would pass through green.
    let [r, g, b] = hsv2rgb(h, s, v);
    if (brighten && (s < .3 || v < .4 && s < .6)) {
      const px = (i / 4) % width, py = Math.floor(i / 4 / width), keepDark = px >= 150 && py >= 185 || px < 140 && py >= 72 && py < 118; // the tyre and the engine blocks stay dark; everywhere else the dark grime and seams are lifted to white
      const tyre = px >= 150 && py >= 185, engine = px < 140 && py >= 72 && py < 118, k = tyre || engine ? 0 : keepDark ? ramp(v, .1, .2) : ramp(v, .02, .1);
      if (k > 0) [r, g, b] = hsv2rgb(32, .035, mix(v, .88 + .12 * Math.min(1, v * 1.6), k));
    }
    const pale = (1 - ramp(s, .22, .5)) * ramp(v, .3, .55) * (h > 75 && h < 285 ? 1 : .6);
    if (pale > 0) { const [wr, wg, wb] = hsv2rgb(34, Math.min(.2, s * .4 + .04 * v), v); r = mix(r, wr, pale); g = mix(g, wg, pale); b = mix(b, wb, pale); }
    // cool and saturated (green, cyan, blue): the orange, a little brighter so that lights still glow
    const cool = ramp(h, 75, 105) * (1 - ramp(h, 255, 285)) * ramp(s, .22, .5);
    if (cool > 0) { const [or, og, ob] = hsv2rgb(ORANGE + (v > .8 ? 10 : 0), Math.min(1, s * 1.05 + .08), Math.min(1, v * 1.04 + .2 * ramp(s, .45, .8))); r = mix(r, or, cool); g = mix(g, og, cool); b = mix(b, ob, cool); }
    if (brighten) { // 低音炮: the blue lights and rings become teal (0,147,165); some body panels orange
      const px = (i / 4) % width, py = Math.floor(i / 4 / width);
      if (s > .35 && h > 170 && h < 250 && v > .35) { const [tr, tg, tb] = hsv2rgb(187, 1, Math.min(1, .5 + .55 * v)); r = tr; g = tg; b = tb; }
      else if (bold && px >= 155 && px < 228 && py >= 136 && py < 186 && v > .15 && s < .6 && (py < 141 || py >= 181 || px < 160 || px >= 223)) { const [tr, tg, tb] = hsv2rgb(187, 1, Math.min(.8, .45 + .5 * v)); r = tr; g = tg; b = tb; }
      else if (bold && px >= 86 && px < 97 && py < 72 && v > .1 && s < .6) { const [tr, tg, tb] = hsv2rgb(187, 1, Math.min(.85, .5 + .5 * v)); r = tr; g = tg; b = tb; }
      else if (px >= 155 && px < 228 && py >= 136 && py < 186 && v > .15 && s < .6) { const [or, og, ob] = hsv2rgb(24, .92, Math.min(1, .66 + .6 * v)); r = or; g = og; b = ob; }
      else if (px >= 72 && px < 218 && py >= 118 && py < 135 && v > .15 && s < .6) { // the long flow band: orange with a teal line along both edges, the link between the orange and the white
        const edge = bold ? py < 124 || py >= 129 : py < 123 || py >= 130, [cr, cg, cb] = edge ? hsv2rgb(187, 1, Math.min(.8, .45 + .5 * v)) : hsv2rgb(24, .92, Math.min(1, .66 + .6 * v)); r = cr; g = cg; b = cb;
      }
    }
    out[i] = r + .5; out[i + 1] = g + .5; out[i + 2] = b + .5; out[i + 3] = source[i + 3]!;
  }
  return out;
}
