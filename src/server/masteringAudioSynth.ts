const SAMPLE_RATE = 22050;
const synthCache = new Map<string, Buffer>();

export type SynthPresetKey =
  | 'cililin'
  | 'lovebird'
  | 'kenari'
  | 'ciblek'
  | 'kapas_tembak'
  | 'cucak_jenggot'
  | 'terapi_alam'
  | 'gereja_tarung';

function encodeWavMono16(samples: Float32Array, sampleRate = SAMPLE_RATE): Buffer {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  return buffer;
}

function addChirpPulse(
  samples: Float32Array,
  startSec: number,
  durSec: number,
  freqStart: number,
  freqEnd: number,
  amp: number,
  harmonic2 = 0.25,
  vibratoHz = 0,
  vibratoDepth = 0
) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const len = Math.floor(durSec * SAMPLE_RATE);
  const endIdx = Math.min(samples.length, startIdx + len);
  let phase = 0;

  for (let i = startIdx; i < endIdx; i++) {
    const t = (i - startIdx) / Math.max(1, len);
    const localSec = (i - startIdx) / SAMPLE_RATE;
    const env = Math.sin(Math.PI * t);
    const freq =
      freqStart +
      (freqEnd - freqStart) * t +
      (vibratoHz > 0 ? Math.sin(2 * Math.PI * vibratoHz * localSec) * vibratoDepth : 0);
    phase += (2 * Math.PI * freq) / SAMPLE_RATE;
    const wave =
      Math.sin(phase) + harmonic2 * Math.sin(phase * 2) + 0.08 * Math.sin(phase * 3);
    samples[i] += wave * env * amp;
  }
}

function buildPresetSamples(preset: SynthPresetKey, durationSeconds: number): Float32Array {
  const totalSamples = Math.floor(durationSeconds * SAMPLE_RATE);
  const samples = new Float32Array(totalSamples);

  if (preset === 'cililin') {
    // Rapid high-pitched crisp "creet-creet-creet" bursts with natural breathing gaps
    for (let burstStart = 0.4; burstStart < durationSeconds - 2.2; burstStart += 4.2) {
      for (let k = 0; k < 16; k++) {
        const t = burstStart + k * 0.11;
        addChirpPulse(samples, t, 0.075, 4200, 5200, 0.36, 0.2, 45, 220);
      }
    }
  } else if (preset === 'lovebird') {
    // Long rolling ngekek trill bursts
    for (let phrase = 0.5; phrase < durationSeconds - 3.0; phrase += 5.0) {
      for (let k = 0; k < 34; k++) {
        const t = phrase + k * 0.082;
        const baseF = 3400 + (k % 3) * 260;
        addChirpPulse(samples, t, 0.065, baseF, baseF + 750, 0.34, 0.28);
      }
    }
  } else if (preset === 'kenari') {
    // Melodic rolling speed warble alternating pitch tiers
    const notes = [2800, 3400, 4100, 3700, 4400, 3200, 3900];
    for (let bar = 0.3; bar < durationSeconds - 2.0; bar += 4.5) {
      for (let k = 0; k < 18; k++) {
        const f1 = notes[k % notes.length];
        const f2 = notes[(k + 1) % notes.length];
        addChirpPulse(samples, bar + k * 0.16, 0.13, f1, f2, 0.32, 0.22, 18, 160);
      }
    }
  } else if (preset === 'ciblek') {
    // Crisp crystalline ngebren machine-gun staccato
    for (let group = 0.4; group < durationSeconds - 1.8; group += 3.6) {
      for (let k = 0; k < 14; k++) {
        addChirpPulse(samples, group + k * 0.09, 0.06, 4600, 3900, 0.35, 0.15);
      }
      addChirpPulse(samples, group + 1.45, 0.24, 3800, 5100, 0.32, 0.2);
      addChirpPulse(samples, group + 1.8, 0.24, 3900, 5200, 0.32, 0.2);
    }
  } else if (preset === 'kapas_tembak') {
    // Sharp descending/rising "beset-beset" slashes
    for (let phrase = 0.5; phrase < durationSeconds - 2.0; phrase += 4.0) {
      for (let k = 0; k < 5; k++) {
        addChirpPulse(samples, phrase + k * 0.32, 0.22, 4800, 2900, 0.38, 0.3);
      }
      for (let k = 0; k < 7; k++) {
        addChirpPulse(samples, phrase + 1.8 + k * 0.12, 0.08, 3500, 4600, 0.34, 0.25);
      }
    }
  } else if (preset === 'cucak_jenggot') {
    // Tight raspy besetan + rapid double-chirps
    for (let phrase = 0.4; phrase < durationSeconds - 2.2; phrase += 3.8) {
      for (let k = 0; k < 10; k++) {
        addChirpPulse(samples, phrase + k * 0.14, 0.1, 3100, 4400, 0.34, 0.35, 65, 340);
      }
      addChirpPulse(samples, phrase + 1.65, 0.38, 4200, 2600, 0.35, 0.3, 55, 280);
    }
  } else if (preset === 'terapi_alam') {
    // Gentle filtered flowing water ambience + soft evening cricket chirps for moulting therapy
    let lpf = 0;
    let seed = 1337;
    for (let i = 0; i < totalSamples; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      lpf = lpf * 0.94 + white * 0.06;
      const swell = 0.65 + 0.35 * Math.sin((2 * Math.PI * i) / (SAMPLE_RATE * 5.5));
      samples[i] += lpf * 0.55 * swell;
    }
    for (let c = 0.8; c < durationSeconds - 1.2; c += 2.6) {
      for (let k = 0; k < 4; k++) {
        addChirpPulse(samples, c + k * 0.14, 0.07, 4100, 4250, 0.12, 0.05);
      }
    }
  } else {
    // gereja_tarung: lively duel sparrow chirps
    for (let group = 0.3; group < durationSeconds - 1.5; group += 3.2) {
      for (let k = 0; k < 12; k++) {
        const up = k % 2 === 0;
        addChirpPulse(
          samples,
          group + k * 0.11,
          0.08,
          up ? 3200 : 4100,
          up ? 4300 : 3000,
          0.35,
          0.25
        );
      }
    }
  }

  // Soft normalization so there is zero clipping
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
  }
  if (peak > 0.85) {
    const scale = 0.85 / peak;
    for (let i = 0; i < totalSamples; i++) {
      samples[i] *= scale;
    }
  }

  return samples;
}

export function getOrGenerateSynthWav(preset: SynthPresetKey, durationSeconds = 16): Buffer {
  const key = `${preset}:${durationSeconds}`;
  const cached = synthCache.get(key);
  if (cached) return cached;

  const samples = buildPresetSamples(preset, durationSeconds);
  const wav = encodeWavMono16(samples, SAMPLE_RATE);
  synthCache.set(key, wav);
  return wav;
}
