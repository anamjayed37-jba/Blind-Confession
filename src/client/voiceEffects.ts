import type { VoiceEffect } from '../shared/types';

/**
 * Pure Web Audio API real-time voice effect processor.
 * Routes raw microphone audio through one of 5 live DSP chains (or clean bypass)
 * into a MediaStreamDestination suitable for live WebRTC transmission.
 */
export interface VoiceEffectEngine {
  outputStream: MediaStream;
  setEffect: (effect: VoiceEffect) => void;
  setMonitor: (enabled: boolean) => void;
  getAnalyser: () => AnalyserNode;
  dispose: () => void;
}

function createSoftClipCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 2048;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const k = Math.max(1, amount);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((Math.PI + k) * x) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function createGhostReverbImpulse(ctx: AudioContext, durationSec: number = 2.3): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = impulse.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const decay = Math.pow(1 - i / length, 2.2);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  return impulse;
}

/**
 * Builds a low-latency real-time granular pitch shifter using two alternating
 * crossfaded delay lines (Hann-windowed sawtooth modulation) inside pure Web Audio.
 * pitchFactor < 1 shifts pitch DOWN (e.g., 0.78 for elder, 0.70 for funny deep).
 */
function buildPitchShifter(
  ctx: AudioContext,
  input: AudioNode,
  output: AudioNode,
  pitchFactor: number,
  windowSec: number = 0.085
): () => void {
  const bufferTime = 0.5;
  const delayA = ctx.createDelay(bufferTime);
  const delayB = ctx.createDelay(bufferTime);
  const gainA = ctx.createGain();
  const gainB = ctx.createGain();

  const shiftRate = Math.abs(1 - pitchFactor) / windowSec;
  const maxDelay = windowSec;
  const directionDown = pitchFactor < 1;

  // Dual overlapping phase ramps updated cleanly via JS scheduler at ~60Hz
  // (avoids AudioWorklet bundling complexity while keeping ultra-smooth transitions)
  let phase = 0;
  let lastTime = performance.now();

  const applyPhase = () => {
    const now = ctx.currentTime;
    const phaseA = phase % 1;
    const phaseB = (phase + 0.5) % 1;

    const dA = directionDown ? phaseA * maxDelay : (1 - phaseA) * maxDelay;
    const dB = directionDown ? phaseB * maxDelay : (1 - phaseB) * maxDelay;

    const gA = Math.sin(phaseA * Math.PI);
    const gB = Math.sin(phaseB * Math.PI);

    delayA.delayTime.setTargetAtTime(Math.max(0.002, dA), now, 0.008);
    delayB.delayTime.setTargetAtTime(Math.max(0.002, dB), now, 0.008);
    gainA.gain.setTargetAtTime(gA * gA, now, 0.008);
    gainB.gain.setTargetAtTime(gB * gB, now, 0.008);
  };

  input.connect(delayA);
  input.connect(delayB);
  delayA.connect(gainA);
  delayB.connect(gainB);
  gainA.connect(output);
  gainB.connect(output);

  let timer: ReturnType<typeof setInterval> | null = setInterval(() => {
    const t = performance.now();
    const dt = Math.min(0.05, (t - lastTime) / 1000);
    lastTime = t;
    phase = (phase + dt * shiftRate) % 1;
    applyPhase();
  }, 16);

  applyPhase();

  return () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    try {
      input.disconnect(delayA);
      input.disconnect(delayB);
      delayA.disconnect();
      delayB.disconnect();
      gainA.disconnect();
      gainB.disconnect();
    } catch {
      // ignore disconnect race
    }
  };
}

export function createVoiceEffectEngine(rawMicStream: MediaStream): VoiceEffectEngine {
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(rawMicStream);
  const inputGain = ctx.createGain();
  const masterGain = ctx.createGain();
  masterGain.gain.value = 1;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -16;
  compressor.knee.value = 18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.12;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 64;

  const dest = ctx.createMediaStreamDestination();
  const monitorGain = ctx.createGain();
  monitorGain.gain.value = 0;

  source.connect(inputGain);
  masterGain.connect(compressor);
  compressor.connect(analyser);
  compressor.connect(dest);
  compressor.connect(monitorGain);
  monitorGain.connect(ctx.destination);

  let activeCleanup: (() => void) | null = null;
  let currentEffect: VoiceEffect | null = null;

  const teardownChain = () => {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    try {
      inputGain.disconnect();
    } catch {
      // ignore
    }
  };

  const applyEffect = (effect: VoiceEffect) => {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (currentEffect === effect) return;
    currentEffect = effect;
    teardownChain();

    if (effect === 'normal') {
      inputGain.connect(masterGain);
      activeCleanup = () => {
        try {
          inputGain.disconnect(masterGain);
        } catch {
          // ignore
        }
      };
      return;
    }

    if (effect === 'alien') {
      // Sci-fi extraterrestrial warble: ring mod + LFO vibrato delay + bandpass shimmer
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 980;
      band.Q.value = 1.4;

      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = 0.018;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 6.2;
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.007;
      lfo.connect(lfoDepth);
      lfoDepth.connect(delay.delayTime);

      const ringGain = ctx.createGain();
      ringGain.gain.value = 0.35;
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.value = 38;
      const carrierDepth = ctx.createGain();
      carrierDepth.gain.value = 0.72;
      carrier.connect(carrierDepth);
      carrierDepth.connect(ringGain.gain);

      const boost = ctx.createGain();
      boost.gain.value = 1.45;

      inputGain.connect(band);
      band.connect(delay);
      delay.connect(ringGain);
      ringGain.connect(boost);
      boost.connect(masterGain);

      lfo.start();
      carrier.start();

      activeCleanup = () => {
        lfo.stop();
        carrier.stop();
        band.disconnect();
        delay.disconnect();
        lfo.disconnect();
        lfoDepth.disconnect();
        carrier.disconnect();
        carrierDepth.disconnect();
        ringGain.disconnect();
        boost.disconnect();
      };
      return;
    }

    if (effect === 'robot') {
      // Classic robotic vocoder: 105Hz carrier ring mod + metallic comb filter + crisp mid focus
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 0.9;

      const ringGain = ctx.createGain();
      ringGain.gain.value = 0;
      const carrier = ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.value = 105;
      const carrierScale = ctx.createGain();
      carrierScale.gain.value = 0.95;
      carrier.connect(carrierScale);
      carrierScale.connect(ringGain.gain);

      const combDelay = ctx.createDelay(0.05);
      combDelay.delayTime.value = 0.011;
      const combFeedback = ctx.createGain();
      combFeedback.gain.value = 0.56;

      const outGain = ctx.createGain();
      outGain.gain.value = 1.7;

      inputGain.connect(bp);
      bp.connect(ringGain);
      ringGain.connect(combDelay);
      combDelay.connect(combFeedback);
      combFeedback.connect(combDelay);
      ringGain.connect(outGain);
      combDelay.connect(outGain);
      outGain.connect(masterGain);

      carrier.start();

      activeCleanup = () => {
        carrier.stop();
        bp.disconnect();
        ringGain.disconnect();
        carrier.disconnect();
        carrierScale.disconnect();
        combDelay.disconnect();
        combFeedback.disconnect();
        outGain.disconnect();
      };
      return;
    }

    if (effect === 'elder') {
      // Deep old/heavy voice: real-time pitch down + bass shelf + gravelly warmth + soft high rolloff
      const shiftBus = ctx.createGain();
      shiftBus.gain.value = 1.25;
      const stopShift = buildPitchShifter(ctx, inputGain, shiftBus, 0.78, 0.088);

      const lowShelf = ctx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = 210;
      lowShelf.gain.value = 9;

      const gravel = ctx.createWaveShaper();
      gravel.curve = createSoftClipCurve(7);
      gravel.oversample = '2x';

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      lp.Q.value = 0.7;

      const outGain = ctx.createGain();
      outGain.gain.value = 1.3;

      shiftBus.connect(lowShelf);
      lowShelf.connect(gravel);
      gravel.connect(lp);
      lp.connect(outGain);
      outGain.connect(masterGain);

      activeCleanup = () => {
        stopShift();
        shiftBus.disconnect();
        lowShelf.disconnect();
        gravel.disconnect();
        lp.disconnect();
        outGain.disconnect();
      };
      return;
    }

    if (effect === 'ghost') {
      // Horror ghost voice: eerie pitch down + dark long reverb + spooky feedback echo + slow tremolo
      const shiftBus = ctx.createGain();
      shiftBus.gain.value = 1.1;
      const stopShift = buildPitchShifter(ctx, inputGain, shiftBus, 0.74, 0.095);

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 190;

      const convolver = ctx.createConvolver();
      convolver.buffer = createGhostReverbImpulse(ctx, 2.3);

      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.78;
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.72;

      const echo = ctx.createDelay(1.0);
      echo.delayTime.value = 0.27;
      const echoFb = ctx.createGain();
      echoFb.gain.value = 0.44;

      const tremolo = ctx.createGain();
      tremolo.gain.value = 0.75;
      const tremLfo = ctx.createOscillator();
      tremLfo.type = 'sine';
      tremLfo.frequency.value = 3.2;
      const tremDepth = ctx.createGain();
      tremDepth.gain.value = 0.25;
      tremLfo.connect(tremDepth);
      tremDepth.connect(tremolo.gain);

      shiftBus.connect(hp);
      hp.connect(dryGain);
      dryGain.connect(tremolo);

      hp.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(tremolo);

      hp.connect(echo);
      echo.connect(echoFb);
      echoFb.connect(echo);
      echo.connect(wetGain);

      tremolo.connect(masterGain);
      tremLfo.start();

      activeCleanup = () => {
        stopShift();
        tremLfo.stop();
        shiftBus.disconnect();
        hp.disconnect();
        convolver.disconnect();
        wetGain.disconnect();
        dryGain.disconnect();
        echo.disconnect();
        echoFb.disconnect();
        tremolo.disconnect();
        tremLfo.disconnect();
        tremDepth.disconnect();
      };
      return;
    }

    // 'funny' — silly lowered goofy cartoon bass voice with playful vibrato & formant bump
    const shiftBus = ctx.createGain();
    shiftBus.gain.value = 1.25;
    const stopShift = buildPitchShifter(ctx, inputGain, shiftBus, 0.69, 0.08);

    const formant = ctx.createBiquadFilter();
    formant.type = 'peaking';
    formant.frequency.value = 430;
    formant.Q.value = 2.6;
    formant.gain.value = 8.5;

    const wobbleDelay = ctx.createDelay(0.08);
    wobbleDelay.delayTime.value = 0.015;
    const wobbleLfo = ctx.createOscillator();
    wobbleLfo.type = 'triangle';
    wobbleLfo.frequency.value = 6.8;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = 0.0045;
    wobbleLfo.connect(wobbleDepth);
    wobbleDepth.connect(wobbleDelay.delayTime);

    const outGain = ctx.createGain();
    outGain.gain.value = 1.35;

    shiftBus.connect(formant);
    formant.connect(wobbleDelay);
    wobbleDelay.connect(outGain);
    outGain.connect(masterGain);

    wobbleLfo.start();

    activeCleanup = () => {
      stopShift();
      wobbleLfo.stop();
      shiftBus.disconnect();
      formant.disconnect();
      wobbleDelay.disconnect();
      wobbleLfo.disconnect();
      wobbleDepth.disconnect();
      outGain.disconnect();
    };
  };

  applyEffect('normal');

  return {
    outputStream: dest.stream,
    setEffect: applyEffect,
    setMonitor(enabled: boolean) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      monitorGain.gain.setTargetAtTime(enabled ? 0.55 : 0, ctx.currentTime, 0.03);
    },
    getAnalyser: () => analyser,
    dispose() {
      teardownChain();
      try {
        source.disconnect();
        inputGain.disconnect();
        masterGain.disconnect();
        compressor.disconnect();
        monitorGain.disconnect();
      } catch {
        // ignore
      }
      ctx.close().catch(() => {});
    },
  };
}
