'use strict';
// The MHD state the DME last confirmed (its echo), kept in the app's data folder so the controls show it again after
// the app or the head unit restarts. MHD has no read-back: this is what M Drive last set, not a reading. A change made
// elsewhere (MHD's app, the cluster menu, a reflash: slot 1) is not seen. Max cooling is not kept: it is a temporary
// mode, unknown after a restart.
const fs = require('fs');
const path = require('path');
const KEPT = ['map', 'flap'];
const VALID = { map: (v) => [1, 2, 3, 4].indexOf(v) >= 0, flap: (v) => ['OEM', 'OPEN', 'CLOSED'].indexOf(v) >= 0 };
class StatusStore {
    constructor(dir, log) { this.file = dir ? path.join(dir, 'mhd-state.json') : null; this.log = log; this.v = {}; this.load(); }
    load() {
        this.v = {};
        if (!this.file) return this.v;
        try {
            const j = JSON.parse(fs.readFileSync(this.file, 'utf8'));
            KEPT.forEach((k) => { if (j[k] && VALID[k](j[k].value) && Number.isFinite(j[k].at)) this.v[k] = { value: j[k].value, at: j[k].at }; });
        } catch (e) { /* none yet */ }
        return this.v;
    }
    get(kind) { return this.v[kind] || null; }
    /** value null: forget it (a command failed, so what is in effect is unknown) */
    set(kind, value, now) {
        if (KEPT.indexOf(kind) < 0) return;
        if (value === null || value === undefined) delete this.v[kind]; else if (VALID[kind](value)) this.v[kind] = { value, at: now == null ? Date.now() : now };
        if (!this.file) return;
        try { const tmp = this.file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(this.v)); fs.renameSync(tmp, this.file); }
        catch (e) { if (this.log) this.log.warn('mhd state not saved: ' + e); }
    }
}
module.exports = { StatusStore, KEPT };
