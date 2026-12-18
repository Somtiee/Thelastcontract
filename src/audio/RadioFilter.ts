// Radio chain (bible §9.3): band-pass 300 Hz–3.4 kHz + light waveshaper distortion + a 30 ms static
// pre-roll. One source file can play clean or as radio by routing through applyRadio.

export function applyRadio(ctx: AudioContext, input: AudioNode): AudioNode {
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300; hp.Q.value = 0.7;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';  lp.frequency.value = 3400; lp.Q.value = 0.7;
  const ws = ctx.createWaveShaper(); ws.curve = softClip(1.6); ws.oversample = '2x';
  const out = ctx.createGain(); out.gain.value = 1;
  input.connect(hp); hp.connect(lp); lp.connect(ws); ws.connect(out);
  // Static pre-roll: 30 ms of filtered noise, mixed in parallel. Quiet so the line stays intelligible.
  const noise = makeNoise(ctx, 0.03, 0.25);
  const nbp = ctx.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 2200; nbp.Q.value = 1.2;
  const ng = ctx.createGain(); ng.gain.value = 0.5;
  noise.connect(nbp); nbp.connect(ng); ng.connect(out);
  noise.start(ctx.currentTime);
  return out;
}

function softClip(amount: number): Float32Array {
  const n = 1024; const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

function makeNoise(ctx: AudioContext, seconds: number, amplitude: number): AudioBufferSourceNode {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * amplitude * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf; return src;
}
