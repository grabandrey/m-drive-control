'use strict';
// Small shaded icons for the top widget, drawn as vectors (cached layers): a DME/ECU module and an exhaust tip with
// burble flames. Original drawing (no downloaded artwork): pixel pictures don't show on mgu-render's own dialect, and
// vectors stay sharp at every scale.
const ellipse = (cx, cy, rx, ry, n) => { const p = []; n = n || 32; for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; };

// ECU: a brushed-metal module with pins on both sides, a dark die with the M stripes, and a glossy top-left highlight.
const ECU_W = 58, ECU_H = 54;
function drawEcu(c) {
    c.roundRect(6, 10, 46, 42, 9, '#00000066');                                   // shadow
    for (let i = 0; i < 4; i++) {                                                // pins
        const y = 15 + i * 8.5;
        c.card(1, y, 9, 4.5, 2, [[0, '#f0f2f5'], [1, '#868c95']]);
        c.card(48, y, 9, 4.5, 2, [[0, '#f0f2f5'], [1, '#868c95']]);
    }
    c.card(6, 5, 46, 42, 9, [[0, '#7a828e'], [0.18, '#4b525c'], [0.7, '#2a2f37'], [1, '#191c21']]);   // body
    c.strokeRoundRect(6, 5, 46, 42, 9, 1, '#9aa2ad66');
    c.card(9, 7, 40, 6, 4, [[0, '#ffffff38'], [1, '#ffffff00']]);              // top bevel
    c.card(16, 15, 26, 22, 4, [[0, '#0c0e12'], [1, '#1d2128']]);                 // die
    c.strokeRoundRect(16, 15, 26, 22, 4, 1, '#000000aa');
    ['#81c4ff', '#2a6fb0', '#ed172d'].forEach((col, i) => c.quad([[22 + i * 5, 20], [25.5 + i * 5, 20], [22 + i * 5, 32], [18.5 + i * 5, 32]], col));
    c.quad([[10, 8], [30, 8], [20, 22], [8, 22]], '#ffffff12');                // gloss
}

// Exhaust tip: a chrome tube seen from the side and slightly behind, its outlet as an ellipse with a dark bore, and
// flames for the burble level (none for OEM).
const TIP_W = 74, TIP_H = 40;
const FLAME = { max: { len: 38, h: 12, outer: '#ff3b2fd0', inner: '#ffd35a' }, medium: { len: 30, h: 10, outer: '#ff7a1fc8', inner: '#ffe08a' }, low: { len: 20, h: 7.5, outer: '#3fa0ffb0', inner: '#cfe8ff' } };
function drawTip(c, level) {
    const cx = 30, cy = 20, rx = 7, ry = 13, tube = 20;
    const f = FLAME[level];
    if (f) {                                                                     // flames out of the outlet
        // a flickering tongue: its half height shrinks to the tip, with a ripple (different on top and bottom)
        const flame = (len, hh, col) => {
            const top = [], bot = [];
            for (let i = 0; i <= 14; i++) {
                const t = i / 14, w = hh * Math.pow(1 - t, 0.75);
                top.push([cx + len * t, cy - w * (1 + 0.22 * Math.sin(t * 11))]);
                bot.unshift([cx + len * t, cy + w * (1 + 0.22 * Math.sin(t * 9 + 1.7))]);
            }
            c.fill(top.concat(bot), col);
        };
        flame(f.len + 4, f.h + 2, f.outer.slice(0, 7) + '40');
        flame(f.len, f.h, f.outer);
        flame(f.len * 0.62, f.h * 0.55, f.inner);
    }
    c.fill(ellipse(cx - tube, cy + 1.5, rx, ry, 28), '#00000055');                  // shadow under the tube's far end
    c.fill(ellipse(cx - tube, cy, rx, ry, 28), '#5f6670');                         // tube's far end
    c.gradientRect(cx - tube, cy - ry, tube, ry * 2, [[0, '#f4f6f9'], [0.28, '#c3c8cf'], [0.6, '#6b717b'], [0.85, '#3b4048'], [1, '#262a30']]);
    c.gradientRect(cx - tube, cy - ry + 3, tube, 3, [[0, '#ffffff70'], [1, '#ffffff00']]);   // specular streak
    c.fill(ellipse(cx, cy, rx + 1.5, ry + 0.5, 32), '#e9ecf0');                  // rolled lip
    c.fill(ellipse(cx + 0.8, cy + 0.6, rx, ry - 1, 32), '#8d939c');
    c.fill(ellipse(cx + 1.4, cy + 1, rx - 2.4, ry - 3.6, 32), '#0b0d10');         // bore
    if (f) c.fill(ellipse(cx + 2, cy + 1, rx - 4, ry - 6.5, 24), f.inner + '90');  // glow inside
}

/** Blit the ECU icon with its top left at x, y (G: the kit's gauges, for the layer cache). */
function ecu(cv, G, x, y) { cv.blit(G.layer('mdrive-icon-ecu', ECU_W, ECU_H, drawEcu), Math.round(x), Math.round(y)); }
/** Blit the exhaust tip icon for a burble level ('max'|'medium'|'low'|'oem') with its top left at x, y. */
function tip(cv, G, x, y, level) { cv.blit(G.layer('mdrive-icon-tip-' + level, TIP_W, TIP_H, (c) => drawTip(c, level)), Math.round(x), Math.round(y)); }
module.exports = { ecu, tip, ECU_W, ECU_H, TIP_W, TIP_H, drawEcu, drawTip };
