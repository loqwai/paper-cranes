export const AUDIO = `(${(() => { // native copies of the site's two audio worklets, which this headless browser cannot load
  const A = window.AudioContext; window.AudioContext = class extends A { constructor(o) { super({ ...o, sampleRate: 48000 }) } }
  AudioWorklet.prototype.addModule = async () => {}
  window.AudioWorkletNode = function (ctx, name) {
    if (name === 'window-processor') { const g = new GainNode(ctx, { gain: 0 }), b = ctx.createBuffer(1, 128, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 128; i++) d[i] = .5 * (1 - Math.cos(2 * Math.PI * i / 127)); const s = new AudioBufferSourceNode(ctx, { buffer: b, loop: true }); s.connect(g.gain); s.start(0); g.__s = s; return g }
    if (name !== 'raw-tap-processor') throw new Error('no stand-in for ' + name)
    const sp = ctx.createScriptProcessor(512, 1, 1), hist = new Float32Array(1024 + 512); let seen = 0; Object.defineProperty(sp, 'port', { value: { onmessage: null } }); window.__tap = { frames: 0 }; window.__keep = sp
    sp.onaudioprocess = (e) => { hist.copyWithin(0, 512); hist.set(e.inputBuffer.getChannelData(0), 1024); seen += 512; if (seen < 1536) return; for (let h = 128; h <= 512; h += 128) { sp.port.onmessage?.({ data: hist.slice(h, h + 1024) }); window.__tap.frames++ } }
    sp.connect(ctx.destination); return sp }
}).toString()})()`
