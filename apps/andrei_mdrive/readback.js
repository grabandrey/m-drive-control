'use strict';
// DME read-back probe (setting): reads, every 2 s, the DME's own exhaust-flap identifiers from BMW's SGBD (UDS 0x22,
// read-only; the ones diaglink.js names) and shows their raw replies, so their decoding can be verified on the car with
// MHD's flap mode set to OEM, Open and Closed in turn. Until a decoding is verified the controls never use them.
// MHD itself offers no read-back of its map, flap mode or max cooling over UDS.
const DIDS = [
    { did: [0x64, 0xFD], name: 'ASG_EL_AGK', what: 'exhaust flap output position' },
    { did: [0x62, 0xFD], name: 'ASW_EL_AGK', what: 'exhaust flap tester command, %' },
    { did: [0x4A, 0x65], name: 'ISAGK', what: 'flap with resonator, condition' },
];
const POLL_MS = 2000;
const hx = (b) => (b < 16 ? '0' : '') + b.toString(16).toUpperCase();
class Readback {
    constructor(getLink, log, isBusy) { this.getLink = getLink; this.log = log; this.isBusy = isBusy || (() => false); this.rows = DIDS.map((d) => ({ name: d.name, what: d.what, did: d.did.map(hx).join(''), text: '-', at: 0 })); this.timer = null; this.busy = false; }
    start() { if (!this.timer) { this.timer = setInterval(() => this.poll(), POLL_MS); this.poll(); } }
    stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } }
    async poll() {
        const link = this.getLink();
        if (this.busy || this.isBusy() || !link || !link.available) return;   // never alongside a command
        this.busy = true;
        try {
            for (let i = 0; i < DIDS.length; i++) {
                const r = await link.readDid(DIDS[i].did, 1500);
                const row = this.rows[i];
                row.text = r.ok ? (r.data.length ? r.data.map(hx).join(' ') : '(empty)') : 'no: ' + (r.reason || 'refused');
                row.at = Date.now();
            }
        } catch (e) { if (this.log) this.log.warn('readback: ' + e); } finally { this.busy = false; }
    }
    /** { lines, error } for the probe panel */
    view(now) {
        now = now == null ? Date.now() : now;
        const link = this.getLink();
        return {
            title: 'DME READ-BACK PROBE',
            hint: 'Raw DME replies, read-only. Set MHD flaps to OEM, Open, Closed and photograph each. Turn off in Settings.',
            error: !link || !link.available ? 'Diagnostic link unavailable' : null,
            lines: this.rows.map((r) => r.did + '  ' + r.name + ' (' + r.what + '):  ' + r.text + (r.at ? '   ' + Math.round((now - r.at) / 1000) + ' s ago' : '')),
        };
    }
}
module.exports = { Readback, DIDS };
