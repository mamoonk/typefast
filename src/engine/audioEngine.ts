export type AudioProfile = 'off' | 'soft' | 'crisp'

export interface AudioSettings {
  profile: AudioProfile
  errorChime: boolean
  volume: number // 0..1
}

type OscKind = OscillatorType

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

export class AudioEngine {
  private ctx: AudioContext | null = null
  private settings: AudioSettings = { profile: 'off', errorChime: true, volume: 0.5 }
  private noise: AudioBuffer | null = null

  configure(settings: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...settings }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return null
    if (!this.ctx) this.ctx = new AudioCtx()
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noise && this.noise.sampleRate === ctx.sampleRate) return this.noise
    const len = Math.floor(ctx.sampleRate * 0.05)
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    this.noise = buf
    return buf
  }

  private beep(opts: { freq: number; durationMs: number; gain: number; type?: OscKind; attack?: number; release?: number; detune?: number }): void {
    if (this.settings.profile === 'off') return
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = opts.type ?? 'sine'
    osc.frequency.setValueAtTime(opts.freq, now)
    if (opts.detune) osc.detune.setValueAtTime(opts.detune, now)
    const vol = clamp01(this.settings.volume) * clamp01(opts.gain)
    const attack = opts.attack ?? 0.005
    const release = opts.release ?? 0.04
    const dur = opts.durationMs / 1000
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), now + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(attack + 0.01, dur - release))
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + dur)
  }

  private typewriterClick(correct = true): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    const now = ctx.currentTime
    const vol = clamp01(this.settings.volume)
    const profileGain = this.settings.profile === 'crisp' ? 1 : 0.75

    // Mechanical strike (noise burst through bandpass)
    const noise = ctx.createBufferSource()
    noise.buffer = this.getNoise(ctx)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.setValueAtTime(correct ? 2200 + Math.random() * 500 : 900, now)
    bp.Q.setValueAtTime(1.2, now)
    const ng = ctx.createGain()
    const nGain = (correct ? 0.22 : 0.16) * vol * profileGain
    ng.gain.setValueAtTime(0.0001, now)
    ng.gain.exponentialRampToValueAtTime(Math.max(0.0001, nGain), now + 0.002)
    ng.gain.exponentialRampToValueAtTime(0.0001, now + (correct ? 0.035 : 0.05))
    noise.connect(bp); bp.connect(ng); ng.connect(ctx.destination)
    noise.start(now)
    noise.stop(now + 0.06)

    // Body thump
    const osc = ctx.createOscillator()
    const og = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(correct ? 180 + Math.random() * 40 : 110, now)
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.04)
    const oGain = (correct ? 0.16 : 0.12) * vol * profileGain
    og.gain.setValueAtTime(0.0001, now)
    og.gain.exponentialRampToValueAtTime(Math.max(0.0001, oGain), now + 0.002)
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.045)
    osc.connect(og); og.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.06)

    // Key return tick (small high click)
    const tick = ctx.createBufferSource()
    tick.buffer = this.getNoise(ctx)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.setValueAtTime(3500, now)
    const tg = ctx.createGain()
    const tGain = (correct ? 0.07 : 0.04) * vol * profileGain
    const tStart = now + 0.018 + Math.random() * 0.008
    tg.gain.setValueAtTime(0.0001, tStart)
    tg.gain.exponentialRampToValueAtTime(Math.max(0.0001, tGain), tStart + 0.001)
    tg.gain.exponentialRampToValueAtTime(0.0001, tStart + 0.018)
    tick.connect(hp); hp.connect(tg); tg.connect(ctx.destination)
    tick.start(tStart)
    tick.stop(tStart + 0.03)
  }

  playKeypress(correct = true): void {
    if (this.settings.profile === 'off') return
    this.typewriterClick(correct)
  }

  playError(): void {
    if (!this.settings.errorChime || this.settings.profile === 'off') return
    this.beep({ freq: 180, durationMs: 90, gain: 0.12, type: 'sawtooth', attack: 0.002, release: 0.06 })
    this.beep({ freq: 120, durationMs: 120, gain: 0.08, type: 'square', attack: 0.002, release: 0.08, detune: -20 })
  }

  playComplete(): void {
    if (this.settings.profile === 'off') return
    const ctx = this.ensureContext()
    if (!ctx) return
    const base = ctx.currentTime
    const notes = [523.25, 659.25, 783.99]
    notes.forEach((freq, i) => {
      const start = base + i * 0.08
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      const vol = clamp01(this.settings.volume) * 0.08
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.2)
    })
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {})
      this.ctx = null
    }
  }
}

export const audioEngine = new AudioEngine()
