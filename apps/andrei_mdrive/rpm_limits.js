'use strict';
// The rev limits for the RPM bar: the DME's own variable limit (as the cluster shows it) when a vehicle-verified
// profile names the signal, else an estimate from the engine oil temperature. Also a finder that searches the head
// unit's SOME/IP catalog for fields that may carry the limit, to find that signal on the car.
//
// Profile (app.json config.rpmLimits; its interface and field must also be in app.json "signals"):
//   { "verified": true, "iface": "...", "instance": "1", "field": "...",
//     "limitPath": "member.path",     the current (variable) rev limit: where the red zone starts
//     "warnPath": "member.path",      optional: where the yellow pre-warning starts (default limit - 500)
//     "factor": 1, "offset": 0 }      raw value * factor + offset = rpm
// No guessed identifiers are bundled: without a verified profile the bar says its band is estimated.
const fs = require('fs');

const CATALOG = '/etc/oap/someip/someip-interfaces.json';
const STALE_MS = 5000;
// Field or member names that may carry a rev limit, a warm-up limit or shift-light points.
const NAME = /redline|warm.?up|shift.?(light|point|ind|lamp|recom)|(rpm|enginespeed|engspeed|revolution|revs|drehzahl)[a-z0-9_]*(limit|max|warn|grenz|lim\b)|(limit|max|warn|grenz)[a-z0-9_]*(rpm|enginespeed|engspeed|revolution|revs|drehzahl)|speedlimitengine|enginelimit/i;

function get(obj, path) { return String(path || '').split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }

/** Where the shift band starts for an oil temperature (°C; unknown counts as warm): the estimate. */
function estimate(max, oil) {
    const warm = max - 1000;
    if (!Number.isFinite(oil)) return { warn: warm, limit: warm + 500 };
    const t = Math.max(0, Math.min(1, (oil - 40) / 50));
    const warn = Math.round((3500 + (warm - 3500) * t) / 250) * 250;
    return { warn, limit: warn + 500 };
}

/** Search a parsed catalog for fields and struct members whose names look like a rev limit. Returns 'iface  field.member' lines. */
function search(db, max) {
    const out = [], seen = new Set();
    const types = db.datatypes || {};
    const walk = (ref, path, depth, hit) => {
        if (out.length >= max || depth > 5) return;
        const d = types[ref];
        if (!d) { if (hit) add(hit, path); return; }
        if (d.type === 'typedef') return walk(d.dataRef || d.baseType, path, depth, hit);
        if (d.type === 'array') return walk(d.elementDataRef, path + '[]', depth + 1, hit);
        if (d.type !== 'struct') { if (hit) add(hit, path); return; }
        let members = [], dd = d;
        for (let i = 0; dd && i < 8; i++) { members = (dd.members || []).concat(members); dd = dd.extends ? types[dd.extends] : null; }
        if (hit && !members.length) add(hit, path);
        for (const m of members) walk(m.dataRef, path + '.' + m.name, depth + 1, hit || (NAME.test(m.name) ? cur : null));
    };
    let cur = null;
    const add = (iface, path) => { const k = iface + '  ' + path; if (!seen.has(k)) { seen.add(k); out.push(k); } };
    for (const [iface, i] of Object.entries(db.interfaces || {})) {
        for (const [field, fd] of Object.entries(i.fields || {})) {
            if (out.length >= max) return out;
            cur = iface;
            walk(fd.dataRef, field, 0, NAME.test(field) ? iface : null);
        }
    }
    return out;
}

class RpmLimits {
    constructor(ctx, catalog) {
        this.ctx = ctx; this.catalog = catalog || CATALOG;
        this.dme = null; this.dmeAt = 0; this.found = null; this.profile = null;
    }
    /** Watch the verified profile's signal, if the app has one. */
    async start() {
        const p = this.ctx.spec && this.ctx.spec.config && this.ctx.spec.config.rpmLimits;
        if (!p || p.verified !== true || !p.iface || !p.field || !p.limitPath) return;
        this.profile = p;
        const conv = (raw) => (typeof raw === 'number' && Number.isFinite(raw) ? raw * (p.factor || 1) + (p.offset || 0) : null);
        await this.ctx.signals.watch(p.iface, String(p.instance || '1'), {
            [p.field]: (v) => {
                const limit = conv(get(v, p.limitPath)), warn = p.warnPath ? conv(get(v, p.warnPath)) : null;
                if (limit === null || limit < 1000 || limit > 12000) return;
                this.dme = { limit, warn: warn !== null && warn < limit ? warn : limit - 500 };
                this.dmeAt = Date.now();
            },
        }, this.ctx.log, { pollMs: 1000 });
    }
    /** { warn, limit, source: 'dme' | 'estimate' } for the bar; the DME's while fresh, else the oil-temperature estimate. */
    limits(max, oil, demo, now) {
        now = now == null ? Date.now() : now;
        if (!demo && this.dme && now - this.dmeAt < STALE_MS) {
            const limit = Math.min(max, this.dme.limit);
            return { warn: Math.min(limit, this.dme.warn), limit, source: 'dme' };
        }
        return Object.assign(estimate(max, oil), { source: this.profile ? 'waiting' : 'estimate' });
    }
    /** The finder: candidate fields from the head unit's catalog, read once. { lines, error }. */
    find() {
        if (this.found) return this.found;
        try {
            const db = JSON.parse(fs.readFileSync(this.catalog, 'utf8'));
            const lines = search(db, 40);
            this.found = { lines, error: lines.length ? null : 'No matching fields in the catalog' };
        } catch (e) {
            this.found = { lines: [], error: 'Catalog not readable: ' + String(e.message || e).slice(0, 80) };
        }
        return this.found;
    }
}
module.exports = { RpmLimits, estimate, search, NAME };
