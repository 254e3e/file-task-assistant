export type LiveNotice = { id: string; section: string; title: string; created_at?: string };
export function newOrderNotices(rows: LiveNotice[], seen: Set<string> | null) {
  return seen === null ? [] : rows.filter(row => !seen.has(row.id) && row.section === 'orders' && /^New order\b/i.test(row.title));
}
/** Retain the initial history boundary and every observed ID across polling/reconnections. */
export class LiveNoticeTracker {
  private seen = new Set<string>();
  private baseline: number | null = null;
  accept<T extends LiveNotice>(rows: T[]): T[] {
    const initial = this.baseline === null;
    if (initial) this.baseline = Math.max(0, ...rows.map(row => Date.parse(row.created_at ?? '') || 0));
    const fresh: T[] = [];
    for (const row of [...rows].reverse()) {
      if (this.seen.has(row.id)) continue;
      this.seen.add(row.id);
      const time = Date.parse(row.created_at ?? '');
      if (!initial && (!Number.isFinite(time) || time > (this.baseline ?? 0))) fresh.push(row);
    }
    return fresh;
  }
}
/** Audio is constructed only by an explicit user gesture, never on render. */
export class NoticeSound {
  private context: AudioContext | null = null;
  private nextAt = 0;
  private tones = new Set<OscillatorNode>();
  async enable() {
    this.context ??= new AudioContext();
    await this.context.resume();
    return this.context.state === 'running';
  }
  play() {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') return;
    const at = Math.max(ctx.currentTime + 0.02, this.nextAt);
    this.nextAt = at + 0.55;
    for (const [offset, frequency] of [[0, 660], [0.14, 880]] as const) {
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.type = 'sine'; tone.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at + offset);
      gain.gain.linearRampToValueAtTime(0.075, at + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, at + offset + 0.22);
      tone.connect(gain); gain.connect(ctx.destination); this.tones.add(tone);
      tone.onended = () => { this.tones.delete(tone); tone.disconnect(); gain.disconnect(); };
      tone.start(at + offset); tone.stop(at + offset + 0.23);
    }
  }
  stop() {
    for (const tone of this.tones) { try { tone.stop(); } catch { /* Already ended. */ } }
    this.tones.clear(); this.nextAt = 0;
  }
  dispose() { this.stop(); void this.context?.close(); this.context = null; }
}
