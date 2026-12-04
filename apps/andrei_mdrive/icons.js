'use strict';
// The top widget's icons: Microsoft's Fluent Emoji 3D renders (MIT licence, see NOTICE), a gear beside the power and
// fire beside the burble level. mgu-render's own dialect shows no pixel pictures, so each icon is drawn as a cached
// layer of small rectangles, one per screen pixel: scaled (box filter) from its 128 px data in icon_data.js to the
// icon's size in device pixels, rows merged where neighbouring pixels have the same colour.
const DATA = require('./icon_data');

const decoded = {};
function source(name) {
    if (!decoded[name]) { const d = DATA[name]; decoded[name] = { w: d.w, h: d.h, px: new Uint8Array(Buffer.from(d.rgba, 'base64')) }; }
    return decoded[name];
}
/** The icon scaled to n x n pixels (box filter with premultiplied alpha), straight RGBA. */
function scaled(name, n) {
    const s = source(name), out = new Uint8Array(n * n * 4), f = s.w / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const x0 = x * f, x1 = x0 + f, y0 = y * f, y1 = y0 + f;
        let r = 0, g = 0, b = 0, a = 0, wsum = 0;
        for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
            const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
            for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
                const w = wy * (Math.min(x1, sx + 1) - Math.max(x0, sx)), o = (sy * s.w + sx) * 4, al = s.px[o + 3] / 255;
                r += s.px[o] * al * w; g += s.px[o + 1] * al * w; b += s.px[o + 2] * al * w; a += al * w; wsum += w;
            }
        }
        const o = (y * n + x) * 4;
        if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); }
        out[o + 3] = Math.round(a / wsum * 255);
    }
    return out;
}
/** Draw the icon into c (a layer) at size logical px, scale device px per logical px. Returns the number of rects. */
function draw(c, name, size, scale, dim) {
    // one rectangle per device pixel exactly (p logical px = 1 device px), so no seams between them on the renderer
    const n = Math.max(1, Math.min(256, Math.round(size * scale))), p = 1 / scale, px = scaled(name, n);
    if (dim) for (let i = 3; i < px.length; i += 4) px[i] = Math.round(px[i] * dim);
    const q = (o) => ((px[o] >> 2) << 24 | (px[o + 1] >> 2) << 16 | (px[o + 2] >> 2) << 8 | (px[o + 3] >> 2)) >>> 0;
    let rects = 0;
    for (let y = 0; y < n; y++) {
        let x = 0;
        while (x < n) {
            const o = (y * n + x) * 4;
            if (px[o + 3] < 6) { x++; continue; }
            const k = q(o);
            let e = x + 1;
            while (e < n && px[(y * n + e) * 4 + 3] >= 6 && q((y * n + e) * 4) === k) e++;
            c.fillRect(x * p, y * p, (e - x) * p, p, [px[o], px[o + 1], px[o + 2], px[o + 3]]);
            rects++; x = e;
        }
    }
    return rects;
}
/**
 * Blit icon name ('gear' | 'fire') size logical px square with its top left at x, y (G: the kit's gauges, for the layer
 * cache). dim: opacity 0..1 for a faded icon (fire for OEM burbles).
 */
function icon(cv, G, name, x, y, size, dim) {
    const scale = cv.textScale || 1;
    cv.blit(G.layer('mdrive-icon-' + name + '-' + size + (dim ? '-dim' + dim : ''), Math.ceil(size) + 1, Math.ceil(size) + 1, (c) => draw(c, name, size, scale, dim), scale), Math.round(x), Math.round(y));
}
module.exports = { icon, draw, scaled };
