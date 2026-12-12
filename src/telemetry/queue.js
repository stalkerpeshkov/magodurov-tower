export const QUEUE_KEY = 'magodurov.telemetry.queue.v1';
export const ACTIVE_KEY = 'magodurov.telemetry.active.v1';
export const CONSENT_KEY = 'magodurov.telemetry.consent.v1';
const MAX_EVENTS = 60, MAX_BYTES = 256 * 1024, TTL = 7 * 86400000;
// Retry jitter must not consume the game's Math.random stream.
const jitterRandom = () => { try { const n = new Uint32Array(1); globalThis.crypto.getRandomValues(n); return n[0] / 4294967296; } catch { return 0.5; } };
export const readStored = (storage, key, fallback) => { try { return JSON.parse(storage?.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } };
export const saveStored = (storage, key, value) => { try { storage?.setItem(key, JSON.stringify(value)); } catch { /* Storage denial/quota never interrupts play. */ } };
export const removeStored = (storage, key) => { try { storage?.removeItem(key); } catch { /* Private browsing. */ } };

export class EventQueue {
  constructor({storage, endpoint, fetcher, now = Date.now, schedule = (fn, delay) => globalThis.setTimeout(fn, delay), cancel = id => globalThis.clearTimeout(id), allowed = () => false, random = jitterRandom}) {
    Object.assign(this, {storage, endpoint, fetcher, now, schedule, cancel, allowed, random});
    this.entries = readStored(storage, QUEUE_KEY, []);
    if (!Array.isArray(this.entries)) this.entries = [];
    this.entries = this.entries.filter(x => x && Number.isFinite(x.created) && x.created > now() - TTL && x.created <= now() + 300000 && [1,2].includes(x.event?.schema_version) && typeof x.event.event_id === 'string' && JSON.stringify(x).length < 24576).map(x => ({...x,
      attempts:Number.isInteger(x.attempts) && x.attempts >= 0 ? Math.min(20,x.attempts) : 0,
      next:Number.isFinite(x.next) && x.next >= 0 ? x.next : 0,
    }));
    this.busy = false; this.timer = null; this.epoch = 0; this.trim();
  }
  trim() {
    this.entries = this.entries.filter(x => x.created > this.now() - TTL).slice(-MAX_EVENTS);
    while (JSON.stringify(this.entries).length * 2 > MAX_BYTES) this.entries.shift();
    saveStored(this.storage, QUEUE_KEY, this.entries);
  }
  add(event) {
    if (!this.allowed() || this.entries.some(x => x.event.event_id === event.event_id)) return;
    if (new TextEncoder().encode(JSON.stringify(event)).length > 24576) return;
    this.entries.push({event, created:this.now(), attempts:0, next:0});
    this.trim(); this.wake();
  }
  wake(delay = 0) {
    if (this.timer !== null || this.busy || !this.allowed() || !this.endpoint || !this.entries.length) return;
    this.timer = this.schedule(() => { this.timer = null; void this.flush(); }, delay);
  }
  clear() {
    this.epoch++; this.entries = [];
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null; this.controller?.abort(); removeStored(this.storage, QUEUE_KEY);
  }
  async flush() {
    if (this.busy || !this.allowed() || !this.endpoint || !this.entries.length) return;
    this.trim(); const entry = this.entries[0]; if (!entry) return;
    if (entry.next > this.now()) { this.wake(entry.next - this.now()); return; }
    this.busy = true; const epoch = this.epoch;
    const controller = new AbortController(); this.controller = controller;
    const timeout = this.schedule(() => controller.abort(), 12000);
    try {
      // Simple CORS POST: no preflight, no cookies, no Telegram initData or URL parameters.
      // Never use no-cors/sendBeacon: an opaque response is NOT a server acknowledgement.
      const response = await this.fetcher(this.endpoint, {
        method:'POST', mode:'cors', credentials:'omit', redirect:'follow', referrerPolicy:'no-referrer',
        headers:{'Content-Type':'text/plain;charset=UTF-8'}, body:JSON.stringify(entry.event), signal:controller.signal,
      });
      if (!response.ok || response.type === 'opaque') throw new Error('unconfirmed');
      const ack = await response.json();
      if (ack?.schema_version !== 1 || ack.event_id !== entry.event.event_id || !['accepted','duplicate'].includes(ack.status)) throw new Error('unconfirmed');
      if (epoch === this.epoch) this.entries = this.entries.filter(x => x.event.event_id !== entry.event.event_id);
    } catch {
      // Same event_id survives retries, reloads, timeouts and a lost acknowledgement.
      if (epoch === this.epoch) {
        entry.attempts = Math.min(20, (entry.attempts ?? 0) + 1);
        entry.next = this.now() + Math.min(300000, 2000 * 2 ** Math.min(entry.attempts, 7)) * (0.8 + this.random() * 0.4);
      }
    } finally {
      this.cancel(timeout); this.busy = false; this.controller = null;
      if (epoch === this.epoch) this.trim();
      this.wake(Math.max(0, (this.entries[0]?.next ?? 0) - this.now()));
    }
  }
}
