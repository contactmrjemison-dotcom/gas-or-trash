export const SCENES = [
  { id: "full", name: "Full Cam", key: "1" },
  { id: "card", name: "Song Card", key: "2" },
  { id: "split", name: "Split", key: "3" },
  { id: "pip", name: "PiP", key: "4" },
  { id: "verdict", name: "Verdict", key: "5" },
  { id: "intro", name: "Countdown", key: "6" },
  { id: "brb", name: "Be Right Back", key: "7" },
  { id: "end", name: "Ending", key: "8" },
  { id: "spot", name: "Spotlight", key: "9" },
  { id: "meter", name: "Gas Meter", key: "0" },
  { id: "lower", name: "Lower Third", key: "-" },
  { id: "trunk", name: "Trunk", key: "=" },
  { id: "duo", name: "Duo", key: "" },
];

const BG = ["inferno", "embers", "gold", "smoke", "trash", "night", "versus", "trunk", "vinyl"];
export const BACKGROUNDS = BG;

const VERT = `#version 300 es
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uCam;
uniform sampler2D uMask;
uniform vec3 uKey;
uniform float uSim;
uniform float uSmooth;
uniform float uSpill;
uniform float uChroma;
uniform float uAi;
uniform float uHasMask;
uniform float uTime;
uniform float uGlitch;
uniform float uVhs;
uniform float uMirror;
uniform float uPixel;
uniform float uGrain;
uniform float uGrade;
uniform float uFlip;
uniform vec2 uRes;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

vec3 grade(vec3 c, float g) {
  if (g < 0.5) return c;
  if (g < 1.5) return c * vec3(1.18, 0.96, 0.72);
  if (g < 2.5) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    return mix(vec3(l), c, 0.32) * vec3(1.05, 1.0, 0.88);
  }
  if (g < 3.5) {
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    return vec3(l * 1.05, l, l * 0.9);
  }
  if (g < 4.5) {
    c = pow(max(c, 0.0), vec3(0.85));
    c.r = pow(c.r, 0.75);
    c.b *= 1.25;
    return c;
  }
  return c * vec3(0.72, 0.95, 1.22);
}

void main() {
  vec2 uv = vUv;
  if (uFlip > 0.5) uv.x = 1.0 - uv.x;
  if (uMirror > 0.5) uv.x = uv.x < 0.5 ? uv.x * 2.0 : (1.0 - uv.x) * 2.0;
  if (uPixel > 0.01) {
    float p = mix(280.0, 42.0, clamp(uPixel, 0.0, 1.0));
    uv = (floor(uv * p) + 0.5) / p;
  }
  float shift = 0.0;
  if (uGlitch > 0.5) {
    float band = step(0.84, hash(vec2(floor(uv.y * 30.0), floor(uTime * 14.0))));
    shift = band * 0.03;
    uv.x += (hash(vec2(floor(uTime * 8.0), 3.0)) - 0.5) * 0.01 * band;
  }
  vec3 c;
  c.r = texture(uCam, clamp(uv + vec2(shift, 0.0), 0.0, 1.0)).r;
  c.g = texture(uCam, clamp(uv, 0.0, 1.0)).g;
  c.b = texture(uCam, clamp(uv - vec2(shift, 0.0), 0.0, 1.0)).b;
  if (uVhs > 0.5) {
    float scan = 0.82 + 0.18 * sin(uv.y * uRes.y * 1.5 + uTime * 10.0);
    vec2 tuv = uv + vec2(sin(uTime * 2.2) * 0.004, 0.0);
    c = mix(c, texture(uCam, clamp(tuv, 0.0, 1.0)).rgb, 0.7) * scan;
    c += (hash(uv * uRes.xy + uTime) - 0.5) * 0.08;
    float bar = smoothstep(0.0, 0.03, abs(fract(uv.y * 0.5 + uTime * 0.12) - 0.08));
    c *= 0.7 + 0.3 * bar;
  }
  float person = 1.0;
  if (uAi > 0.5 && uHasMask > 0.5) {
    vec4 m = texture(uMask, clamp(uv, 0.0, 1.0));
    person = max(m.r, m.a);
  }
  float cut = 1.0;
  if (uChroma > 0.5) {
    vec3 k = uKey;
    float cb = -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b;
    float cr = 0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b;
    float kb = -0.168736 * k.r - 0.331264 * k.g + 0.5 * k.b;
    float kr = 0.5 * k.r - 0.418688 * k.g - 0.081312 * k.b;
    float dist = distance(vec2(cb, cr), vec2(kb, kr));
    float edge = max(uSim, 0.001);
    float feather = max(uSmooth, 0.001);
    cut = smoothstep(edge, edge + feather, dist);
    float spill = clamp(uSpill, 0.0, 1.0) * (1.0 - cut);
    float avg = (c.r + c.b) * 0.5;
    c.g = mix(c.g, min(c.g, avg), spill);
  }
  float alpha = cut * person;
  c = grade(c, uGrade);
  if (uGrain > 0.5) c += (hash(uv * uRes + fract(uTime)) - 0.5) * 0.07;
  o = vec4(c * alpha, alpha);
}`;

function layoutOf(scene, pip) {
  const corners = [
    { x: 0.70, y: 0.58, w: 0.26, h: 0.34 },
    { x: 0.04, y: 0.58, w: 0.26, h: 0.34 },
    { x: 0.70, y: 0.08, w: 0.26, h: 0.34 },
    { x: 0.04, y: 0.08, w: 0.26, h: 0.34 },
  ];
  switch (scene) {
    case "card":
      return { cam: { x: 0.035, y: 0.1, w: 0.54, h: 0.76 }, media: null, kind: "card" };
    case "split":
      return { cam: { x: 0.028, y: 0.12, w: 0.46, h: 0.72 }, media: { x: 0.512, y: 0.12, w: 0.46, h: 0.72 }, kind: "split" };
    case "pip":
      return { cam: corners[pip % 4], media: { x: 0.03, y: 0.08, w: 0.94, h: 0.84 }, kind: "pip" };
    case "verdict":
      return { cam: { x: 0.66, y: 0.18, w: 0.28, h: 0.42 }, media: null, kind: "verdict", circle: true };
    case "intro":
      return { cam: { x: 0.36, y: 0.62, w: 0.28, h: 0.3 }, media: null, kind: "intro" };
    case "brb":
      return { cam: { x: 0.06, y: 0.28, w: 0.28, h: 0.42 }, media: null, kind: "brb" };
    case "end":
      return { cam: { x: 0.34, y: 0.16, w: 0.32, h: 0.4 }, media: null, kind: "end", circle: true };
    case "spot":
      return { cam: { x: 0.33, y: 0.14, w: 0.34, h: 0.52 }, media: null, kind: "spot", circle: true };
    case "meter":
      return { cam: { x: 0.04, y: 0.12, w: 0.42, h: 0.62 }, media: null, kind: "meter" };
    case "lower":
      return { cam: { x: 0, y: 0, w: 1, h: 1 }, media: null, kind: "lower" };
    case "trunk":
      return { cam: { x: 0.16, y: 0.18, w: 0.68, h: 0.58 }, media: null, kind: "trunk" };
    case "duo":
      return {
        cam: { x: 0.02, y: 0.12, w: 0.47, h: 0.72 },
        phone: { x: 0.51, y: 0.12, w: 0.47, h: 0.72 },
        media: null,
        kind: "duo",
      };
    default:
      return { cam: { x: 0, y: 0, w: 1, h: 1 }, media: null, kind: "full" };
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text || "").split(/\s+/);
  let line = "";
  let row = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + row * lineH);
      line = word;
      row += 1;
      if (row >= maxLines - 1) break;
    } else line = test;
  }
  if (row < maxLines) ctx.fillText(line, x, y + row * lineH);
}

export function createStage(canvas, hooks = {}) {
  const small = matchMedia("(max-width: 800px)").matches;
  const W = small ? 1280 : 1920;
  const H = small ? 720 : 1080;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false });

  const glCanvas = document.createElement("canvas");
  glCanvas.width = small ? 960 : 1280;
  glCanvas.height = small ? 540 : 720;
  const gl = glCanvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  let prog = null;
  let locs = null;
  const demo = document.createElement("canvas");
  demo.width = 640;
  demo.height = 360;
  const dctx = demo.getContext("2d");
  const sample = document.createElement("canvas");
  sample.width = 1;
  sample.height = 1;
  const sctx = sample.getContext("2d", { willReadFrequently: true });

  const logo = new Image();
  logo.src = new URL("brand/trunkbang-llc-logo.png", new URL("./", location.href)).href;

  const state = {
    scene: "full",
    pip: 0,
    effects: { glitch: false, vhs: false, fire: false, smoke: false, sparks: false, grain: false, mirror: false, pixel: 0, grade: 0, flip: false, strobe: false },
    chroma: { on: false, color: "#00ff00", sim: 0.28, smooth: 0.08, spill: 0.5 },
    ai: { on: false, blur: false, blurPx: 16 },
    bg: "inferno",
    song: { artist: "", title: "", playing: false, progress: 0 },
    songCard: true,
    songCardSec: 0,
    songShownAt: 0,
    cover: null,
    lower: { title: "JOVAUN JEMISON", sub: "GAS OR TRASH" },
    ticker: "TRUNK BANG SESSIONS   •   GAS OR TRASH   •   NEW MUSIC LIVE   •   JOVAUN JEMISON   •   ",
    meter: { gas: 0, trash: 0 },
    verdict: null,
    userBg: null,
    crop: { x: 0, y: 0, w: 1, h: 1 },
    frame: "gold",
    beat: 0,
    beatOn: true,
    transition: "flash",
  };

  const sparks = Array.from({ length: 70 }, () => spawnSpark());
  const smokes = Array.from({ length: 36 }, () => spawnSmoke());
  let mask = null;
  let cam = null;
  let phone = null;
  let media = null;
  const snap = document.createElement("canvas");
  snap.width = W;
  snap.height = H;
  let trans = null;
  let raf = 0;
  let last = performance.now();
  let flash = 0;
  let shake = 0;
  let punch = 0;
  let count = 3;
  let countT = 0;
  let introOn = false;
  let frames = 0;
  let fpsT = performance.now();
  const mediaRect = { x: 0, y: 0, w: 0, h: 0, active: false };
  let texCam = null;
  let texMask = null;

  function spawnSpark() {
    return { x: Math.random(), y: Math.random(), v: 0.15 + Math.random() * 0.45, s: 1 + Math.random() * 3, life: Math.random() };
  }
  function spawnSmoke() {
    return { x: Math.random(), y: 0.6 + Math.random() * 0.5, r: 30 + Math.random() * 80, v: 0.02 + Math.random() * 0.05, a: 0.05 + Math.random() * 0.12 };
  }

  function hexToRgb(hex) {
    const n = parseInt(String(hex).replace("#", ""), 16);
    if (Number.isNaN(n)) return [0, 1, 0];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function initGl() {
    if (!gl) return;
    function sh(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    }
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(prog));
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 0, 0,
      1, -1, 1, 0,
      -1, 1, 0, 1,
      1, 1, 1, 1,
    ]), gl.STATIC_DRAW);
    gl.useProgram(prog);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    texCam = gl.createTexture();
    texMask = gl.createTexture();
    for (const tex of [texCam, texMask]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    locs = {};
    ["uCam", "uMask", "uKey", "uSim", "uSmooth", "uSpill", "uChroma", "uAi", "uHasMask", "uTime", "uGlitch", "uVhs", "uMirror", "uPixel", "uGrain", "uGrade", "uFlip", "uRes"].forEach((name) => {
      locs[name] = gl.getUniformLocation(prog, name);
    });
    gl.uniform1i(locs.uCam, 0);
    gl.uniform1i(locs.uMask, 1);
  }

  function upload(tex, source) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  function drawDemo(t) {
    const w = demo.width;
    const h = demo.height;
    const g = dctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#1a0608");
    g.addColorStop(1, "#070406");
    dctx.fillStyle = g;
    dctx.fillRect(0, 0, w, h);
    dctx.fillStyle = "rgba(255,77,0,.35)";
    dctx.beginPath();
    dctx.ellipse(w * 0.5, h * 0.95, w * 0.45, 40, 0, 0, Math.PI * 2);
    dctx.fill();
    const bob = Math.sin(t * 2) * 4;
    dctx.fillStyle = "#2a140c";
    dctx.fillRect(w * 0.32, h * 0.48 + bob, w * 0.36, h * 0.55);
    dctx.fillStyle = "#f6e8c3";
    dctx.beginPath();
    dctx.ellipse(w * 0.5, h * 0.34 + bob, 58, 70, 0, 0, Math.PI * 2);
    dctx.fill();
    dctx.fillStyle = "#1a0a08";
    dctx.fillRect(w * 0.42, h * 0.3 + bob, 46, 8);
  }

  function sourceReady(source) {
    if (!source) return false;
    if (source instanceof HTMLVideoElement) return source.readyState >= 2;
    return source.width > 0;
  }

  function renderGl(t) {
    if (!gl || !prog) return;
    const fx = state.effects;
    const src = sourceReady(cam) ? cam : demo;
    gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    gl.useProgram(prog);
    try { upload(texCam, src); } catch { /* not ready */ }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCam);
    if (mask && state.ai.on) {
      try { upload(texMask, mask); } catch { /* */ }
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texMask);
    const key = hexToRgb(state.chroma.color);
    gl.uniform3f(locs.uKey, key[0], key[1], key[2]);
    gl.uniform1f(locs.uSim, state.chroma.sim);
    gl.uniform1f(locs.uSmooth, state.chroma.smooth);
    gl.uniform1f(locs.uSpill, state.chroma.spill);
    gl.uniform1f(locs.uChroma, state.chroma.on ? 1 : 0);
    gl.uniform1f(locs.uAi, state.ai.on ? 1 : 0);
    gl.uniform1f(locs.uHasMask, mask ? 1 : 0);
    gl.uniform1f(locs.uTime, t);
    gl.uniform1f(locs.uGlitch, fx.glitch ? 1 : 0);
    gl.uniform1f(locs.uVhs, fx.vhs ? 1 : 0);
    gl.uniform1f(locs.uMirror, fx.mirror ? 1 : 0);
    gl.uniform1f(locs.uPixel, fx.pixel || 0);
    gl.uniform1f(locs.uGrain, fx.grain ? 1 : 0);
    gl.uniform1f(locs.uGrade, fx.grade || 0);
    gl.uniform1f(locs.uFlip, fx.flip ? 1 : 0);
    gl.uniform2f(locs.uRes, glCanvas.width, glCanvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function paintBg(x, y, w, h, t) {
    const id = state.bg;
    const pulse = state.beatOn ? Math.max(0, Math.min(1, state.beat || 0)) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(1 + pulse * 0.04, 1 + pulse * 0.04);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    if (pulse > 0.15) ctx.filter = `brightness(${1 + pulse * 0.35})`;
    if (state.userBg && (state.bg === "custom" || state.userBg)) {
      try {
        if (state.bg === "custom") ctx.drawImage(state.userBg, x, y, w, h);
      } catch { /* */ }
    }
    if (state.bg !== "custom") {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      if (id === "trash") {
        g.addColorStop(0, "#2a2e34");
        g.addColorStop(1, "#0c0d10");
      } else if (id === "night") {
        g.addColorStop(0, "#14061f");
        g.addColorStop(1, "#050308");
      } else if (id === "gold") {
        g.addColorStop(0, "#3a2a08");
        g.addColorStop(1, "#120c04");
      } else if (id === "versus") {
        g.addColorStop(0, "#3a0a04");
        g.addColorStop(0.5, "#070406");
        g.addColorStop(1, "#1c1e22");
      } else {
        g.addColorStop(0, "#2a0a06");
        g.addColorStop(0.55, "#120406");
        g.addColorStop(1, "#070406");
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      if (id === "vinyl") {
        ctx.strokeStyle = "rgba(245,197,37,.25)";
        ctx.lineWidth = 2;
        for (let i = 1; i < 8; i++) {
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, (w * 0.08) * i, (h * 0.08) * i, t * 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (id === "night") {
        ctx.fillStyle = "rgba(255,255,255,.8)";
        for (let i = 0; i < 40; i++) {
          const px = x + ((i * 97) % w);
          const py = y + ((i * 53) % h);
          ctx.fillRect(px, py, 2, 2);
        }
      }
      const emberN = id === "smoke" || id === "trash" ? 18 : 48;
      for (let i = 0; i < emberN; i++) {
        const p = sparks[i];
        const px = x + p.x * w;
        const py = y + ((p.y - t * p.v) % 1) * h;
        ctx.fillStyle = id === "trash" ? `rgba(180,186,194,${0.25 + p.life * 0.4})` : `rgba(255,${80 + p.life * 140},20,${0.35 + p.life * 0.5})`;
        ctx.beginPath();
        ctx.arc(px, py, p.s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function paintFrame(x, y, w, h, t, circle) {
    const style = state.frame || "gold";
    if (style === "none" || w > W * 0.97) return;
    ctx.save();
    if (style === "tv") {
      ctx.fillStyle = "#121418";
      ctx.fillRect(x, y, w, Math.max(10, h * 0.045));
      ctx.fillRect(x, y + h - Math.max(12, h * 0.06), w, Math.max(12, h * 0.06));
      ctx.fillRect(x, y, Math.max(8, w * 0.02), h);
      ctx.fillRect(x + w - Math.max(8, w * 0.02), y, Math.max(8, w * 0.02), h);
      ctx.fillStyle = "rgba(255,255,255,.08)";
      for (let i = 0; i < 6; i++) ctx.fillRect(x, y + (h / 6) * i, w, 1);
      ctx.fillStyle = "#8d939c";
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h - Math.max(6, h * 0.03), 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "fire") {
      ctx.strokeStyle = "#ff4d00";
      ctx.shadowColor = "#ff1a00";
      ctx.shadowBlur = 16;
      ctx.lineWidth = Math.max(4, w * 0.012);
      ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
      ctx.shadowBlur = 0;
      for (let i = 0; i < 8; i++) {
        const px = x + ((i + 0.5) / 8) * w;
        const fy = y + h - 6 - Math.abs(Math.sin(t * 8 + i)) * 14;
        ctx.fillStyle = i % 2 ? "#ffe14a" : "#ff4d00";
        ctx.beginPath();
        ctx.ellipse(px, fy, 7, 12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === "neon") {
      ctx.shadowBlur = 14;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#3aa0ff";
      ctx.shadowColor = "#3aa0ff";
      ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
      ctx.strokeStyle = "#ff1a00";
      ctx.shadowColor = "#ff1a00";
      ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    } else if (style === "glitch") {
      const j = Math.sin(t * 28) * 5;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#ff1a00";
      ctx.strokeRect(x + j, y, w, h);
      ctx.strokeStyle = "#3aa0ff";
      ctx.strokeRect(x - j, y + 2, w, h);
    } else if (circle) {
      ctx.strokeStyle = "#f5c525";
      ctx.lineWidth = Math.max(4, w * 0.012);
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 4, h / 2 - 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#f5c525";
      ctx.lineWidth = Math.max(4, w * 0.012);
      ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    }
    ctx.restore();
  }

  function drawSource(src, x, y, w, h, crop) {
    const vw = src.videoWidth || src.width;
    const vh = src.videoHeight || src.height;
    if (!vw || !vh) {
      try { ctx.drawImage(src, x, y, w, h); } catch { /* */ }
      return;
    }
    const c = crop || { x: 0, y: 0, w: 1, h: 1 };
    try {
      ctx.drawImage(src, c.x * vw, c.y * vh, Math.max(1, c.w * vw), Math.max(1, c.h * vh), x, y, w, h);
    } catch { /* */ }
  }

  function drawCam(rect, circle, keyed) {
    const x = rect.x * W;
    const y = rect.y * H;
    const w = rect.w * W;
    const h = rect.h * H;
    const zoom = 1 + punch * 0.08;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-(x + w / 2), -(y + h / 2));
    if (circle) {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.clip();
    }
    if (keyed) paintBg(x, y, w, h, performance.now() / 1000);
    if (state.ai.blur && keyed && sourceReady(cam)) {
      ctx.filter = `blur(${state.ai.blurPx}px) brightness(.72)`;
      try { ctx.drawImage(cam, x, y, w, h); } catch { /* */ }
      ctx.filter = "none";
    }
    if (gl && prog) ctx.drawImage(glCanvas, x, y, w, h);
    else {
      const src = sourceReady(cam) ? cam : demo;
      try { ctx.drawImage(src, x, y, w, h); } catch { /* */ }
    }
    ctx.restore();
    if (w < W * 0.97 || h < H * 0.97) paintFrame(x, y, w, h, performance.now() / 1000, circle);
  }

  function drawPhone(rect) {
    if (!rect || !sourceReady(phone)) return;
    const x = rect.x * W;
    const y = rect.y * H;
    const w = rect.w * W;
    const h = rect.h * H;
    ctx.save();
    roundRect(ctx, x, y, w, h, 16);
    ctx.clip();
    drawSource(phone, x, y, w, h, null);
    ctx.restore();
    paintFrame(x, y, w, h, performance.now() / 1000, false);
    ctx.save();
    ctx.fillStyle = "rgba(7,4,6,.72)";
    ctx.fillRect(x + 8, y + 8, 74, 22);
    ctx.fillStyle = "#f5c525";
    ctx.font = "16px Bebas Neue, Impact, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("PHONE", x + 16, y + 24);
    ctx.restore();
  }

  function drawMedia(rect) {
    const x = rect.x * W;
    const y = rect.y * H;
    const w = rect.w * W;
    const h = rect.h * H;
    ctx.save();
    roundRect(ctx, x, y, w, h, 18);
    ctx.clip();
    if (media && sourceReady(media)) {
      drawSource(media, x, y, w, h, state.crop);
    } else if (state.scene === "duo" && !sourceReady(phone)) {
      ctx.fillStyle = "#12080c";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#f5c525";
      ctx.font = `${Math.floor(h * 0.1)}px Anton, Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("PHONE", x + w / 2, y + h / 2);
    } else {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, "#1a0c10");
      g.addColorStop(1, "#070406");
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#f5c525";
      ctx.font = `${Math.floor(h * 0.12)}px Anton, Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("STAGE", x + w / 2, y + h / 2);
    }
    ctx.restore();
    paintFrame(x, y, w, h, performance.now() / 1000, false);
  }

  function drawTicket() {
    const song = state.song;
    const x = W * 0.60;
    const y = H * 0.14;
    const cw = W * 0.36;
    const ch = H * 0.72;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.015);
    roundRect(ctx, 0, 0, cw, ch, 22);
    ctx.fillStyle = "#f6e8c3";
    ctx.fill();
    ctx.fillStyle = "#1a0a08";
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(28 + i * ((cw - 56) / 8), 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#ff1a00";
    ctx.font = `${Math.floor(cw * 0.07)}px "Bebas Neue", Impact, sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(song.playing ? "NOW PLAYING" : "UP NEXT", 28, 56);
    ctx.fillStyle = "#140806";
    ctx.font = `${Math.floor(cw * 0.12)}px Anton, Impact, sans-serif`;
    wrapText(ctx, song.artist || "ARTIST", 28, 150, cw - 56, Math.floor(cw * 0.13), 2);
    ctx.font = `${Math.floor(cw * 0.065)}px "Trebuchet MS", sans-serif`;
    ctx.fillStyle = "#5a2a16";
    wrapText(ctx, song.title || "SONG TITLE", 28, 250, cw - 56, Math.floor(cw * 0.08), 3);
    const pw = (cw - 48) * (song.progress || 0);
    ctx.fillStyle = "#2a140c";
    ctx.fillRect(24, ch - 70, cw - 48, 10);
    ctx.fillStyle = "#ff4d00";
    ctx.fillRect(24, ch - 70, pw, 10);
    ctx.restore();
  }

  function drawLower() {
    const y = H * 0.78;
    ctx.save();
    ctx.fillStyle = "rgba(8,4,6,.72)";
    ctx.beginPath();
    ctx.moveTo(W * 0.04, y);
    ctx.lineTo(W * 0.62, y);
    ctx.lineTo(W * 0.58, y + H * 0.14);
    ctx.lineTo(0, y + H * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ff1a00";
    ctx.fillRect(0, y, 12, H * 0.14);
    ctx.fillStyle = "#f6e8c3";
    ctx.font = `${Math.floor(H * 0.07)}px Anton, Impact, sans-serif`;
    ctx.fillText(state.lower.title || "", W * 0.05, y + H * 0.07);
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.035)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText(state.lower.sub || "", W * 0.05, y + H * 0.115);
    ctx.restore();
  }

  function drawMeter() {
    const x = W * 0.5;
    const y = H * 0.22;
    const gas = state.meter.gas;
    const trash = state.meter.trash;
    const total = Math.max(1, gas + trash);
    ctx.save();
    ctx.fillStyle = "#f6e8c3";
    ctx.font = `${Math.floor(H * 0.05)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("CROWD METER", x, y);
    ctx.font = `${Math.floor(H * 0.12)}px Anton, Impact, sans-serif`;
    ctx.fillStyle = "#ffb000";
    ctx.fillText(String(gas), x, y + H * 0.16);
    ctx.fillStyle = "#d5d8de";
    ctx.fillText(String(trash), x + W * 0.22, y + H * 0.16);
    const bw = W * 0.42;
    const bh = H * 0.06;
    ctx.fillStyle = "#1a1c20";
    roundRect(ctx, x, y + H * 0.22, bw, bh, 20);
    ctx.fill();
    ctx.save();
    roundRect(ctx, x, y + H * 0.22, bw, bh, 20);
    ctx.clip();
    ctx.fillStyle = "#ff4d00";
    ctx.fillRect(x, y + H * 0.22, bw * (gas / total), bh);
    ctx.fillStyle = "#8d939c";
    ctx.fillRect(x + bw * (gas / total), y + H * 0.22, bw * (trash / total), bh);
    ctx.restore();
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.04)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("GAS", x, y + H * 0.36);
    ctx.fillStyle = "#c5c8ce";
    ctx.fillText("TRASH", x + bw * 0.72, y + H * 0.36);
    ctx.restore();
  }

  function drawIntro(t) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.06)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("TRUNK BANG SESSIONS", W / 2, H * 0.2);
    const label = count > 0 ? String(count) : "GAS OR TRASH";
    const pop = 1 + Math.sin(t * 8) * 0.03;
    ctx.translate(W / 2, H * 0.42);
    ctx.scale(pop, pop);
    ctx.fillStyle = count > 0 ? "#ff1a00" : "#f6e8c3";
    ctx.font = `${Math.floor(H * (count > 0 ? 0.38 : 0.12))}px Anton, Impact, sans-serif`;
    ctx.strokeStyle = "#f5c525";
    ctx.lineWidth = 8;
    ctx.strokeText(label, 0, 0);
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  function drawBrb() {
    ctx.save();
    ctx.textAlign = "left";
    ctx.fillStyle = "#f6e8c3";
    ctx.font = `${Math.floor(H * 0.11)}px Anton, Impact, sans-serif`;
    wrapText(ctx, "BE RIGHT BACK", W * 0.4, H * 0.38, W * 0.55, H * 0.12, 2);
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.045)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("TRUNK BANG SESSIONS", W * 0.4, H * 0.66);
    ctx.restore();
  }

  function drawEnd() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#f6e8c3";
    ctx.font = `${Math.floor(H * 0.1)}px Anton, Impact, sans-serif`;
    ctx.fillText("THAT'S THE SHOW", W / 2, H * 0.68);
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.04)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("GAS OR TRASH  ·  JOVAUN JEMISON", W / 2, H * 0.76);
    ctx.restore();
  }

  function drawSpot() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(246,232,195,.92)";
    ctx.font = `${Math.floor(H * 0.09)}px Anton, Impact, sans-serif`;
    ctx.fillText(state.song.artist || "ARTIST", W / 2, H * 0.78);
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(H * 0.045)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText(state.song.title || "SONG", W / 2, H * 0.86);
    ctx.restore();
  }

  function drawSongCard(t) {
    const song = state.song || {};
    if (!state.songCard || (!song.artist && !song.title)) return;
    if (!song.playing && !song.holdCard) return;
    const age = Math.max(0, (performance.now() - (state.songShownAt || performance.now())) / 1000);
    const limit = Number(state.songCardSec) || 0;
    if (limit > 0 && age > limit) return;
    let alpha = Math.min(1, age / 0.35);
    if (limit > 0 && age > limit - 0.7) alpha = Math.min(alpha, Math.max(0, (limit - age) / 0.7));
    const cover = state.cover;
    const hasArt = !!(cover && cover.complete && cover.naturalWidth);
    const barH = Math.floor(H * (hasArt ? 0.28 : 0.34));
    const y = H - 46 - barH - 8;
    const slide = Math.min(1, age / 0.45);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate((1 - slide) * W * 0.08, 0);
    const g = ctx.createLinearGradient(0, y, 0, y + barH);
    g.addColorStop(0, "rgba(20,6,8,.2)");
    g.addColorStop(0.2, "rgba(12,4,6,.88)");
    g.addColorStop(1, "rgba(7,4,6,.94)");
    ctx.fillStyle = g;
    ctx.fillRect(0, y, W, barH);
    ctx.fillStyle = "#ff1a00";
    ctx.fillRect(0, y, W, 6);
    let textX = 36;
    if (hasArt) {
      const side = barH - 28;
      ctx.save();
      roundRect(ctx, 24, y + 14, side, side, 12);
      ctx.clip();
      ctx.drawImage(cover, 24, y + 14, side, side);
      ctx.restore();
      ctx.strokeStyle = "#f5c525";
      ctx.lineWidth = 3;
      roundRect(ctx, 24, y + 14, side, side, 12);
      ctx.stroke();
      textX = 24 + side + 28;
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#f6e8c3";
    const artistSize = hasArt ? Math.floor(barH * 0.34) : Math.floor(H * 0.09);
    ctx.font = `${artistSize}px Anton, Impact, sans-serif`;
    const artist = song.artist || "UNKNOWN";
    const maxW = W - textX - 36;
    ctx.fillText(artist.length > 42 ? `${artist.slice(0, 40)}…` : artist, textX, y + (hasArt ? barH * 0.48 : barH * 0.46));
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(artistSize * 0.48)}px "Bebas Neue", Impact, sans-serif`;
    const title = song.title || "";
    const drift = title.length > 28 ? (t * 40) % (ctx.measureText(title).width + 80) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(textX, y, maxW, barH);
    ctx.clip();
    ctx.fillText(title, textX - drift, y + (hasArt ? barH * 0.78 : barH * 0.78));
    ctx.restore();
    ctx.restore();
  }

  function drawTicker(t) {
    if (["intro", "end", "brb", "verdict"].includes(state.scene)) return;
    const y = H - 46;
    ctx.fillStyle = "rgba(8,4,6,.88)";
    ctx.fillRect(0, y, W, 46);
    ctx.fillStyle = "#ff1a00";
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = "#f6e8c3";
    ctx.font = `28px "Bebas Neue", Impact, sans-serif`;
    const text = state.ticker || "";
    const width = ctx.measureText(text).width;
    const shift = (t * 90) % Math.max(width, 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, 46);
    ctx.clip();
    ctx.fillText(text + text, -shift, y + 32);
    ctx.restore();
  }

  function drawBug() {
    const s = Math.min(W, H) * 0.08;
    if (logo.complete && logo.naturalWidth) {
      ctx.drawImage(logo, 24, 20, s, s);
    }
    ctx.fillStyle = "#f5c525";
    ctx.font = `${Math.floor(s * 0.28)}px "Bebas Neue", Impact, sans-serif`;
    ctx.fillText("GAS OR TRASH", 24 + s + 12, 20 + s * 0.45);
    ctx.fillStyle = "#ff1a00";
    ctx.beginPath();
    ctx.arc(24 + s + 18, 20 + s * 0.72, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f6e8c3";
    ctx.fillText("LIVE", 24 + s + 30, 20 + s * 0.8);
  }

  function drawFx(t) {
    const fx = state.effects;
    if (fx.fire) {
      for (let i = 0; i < 24; i++) {
        const p = sparks[i];
        const x = (p.x * W);
        const y = H - ((t * (40 + p.v * 80) + p.life * H) % (H * 0.45));
        ctx.fillStyle = `rgba(255,${60 + i * 4},0,0.55)`;
        ctx.beginPath();
        ctx.ellipse(x, y, 10 + p.s * 3, 18 + p.s * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (fx.smoke) {
      smokes.forEach((p) => {
        p.y -= p.v * 0.15;
        if (p.y < -0.2) p.y = 1.1;
        ctx.fillStyle = `rgba(180,180,190,${p.a})`;
        ctx.beginPath();
        ctx.ellipse(p.x * W, p.y * H, p.r, p.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    if (fx.sparks) {
      sparks.forEach((p) => {
        ctx.fillStyle = "#ffe14a";
        ctx.fillRect((p.x * W + t * 20) % W, (p.y * H - t * 40) % H, 3, 8);
      });
    }
    if (fx.strobe && Math.floor(t * 10) % 2 === 0) {
      ctx.fillStyle = "rgba(255,255,255,.28)";
      ctx.fillRect(0, 0, W, H);
    }
    if (fx.leak) {
      const g = ctx.createRadialGradient(W * 0.12, H * 0.15, 8, W * 0.2, H * 0.2, W * 0.5);
      g.addColorStop(0, "rgba(255,190,70,.4)");
      g.addColorStop(1, "rgba(255,40,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function phoneSlot(lay) {
    if (lay.phone) return lay.phone;
    if (!sourceReady(phone)) return null;
    if (lay.media && sourceReady(media)) return { x: 0.04, y: 0.64, w: 0.24, h: 0.28 };
    if (state.scene === "pip") return null;
    return { x: 0.70, y: 0.58, w: 0.26, h: 0.34 };
  }

  function drawTransition(t) {
    if (!trans) return;
    trans.age += Math.min(0.05, t);
    const k = Math.min(1, trans.age / trans.dur);
    ctx.save();
    if (trans.type === "wipe") {
      ctx.beginPath();
      ctx.rect(W * k, 0, W, H);
      ctx.clip();
      ctx.drawImage(snap, 0, 0, W, H);
    } else if (trans.type === "zoom") {
      ctx.globalAlpha = 1 - k;
      ctx.translate(W / 2, H / 2);
      ctx.scale(1 + k * 0.45, 1 + k * 0.45);
      ctx.translate(-W / 2, -H / 2);
      ctx.drawImage(snap, 0, 0, W, H);
    } else if (trans.type === "glitch") {
      const slice = 28;
      for (let y = 0; y < H; y += slice) {
        const shift = (Math.sin(y * 0.3 + trans.age * 40) * 70) * (1 - k);
        ctx.drawImage(snap, 0, y, W, slice, shift, y, W, slice);
      }
      ctx.fillStyle = `rgba(255,26,0,${0.18 * (1 - k)})`;
      ctx.fillRect(0, 0, W, H);
    } else if (trans.type === "stinger") {
      ctx.globalAlpha = 1 - k;
      ctx.drawImage(snap, 0, 0, W, H);
      ctx.globalAlpha = Math.sin(Math.min(1, k) * Math.PI);
      ctx.fillStyle = "#ffe14a";
      ctx.font = `${Math.floor(W * 0.12)}px Anton, Impact, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("CUT", W / 2, H / 2);
    }
    ctx.restore();
    if (k >= 1) trans = null;
  }

  function drawVerdict(t) {
    const v = state.verdict;
    if (!v) return;
    const p = v.age;
    let alpha = 1;
    let scale = 1;
    let yoff = 0;
    if (p < 0.18) {
      const k = p / 0.18;
      alpha = k;
      scale = 0.35 + 0.75 * (1 - Math.pow(1 - k, 3));
    } else if (p < 1.35) {
      scale = 1 + Math.sin(p * 22) * 0.012;
    } else if (p < 2.05) {
      const k = (p - 1.35) / 0.7;
      alpha = 1 - k;
      scale = 1 + k * 0.4;
      yoff = -k * H * 0.08;
    } else {
      state.verdict = null;
      if (hooks.onVerdictEnd) hooks.onVerdictEnd();
      return;
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    if (v.side === "gas") {
      for (let i = 0; i < 16; i++) {
        const a = t * 2 + i;
        ctx.fillStyle = `rgba(255,${80 + i * 8},0,0.35)`;
        ctx.beginPath();
        ctx.ellipse(W * 0.5 + Math.sin(a) * 180, H * 0.55 + ((t * 40 + i * 20) % 120), 16, 28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "rgba(200,204,210,.35)";
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(W * 0.3 + i * 50, H * 0.3 + ((t * 60 + i * 30) % 200), 18, 10);
      }
    }
    ctx.translate(W / 2, H / 2 + yoff);
    ctx.scale(scale, scale);
    const word = v.side === "gas" ? "GAS" : "TRASH";
    ctx.font = `${Math.floor(W * 0.2)}px Anton, Impact, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 22;
    if (v.side === "gas") {
      ctx.strokeStyle = "#6a0c00";
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = "#ffe14a";
      ctx.shadowColor = "#ff4d00";
      ctx.shadowBlur = 36;
      ctx.fillText(word, 0, 0);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff6d0";
      ctx.fillText(word, 0, -8);
    } else {
      ctx.strokeStyle = "#202226";
      ctx.strokeText(word, 0, 0);
      const grd = ctx.createLinearGradient(0, -80, 0, 90);
      grd.addColorStop(0, "#ffffff");
      grd.addColorStop(0.45, "#c5c8ce");
      grd.addColorStop(1, "#6a7078");
      ctx.fillStyle = grd;
      ctx.fillText(word, 0, 0);
    }
    ctx.restore();
  }

  function frameLoop(now) {
    try {
    const raw = Math.max(0, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.05, raw);
    const t = now / 1000;
    if (state.verdict) state.verdict.age += raw;
    if (introOn && state.scene === "intro") {
      countT += dt;
      if (countT > 1 && count > 0) {
        count -= 1;
        countT = 0;
      }
    }
    flash = Math.max(0, flash - dt * 1.8);
    shake = Math.max(0, shake - dt * 2.2);
    punch = Math.max(0, punch - dt * 2.4);
    let lay = layoutOf(state.scene, state.pip);
    if (sourceReady(phone) && state.scene === "split" && !(media && sourceReady(media))) {
      lay = {
        cam: { x: 0.02, y: 0.12, w: 0.47, h: 0.72 },
        phone: { x: 0.51, y: 0.12, w: 0.47, h: 0.72 },
        media: null,
        kind: "split",
      };
    } else if (sourceReady(phone) && state.scene === "pip" && !(media && sourceReady(media))) {
      const corners = [
        { x: 0.70, y: 0.58, w: 0.26, h: 0.34 },
        { x: 0.04, y: 0.58, w: 0.26, h: 0.34 },
        { x: 0.70, y: 0.08, w: 0.26, h: 0.34 },
        { x: 0.04, y: 0.08, w: 0.26, h: 0.34 },
      ];
      lay = { cam: { x: 0, y: 0, w: 1, h: 1 }, phone: corners[state.pip % 4], media: null, kind: "pip" };
    }
    mediaRect.active = !!lay.media;
    if (lay.media) Object.assign(mediaRect, lay.media);
    else mediaRect.active = false;

    if (sourceReady(cam) || true) drawDemo(t);
    renderGl(t);

    const sx = Math.sin(t * 48) * shake * 16;
    const sy = Math.cos(t * 37) * shake * 10;
    ctx.setTransform(1, 0, 0, 1, sx, sy);
    ctx.fillStyle = "#070406";
    ctx.fillRect(-20, -20, W + 40, H + 40);
    paintBg(0, 0, W, H, t);
    const keyed = state.chroma.on || state.ai.on;
    if (lay.media && state.scene !== "full") drawMedia(lay.media);
    else if (lay.phone && state.scene === "duo" && !sourceReady(phone)) drawMedia(lay.phone);
    drawCam(lay.cam, !!lay.circle, keyed);
    drawPhone(lay.phone || phoneSlot(lay));
    if (lay.kind === "card") drawTicket();
    if (lay.kind === "lower") drawLower();
    if (lay.kind === "meter") drawMeter();
    if (lay.kind === "intro") drawIntro(t);
    if (lay.kind === "brb") drawBrb();
    if (lay.kind === "end") drawEnd();
    if (lay.kind === "spot") drawSpot();
    if (lay.kind === "trunk") {
      ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.fillRect(0, 0, W, H * 0.12);
      ctx.fillRect(0, H * 0.88, W, H * 0.12);
      ctx.strokeStyle = "rgba(255,77,0,.7)";
      ctx.lineWidth = 16;
      ctx.strokeRect(W * 0.14, H * 0.16, W * 0.72, H * 0.62);
    }
    if (!state.songCard && lay.kind === "full" && state.song.artist) {
      const y = H - 46 - 84;
      ctx.fillStyle = "rgba(7,4,6,.78)";
      ctx.fillRect(0, y, Math.min(W * 0.48, 760), 84);
      ctx.fillStyle = "#f6e8c3";
      ctx.font = "42px Anton, Impact, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(state.song.artist, 28, y + 40);
      ctx.fillStyle = "#f5c525";
      ctx.font = "26px Bebas Neue, Impact, sans-serif";
      ctx.fillText(state.song.title || "", 28, y + 70);
    }
    drawSongCard(t);
    drawTicker(t);
    drawBug();
    drawFx(t);
    drawVerdict(t);
    drawTransition(raw);
    if (flash > 0) {
      ctx.fillStyle = `rgba(245,197,37,${flash * 0.35})`;
      ctx.fillRect(0, 0, W, H);
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,.42)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    frames += 1;
    if (now - fpsT > 500) {
      const fps = Math.round((frames * 1000) / (now - fpsT));
      frames = 0;
      fpsT = now;
      if (hooks.onFps) hooks.onFps(fps);
    }
    } catch (err) {
      console.error(err);
    }
    raf = requestAnimationFrame(frameLoop);
  }

  initGl();

  return {
    state,
    mediaRect,
    backgrounds: BG,
    setScene(id) {
      if (id !== state.scene && state.transition && state.transition !== "flash") {
        try {
          snap.getContext("2d").drawImage(canvas, 0, 0, W, H);
          trans = { type: state.transition, age: 0, dur: 0.6 };
        } catch { /* snapshot */ }
      }
      state.scene = id;
      flash = !state.transition || state.transition === "flash" ? 1 : 0.2;
      if (id === "intro") {
        introOn = true;
        count = 3;
        countT = 0;
      }
    },
    setCamera(video) { cam = video; },
    setPhone(video) { phone = video; },
    setCover(image) { state.cover = image; },
    showSong() { state.songShownAt = performance.now(); },
    setMedia(video) { media = video; },
    sources() {
      return { cam: sourceReady(cam), phone: sourceReady(phone), media: sourceReady(media) };
    },
    setMask(canvasMask) { mask = canvasMask; },
    setUserBg(source) {
      state.userBg = source;
      state.bg = "custom";
    },
    triggerShake() { shake = 1; },
    triggerPunch() { punch = 1; },
    verdict(side) {
      state.verdict = { side, age: 0 };
      shake = 1;
      punch = 1;
    },
    sampleColor(nx, ny) {
      const src = sourceReady(cam) ? cam : demo;
      const w = src.videoWidth || src.width;
      const h = src.videoHeight || src.height;
      if (!w || !h) return null;
      const sx = state.effects.flip ? 1 - nx : nx;
      sctx.drawImage(src, sx * (w - 1), ny * (h - 1), 1, 1, 0, 0, 1, 1);
      const d = sctx.getImageData(0, 0, 1, 1).data;
      return `#${[d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    },
    start() {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(frameLoop);
    },
    stop() { cancelAnimationFrame(raf); },
  };
}
