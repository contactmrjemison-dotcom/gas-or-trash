import { idbGet, idbSet, idbDel } from "./idb.js";

export const PAD_DEFS = [
  { id: "airhorn", label: "AIR HORN", color: "#ff1a00", key: "q", url: "audio/sfx/airhorn.mp3" },
  { id: "bass", label: "BASS DROP", color: "#ff4d00", key: "w", url: "audio/sfx/bass.mp3" },
  { id: "cheer", label: "CHEER", color: "#f5c525", key: "e", url: "audio/sfx/cheer.mp3" },
  { id: "boo", label: "BOO", color: "#8d939c", key: "r", url: "audio/sfx/boo.mp3" },
  { id: "gun", label: "GUN", color: "#c41600", key: "a", url: "audio/sfx/gun.mp3" },
  { id: "reload", label: "RELOAD", color: "#d5d8de", key: "s", url: "audio/sfx/reload.mp3" },
  { id: "scratch", label: "SCRATCH", color: "#f6e8c3", key: "d", url: "audio/sfx/scratch.mp3" },
  { id: "siren", label: "SIREN", color: "#3aa0ff", key: "f", url: "audio/sfx/siren.mp3" },
  { id: "applause", label: "APPLAUSE", color: "#ffb000", key: "z", url: "audio/sfx/applause.mp3" },
  { id: "laugh", label: "LAUGH", color: "#ff7a18", key: "x", url: "audio/sfx/laugh.mp3" },
  { id: "crickets", label: "CRICKETS", color: "#7dce6a", key: "c", url: "audio/sfx/crickets.mp3" },
  { id: "blast", label: "BLAST", color: "#ff2a00", key: "v", url: "audio/sfx/blast.mp3" },
  { id: "bruh", label: "BRUH", color: "#c9a227", key: "b", url: "audio/sfx/bruh.mp3" },
  { id: "wow", label: "WOW", color: "#fff1c4", key: "y", url: "audio/sfx/wow.mp3" },
  { id: "roll", label: "DRUM ROLL", color: "#e8d7a2", key: "u", url: "audio/sfx/roll.mp3" },
  { id: "rim", label: "RIMSHOT", color: "#f3e2b8", key: "i", url: "audio/sfx/rim.mp3" },
  { id: "whoosh", label: "WHOOSH", color: "#ff6a2a", key: "h", url: "audio/sfx/whoosh.mp3" },
  { id: "buzzer", label: "BUZZER", color: "#b9bdc6", key: "j", url: "audio/sfx/buzzer.mp3" },
  { id: "flush", label: "FLUSH", color: "#6ec8ff", key: "k", url: "audio/sfx/flush.mp3" },
  { id: "can", label: "TRASH CAN", color: "#9aa0a8", key: "l", url: "audio/sfx/can.mp3" },
];

const STINGERS = {
  gas: ["audio/stingers/gas-1.mp3", "audio/stingers/gas-2.mp3", "audio/stingers/gas-3.mp3"],
  trash: ["audio/stingers/trash-1.mp3", "audio/stingers/trash-2.mp3", "audio/stingers/trash-3.mp3"],
};

function curve(amount) {
  const n = 2048;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * amount);
  }
  return c;
}

function makeMeter(ctx) {
  const node = ctx.createAnalyser();
  node.fftSize = 512;
  node.smoothingTimeConstant = 0.7;
  return node;
}

function peakOf(node, bins) {
  let buf = bins.get(node);
  if (!buf) {
    buf = new Uint8Array(node.fftSize);
    bins.set(node, buf);
  }
  node.getByteTimeDomainData(buf);
  let peak = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = Math.abs(buf[i] - 128) / 128;
    if (v > peak) peak = v;
  }
  return peak;
}

export async function createAudio() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 8;
  comp.ratio.value = 3;
  comp.attack.value = 0.008;
  comp.release.value = 0.18;
  const limiter = ctx.createGain();
  limiter.gain.value = 0.9;
  master.connect(comp);
  comp.connect(limiter);

  const dest = ctx.createMediaStreamDestination();
  limiter.connect(dest);

  // Room speakers hear songs and sound effects only. The mic bus never joins this path.
  const room = ctx.createGain();
  room.gain.value = 1;
  const speaker = ctx.createGain();
  room.connect(speaker);
  speaker.connect(ctx.destination);

  const micMonitor = ctx.createGain();
  micMonitor.gain.value = 0;
  micMonitor.connect(speaker);

  const musicGain = ctx.createGain();
  musicGain.gain.value = 0.75;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.85;
  const stingGain = ctx.createGain();
  stingGain.gain.value = 1;
  const sfxBus = ctx.createGain();
  const micBus = ctx.createGain();
  micBus.gain.value = 0.9;

  musicGain.connect(master);
  musicGain.connect(room);
  padGain.connect(sfxBus);
  stingGain.connect(sfxBus);
  sfxBus.connect(master);
  sfxBus.connect(room);
  micBus.connect(master);

  // Shared-screen audio stays in the program mix. It does not feed the room speakers.
  const screenGain = ctx.createGain();
  screenGain.gain.value = 0.85;
  screenGain.connect(master);
  const screenMonitor = ctx.createGain();
  screenMonitor.gain.value = 0;
  screenGain.connect(screenMonitor);
  screenMonitor.connect(speaker);

  const micStem = ctx.createMediaStreamDestination();
  const musicStem = ctx.createMediaStreamDestination();
  const sfxStem = ctx.createMediaStreamDestination();
  micBus.connect(micStem);
  musicGain.connect(musicStem);
  sfxBus.connect(sfxStem);

  const meters = {
    mic: makeMeter(ctx),
    music: makeMeter(ctx),
    sfx: makeMeter(ctx),
    program: makeMeter(ctx),
    room: makeMeter(ctx),
    monitor: makeMeter(ctx),
  };
  micBus.connect(meters.mic);
  musicGain.connect(meters.music);
  sfxBus.connect(meters.sfx);
  limiter.connect(meters.program);
  room.connect(meters.room);
  micMonitor.connect(meters.monitor);
  const meterBins = new Map();

  const songEl = new Audio();
  songEl.preload = "auto";
  const songSrc = ctx.createMediaElementSource(songEl);
  songSrc.connect(musicGain);

  const buffers = new Map();
  const pads = PAD_DEFS.map((p) => ({ ...p, vol: 0.9 }));
  const rot = { gas: 0, trash: 0 };
  let songUrl = "";

  async function decodeUrl(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(url);
    return ctx.decodeAudioData(await res.arrayBuffer());
  }

  async function loadDefaults() {
    const saved = (await idbGet("kv", "pads").catch(() => null)) || {};
    await Promise.all(pads.map(async (pad) => {
      const over = saved[pad.id];
      if (over) {
        if (over.label) pad.label = over.label;
        if (over.color) pad.color = over.color;
        if (over.key) pad.key = over.key;
        if (over.vol != null) pad.vol = over.vol;
      }
      try {
        const blob = await idbGet("blobs", `pad:${pad.id}`);
        if (blob) {
          buffers.set(pad.id, await ctx.decodeAudioData(await blob.arrayBuffer()));
          pad.custom = true;
          return;
        }
      } catch { /* default file */ }
      try {
        buffers.set(pad.id, await decodeUrl(pad.url));
      } catch (err) {
        console.warn("pad", pad.id, err);
      }
    }));
    await Promise.all(["gas", "trash"].flatMap((side) =>
      STINGERS[side].map(async (url, i) => {
        try {
          buffers.set(`${side}-${i}`, await decodeUrl(url));
        } catch (err) {
          console.warn("stinger", url, err);
        }
      })
    ));
  }

  function playBuffer(buffer, { gain = 1, bus = padGain, when = 0 } = {}) {
    if (!buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(bus);
    src.start(ctx.currentTime + when);
    return src;
  }

  function duck() {
    const now = ctx.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setTargetAtTime(0.22, now, 0.03);
    musicGain.gain.setTargetAtTime(1, now + 1.6, 0.18);
  }

  async function persistPads() {
    const saved = {};
    pads.forEach((p) => {
      saved[p.id] = { label: p.label, color: p.color, key: p.key, vol: p.vol };
    });
    await idbSet("kv", "pads", saved);
  }

  const api = {
    ctx,
    master,
    local: room,
    micBus,
    micMonitor,
    screenGain,
    musicGain,
    pads,
    songEl,
    async resume() {
      if (ctx.state !== "running") await ctx.resume();
    },
    async load() {
      await loadDefaults();
    },
    programTrack() {
      return dest.stream.getAudioTracks()[0] || null;
    },
    stemTracks() {
      return {
        mic: micStem.stream.getAudioTracks()[0] || null,
        music: musicStem.stream.getAudioTracks()[0] || null,
        sfx: sfxStem.stream.getAudioTracks()[0] || null,
      };
    },
    setMaster(v) { master.gain.value = v; },
    setMusic(v) { musicGain.gain.value = v; },
    setPads(v) { padGain.gain.value = v; },
    setSting(v) { stingGain.gain.value = v; },
    setMic(v) { micBus.gain.value = v; },
    setMonitor(on) { room.gain.value = on ? 1 : 0; },
    setMicMonitor(on) { micMonitor.gain.value = on ? 0.85 : 0; },
    setScreenMonitor(on) { screenMonitor.gain.value = on ? 0.8 : 0; },
    sinkSupported: typeof ctx.setSinkId === "function",
    async setOutputDevice(deviceId) {
      if (typeof ctx.setSinkId !== "function") {
        throw new Error("This browser cannot pick a speaker device.");
      }
      await ctx.setSinkId(deviceId || "");
    },
    levels() {
      return {
        mic: peakOf(meters.mic, meterBins),
        music: peakOf(meters.music, meterBins),
        sfx: peakOf(meters.sfx, meterBins),
        program: peakOf(meters.program, meterBins),
        room: peakOf(meters.room, meterBins),
        micMonitor: peakOf(meters.monitor, meterBins),
      };
    },
    playPad(id) {
      const pad = pads.find((p) => p.id === id);
      if (!pad) return;
      playBuffer(buffers.get(id), { gain: pad.vol, bus: padGain });
    },
    async playFile(file, gain = 1) {
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      playBuffer(buf, { gain, bus: padGain });
    },
    playStinger(side) {
      const i = rot[side] % 3;
      rot[side] += 1;
      playBuffer(buffers.get(`${side}-${i}`), { gain: 1, bus: stingGain });
      duck();
      return i;
    },
    async setSongFile(file) {
      if (songUrl) URL.revokeObjectURL(songUrl);
      songUrl = URL.createObjectURL(file);
      songEl.src = songUrl;
      await songEl.play();
    },
    toggleSong() {
      if (!songEl.src) return;
      if (songEl.paused) songEl.play();
      else songEl.pause();
    },
    async assignPad(id, file) {
      const pad = pads.find((p) => p.id === id);
      if (!pad || !file) return;
      await idbSet("blobs", `pad:${id}`, file);
      buffers.set(id, await ctx.decodeAudioData(await file.arrayBuffer()));
      pad.custom = true;
      if (!pad.label || PAD_DEFS.find((d) => d.id === id && d.label === pad.label)) {
        pad.label = file.name.replace(/\.[^.]+$/, "").slice(0, 18).toUpperCase();
      }
      await persistPads();
    },
    async updatePad(id, patch) {
      const pad = pads.find((p) => p.id === id);
      if (!pad) return;
      Object.assign(pad, patch);
      await persistPads();
    },
    async resetPad(id) {
      const def = PAD_DEFS.find((p) => p.id === id);
      const pad = pads.find((p) => p.id === id);
      if (!def || !pad) return;
      await idbDel("blobs", `pad:${id}`).catch(() => {});
      Object.assign(pad, { label: def.label, color: def.color, key: def.key, vol: 0.9, custom: false });
      try { buffers.set(id, await decodeUrl(def.url)); } catch { /* keep */ }
      await persistPads();
    },
    makeShaper(amount) {
      const sh = ctx.createWaveShaper();
      sh.curve = curve(amount);
      sh.oversample = "2x";
      return sh;
    },
    makeHall() {
      const seconds = 2.2;
      const n = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = buf.getChannelData(c);
        for (let i = 0; i < n; i++) {
          const t = i / n;
          d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3.2) * (c === 0 ? 1 : 0.85);
        }
        [0.012, 0.023, 0.037, 0.061].forEach((tap, k) => {
          const i = Math.floor(tap * ctx.sampleRate);
          if (i < n) d[i] += 0.4 / (k + 1);
        });
      }
      const conv = ctx.createConvolver();
      conv.buffer = buf;
      return conv;
    },
  };

  return api;
}
