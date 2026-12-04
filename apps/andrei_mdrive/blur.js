'use strict';
// A blurred backdrop for a popup: what the page has drawn so far under a rectangle, blurred.
// The GPU renderer has no blur, so the region is played again in software at half resolution from the frame's own
// recording (record.js play), blurred there (three box passes, close to a Gaussian) and drawn back as a picture under the
// popup. In the software path (a canvas.js Canvas) the region's pixels are blurred in place.
// It is made again at most every MIN_MS while the popup stands still, every frame while it moves.
// On the renderer itself (mgu-render's dialect shows no pixel pictures) the region's own draw ops are drawn again
// instead, clipped to it: an average of 24 copies shifted round a circle (frost).
const path = require('path');
const KIT = path.join(__dirname, 'kit');
const req = (m) => { try { return require(path.join(KIT, m)); } catch (e) { return require(path.join(__dirname, '..', '..', 'kit', 'runtime', m)); } };
const { Canvas } = req('canvas');
const record = req('record');

const K = 0.5;             // software pixels per logical px
const RADIUS = 6;          // box radius in software px (x3 passes: about 10 logical px of blur)
const MIN_MS = 150;
const BLUR_PX = 10;         // GPU path: radius of the copies' circle, logical px
const IMAGE_ID = 0x6d64626c;   // 'mdbl'

// a layer's pixels k times smaller (nearest), kept while the layer lives; blit() blends them (drawImage copies)
const small = new WeakMap();
function scaled(src, k) {
    let m = small.get(src);
    if (!m) { m = new Map(); small.set(src, m); }
    let c = m.get(k);
    if (!c) {
        const w = Math.max(1, Math.round(src.w * k)), h = Math.max(1, Math.round(src.h * k)), d = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const so = (Math.min(src.h - 1, Math.floor((y + 0.5) / k)) * src.w + Math.min(src.w - 1, Math.floor((x + 0.5) / k))) * 4;
            d.set(src.d.subarray(so, so + 4), (y * w + x) * 4);
        }
        c = { d, w, h }; m.set(k, c);
    }
    return c;
}

/** Draws in logical px onto a Canvas k times smaller, shifted so (ox, oy) lands at 0, 0. What record.play calls. */
class Region {
    constructor(ox, oy, w, h, k) { this.ox = ox; this.oy = oy; this.k = k; this.canvas = new Canvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); }
    X(x) { return (x - this.ox) * this.k; }
    Y(y) { return (y - this.oy) * this.k; }
    P(pts) { return pts.map((p) => [this.X(p[0]), this.Y(p[1])]); }
    clear(c) { this.canvas.clear(c); return this; }
    fillRect(x, y, w, h, c) { this.canvas.fillRect(this.X(x), this.Y(y), w * this.k, h * this.k, c); return this; }
    gradientRect(x, y, w, h, st) { this.canvas.gradientRect(this.X(x), this.Y(y), w * this.k, h * this.k, st); return this; }
    card(x, y, w, h, r, st) { this.canvas.card(this.X(x), this.Y(y), w * this.k, h * this.k, r * this.k, st); return this; }
    roundRect(x, y, w, h, r, c) { this.canvas.roundRect(this.X(x), this.Y(y), w * this.k, h * this.k, r * this.k, c); return this; }
    strokeRoundRect(x, y, w, h, r, lw, c) { this.canvas.strokeRoundRect(this.X(x), this.Y(y), w * this.k, h * this.k, r * this.k, lw * this.k, c); return this; }
    rampRect(x, y, w, h, r, stops, sx, sw) { this.canvas.rampRect(this.X(x), this.Y(y), w * this.k, h * this.k, r * this.k, stops, this.X(sx), sw * this.k); return this; }
    arc(cx, cy, r0, r1, a0, a1, c, o) { this.canvas.arc(this.X(cx), this.Y(cy), r0 * this.k, r1 * this.k, a0, a1, c, o); return this; }
    line(xa, ya, xb, yb, w, c) { this.canvas.line(this.X(xa), this.Y(ya), this.X(xb), this.Y(yb), Math.max(1, w * this.k), c); return this; }
    quad(pts, c) { this.canvas.quad(this.P(pts), c); return this; }
    triangle(pts, c) { this.canvas.triangle(this.P(pts), c); return this; }
    fillPolys(polys, c) { this.canvas.fillPolys(polys.map((q) => this.P(q)), c); return this; }
    drawImage(src, sw, sh, x, y, w, h) { this.canvas.drawImage(src, sw, sh, this.X(x), this.Y(y), w * this.k, h * this.k); return this; }
    blit(src, x, y) { this.canvas.blit(this.k === 1 ? src : scaled(src, this.k), this.X(x), this.Y(y)); return this; }
    _blit(f, gx, gy, gw, gh, dx, dy, scale, c) { this.canvas._blit(f, gx, gy, gw, gh, this.X(dx), this.Y(dy), scale * this.k, c); }
}

/** Box-blur the w x h RGBA pixels d in the rectangle x0, y0, bw, bh, three passes each way (opaque pixels). */
function blurRect(d, w, h, x0, y0, bw, bh, r) {
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
    const x1 = Math.min(w, Math.ceil(x0 + bw)), y1 = Math.min(h, Math.ceil(y0 + bh));
    if (x1 - x0 < 2 || y1 - y0 < 2 || r < 1) return;
    const n = Math.max(x1 - x0, y1 - y0), tmp = new Float32Array(n * 3);
    const pass = (len, at) => {          // one line: at(i) = index into d of the line's i-th pixel
        for (let c = 0; c < 3; c++) {
            let sum = 0;
            for (let i = -r; i <= r; i++) sum += d[at(Math.min(len - 1, Math.max(0, i))) + c];
            for (let i = 0; i < len; i++) {
                tmp[i * 3 + c] = sum / (2 * r + 1);
                sum += d[at(Math.min(len - 1, i + r + 1)) + c] - d[at(Math.max(0, i - r)) + c];
            }
        }
        for (let i = 0; i < len; i++) { const p = at(i); d[p] = tmp[i * 3]; d[p + 1] = tmp[i * 3 + 1]; d[p + 2] = tmp[i * 3 + 2]; }
    };
    for (let k = 0; k < 3; k++) {
        for (let y = y0; y < y1; y++) pass(x1 - x0, (i) => ((y * w) + x0 + i) * 4);
        for (let x = x0; x < x1; x++) pass(y1 - y0, (i) => (((y0 + i) * w) + x) * 4);
    }
}

function soft(cv, x, y, w, h, r) {
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(cv.w, Math.ceil(x + w)), y1 = Math.min(cv.h, Math.ceil(y + h));
    if (x1 <= x0 || y1 <= y0) return;
    const keep = r > 0 ? new Uint8Array(cv.d.subarray(0, cv.d.length)) : null;
    blurRect(cv.d, cv.w, cv.h, x0, y0, x1 - x0, y1 - y0, Math.round(RADIUS / K));
    if (!keep) return;
    const out = (px, py) => {             // outside the rounded rectangle
        const cx = px < x + r ? x + r : px > x + w - r ? x + w - r : px, cy = py < y + r ? y + r : py > y + h - r ? y + h - r : py;
        return (px - cx) * (px - cx) + (py - cy) * (py - cy) > r * r;
    };
    for (let py = y0; py < y1; py++) {
        if (py >= y + r && py < y + h - r) continue;
        for (let px = x0; px < x1; px++) if (out(px + 0.5, py + 0.5)) { const o = (py * cv.w + px) * 4; cv.d[o] = keep[o]; cv.d[o + 1] = keep[o + 1]; cv.d[o + 2] = keep[o + 2]; }
    }
}

let last = { at: 0, key: '' };
/**
 * Blur what cv has drawn so far under x, y, w, h (logical px). moving: the rectangle is moving (made again now).
 * Returns true when a blurred backdrop is in place.
 */
function backdrop(cv, x, y, w, h, moving, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    // software path: blur the canvas's own pixels there (the corners outside the radius r as they were)
    if (cv instanceof Canvas) { soft(cv, x, y, w, h, r); return true; }
    if (typeof cv.words !== 'function') return false;
    // on the renderer: shifted copies (pixel pictures don't show on mgu-render's own dialect)
    if (cv.place) return frost(cv, x, y, w, h, BLUR_PX, r);
    // played in software (no placement): a blurred picture of the region
    if (typeof cv.image !== 'function') return false;
    const now = Date.now(), key = [Math.round(x), Math.round(y), Math.round(w), Math.round(h)].join(',');
    if (moving || key !== last.key || now - last.at >= MIN_MS || !record.imageById.get(IMAGE_ID)) {
        // a margin round the rectangle, so its edges blur with what is outside it too
        const m = RADIUS * 3 / K, reg = new Region(x - m, y - m, w + 2 * m, h + 2 * m, K);
        try { record.play(cv.words(), reg); } catch (e) { return false; }
        const c = reg.canvas;
        blurRect(c.d, c.w, c.h, 0, 0, c.w, c.h, RADIUS);
        // the rectangle's own pixels
        const mx = Math.round(m * K), cw = Math.max(1, Math.round(w * K)), ch = Math.max(1, Math.round(h * K));
        const out = new Uint8Array(cw * ch * 4);
        for (let r = 0; r < ch; r++) {
            const sy = Math.min(c.h - 1, r + mx), so = (sy * c.w + mx) * 4;
            out.set(c.d.subarray(so, so + Math.min(cw, c.w - mx) * 4), r * cw * 4);
        }
        for (let i = 3; i < out.length; i += 4) out[i] = 255;
        record.setImage(IMAGE_ID, cw, ch, out);
        last = { at: now, key };
    }
    cv.image(IMAGE_ID, x, y, w, h);
    return true;
}

const OP = record.OP;
/**
 * The ops of words whose bounds meet the rectangle x, y, w, h (logical px), outside any xf() part (screen chrome), as
 * { words, alphas, bg }: words to draw them again, alphas the indices of their ALPHA values (scaled per copy),
 * bg the frame's CLEAR colour (packed). CLEAR, CLIP and NOCLIP are left out.
 */
function under(words, x, y, w, h) {
    const u = words, f = new Float32Array(u.buffer, u.byteOffset, u.length), n = u.length;
    const x1 = x + w, y1 = y + h;
    const keep = [];
    let bg = 0x000000ff, xf = false, i = 0;
    const hit = (ax, ay, bx, by) => !(bx < x || ax > x1 || by < y || ay > y1);
    const pts = (b, k, stride) => { let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity; for (let j = 0; j < k; j++) { const px = f[b + j * stride], py = f[b + j * stride + 1]; if (px < ax) ax = px; if (px > bx) bx = px; if (py < ay) ay = py; if (py > by) by = py; } return hit(ax, ay, bx, by); };
    while (i < n) {
        const at = i, op = u[i++];
        let len, on = false;
        switch (op) {
        case OP.CLEAR: if (!xf) bg = u[i]; len = 1; break;
        case OP.RECT: len = 5; on = hit(f[i], f[i + 1], f[i] + f[i + 2], f[i + 1] + f[i + 3]); break;
        case OP.GRAD: len = 5 + u[i + 4] * 2; on = hit(f[i], f[i + 1], f[i] + f[i + 2], f[i + 1] + f[i + 3]); break;
        case OP.CARD: len = 6 + u[i + 5] * 2; on = hit(f[i], f[i + 1], f[i] + f[i + 2], f[i + 1] + f[i + 3]); break;
        case OP.RRECT: len = 6; on = hit(f[i], f[i + 1], f[i] + f[i + 2], f[i + 1] + f[i + 3]); break;
        case OP.RSTROKE: len = 7; on = hit(f[i] - f[i + 5], f[i + 1] - f[i + 5], f[i] + f[i + 2] + f[i + 5], f[i + 1] + f[i + 3] + f[i + 5]); break;
        case OP.RAMPRECT: len = 8; on = hit(f[i], f[i + 1], f[i] + f[i + 2], f[i + 1] + f[i + 3]); break;
        case OP.ARC: len = 11; on = hit(f[i] - f[i + 3], f[i + 1] - f[i + 3], f[i] + f[i + 3], f[i + 1] + f[i + 3]); break;
        case OP.LINE: { len = 6; const r = f[i + 4] / 2; on = hit(Math.min(f[i], f[i + 2]) - r, Math.min(f[i + 1], f[i + 3]) - r, Math.max(f[i], f[i + 2]) + r, Math.max(f[i + 1], f[i + 3]) + r); break; }
        case OP.QUAD: len = 9; on = pts(i, 4, 2); break;
        case OP.TRIS: len = 1 + u[i] * 9; on = pts(i + 1, u[i] * 3, 3); break;
        case OP.GLYPHS: {
            const k = u[i + 2]; len = 3 + k * 8;
            for (let g = 0; g < k && !on; g++) { const b = i + 3 + g * 8; on = hit(f[b], f[b + 1], f[b] + f[b + 2], f[b + 1] + f[b + 3]); }
            break;
        }
        case OP.LAYER: { len = 3; const L = record.layerById.get(u[i]); on = !!L && hit(f[i + 1], f[i + 2], f[i + 1] + L.w, f[i + 2] + L.h); break; }
        case OP.IMAGE: len = 6; on = hit(f[i + 2], f[i + 3], f[i + 2] + f[i + 4], f[i + 3] + f[i + 5]); break;
        case OP.CLIP: len = 4; break;
        case OP.NOCLIP: len = 0; break;
        case OP.ALPHA: len = 1; on = true; break;
        case OP.XF: len = 3; xf = f[i] > 0; break;
        default: return null;              // an op this doesn't know: no backdrop rather than a wrong one
        }
        i += len;
        if (on && !xf) keep.push(at, i);
    }
    let size = 0;
    for (let k = 0; k < keep.length; k += 2) size += keep[k + 1] - keep[k];
    const out = new Uint32Array(size), alphas = [];
    for (let k = 0, o = 0; k < keep.length; k += 2) {
        if (u[keep[k]] === OP.ALPHA) alphas.push(o + 1);
        out.set(u.subarray(keep[k], keep[k + 1]), o); o += keep[k + 1] - keep[k];
    }
    return { words: out, alphas, bg };
}

// copies for the GPU path: the centre, then two rings (fractions of the radius), angles staggered
const TAPS = [[0, 0]];
[[0.35, 5, 0], [0.7, 8, Math.PI / 8], [1, 10, Math.PI / 10]].forEach(([r, k, a0]) => { for (let j = 0; j < k; j++) { const a = a0 + j * 2 * Math.PI / k; TAPS.push([r * Math.cos(a), r * Math.sin(a)]); } });

/**
 * The GPU path (a Recorder with a placement): what the frame has drawn under the rectangle, drawn again there as an
 * average of copies shifted round a circle (radius logical px), clipped to the rectangle. Works on every renderer
 * dialect (only CLIP, ALPHA and XF). Returns true when drawn.
 */
function frost(cv, x, y, w, h, radius, r) {
    const pl = cv.place;
    if (!pl || !(pl.scale > 0) || typeof cv.xf !== 'function') return false;
    const m = radius + 2, src = under(cv.words(), x - m, y - m, w + 2 * m, h + 2 * m);
    if (!src) return false;
    const base = new Uint32Array(src.words), fl = new Float32Array(base.buffer), copy = new Uint32Array(base.length), cf = new Float32Array(copy.buffer);
    const d = radius * pl.scale;
    // a rounded rectangle as a cross of two (the first copy of each covers what is under it whole, so they may overlap)
    const rects = r > 0 ? [[x + r, y, w - 2 * r, h], [x, y + r, w, h - 2 * r]] : [[x, y, w, h]];
    for (const c of rects) {
        cv.xf().alpha(1).clip(c[0], c[1], c[2], c[3]);
        TAPS.forEach(([tx, ty], k) => {
            const a = 1 / (k + 1);          // running average: copy k weighs as much as each one before it
            cv.xf(pl.scale, pl.ox + tx * d, pl.oy + ty * d).alpha(a).fillRect(x - m, y - m, w + 2 * m, h + 2 * m, src.bg);
            copy.set(base);
            for (const ai of src.alphas) cf[ai] = fl[ai] * a;
            cv._grow(copy.length); cv.u.set(copy, cv.n); cv.n += copy.length;
        });
    }
    cv.xf().alpha(1).noclip();
    return true;
}

module.exports = { backdrop, frost, under, blurRect, Region };
