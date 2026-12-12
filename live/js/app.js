import { createStage, SCENES, BACKGROUNDS } from "./stage.js";
import { createAudio } from "./audio.js";
import { createMic } from "./mic.js";
import { createLibrary, classifyPath, fileOf } from "./library.js";
import { createDirectorLink, createOutputLink, directorBeat } from "./link.js";
import { idbGet, idbSet } from "./idb.js";
import { createStudio } from "./studio.js";
import { coverFromFile } from "./cover.js";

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
  ["leak", "Light leak"],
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
let phoneVideo = null;
let studio = null;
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
let savedMicId = "";
let savedOutId = "";
const remote = new MediaStream();
const LOCAL_APP = (location.hostname === "127.0.0.1" || location.hostname === "localhost") && params.has("nosw");

function toast(text, action) {
  const el = $("toast");
  if (!el) return;
  el.hidden = false;
  el.replaceChildren(document.createTextNode(text));
  if (action && action.label) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.onclick = () => action.run();
    el.append(button);
  }
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, action ? 8000 : 3200);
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
  applySink();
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
      stage.showSong();
      let art = null;
      try {
        if (row.cover) art = await fileOf(row.cover);
        if (!art) art = await coverFromFile(file);
      } catch { /* no art */ }
      if (art) {
        const img = new Image();
        img.src = URL.createObjectURL(art);
        stage.setCover(img);
      } else stage.setCover(null);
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

function fillDeviceSelect(id, list, kind, blank, saved) {
  const sel = $(id);
  if (!sel) return;
  const prev = saved || sel.value;
  sel.innerHTML = "";
  const first = document.createElement("option");
  first.value = "";
  first.textContent = blank;
  sel.appendChild(first);
  list.filter((d) => d.kind === kind).forEach((d, i) => {
    const opt = document.createElement("option");
    opt.value = d.deviceId;
    const fallback = kind === "videoinput" ? "Camera" : kind === "audiooutput" ? "Speakers" : "Mic";
    opt.textContent = d.label || `${fallback} ${i + 1}`;
    sel.appendChild(opt);
  });
  if (prev && ![...sel.options].some((opt) => opt.value === prev)) {
    const opt = document.createElement("option");
    opt.value = prev;
    opt.textContent = kind === "audiooutput" ? "Saved speakers" : "Saved microphone";
    sel.appendChild(opt);
  }
  if (prev) sel.value = prev;
}

async function refreshDevices() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  const list = await navigator.mediaDevices.enumerateDevices();
  fillDeviceSelect("camSelect", list, "videoinput", "Default", "");
  fillDeviceSelect("micSelect", list, "audioinput", "Default", savedMicId);
  fillDeviceSelect("micInput", list, "audioinput", "Default", savedMicId);
  fillDeviceSelect("outSelect", list, "audiooutput", "Default speakers", savedOutId);
  const out = $("outSelect");
  if (out && audio && !audio.sinkSupported) {
    out.disabled = true;
    const opt = out.querySelector("option");
    if (opt && !out.value) opt.textContent = "Default speakers";
  }
}

function chosenMicId() {
  return ($("micInput") && $("micInput").value) || ($("micSelect") && $("micSelect").value) || savedMicId || "";
}

function syncMicSelects(source) {
  const value = source ? source.value : chosenMicId();
  savedMicId = value;
  ["micSelect", "micInput"].forEach((id) => {
    const sel = $(id);
    if (sel && sel.value !== value) sel.value = value;
  });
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

function micAudioConstraints(id) {
  const processing = !!($("micProcessing") && $("micProcessing").checked);
  const audioConstraints = {
    echoCancellation: processing,
    noiseSuppression: processing,
    autoGainControl: processing,
    channelCount: { ideal: 2 },
  };
  if (!processing) audioConstraints.voiceIsolation = false;
  if (id) audioConstraints.deviceId = { exact: id };
  return audioConstraints;
}

async function startMic() {
  if (!mic) return;
  const id = chosenMicId();
  const processing = !!($("micProcessing") && $("micProcessing").checked);
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: micAudioConstraints(id), video: false });
  } catch (err) {
    if (processing) throw err;
    const audioConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    if (id) audioConstraints.deviceId = { exact: id };
    stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints, video: false });
  }
  await mic.setStream(stream);
  $("pillMic").classList.add("on");
  await refreshDevices();
  syncMicSelects();
}

function shareAudioConstraints() {
  return {
    suppressLocalAudioPlayback: true,
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
  };
}

function pickShareSource(sources) {
  const dialog = $("shareDialog");
  const grid = $("shareGrid");
  grid.innerHTML = "";
  return new Promise((resolve) => {
    sources.forEach((source) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "share-choice";
      const img = document.createElement("img");
      img.alt = "";
      img.src = source.thumb || "";
      const label = document.createElement("span");
      label.textContent = source.app ? `${source.name} (this app)` : source.name;
      button.append(img, label);
      button.onclick = () => {
        dialog.close();
        resolve({
          id: source.id,
          audio: $("shareAudio").checked,
        });
      };
      grid.appendChild(button);
    });
    $("shareCancel").onclick = () => {
      dialog.close();
      resolve(null);
    };
    dialog.showModal();
  });
}

async function shareScreen() {
  let stream;
  const audioOn = !$("shareAudio") || $("shareAudio").checked;
  if (window.gotDesktop && window.gotDesktop.listSources) {
    const sources = await window.gotDesktop.listSources();
    const pick = await pickShareSource(sources);
    if (!pick) return;
    pick.audio = audioOn && pick.audio !== false ? $("shareAudio").checked : false;
    await window.gotDesktop.armShare({ id: pick.id, audio: $("shareAudio").checked });
  }
  const display = {
    video: true,
    audio: audioOn ? shareAudioConstraints() : false,
    selfBrowserSurface: "exclude",
    systemAudio: audioOn ? "include" : "exclude",
  };
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(display);
  } catch (err) {
    if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) throw err;
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  }
  if (!screenVideo) {
    screenVideo = document.createElement("video");
    screenVideo.muted = true;
    screenVideo.playsInline = true;
  }
  screenVideo.srcObject = stream;
  await screenVideo.play();
  stage.setMedia(screenVideo);
  if (screenNode) {
    try { screenNode.disconnect(); } catch { /* */ }
    screenNode = null;
  }
  if (stream.getAudioTracks().length && audio.screenGain) {
    screenNode = audio.ctx.createMediaStreamSource(new MediaStream(stream.getAudioTracks()));
    screenNode.connect(audio.screenGain);
    audio.setScreenMonitor(!!($("screenMonitor") && $("screenMonitor").checked));
  }
  yt = "";
  $("ytSlot").hidden = true;
  if (!["split", "pip"].includes(stage.state.scene)) cutScene("split");
  const videoTrack = stream.getVideoTracks()[0];
  if (videoTrack) {
    videoTrack.addEventListener("ended", () => {
      stage.setMedia(null);
      if (screenNode) {
        try { screenNode.disconnect(); } catch { /* */ }
        screenNode = null;
      }
    });
  }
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
      fileNode.connect(audio.screenGain || audio.musicGain);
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

function programUrl() {
  const url = new URL(location.href);
  url.searchParams.set("output", "1");
  if (params.has("nosw") || window.gotDesktop || LOCAL_APP) url.searchParams.set("nosw", "1");
  return url;
}

function controlRoomUrl() {
  const url = new URL(location.href);
  url.searchParams.delete("output");
  url.hash = "";
  return url;
}

function openProgram() {
  const url = programUrl().toString();
  const opened = window.open(url, "got-program", "popup,width=1280,height=720");
  if (window.gotDesktop || LOCAL_APP) return;
  if (!opened) toast(`Allow pop-ups, or paste the program page into OBS. ${url}`);
}

function openControlRoom(ev) {
  if (ev) {
    ev.preventDefault();
    ev.stopPropagation();
  }
  const url = controlRoomUrl().toString();
  if (window.obsstudio) {
    $("waitText").textContent = "This is the OBS output.";
    $("waitHint").textContent = `Open the control room on the show PC, then come back to this page. ${url}`;
    return;
  }
  if (window.gotDesktop || LOCAL_APP) {
    $("waitText").textContent = "The main window is the control room.";
    $("waitHint").textContent = "Leave this window as the program output for OBS.";
    return;
  }
  const opened = window.open(url, "got-control");
  if (!opened) location.assign(url);
}

async function applySink() {
  if (!audio || !$("outSelect") || !$("outSelect").value || !audio.sinkSupported) return;
  try { await audio.setOutputDevice($("outSelect").value); }
  catch (err) { console.warn(err); }
}

function saveAudioPrefs() {
  const prefs = {
    micId: chosenMicId(),
    outId: $("outSelect") ? $("outSelect").value : "",
    processing: !!($("micProcessing") && $("micProcessing").checked),
    micMonitor: !!($("micMonitor") && $("micMonitor").checked),
    room: !$("monitorMix") || $("monitorMix").checked,
    master: Number($("masterVol").value),
    music: Number($("musicVol").value),
    pads: Number($("padsVol").value),
    mic: Number($("micVol").value),
  };
  savedMicId = prefs.micId;
  savedOutId = prefs.outId;
  idbSet("kv", "audioPrefs", prefs).catch(() => {});
}

async function restoreAudioPrefs() {
  const saved = await idbGet("kv", "audioPrefs").catch(() => null);
  if (!saved) return;
  savedMicId = saved.micId || "";
  savedOutId = saved.outId || "";
  if ($("micProcessing")) $("micProcessing").checked = !!saved.processing;
  if ($("micMonitor")) $("micMonitor").checked = !!saved.micMonitor;
  if ($("monitorMix") && saved.room != null) $("monitorMix").checked = !!saved.room;
  if (saved.master != null) $("masterVol").value = saved.master;
  if (saved.music != null) $("musicVol").value = saved.music;
  if (saved.pads != null) $("padsVol").value = saved.pads;
  if (saved.mic != null) $("micVol").value = saved.mic;
  audio.setMaster(Number($("masterVol").value));
  audio.setMusic(Number($("musicVol").value));
  audio.setPads(Number($("padsVol").value));
  audio.setMic(Number($("micVol").value));
  audio.setMonitor($("monitorMix").checked);
  audio.setMicMonitor($("micMonitor").checked);
  $("micWarn").hidden = !$("micMonitor").checked;
  await refreshDevices();
}

function paintMeters() {
  if (audio && audio.levels) {
    const levels = audio.levels();
    const paint = (id, value) => {
      const el = $(id);
      if (!el) return;
      const amount = Math.max(0, Math.min(1, value || 0));
      el.style.width = `${Math.round(amount * 100)}%`;
      el.style.background = amount > 0.92 ? "#ff1a00" : amount > 0.72 ? "#f5c525" : "#3dd68c";
    };
    paint("meterMic", levels.mic);
    paint("meterMusic", levels.music);
    paint("meterSfx", levels.sfx);
    paint("meterProgram", levels.program);
    if (stage) stage.state.beat = Math.min(1, (levels.music || 0) * 1.6);
  }
  requestAnimationFrame(paintMeters);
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
      stage.state.beatOn = $("beatBg") ? $("beatBg").checked : true;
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
  $("masterVol").oninput = () => { audio.setMaster(Number($("masterVol").value)); saveAudioPrefs(); };
  $("musicVol").oninput = () => { audio.setMusic(Number($("musicVol").value)); saveAudioPrefs(); };
  $("padsVol").oninput = () => { audio.setPads(Number($("padsVol").value)); saveAudioPrefs(); };
  $("micVol").oninput = () => { audio.setMic(Number($("micVol").value)); saveAudioPrefs(); };
  $("monitorMix").onchange = () => { audio.setMonitor($("monitorMix").checked); saveAudioPrefs(); };
  $("gateSlider").oninput = () => { if (mic) mic.setGate(Number($("gateSlider").value)); };
  $("micMonitor").onchange = () => {
    const on = $("micMonitor").checked;
    $("micWarn").hidden = !on;
    audio.setMicMonitor(on);
    saveAudioPrefs();
  };
  $("micProcessing").onchange = () => {
    saveAudioPrefs();
    if ($("pillMic").classList.contains("on")) startMic().catch((err) => toast(err.message || "Mic blocked"));
  };
  const onMicPick = (ev) => {
    syncMicSelects(ev.target);
    saveAudioPrefs();
    if ($("pillMic").classList.contains("on")) startMic().catch((err) => toast(err.message || "Mic blocked"));
  };
  $("micSelect").onchange = onMicPick;
  if ($("micInput")) $("micInput").onchange = onMicPick;
  $("outSelect").onchange = async () => {
    savedOutId = $("outSelect").value;
    saveAudioPrefs();
    try { await audio.setOutputDevice($("outSelect").value); }
    catch (err) { toast(err.message || "Could not switch speakers"); }
  };
  $("btnDevices").onclick = () => refreshDevices().catch(() => {});
  if ($("transition")) {
    $("transition").onchange = () => { stage.state.transition = $("transition").value; };
  }
  if ($("frameStyle")) {
    $("frameStyle").onchange = () => { stage.state.frame = $("frameStyle").value; };
  }
  if ($("beatBg")) {
    $("beatBg").onchange = () => { stage.state.beatOn = $("beatBg").checked; };
  }
  if ($("songCardOn")) {
    $("songCardOn").onchange = () => { stage.state.songCard = $("songCardOn").checked; };
  }
  if ($("songCardSec")) {
    $("songCardSec").oninput = () => { stage.state.songCardSec = Number($("songCardSec").value) || 0; };
  }
  if ($("screenMonitor")) {
    $("screenMonitor").onchange = () => audio.setScreenMonitor($("screenMonitor").checked);
  }
  document.querySelectorAll("[data-paste]").forEach((button) => {
    button.onclick = async () => {
      try {
        const text = await navigator.clipboard.readText();
        const input = $(button.dataset.paste);
        if (!input) return;
        input.focus();
        input.value = text;
        input.dispatchEvent(new Event("change"));
      } catch {
        toast("Allow clipboard paste, or use Ctrl+V.");
      }
    };
  });
  const pushCrop = () => {
    const crop = {
      x: Number($("cropX").value),
      y: Number($("cropY").value),
      w: Number($("cropW").value),
      h: Number($("cropH").value),
    };
    if (crop.x + crop.w > 1) crop.w = Math.max(0.1, 1 - crop.x);
    if (crop.y + crop.h > 1) crop.h = Math.max(0.1, 1 - crop.y);
    stage.state.crop = crop;
    const box = $("cropBox");
    if (box) {
      box.style.left = `${crop.x * 100}%`;
      box.style.top = `${crop.y * 100}%`;
      box.style.width = `${crop.w * 100}%`;
      box.style.height = `${crop.h * 100}%`;
    }
  };
  ["cropX", "cropY", "cropW", "cropH"].forEach((id) => { if ($(id)) $(id).oninput = pushCrop; });
  const pad = $("cropPad");
  if (pad) {
    let drag = null;
    pad.addEventListener("pointerdown", (ev) => {
      const rect = pad.getBoundingClientRect();
      drag = { x: (ev.clientX - rect.left) / rect.width, y: (ev.clientY - rect.top) / rect.height };
      pad.setPointerCapture(ev.pointerId);
    });
    pad.addEventListener("pointermove", (ev) => {
      if (!drag) return;
      const rect = pad.getBoundingClientRect();
      const x = (ev.clientX - rect.left) / rect.width;
      const y = (ev.clientY - rect.top) / rect.height;
      const crop = stage.state.crop;
      crop.x = Math.max(0, Math.min(0.9, crop.x + (x - drag.x)));
      crop.y = Math.max(0, Math.min(0.9, crop.y + (y - drag.y)));
      drag = { x, y };
      $("cropX").value = String(crop.x);
      $("cropY").value = String(crop.y);
      pushCrop();
    });
    pad.addEventListener("pointerup", () => { drag = null; });
  }
  $("btnOut").onclick = () => openProgram();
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

function attachPhone(stream) {
  if (!phoneVideo) {
    phoneVideo = document.createElement("video");
    phoneVideo.muted = true;
    phoneVideo.playsInline = true;
    phoneVideo.autoplay = true;
  }
  phoneVideo.srcObject = stream;
  return phoneVideo.play().then(() => {
    stage.setPhone(phoneVideo);
    if (!["split", "duo", "pip"].includes(stage.state.scene)) stage.setScene("duo");
    markScene();
    $("pillPhone").classList.add("on");
    $("phoneStatus").textContent = "Phone camera is live beside the laptop camera.";
  });
}

async function startPhone() {
  await loadScript("js/vendor/peerjs.min.js");
  let id = "";
  try { id = sessionStorage.getItem("got-phone-peer") || ""; } catch { /* */ }
  if (!id) id = `got${Math.random().toString(36).slice(2, 8)}`;
  const peer = new window.Peer(id, {
    config: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
  });
  const publish = () => {
    try { sessionStorage.setItem("got-phone-peer", peer.id); } catch { /* */ }
    const url = new URL("cam/", new URL("./", location.href));
    url.searchParams.set("peer", peer.id);
    $("phoneCode").textContent = peer.id;
    drawQr(url.toString());
    $("phoneStatus").textContent = "Phone is ready. It joins beside the laptop camera.";
  };
  peer.on("open", publish);
  peer.on("disconnected", () => {
    $("phoneStatus").textContent = "Phone link dropped. Reconnecting the code…";
    peer.reconnect();
  });
  peer.on("call", (call) => {
    let answer = undefined;
    try {
      const dest = audio.ctx.createMediaStreamDestination();
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      answer = dest.stream;
    } catch { /* answer with no media */ }
    call.answer(answer);
    call.on("stream", (stream) => {
      attachPhone(stream).catch(() => toast("Phone picture would not start."));
    });
    call.on("close", () => {
      stage.setPhone(null);
      $("pillPhone").classList.remove("on");
      $("phoneStatus").textContent = "Phone hung up. The laptop camera is still yours. Connect again with the same code.";
    });
    call.on("error", () => {
      $("phoneStatus").textContent = "Phone call failed. Leave this page open and try the code again.";
    });
  });
  peer.on("error", (err) => {
    if (err && err.type === "unavailable-id") {
      try { sessionStorage.removeItem("got-phone-peer"); } catch { /* */ }
      toast("That phone code was taken. Create the link again.");
      return;
    }
    toast("Phone link needs a network.");
  });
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
  renderClips(data.videos || []);
}

function renderClips(rows) {
  const root = $("clipList");
  const empty = $("clipEmpty");
  if (!root) return;
  if (empty) empty.hidden = rows.length > 0;
  root.innerHTML = "";
  rows.forEach((row) => {
    const line = document.createElement("div");
    line.className = "song";
    const name = document.createElement("span");
    name.textContent = row.name;
    const stageBtn = document.createElement("button");
    stageBtn.type = "button";
    stageBtn.className = "mini";
    stageBtn.textContent = "On stage";
    stageBtn.onclick = () => showVideoFile(row.file, "stage");
    const bgBtn = document.createElement("button");
    bgBtn.type = "button";
    bgBtn.className = "mini";
    bgBtn.textContent = "Background";
    bgBtn.onclick = () => showVideoFile(row.file, "bg");
    line.append(name, stageBtn, bgBtn);
    root.appendChild(line);
  });
}

async function showVideoFile(file, mode) {
  if (!file || !stage) return;
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.loop = true;
  video.muted = mode === "bg";
  video.playsInline = true;
  await video.play();
  if (mode === "bg") {
    stage.state.beatOn = $("beatBg") ? $("beatBg").checked : true;
    stage.setUserBg(video);
    return;
  }
  if (!fileVideo) {
    fileVideo = video;
    if (audio) {
      fileNode = audio.ctx.createMediaElementSource(fileVideo);
      fileNode.connect(audio.screenGain || audio.musicGain);
    }
  } else {
    fileVideo.src = url;
    await fileVideo.play();
  }
  if (mode !== "bg") fileVideo.muted = true;
  stage.setMedia(fileVideo);
  if (!["split", "pip"].includes(stage.state.scene)) cutScene("split");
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
      const base = new URL("vendor/mediapipe/", new URL("./", location.href));
      await loadScript(new URL("selfie_segmentation.js", base).href);
      const Ctor = window.SelfieSegmentation;
      if (!Ctor) throw new Error("AI model unavailable");
      segmenter = new Ctor({
        locateFile: (file) => new URL(file, base).href,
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
    const files = [...ev.dataTransfer.files];
    const videos = files.filter((item) => item.type.startsWith("video") || /\.(mp4|webm|mov|mkv|m4v)$/i.test(item.name));
    const audios = files.filter((item) => item.type.startsWith("audio") || /\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(item.name));
    if (videos.length && library) {
      await library.addVideos(videos);
      await showVideoFile(videos[0], "stage");
      toast(videos.length === 1 ? "Video saved and put on stage." : `${videos.length} videos saved. The first is on stage.`);
    }
    if (audios.length && library) {
      const before = new Set(library.state.songs.map((row) => `${row.artist}|${row.title}`));
      await library.addFiles(audios.map((item) => ({ file: item, path: `Songs/Dropped/${item.name}` })));
      library.state.songs.filter((row) => !before.has(`${row.artist}|${row.title}`)).forEach((row) => queue.push(row));
      renderQueue();
      toast(`${audios.length} song${audios.length === 1 ? "" : "s"} added to the queue.`);
      return;
    }
    const file = files[0];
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
  const wait = $("wait");
  const text = $("waitText");
  const hint = $("waitHint");
  let havePicture = false;
  $("btnOpenControl").addEventListener("click", openControlRoom);
  function paint(status, info) {
    const seen = info && info.age < 2500;
    $("pillOut").classList.toggle("on", status === "connected");
    const liveVideo = remote.getVideoTracks().some((track) => track.readyState === "live");
    if (status === "connected" && (liveVideo || video.videoWidth)) {
      const playing = video.play();
      if (playing && playing.then) {
        playing.then(() => {
          havePicture = true;
          wait.hidden = true;
        }).catch(() => {
          text.textContent = "Click the picture to start the program.";
          hint.textContent = "";
          wait.hidden = false;
        });
      }
      if (!video.paused) {
        havePicture = true;
        wait.hidden = true;
        return;
      }
    }
    if (havePicture && status === "connected") {
      wait.hidden = true;
      return;
    }
    wait.hidden = false;
    if (status === "busy") {
      text.textContent = "Another program window is already connected.";
      hint.textContent = "Close the other program view, then this one will connect.";
      return;
    }
    if (seen || status === "connecting" || status === "connected") {
      text.textContent = status === "connected"
        ? "Control room connected. Click the picture if it stays black."
        : "Control room found. Connecting the program…";
      hint.textContent = "Leave this window open for OBS. The control room is the other window.";
      return;
    }
    text.textContent = "No control room is open.";
    hint.textContent = "Open the control room in this browser, then keep this page as the program output.";
  }
  function showPicture() {
    video.play().then(() => {
      if (video.videoWidth || remote.getVideoTracks().some((track) => track.readyState === "live")) {
        havePicture = true;
        wait.hidden = true;
      }
    }).catch(() => {
      text.textContent = "Click the picture to start the program.";
      hint.textContent = "";
      wait.hidden = false;
    });
  }
  createOutputLink((state) => {
    yt = state.yt || "";
    if (yt) {
      mountYt(false);
      placeSlot(state.media || { x: 0.51, y: 0.12, w: 0.46, h: 0.72, active: true });
    } else if ($("ytSlot")) {
      $("ytSlot").hidden = true;
    }
  }, (track) => {
    remote.addTrack(track);
    if (video.srcObject !== remote) video.srcObject = remote;
    if (track.kind === "video") showPicture();
    else video.play().catch(() => {});
  }, paint);
  video.onclick = () => showPicture();
  paint("waiting", { age: Infinity });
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
  await restoreAudioPrefs();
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
    try { await library.restoreDrops(); } catch { /* */ }
  }
  if (!OUTPUT) {
    let announced = false;
    director = createDirectorLink(tracks, (state) => {
      $("pillOut").classList.toggle("on", state === "connected");
      if (state === "connected" && !announced) {
        announced = true;
        if (yt) mountYt(true);
        toast("Program window has the mix.");
      }
      if (state === "disconnected" || state === "failed" || state === "closed") announced = false;
    });
    setInterval(() => {
      directorBeat();
      publish();
    }, 400);
    const obs = $("obsUrl");
    if (obs) {
      obs.hidden = false;
      obs.textContent = window.gotDesktop && window.gotDesktop.obsUrl
        ? `OBS browser source: ${window.gotDesktop.obsUrl}`
        : `Program page: ${programUrl()} . Open that in this browser. For an OBS browser source, use the desktop app address on the Sound tab of that app.`;
    }
    try {
      if (sessionStorage.getItem("got-live-bounce") === "1") {
        sessionStorage.removeItem("got-live-bounce");
        toast("This window stays the control room. Allow pop-ups for the program window, or paste the program page into OBS.");
      }
    } catch { /* */ }
    paintMeters();
    if ($("btnRecord")) {
      studio = createStudio({
        audio,
        stage,
        toast,
        canvas: $("view"),
      });
      studio.bind();
    }
  }
  setInterval(segLoop, 90);
  document.addEventListener("keydown", onKeys);
  bindDrop();
  refreshDevices().catch(() => {});
  window.__GOT = {
    classifyPath,
    stage,
    audio,
    mic,
    library,
    get scene() { return stage.state.scene; },
    get verdict() { return stage.state.verdict; },
  };
}

document.addEventListener("pointerdown", () => arm());

const hijackedOutput = OUTPUT && (() => {
  try { return sessionStorage.getItem("got-live-role") === "control"; }
  catch { return false; }
})();

if (hijackedOutput) {
  const back = controlRoomUrl();
  try { sessionStorage.setItem("got-live-bounce", "1"); } catch { /* */ }
  location.replace(back.href);
} else if (RECEIVE) bootReceive();
else bootDirector().catch((err) => {
  console.error(err);
  toast("Live control failed to start");
});

function watchServiceWorker() {
  if (window.gotDesktop || LOCAL_APP || params.has("nosw") || !("serviceWorker" in navigator)) return;
  let reloadWhenControlled = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadWhenControlled) location.reload();
  });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    const offer = (worker) => {
      if (!worker || !navigator.serviceWorker.controller || !$("updateBar")) return;
      $("updateBar").hidden = false;
      $("btnUpdate").onclick = () => {
        reloadWhenControlled = true;
        worker.postMessage("skip-waiting");
      };
    };
    if (reg.waiting) offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const worker = reg.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state === "installed") offer(worker);
      });
    });
    if (!navigator.serviceWorker.controller) {
      const worker = reg.installing || reg.waiting;
      if (worker) worker.postMessage("skip-waiting");
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reg.update().catch(() => {});
    });
  }).catch(() => {});
}

watchServiceWorker();
