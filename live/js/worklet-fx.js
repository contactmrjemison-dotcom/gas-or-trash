class GateProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.env = 0;
    this.gain = 1;
    this.th = 0.02;
    this.hold = 0;
    this.holdSamps = Math.floor(0.08 * sampleRate);
    this.port.onmessage = (e) => {
      if (e.data && e.data.th != null) this.th = e.data.th;
    };
  }
  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0];
    const output = outputs[0] && outputs[0][0];
    if (!input || !output) return true;
    for (let i = 0; i < input.length; i++) {
      const a = Math.abs(input[i]);
      this.env = a > this.env ? a : this.env * 0.9992;
      if (this.env > this.th) {
        this.gain = 1;
        this.hold = this.holdSamps;
      } else if (this.hold > 0) {
        this.hold--;
        this.gain = 1;
      } else {
        this.gain *= 0.992;
      }
      output[i] = input[i] * this.gain;
    }
    return true;
  }
}

class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.len = 16384;
    this.buf = new Float32Array(this.len);
    this.w = 0;
    this.phase = 0;
    this.ratio = 1;
    this.win = Math.floor(0.03 * sampleRate);
    this.port.onmessage = (e) => {
      if (e.data && e.data.ratio) this.ratio = e.data.ratio;
    };
  }
  read(age) {
    let idx = this.w - age;
    const len = this.len;
    while (idx < 0) idx += len;
    const i0 = Math.floor(idx) % len;
    const i1 = (i0 + 1) % len;
    const f = idx - Math.floor(idx);
    return this.buf[i0] * (1 - f) + this.buf[i1] * f;
  }
  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0];
    const output = outputs[0] && outputs[0][0];
    if (!input || !output) return true;
    const win = this.win;
    for (let i = 0; i < input.length; i++) {
      this.buf[this.w] = input[i];
      this.phase += 1 - this.ratio;
      if (this.phase >= win) this.phase -= win;
      if (this.phase < 0) this.phase += win;
      const p2 = (this.phase + win * 0.5) % win;
      const fade = this.phase / win;
      const a = this.read(this.phase);
      const b = this.read(p2);
      output[i] = a * (1 - fade) + b * fade;
      this.w = (this.w + 1) % this.len;
    }
    return true;
  }
}

class RingProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ph = 0;
    this.freq = 90;
    this.port.onmessage = (e) => {
      if (e.data && e.data.freq) this.freq = e.data.freq;
    };
  }
  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0];
    const output = outputs[0] && outputs[0][0];
    if (!input || !output) return true;
    const step = this.freq / sampleRate;
    for (let i = 0; i < input.length; i++) {
      this.ph += step;
      if (this.ph > 1) this.ph -= 1;
      output[i] = input[i] * Math.sin(this.ph * Math.PI * 2);
    }
    return true;
  }
}

class CrushProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bits = 5;
    this.holdN = 6;
    this.hold = 0;
    this.last = 0;
    this.port.onmessage = (e) => {
      if (!e.data) return;
      if (e.data.bits) this.bits = e.data.bits;
      if (e.data.hold) this.holdN = e.data.hold;
    };
  }
  process(inputs, outputs) {
    const input = inputs[0] && inputs[0][0];
    const output = outputs[0] && outputs[0][0];
    if (!input || !output) return true;
    const step = Math.pow(2, this.bits);
    for (let i = 0; i < input.length; i++) {
      if (this.hold <= 0) {
        this.last = Math.round(input[i] * step) / step;
        this.hold = this.holdN;
      }
      output[i] = this.last;
      this.hold--;
    }
    return true;
  }
}

registerProcessor("got-gate", GateProcessor);
registerProcessor("got-pitch", PitchProcessor);
registerProcessor("got-ring", RingProcessor);
registerProcessor("got-crush", CrushProcessor);
