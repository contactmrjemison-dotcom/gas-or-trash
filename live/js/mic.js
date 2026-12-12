export async function createMic(audio) {
  const { ctx, micBus } = audio;
  await ctx.audioWorklet.addModule("js/worklet-fx.js");

  const gate = new AudioWorkletNode(ctx, "got-gate");
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 8;
  comp.ratio.value = 4;
  comp.attack.value = 0.008;
  comp.release.value = 0.18;

  const dry = ctx.createGain();
  const wetIn = ctx.createGain();
  const wetOut = ctx.createGain();
  const makeup = ctx.createGain();
  makeup.gain.value = 1.1;

  gate.connect(comp);
  comp.connect(dry);
  comp.connect(wetIn);
  dry.connect(makeup);
  wetOut.connect(makeup);
  makeup.connect(micBus);

  const localMic = ctx.createGain();
  localMic.gain.value = 0;
  makeup.connect(localMic);
  localMic.connect(ctx.destination);

  const nodes = [];
  let stream = null;
  let source = null;

  function clearFx() {
    nodes.forEach((n) => { try { n.disconnect(); } catch { /* */ } });
    nodes.length = 0;
    try { wetIn.disconnect(); } catch { /* */ }
    try { wetOut.disconnect(); } catch { /* */ }
    wetOut.connect(makeup);
  }

  function chain(list) {
    clearFx();
    let prev = wetIn;
    list.forEach((n) => {
      prev.connect(n);
      nodes.push(n);
      prev = n;
    });
    prev.connect(wetOut);
  }

  const pitch = new AudioWorkletNode(ctx, "got-pitch");
  const pitch2 = new AudioWorkletNode(ctx, "got-pitch");
  const ring = new AudioWorkletNode(ctx, "got-ring");
  const crush = new AudioWorkletNode(ctx, "got-crush");

  function setPitch(node, ratio) {
    node.port.postMessage({ ratio });
  }

  const presets = {
    clean() {
      clearFx();
      wetIn.connect(wetOut);
      dry.gain.value = 1;
      wetOut.gain.value = 0;
    },
    demon() {
      setPitch(pitch, 0.62);
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 2800;
      chain([pitch, low]);
      dry.gain.value = 0;
      wetOut.gain.value = 1;
    },
    chipmunk() {
      setPitch(pitch, 1.7);
      chain([pitch]);
      dry.gain.value = 0;
      wetOut.gain.value = 1;
    },
    robot() {
      ring.port.postMessage({ freq: 85 });
      chain([ring]);
      dry.gain.value = 0.15;
      wetOut.gain.value = 0.9;
    },
    radio() {
      crush.port.postMessage({ bits: 6, hold: 4 });
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1400;
      bp.Q.value = 0.7;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 300;
      const sh = audio.makeShaper(6);
      chain([hp, crush, bp, sh]);
      dry.gain.value = 0;
      wetOut.gain.value = 1;
    },
    echo() {
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = 0.28;
      const fb = ctx.createGain();
      fb.gain.value = 0.42;
      delay.connect(fb);
      fb.connect(delay);
      chain([delay]);
      dry.gain.value = 0.75;
      wetOut.gain.value = 0.7;
    },
    stadium() {
      const hall = audio.makeHall();
      const wet = ctx.createGain();
      wet.gain.value = 0.85;
      hall.connect(wet);
      chain([hall]);
      dry.gain.value = 0.7;
      wetOut.gain.value = 1;
    },
    tune() {
      setPitch(pitch, 1.25);
      setPitch(pitch2, 0.75);
      const mix = ctx.createGain();
      mix.gain.value = 0.45;
      clearFx();
      wetIn.connect(pitch);
      wetIn.connect(pitch2);
      pitch.connect(mix);
      pitch2.connect(mix);
      mix.connect(wetOut);
      nodes.push(pitch, pitch2, mix);
      dry.gain.value = 0.8;
      wetOut.gain.value = 0.7;
    },
    distort() {
      const sh = audio.makeShaper(14);
      const low = ctx.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 4500;
      chain([sh, low]);
      dry.gain.value = 0.1;
      wetOut.gain.value = 0.8;
    },
  };

  return {
    async setStream(mediaStream) {
      if (source) source.disconnect();
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = mediaStream;
      if (!mediaStream) return;
      source = ctx.createMediaStreamSource(mediaStream);
      source.connect(gate);
    },
    setPreset(name) {
      (presets[name] || presets.clean)();
    },
    setGate(th) {
      gate.port.postMessage({ th });
    },
    setMonitor(on) {
      localMic.gain.value = on ? 0.9 : 0;
    },
    setOutputGain(v) {
      makeup.gain.value = v;
    },
    stop() {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    },
  };
}
