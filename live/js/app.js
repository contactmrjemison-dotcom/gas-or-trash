import { createStage, SCENES, BACKGROUNDS } from "./stage.js";
import { createAudio } from "./audio.js";
import { createMic } from "./mic.js";
import { createLibrary, classifyPath, fileOf } from "./library.js";
import { createDirectorLink, createOutputLink } from "./link.js";
import { idbGet, idbSet } from "./idb.js";

const params = new URLSearchParams(location.search);
const OUTPUT = params.get("output") === "1";
const DEMO = params.get("demo") === "1";
const RECEIVE = OUTPUT && !DEMO;
const $ = (id) => document.getElementById(id);

if (OUTPUT) document.body.classList.add("output");
if (RECEIVE) document.body.classList.add("receive");

const FX = [
  ["glitch", "Glitch"],
  ["vhs", "VHS"],
  ["fire", "Fire"],
  ["smoke", "Smoke"],
  ["sparks", "Sparks"],
  ["grain", "Grain"],
  ["mirror", "Mirror"],
  ["pixel", "Pixel"],
  ["strobe", "Strobe"],
];
const GRADES = ["Grade", "Warm", "Bleach", "Noir", "Neon", "Ice"];
const SFX_COLORS = ["#ff1a00", "#ff4d00", "#f5c525", "#f6e8c3", "#c41600", "#3aa0ff", "#7dce6a", "#e8d7b2"];
const RESERVED = new Set(["g", "t", "n", " ", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "[", "]"]);

let stage = null;
let audio = null;
let mic = null;
let library = null;
let director = null;
let capStream = null;
let camVideo = null;
let screenVideo = null;
let fileVideo = null;
let fileNode = null;
let screenNode = null;
let armed = false;
let yt = "";
let picking = false;
let queue = [];
let current = null;
let editing = null;
let segmenter = null;
let maskCanvas = null;
let segBusy = false;
let duckedMonitor = false;
const remote = new MediaStream();

function toast(text) {
  const el = $("toast");
  if (!el) return;
  el.hidden = false;
  el.textContent = text;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, 3200);
}

function ink(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  if (Number.isNaN(n)) return "#fff6e4";
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? "#1a0a08" : "#fff6e4";
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(src));
    document.head.appendChild(s);
  });
}

function arm() {
  if (!audio || armed) return;
  armed = true;
  audio.resume();
  const banner = $("arm");
  if (banner) banner.hidden = true;
}

function placeSlot(rect) {
  const slot = $("ytSlot");
  if (!slot) return;
  if (!yt || !rect || rect.active === false) {
    slot.hidden = true;
    return;
  }
  slot.hidden = false;
  slot.style.left = `${rect.x * 100}%`;
  slot.style.top = `${rect.y * 100}%`;
  slot.style.width = `${rect.w * 100}%`;
  slot.style.height = `${rect.h * 100}%`;
}

function mountYt(muted) {
  const slot = $("ytSlot");
  if (!yt || !slot) return;
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}?autoplay=1&rel=0&modestbranding=1&playsinline=1${muted ? "&mute=1" : ""}`;
  slot.innerHTML = `<iframe src="${src}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="YouTube"></iframe>`;
}

function ytId(text) {
  const raw = text.trim();
  if (/^[\w-]{11}$/.test(raw)) return raw;
  const m = raw.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  return m ? m[1] : "";
}

function markScene() {
  if (!stage) return;
  document.querySelectorAll("[data-scene]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.scene === stage.state.scene);
  });
}

function updateNow() {
  const song = stage ? stage.state.song : { artist: "", title: "", playing: false };
  $("nowArtist").textContent = song.artist || "No song";
  $("nowTitle").textContent = song.title || "";
  $("nowKicker").textContent = song.playing ? "NOW PLAYING" : "CUE";
  $("btnPlay").textContent = audio && audio.songEl && !audio.songEl.paused ? "Pause" : "Play";
}

function renderPads() {
  const root = $("padBank");
  root.innerHTML = "";
  audio.pads.forEach((pad) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pad";
    btn.dataset.pad = pad.id;
    btn.style.background = pad.color;
    btn.style.color = ink(pad.color);
    btn.innerHTML = `<span class="key">${pad.key.toUpperCase()}</span><span>${pad.label}</span>`;
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit";
    edit.textContent = "edit";
    edit.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openPad(pad.id);
    });
    btn.appendChild(edit);
    btn.addEventListener("click", () => {
      arm();
      audio.playPad(pad.id);
      btn.classList.add("hit");
      setTimeout(() => btn.classList.remove("hit"), 140);
    });
    root.appendChild(btn);
  });
}

function renderScenes() {
  const root = $("sceneGrid");
  root.innerHTML = "";
  SCENES.forEach((scene) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.scene = scene.id;
    btn.innerHTML = `${scene.name}<small>${scene.key}</small>`;
    btn.onclick = () => cutScene(scene.id);
    root.appendChild(btn);
  });
  markScene();
}

function renderFx() {
  const root = $("fxGrid");
  root.innerHTML = "";
  FX.forEach(([key, label]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.fx = key;
    btn.textContent = label;
    btn.onclick = () => {
      const fx = stage.state.effects;
      if (key === "pixel") fx.pixel = fx.pixel ? 0 : 0.85;
      else fx[key] = !fx[key];
      paintFx();
    };
    root.appendChild(btn);
  });
  const grade = document.createElement("button");
  grade.type = "button";
  grade.id = "gradeBtn";
  grade.onclick = () => {
    stage.state.effects.grade = (stage.state.effects.grade + 1) % GRADES.length;
    paintFx();
  };
  root.appendChild(grade);
  paintFx();
}

function paintFx() {
  if (!stage) return;
  const fx = stage.state.effects;
  document.querySelectorAll("[data-fx]").forEach((btn) => {
    const key = btn.dataset.fx;
    const on = key === "pixel" ? fx.pixel > 0 : !!fx[key];
    btn.classList.toggle("on", on);
  });
  const grade = $("gradeBtn");
  if (grade) {
    grade.textContent = GRADES[fx.grade] || "Grade";
    grade.classList.toggle("on", fx.grade > 0);
  }
}

function renderBgs() {
  const root = $("bgGrid");
  root.innerHTML = "";
  BACKGROUNDS.forEach((id) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = id.toUpperCase();
    btn.dataset.bg = id;
    btn.onclick = () => {
      stage.state.bg = id;
      paintBg();
    };
    root.appendChild(btn);
  });
  paintBg();
}

function paintBg() {
  document.querySelectorAll("[data-bg]").forEach((btn) => {
    btn.classList.toggle("on", btn.dataset.bg === stage.state.bg);
  });
}

function renderPresets() {
  const root = $("micPresets");
  ["clean", "demon", "chipmunk", "robot", "radio", "echo", "stadium", "tune", "distort"].forEach((name) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = name.toUpperCase();
    btn.dataset.preset = name;
    btn.onclick = () => {
      if (!mic) return;
      mic.setPreset(name);
      document.querySelectorAll("[data-preset]").forEach((el) => el.classList.toggle("on", el === btn));
    };
    root.appendChild(btn);
  });
}

function cutScene(id) {
  if (!stage) return;
  if (id === "pip" && stage.state.scene === "pip") stage.state.pip = (stage.state.pip + 1) % 4;
  stage.setScene(id);
  markScene();
  saveSoon();
}

function flashPad(id) {
  const btn = document.querySelector(`[data-pad="${id}"]`);
  if (!btn) return;
  btn.classList.add("hit");
  setTimeout(() => btn.classList.remove("hit"), 140);
}

function verdict(side) {
  arm();
  if (audio) audio.playStinger(side);
  if (stage) stage.verdict(side);
  const el = $("verdictAnnouncer");
  el.hidden = false;
  el.textContent = side.toUpperCase();
}

function songRows() {
  const q = ($("songSearch").value || "").trim().toLowerCase();
  return library.state.songs.filter((row) => !q || `${row.artist} ${row.title}`.toLowerCase().includes(q));
}

function renderSongs() {
  const root = $("songList");
  root.innerHTML = "";
  const rows = songRows();
  if (!rows.length) {
    root.innerHTML = `<p class="empty">No songs in this view.</p>`;
    return;
  }
  rows.forEach((row) => {
    const el = document.createElement("div");
    el.className = "song";
    el.innerHTML = `<div><b></b><span></span></div>`;
    el.querySelector("b").textContent = row.artist;
    el.querySelector("span").textContent = row.title;
    const play = document.createElement("button");
    play.className = "mini";
    play.type = "button";
    play.textContent = "Play";
    play.onclick = () => playItem(row);
    const add = document.createElement("button");
    add.className = "mini";
    add.type = "button";
    add.textContent = "Queue";
    add.onclick = () => { queue.push(row); renderQueue(); };
    el.append(play, add);
    root.appendChild(el);
  });
}

function renderQueue() {
  const root = $("queueList");
  root.innerHTML = "";
  queue.forEach((row, i) => {
    const btn = document.createElement("button");
    btn.className = "mini";
    btn.type = "button";
    btn.textContent = `${row.artist} — ${row.title}`;
    btn.onclick = () => { queue.splice(i, 1); renderQueue(); };
    root.appendChild(btn);
  });
}

function renderTags(rows) {
  const root = $("tagBank");
  $("tagEmpty").hidden = rows.length > 0;
  root.innerHTML = "";
  rows.forEach((row) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pad";
    const color = SFX_COLORS[Math.abs(hash(row.artist)) % SFX_COLORS.length];
    btn.style.background = color;
    btn.style.color = ink(color);
    btn.innerHTML = `<span></span><span class="sub"></span>`;
    btn.querySelector("span").textContent = row.artist;
    btn.querySelector(".sub").textContent = row.title;
    btn.onclick = () => playClip(row, btn);
    root.appendChild(btn);
  });
}

function renderSfx(rows) {
  const root = $("sfxBank");
  $("sfxEmpty").hidden = rows.length > 0;
  root.innerHTML = "";
  rows.forEach((row, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pad";
    const color = SFX_COLORS[i % SFX_COLORS.length];
    btn.style.background = color;
    btn.style.color = ink(color);
    btn.textContent = row.title;
    btn.onclick = () => playClip(row, btn);
    root.appendChild(btn);
  });
}

function hash(text) {
  return Array.from(text).reduce((n, ch) => n + ch.charCodeAt(0), 0);
}

async function playClip(row, btn) {
  try {
    arm();
    const file = await fileOf(row);
    await audio.playFile(file, 1);
    btn.classList.add("hit");
    setTimeout(() => btn.classList.remove("hit"), 140);
  } catch (err) {
    toast(err.message || "Could not play that clip");
  }
}

async function playItem(row) {
  try {
    arm();
    current = row;
    const file = await fileOf(row);
    await audio.setSongFile(file);
    if (stage) {
      stage.state.song = { artist: row.artist, title: row.title, playing: true, progress: 0 };
    }
    updateNow();
    renderQueue();
  } catch (err) {
    toast(err.message || "Could not play that song");
  }
}

function playNext() {
  const next = queue.shift();
  renderQueue();
  if (next) playItem(next, false);
  else if (stage) {
    stage.state.song.playing = false;
    updateNow();
  }
}

async function refreshDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const list = await navigator.mediaDevices.enumerateDevices();
  const fill = (id, kind) => {
    const sel = $(id);
    const prev = sel.value;
    sel.innerHTML = `<option value="">Default</option>`;
    list.filter((d) => d.kind === kind).forEach((d, i) => {
      const opt = document.createElement("option");
      opt.value = d.deviceId;
      opt.textContent = d.label || `${kind === "videoinput" ? "Camera" : "Mic"} ${i + 1}`;
      sel.appendChild(opt);
    });
    if (prev) sel.value = prev;
  };
  fill("camSelect", "videoinput");
  fill("micSelect", "audioinput");
}

async function startCam() {
  const id = $("camSelect").value;
  const stream = await navigator.mediaDevices.getUserMedia({
    video: id ? { deviceId: { exact: id }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { width: { ideal: 1920 }, height: { ideal: 1080 } },
    audio: false,
  });
  if (!camVideo) {
    camVideo = document.createElement("video");
    camVideo.muted = true;
    camVideo.playsInline = true;
  }
  camVideo.srcObject = stream;
  await camVideo.play();
  stage.setCamera(camVideo);
  $("pillCam").classList.add("on");
  await refreshDevices();
}

async function startMic() {
  if (!mic) return;
  const id = $("micSelect").value;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: id ? { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false,
  });
  await mic.setStream(stream);
  $("pillMic").classList.add("on");
  await refreshDevices();
}

async function shareScreen() {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  if (!screenVideo) {
    screenVideo = document.createElement("video");
    screenVideo.muted = true;
    screenVideo.playsInline = true;
  }
  screenVideo.srcObject = stream;
  await screenVideo.play();
  stage.setMedia(screenVideo);
  if (screenNode) screenNode.disconnect();
  if (stream.getAudioTracks().length) {
    screenNode = audio.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    screenNode.connect(audio.musicGain);
  }
  yt = "";
  $("ytSlot").hidden = true;
  if (!["split", "pip"].includes(stage.state.scene)) cutScene("split");
  stream.getVideoTracks()[0].addEventListener("ended", () => stage.setMedia(null));
}

async function openLink() {
  const raw = $("ytInput").value.trim();
  const id = ytId(raw);
  if (id) {
    yt = id;
    stage.setMedia(null);
    if (!["split", "pip"].includes(stage.state.scene)) cutScene("split");
    mountYt(director && director.connected());
    placeSlot(stage.mediaRect);
    return;
  }
  if (/^https?:/i.test(raw)) {
    yt = "";
    $("ytSlot").hidden = true;
    if (!fileVideo) {
      fileVideo = document.createElement("video");
      fileVideo.playsInline = true;
      fileVideo.crossOrigin = "anonymous";
      fileNode = audio.ctx.createMediaElementSource(fileVideo);
      fileNode.connect(audio.musicGain);
    }
    fileVideo.src = raw;
    await fileVideo.play();
    stage.setMedia(fileVideo);
    if (!["split", "pip"].includes(stage.state.scene)) cutScene("split");
    return;
  }
  toast("Paste a YouTube link or a direct video URL.");
}

function clearStageMedia() {
  yt = "";
  $("ytSlot").hidden = true;
  $("ytSlot").innerHTML = "";
  if (stage) stage.setMedia(null);
  if (fileVideo) fileVideo.pause();
}

function openPad(id) {
  editing = audio.pads.find((p) => p.id === id);
  if (!editing) return;
  $("padLabel").value = editing.label;
  $("padColor").value = editing.color;
  $("padKey").value = editing.key;
  $("padVol").value = editing.vol;
  $("padFile").value = "";
  $("padDialog").showModal();
}

function tracks() {
  if (!capStream) {
    try { capStream = $("view").captureStream(60); } catch { capStream = null; }
  }
  return {
    video: capStream ? capStream.getVideoTracks()[0] : null,
    audio: audio ? audio.programTrack() : null,
  };
}

function publish() {
  if (!director || !stage) return;
  director.publish({ yt, media: { ...stage.mediaRect } });
  if (yt) placeSlot(stage.mediaRect);
}

let saveTimer = 0;
function saveSoon() {
  if (!stage) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    idbSet("kv", "settings", {
      scene: stage.state.scene,
      pip: stage.state.pip,
      effects: stage.state.effects,
      chroma: stage.state.chroma,
      ai: { on: stage.state.ai.on, blur: stage.state.ai.blur },
      bg: stage.state.bg,
      ticker: stage.state.ticker,
      lower: stage.state.lower,
      meter: stage.state.meter,
    }).catch(() => {});
  }, 250);
}

async function restoreSettings() {
  const saved = await idbGet("kv", "settings").catch(() => null);
  if (!saved || !stage) return;
  if (saved.scene) stage.state.scene = saved.scene;
  if (saved.pip) stage.state.pip = saved.pip;
  Object.assign(stage.state.effects, saved.effects || {});
  Object.assign(stage.state.chroma, saved.chroma || {});
  Object.assign(stage.state.ai, saved.ai || {});
  if (saved.bg) stage.state.bg = saved.bg;
  if (saved.ticker) stage.state.ticker = saved.ticker;
  if (saved.lower) stage.state.lower = saved.lower;
  if (saved.meter) stage.state.meter = saved.meter;
  $("tickerInput").value = stage.state.ticker;
  $("lowerTitle").value = stage.state.lower.title;
  $("lowerSub").value = stage.state.lower.sub;
  $("chromaOn").checked = !!stage.state.chroma.on;
  $("chromaColor").value = stage.state.chroma.color || "#00ff00";
  $("chromaSim").value = stage.state.chroma.sim;
  $("chromaSmooth").value = stage.state.chroma.smooth;
  $("chromaSpill").value = stage.state.chroma.spill;
  $("aiOn").checked = !!stage.state.ai.on;
  $("aiBlur").checked = !!stage.state.ai.blur;
  markScene();
  paintFx();
  paintBg();
}

function bindChrome() {
  document.querySelectorAll(".tab").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("on", b === btn));
      document.querySelectorAll(".panel").forEach((panel) => {
        panel.hidden = panel.dataset.panel !== btn.dataset.panel;
      });
    };
  });
  $("btnGas").onclick = () => verdict("gas");
  $("btnTrash").onclick = () => verdict("trash");
  $("arm").onclick = () => arm();
  $("btnPlay").onclick = () => {
    arm();
    if (!audio.songEl.src && queue[0]) playItem(queue.shift(), false);
    else audio.toggleSong();
    if (stage && current) stage.state.song.playing = !audio.songEl.paused;
    updateNow();
  };
  $("btnNext").onclick = () => playNext();
  $("songSearch").addEventListener("input", renderSongs);
  $("btnFolder").onclick = async () => {
    try { await library.pickFolder(); } catch (err) { if (err.name !== "AbortError") toast("Could not open that folder"); }
  };
  $("btnRegrant").onclick = async () => {
    const ok = await library.regrant();
    if (!ok) toast("Allow the folder in the browser prompt.");
  };
  $("btnLibDir").onclick = () => $("libDir").click();
  $("btnLibFiles").onclick = () => $("libFiles").click();
  $("libDir").onchange = () => library.addFiles($("libDir").files);
  $("libFiles").onchange = () => library.addFiles($("libFiles").files);
  $("btnCam").onclick = () => startCam().catch((err) => toast(err.message || "Camera blocked"));
  $("btnMic").onclick = () => startMic().catch((err) => toast(err.message || "Mic blocked"));
  $("btnFlip").onclick = () => {
    stage.state.effects.flip = !stage.state.effects.flip;
    $("btnFlip").classList.toggle("on", stage.state.effects.flip);
  };
  $("btnScreen").onclick = () => shareScreen().catch((err) => toast(err.message || "Screen share blocked"));
  $("btnYt").onclick = () => openLink().catch((err) => toast(err.message || "Could not open that link"));
  $("btnYtClear").onclick = () => clearStageMedia();
  $("chromaOn").onchange = () => { stage.state.chroma.on = $("chromaOn").checked; saveSoon(); };
  $("chromaColor").oninput = () => { stage.state.chroma.color = $("chromaColor").value; saveSoon(); };
  $("chromaSim").oninput = () => { stage.state.chroma.sim = Number($("chromaSim").value); };
  $("chromaSmooth").oninput = () => { stage.state.chroma.smooth = Number($("chromaSmooth").value); };
  $("chromaSpill").oninput = () => { stage.state.chroma.spill = Number($("chromaSpill").value); };
  $("btnPick").onclick = () => { picking = true; toast("Click the stage on the key color."); };
  $("aiOn").onchange = () => { stage.state.ai.on = $("aiOn").checked; saveSoon(); };
  $("aiBlur").onchange = () => { stage.state.ai.blur = $("aiBlur").checked; saveSoon(); };
  $("bgFile").onchange = () => {
    const file = $("bgFile").files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (file.type.startsWith("video")) {
      const video = document.createElement("video");
      video.src = url;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.play();
      stage.setUserBg(video);
    } else {
      const img = new Image();
      img.src = url;
      stage.setUserBg(img);
    }
    paintBg();
  };
  $("tickerInput").oninput = () => { stage.state.ticker = $("tickerInput").value; saveSoon(); };
  $("lowerTitle").oninput = () => { stage.state.lower.title = $("lowerTitle").value; saveSoon(); };
  $("lowerSub").oninput = () => { stage.state.lower.sub = $("lowerSub").value; saveSoon(); };
  $("btnGasPlus").onclick = () => { stage.state.meter.gas += 1; saveSoon(); };
  $("btnTrashPlus").onclick = () => { stage.state.meter.trash += 1; saveSoon(); };
  $("btnMeterReset").onclick = () => { stage.state.meter.gas = 0; stage.state.meter.trash = 0; saveSoon(); };
  $("masterVol").oninput = () => audio.setMaster(Number($("masterVol").value));
  $("musicVol").oninput = () => audio.setMusic(Number($("musicVol").value));
  $("padsVol").oninput = () => audio.setPads(Number($("padsVol").value));
  $("micVol").oninput = () => audio.setMic(Number($("micVol").value));
  $("monitorMix").onchange = () => audio.setMonitor($("monitorMix").checked);
  $("gateSlider").oninput = () => { if (mic) mic.setGate(Number($("gateSlider").value)); };
  $("micMonitor").onchange = () => {
    const on = $("micMonitor").checked;
    $("micWarn").hidden = !on;
    if (mic) mic.setMonitor(on);
  };
  $("btnOut").onclick = () => window.open("index.html?output=1", "got-program", "popup,width=1280,height=720");
  $("btnFull").onclick = () => {
    const el = $("stage");
    if (el.requestFullscreen) el.requestFullscreen();
  };
  $("btnFloat").onclick = floatStage;
  $("btnPhone").onclick = () => startPhone().catch((err) => toast(err.message || "Phone link failed"));
  $("stage").addEventListener("click", (ev) => {
    if (!picking || !stage) return;
    const rect = $("view").getBoundingClientRect();
    const hex = stage.sampleColor((ev.clientX - rect.left) / rect.width, (ev.clientY - rect.top) / rect.height);
    if (hex) {
      stage.state.chroma.color = hex;
      stage.state.chroma.on = true;
      $("chromaColor").value = hex;
      $("chromaOn").checked = true;
      toast(`Key color ${hex}`);
    }
    picking = false;
  });
  $("padDialog").addEventListener("close", async () => {
    if (!editing) return;
    const value = $("padDialog").returnValue;
    if (value === "save") {
      let key = $("padKey").value.toLowerCase().slice(0, 1) || editing.key;
      if (RESERVED.has(key)) {
        toast("That key belongs to the show.");
        key = editing.key;
      }
      await audio.updatePad(editing.id, {
        label: $("padLabel").value.slice(0, 22) || editing.label,
        color: $("padColor").value,
        key,
        vol: Number($("padVol").value),
      });
      const file = $("padFile").files[0];
      if (file) await audio.assignPad(editing.id, file);
      renderPads();
    } else if (value === "reset") {
      await audio.resetPad(editing.id);
      renderPads();
    }
  });
  $("tickerInput").value = stage.state.ticker;
}

async function floatStage() {
  if (!window.documentPictureInPicture) {
    toast("Float works in Chrome.");
    return;
  }
  const pip = await documentPictureInPicture.requestWindow({ width: 1280, height: 720 });
  [...document.styleSheets].forEach((sheet) => {
    if (!sheet.href) return;
    const link = pip.document.createElement("link");
    link.rel = "stylesheet";
    link.href = sheet.href;
    pip.document.head.appendChild(link);
  });
  const style = pip.document.createElement("style");
  style.textContent = "html,body{margin:0;background:#000;height:100%}.stage{width:100%;height:100%;border-radius:0}";
  pip.document.head.appendChild(style);
  const mount = $("stageMount");
  pip.document.body.appendChild($("stage"));
  pip.addEventListener("pagehide", () => mount.prepend($("stage")));
}

async function startPhone() {
  await loadScript("js/vendor/peerjs.min.js");
  const id = `got${Math.random().toString(36).slice(2, 8)}`;
  const peer = new window.Peer(id);
  peer.on("open", () => {
    const url = new URL("cam/", new URL("./", location.href));
    url.searchParams.set("peer", peer.id);
    $("phoneCode").textContent = peer.id;
    drawQr(url.toString());
    $("phoneStatus").textContent = "Phone is ready to connect.";
  });
  peer.on("call", (call) => {
    call.answer();
    call.on("stream", async (stream) => {
      if (!camVideo) {
        camVideo = document.createElement("video");
        camVideo.muted = true;
        camVideo.playsInline = true;
      }
      camVideo.srcObject = stream;
      await camVideo.play();
      stage.setCamera(camVideo);
      $("pillCam").classList.add("on");
      $("pillPhone").classList.add("on");
      $("phoneStatus").textContent = "Phone camera is live.";
    });
  });
  peer.on("error", () => toast("Phone link needs a network."));
}

function drawQr(text) {
  const canvas = $("phoneQr");
  if (typeof window.qrcode !== "function") return;
  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const cell = Math.floor(180 / n);
  canvas.width = n * cell;
  canvas.height = n * cell;
  canvas.hidden = false;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f6e8c3";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#070406";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect(c * cell, r * cell, cell, cell);
    }
  }
}

function onLibrary(data) {
  renderSongs();
  renderTags(data.tags);
  renderSfx(data.sfx);
}

function onKeys(ev) {
  if (ev.target.matches("input, textarea") || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  const key = ev.key.toLowerCase();
  if (key === "g") { ev.preventDefault(); verdict("gas"); return; }
  if (key === "t") { ev.preventDefault(); verdict("trash"); return; }
  if (key === " ") { ev.preventDefault(); $("btnPlay").click(); return; }
  if (key === "n") { ev.preventDefault(); playNext(); return; }
  if (key === "[") { ev.preventDefault(); if (stage) stage.state.meter.trash += 1; return; }
  if (key === "]") { ev.preventDefault(); if (stage) stage.state.meter.gas += 1; return; }
  const scene = SCENES.find((item) => item.key === ev.key);
  if (scene) { ev.preventDefault(); cutScene(scene.id); return; }
  if (!audio) return;
  const pad = audio.pads.find((item) => item.key === key);
  if (pad) {
    ev.preventDefault();
    arm();
    audio.playPad(pad.id);
    flashPad(pad.id);
  }
}

async function segLoop() {
  if (!stage || !stage.state.ai.on || !camVideo || camVideo.readyState < 2 || segBusy) return;
  segBusy = true;
  try {
    if (!segmenter) {
      await loadScript("https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js");
      const Ctor = window.SelfieSegmentation;
      if (!Ctor) throw new Error("AI model unavailable");
      segmenter = new Ctor({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`,
      });
      segmenter.setOptions({ modelSelection: 1 });
      maskCanvas = document.createElement("canvas");
      const mctx = maskCanvas.getContext("2d");
      segmenter.onResults((results) => {
        maskCanvas.width = 320;
        maskCanvas.height = 180;
        mctx.clearRect(0, 0, 320, 180);
        mctx.drawImage(results.segmentationMask, 0, 0, 320, 180);
        stage.setMask(maskCanvas);
      });
    }
    await segmenter.send({ image: camVideo });
  } catch {
    stage.state.ai.on = false;
    $("aiOn").checked = false;
    toast("AI cutout needs a network the first time.");
  } finally {
    segBusy = false;
  }
}

function bindDrop() {
  document.addEventListener("dragover", (ev) => {
    ev.preventDefault();
    document.body.classList.add("drop");
  });
  document.addEventListener("dragleave", () => document.body.classList.remove("drop"));
  document.addEventListener("drop", async (ev) => {
    ev.preventDefault();
    document.body.classList.remove("drop");
    const pad = ev.target.closest("[data-pad]");
    if (pad && ev.dataTransfer.files[0] && audio) {
      await audio.assignPad(pad.dataset.pad, ev.dataTransfer.files[0]);
      renderPads();
      toast("Pad updated.");
      return;
    }
    if (ev.target.closest("#sfxBank")) {
      const items = [...ev.dataTransfer.files].filter((file) => file.type.startsWith("audio") || /\.(mp3|wav|ogg|m4a)$/i.test(file.name));
      if (items.length) {
        await library.addFiles(items.map((file) => ({ file, path: `SFX/${file.name}` })));
        return;
      }
    }
    const file = ev.dataTransfer.files[0];
    if (file && file.type.startsWith("image") && stage) {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      stage.setUserBg(img);
      return;
    }
    if (library) await library.addDropItems(ev.dataTransfer);
  });
}

function bootReceive() {
  const video = $("programVideo");
  createOutputLink((state) => {
    yt = state.yt || "";
    if (yt) {
      mountYt(false);
      placeSlot(state.media || { x: 0.51, y: 0.12, w: 0.46, h: 0.72, active: true });
    } else {
      $("ytSlot").hidden = true;
    }
  }, (track) => {
    remote.addTrack(track);
    video.srcObject = remote;
    video.play().then(() => { $("wait").hidden = true; }).catch(() => { $("wait").textContent = "Click to start the program"; });
  }, (state) => {
    $("pillOut").classList.toggle("on", state === "connected");
  });
  video.onclick = () => video.play();
}

async function bootDirector() {
  stage = createStage($("view"), {
    onVerdictEnd() {
      const el = $("verdictAnnouncer");
      el.hidden = true;
      el.textContent = "";
    },
    onFps(fps) { $("fps").textContent = `${fps} FPS`; },
  });
  if (DEMO) {
    stage.state.song = { artist: "ARTIST NAME", title: "SONG TITLE", playing: true, progress: 0.42 };
    stage.state.meter = { gas: 7, trash: 3 };
  }
  stage.start();
  audio = await createAudio();
  try {
    mic = await createMic(audio);
    mic.setPreset("clean");
  } catch (err) {
    console.warn(err);
  }
  await audio.load();
  audio.songEl.addEventListener("timeupdate", () => {
    if (!stage || !current || !audio.songEl.duration) return;
    stage.state.song.progress = audio.songEl.currentTime / audio.songEl.duration;
  });
  audio.songEl.addEventListener("ended", playNext);
  audio.songEl.addEventListener("play", updateNow);
  audio.songEl.addEventListener("pause", updateNow);
  renderPads();
  renderScenes();
  renderFx();
  renderBgs();
  renderPresets();
  await restoreSettings();
  $("tickerInput").value = stage.state.ticker;
  if (DEMO) {
    stage.state.song = { artist: "ARTIST NAME", title: "SONG TITLE", playing: true, progress: 0.42 };
    stage.state.meter = { gas: 7, trash: 3 };
    stage.setScene("full");
  }
  updateNow();
  library = createLibrary(onLibrary, (text) => { $("libStatus").textContent = text; });
  bindChrome();
  if (!OUTPUT) {
    try { await library.restore(); } catch { /* permission */ }
  }
  if (!OUTPUT) {
    director = createDirectorLink(tracks, (state) => {
      $("pillOut").classList.toggle("on", state === "connected");
      if (state === "connected" && !duckedMonitor && $("monitorMix").checked) {
        duckedMonitor = true;
        $("monitorMix").checked = false;
        audio.setMonitor(false);
        if (yt) mountYt(true);
        toast("Program window has the mix.");
      }
    });
    setInterval(publish, 400);
  }
  setInterval(segLoop, 90);
  document.addEventListener("keydown", onKeys);
  bindDrop();
  refreshDevices().catch(() => {});
  window.__GOT = {
    classifyPath,
    stage,
    audio,
    library,
    get scene() { return stage.state.scene; },
    get verdict() { return stage.state.verdict; },
  };
}

document.addEventListener("pointerdown", () => arm());

if (RECEIVE) bootReceive();
else bootDirector().catch((err) => {
  console.error(err);
  toast("Live control failed to start");
});

if (!params.has("nosw") && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
