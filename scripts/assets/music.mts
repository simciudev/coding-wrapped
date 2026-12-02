import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const SR = 44100;
const BPM = 96;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const STEP = BEAT / 4;
const LENGTH = 100;

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

let seed = 12345;
const noise = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 31 - 1;
};

const CHORDS = [
  [45, 57, 60, 64, 67, 71],
  [41, 53, 57, 60, 64, 67],
  [48, 55, 60, 64, 67, 71],
  [43, 55, 59, 62, 64, 67],
];
const chordAt = (t: number) => CHORDS[Math.floor(t / (BAR * 2)) % CHORDS.length];

const section = (bar: number) => {
  const cycle = bar % 32;
  return {
    arp: bar < 2 ? bar / 2 : 1,
    drums: bar >= 4 && !(cycle >= 24 && cycle < 26),
    clap: bar >= 12 && !(cycle >= 24 && cycle < 28),
    bass: bar >= 4,
  };
};

const n = Math.floor(LENGTH * SR);
const L = new Float32Array(n);
const R = new Float32Array(n);

{
  let lp1 = 0;
  let lp2 = 0;
  const phases = new Float64Array(5 * 3);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const chord = chordAt(t).slice(1);
    const inChord = t % (BAR * 2);
    const env = Math.min(1, inChord / 0.8) * (1 - 0.25 * Math.min(1, Math.max(0, (inChord - BAR * 1.6) / (BAR * 0.4))));
    let s = 0;
    chord.forEach((note, k) => {
      for (let d = 0; d < 3; d += 1) {
        const idx = k * 3 + d;
        const f = midi(note) * 2 ** (((d - 1) * 7) / 1200);
        phases[idx] = (phases[idx] + f / SR) % 1;
        s += (phases[idx] * 2 - 1) * 0.5 + Math.sin(phases[idx] * Math.PI * 2) * 0.5;
      }
    });
    s /= 15;
    const cutoff = 700 + 500 * Math.sin(t * 0.21);
    const a = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
    lp1 += a * (s - lp1);
    lp2 += a * (lp1 - lp2);
    const bar = Math.floor(t / BAR);
    const sinceBeat = t % BEAT;
    const pump = section(bar).drums ? 1 - 0.3 * Math.exp(-sinceBeat * 7) : 1;
    const v = lp2 * env * pump * 0.55;
    L[i] += v * (0.9 + 0.1 * Math.sin(t * 0.5));
    R[i] += v * (0.9 + 0.1 * Math.cos(t * 0.5));
  }
}

{
  const PATTERN = [0, 2, 1, 3, 2, 4, 3, 1, 0, 2, 4, 2, 3, 1, 4, 2];
  const arp = new Float32Array(n);
  let phase = 0;
  let held = 0;
  let lp = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const stepIndex = Math.floor(t / STEP);
    const inStep = t - stepIndex * STEP;
    const chord = chordAt(t).slice(1);
    const note = chord[PATTERN[stepIndex % 16] % chord.length] + (stepIndex % 32 >= 24 ? 12 : 0);
    const f = midi(note + 12);
    phase = (phase + f / SR) % 1;
    const pulse = phase < 0.25 ? 1 : -1;
    const env = Math.min(1, inStep / 0.003) * Math.exp(-inStep / 0.09);
    if (i % 4 === 0) held = pulse * env;
    const a = 1 - Math.exp((-2 * Math.PI * 2600) / SR);
    lp += a * (held - lp);
    arp[i] = lp * 0.085 * section(Math.floor(t / BAR)).arp;
  }
  const delay = Math.floor(STEP * 3 * SR);
  const dl = new Float32Array(n);
  const dr = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const back = i - delay;
    dl[i] = arp[i] + (back >= 0 ? dr[back] * 0.42 : 0);
    dr[i] = back >= 0 ? dl[back] * 0.42 : 0;
    L[i] += arp[i] * 0.8 + dl[i] * 0.35;
    R[i] += arp[i] * 0.8 + dr[i] * 0.45;
  }
}

{
  let phase = 0;
  let lp = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    if (!section(Math.floor(t / BAR)).bass) continue;
    const eighth = BEAT / 2;
    const inNote = t % eighth;
    const f = midi(chordAt(t)[0]);
    phase = (phase + f / SR) % 1;
    const tri = 1 - 4 * Math.abs(phase - 0.5);
    const s = Math.sin(phase * Math.PI * 2) * 0.7 + tri * 0.3;
    const env = Math.min(1, inNote / 0.006) * (0.55 + 0.45 * Math.exp(-inNote / 0.12));
    const a = 1 - Math.exp((-2 * Math.PI * 500) / SR);
    lp += a * (s * env - lp);
    L[i] += lp * 0.26;
    R[i] += lp * 0.26;
  }
}

{
  const beats = Math.floor(LENGTH / BEAT);
  const add = (start: number, len: number, fn: (t: number) => number, panL = 1, panR = 1) => {
    const s0 = Math.floor(start * SR);
    for (let j = 0; j < len * SR && s0 + j < n; j += 1) {
      const v = fn(j / SR);
      L[s0 + j] += v * panL;
      R[s0 + j] += v * panR;
    }
  };
  for (let b = 0; b < beats; b += 1) {
    const t0 = b * BEAT;
    const sec = section(Math.floor(t0 / BAR));
    if (!sec.drums) continue;
    if (b % 2 === 0) {
      let ph = 0;
      add(t0, 0.35, (t) => {
        const f = 45 + 70 * Math.exp(-t / 0.035);
        ph += f / SR;
        return Math.sin(ph * Math.PI * 2) * Math.exp(-t / 0.16) * 0.42;
      });
    }
    let hp = 0;
    add(t0 + BEAT / 2, 0.05, (t) => {
      const x = noise();
      hp += 0.6 * (x - hp);
      return (x - hp) * Math.exp(-t / 0.018) * 0.07;
    }, b % 2 ? 0.7 : 1, b % 2 ? 1 : 0.7);
    if (sec.clap && b % 2 === 1) {
      let lp = 0;
      add(t0, 0.18, (t) => {
        lp += 0.35 * (noise() - lp);
        return lp * Math.exp(-t / 0.07) * 0.16;
      });
    }
  }
}

const fadeIn = 2.5;
let sumSq = 0;
for (let i = 0; i < n; i += 1) {
  const t = i / SR;
  const g = Math.min(1, t / fadeIn);
  L[i] = Math.tanh(L[i] * 1.1 * g);
  R[i] = Math.tanh(R[i] * 1.1 * g);
  sumSq += L[i] * L[i] + R[i] * R[i];
}
const rms = Math.sqrt(sumSq / (2 * n));
const gain = 10 ** (-18 / 20) / rms;

const WHOOSH = 1.0;
const wn = Math.floor(WHOOSH * SR);
const WL = new Float32Array(wn);
const WR = new Float32Array(wn);
{
  let held = 0;
  let counter = 0;
  let lp = 0;
  let ph = 0;
  for (let i = 0; i < wn; i += 1) {
    const t = i / SR;
    const p = t / WHOOSH;
    const rate = 300 + 7000 * Math.sin(Math.PI * Math.min(1, p * 1.2));
    counter += rate / SR;
    if (counter >= 1) {
      counter -= 1;
      held = noise();
    }
    const cutoff = 400 + 5000 * Math.sin(Math.PI * Math.min(1, p * 1.1));
    lp += (1 - Math.exp((-2 * Math.PI * cutoff) / SR)) * (held - lp);
    const env = Math.min(1, t / 0.3) ** 2 * Math.exp(-Math.max(0, t - 0.3) / 0.2);
    let v = lp * env * 0.5;
    if (t > 0.42) {
      ph += midi(88) / SR;
      v += Math.sin(ph * Math.PI * 2) * Math.exp(-(t - 0.42) / 0.06) * 0.12;
    }
    const pan = p;
    WL[i] = v * (1 - pan * 0.6);
    WR[i] = v * (0.4 + pan * 0.6);
  }
}

const wav = (left: Float32Array, right: Float32Array, scale: number) => {
  const len = left.length;
  const buf = Buffer.alloc(44 + len * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + len * 4, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(len * 4, 40);
  for (let i = 0; i < len; i += 1) {
    const l = Math.max(-1, Math.min(1, left[i] * scale));
    const r = Math.max(-1, Math.min(1, right[i] * scale));
    buf.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  return buf;
};

const ffmpeg = (() => {
  const base = path.resolve("node_modules/@remotion");
  const dir = readdirSync(base).find((d) => d.startsWith("compositor-"));
  if (!dir) throw new Error("Remotion's compositor (with ffmpeg) isn't installed");
  return path.join(base, dir, process.platform === "win32" ? "ffmpeg.exe" : "ffmpeg");
})();

const encode = (name: string, data: Buffer, bitrate: string) => {
  const tmp = path.join(os.tmpdir(), `coding-wrapped-${name}.wav`);
  writeFileSync(tmp, data);
  const out = path.resolve("public", `${name}.opus`);
  mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(ffmpeg, ["-y", "-v", "error", "-i", tmp, "-c:a", "libopus", "-b:a", bitrate, out]);
  rmSync(tmp);
  console.log(out);
};

encode("music", wav(L, R, gain), "56k");
encode("whoosh", wav(WL, WR, 1), "48k");
console.log(`music: ${LENGTH}s, gain ${gain.toFixed(2)}`);
