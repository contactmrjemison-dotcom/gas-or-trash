import { idbGet, idbSet } from "./idb.js";

const KEYS = "got-live-stream-keys";

function loadKeys() {
  try { return JSON.parse(localStorage.getItem(KEYS) || "{}"); }
  catch { return {}; }
}

function saveKeys(keys) {
  localStorage.setItem(KEYS, JSON.stringify(keys));
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function gradeFilter(grade) {
  const b = Number(grade.brightness ?? 1);
  const c = Number(grade.contrast ?? 1);
  const s = Number(grade.saturation ?? 1);
  const warm = Number(grade.warmth ?? 0);
  const sepia = Math.max(0, warm) * 0.35;
  const cool = Math.max(0, -warm);
  return `brightness(${b}) contrast(${c}) saturate(${s + cool * 0.4}) sepia(${sepia}) hue-rotate(${cool * -12}deg)`;
}

async function blobDuration(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = url;
    await new Promise((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Could not read that recording"));
    });
    return video.duration || 0;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function recordStream(stream, ms) {
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
    ? "video/webm;codecs=vp8,opus"
    : "video/webm";
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  const chunks = [];
  rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  const done = new Promise((resolve) => { rec.onstop = () => resolve(new Blob(chunks, { type: mime })); });
  rec.start(250);
  return {
    stop() {
      if (rec.state !== "inactive") rec.stop();
      return done;
    },
    push() {},
  };
}

export function createStudio({ audio, stage, toast, canvas, getExtraVideo }) {
  let recording = null;
  let whip = null;
  let desktopLive = false;
  const clips = [];
  let activeId = "";

  function keysFromForm() {
    return {
      youtube: $("ytKey").value.trim(),
      facebook: $("fbKey").value.trim(),
      custom: $("rtmpUrl").value.trim(),
      whip: $("whipUrl").value.trim(),
    };
  }

  function $(id) { return document.getElementById(id); }

  function programStream() {
    const video = canvas.captureStream(30).getVideoTracks()[0];
    const sound = audio.programTrack();
    const stream = new MediaStream();
    if (video) stream.addTrack(video);
    if (sound) stream.addTrack(sound);
    return stream;
  }

  function destinations(keys) {
    const list = [];
    if (keys.youtube) list.push(`rtmp://a.rtmp.youtube.com/live2/${keys.youtube}`);
    if (keys.facebook) list.push(`rtmps://live-api-s.facebook.com:443/rtmp/${keys.facebook}`);
    if (keys.custom) list.push(keys.custom);
    return list;
  }

  async function indexRecs() {
    return (await idbGet("kv", "rec-index").catch(() => null)) || [];
  }

  async function remember(rec) {
    await idbSet("blobs", `rec:${rec.id}`, rec);
    const index = [rec.id, ...(await indexRecs()).filter((id) => id !== rec.id)].slice(0, 8);
    await idbSet("kv", "rec-index", index);
    await renderList();
  }

  async function renderList() {
    const sel = $("recList");
    if (!sel) return;
    const index = await indexRecs();
    sel.innerHTML = "";
    for (const id of index) {
      const rec = await idbGet("blobs", `rec:${id}`).catch(() => null);
      if (!rec) continue;
      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = rec.name;
      sel.appendChild(opt);
    }
    if (activeId) sel.value = activeId;
  }

  async function startRecord() {
    if (recording) return;
    const stream = programStream();
    const main = await recordStream(stream);
    const stems = {};
    if ($("recStems") && $("recStems").checked && audio.stemTracks) {
      const tracks = audio.stemTracks();
      for (const name of ["mic", "music", "sfx"]) {
        if (!tracks[name]) continue;
        stems[name] = await recordStream(new MediaStream([tracks[name]]));
      }
    }
    recording = { main, stems, started: Date.now() };
    $("btnRecord").textContent = "Stop recording";
    toast("Recording the program mix.");
  }

  async function stopRecord() {
    if (!recording) return;
    const { main, stems, started } = recording;
    recording = null;
    $("btnRecord").textContent = "Record program";
    const program = await main.stop();
    const extra = {};
    for (const name of Object.keys(stems)) extra[name] = await stems[name].stop();
    const id = `r${Date.now().toString(36)}`;
    const rec = {
      id,
      name: new Date(started).toLocaleString(),
      created: started,
      duration: await blobDuration(program).catch(() => (Date.now() - started) / 1000),
      program,
      stems: extra,
    };
    activeId = id;
    clips.splice(0, clips.length, { id, in: 0, out: rec.duration || 0, transition: "cut" });
    await remember(rec);
    await loadPreview(id);
    if (window.gotDesktop && window.gotDesktop.saveRecording) {
      const pack = async (blob) => (blob ? new Uint8Array(await blob.arrayBuffer()) : null);
      const saved = await window.gotDesktop.saveRecording({
        program: await pack(program),
        stems: {
          mic: await pack(extra.mic),
          music: await pack(extra.music),
          sfx: await pack(extra.sfx),
        },
        name: `show-${new Date(started).toISOString().replace(/[:.]/g, "-")}`,
      });
      const where = saved && (saved.programPath || saved.dir);
      toast(where ? `Saved ${where}` : "Recording saved.", where ? {
        label: "Open folder",
        run: () => window.gotDesktop.openRecordings(),
      } : null);
      return;
    }
    toast("Recording saved in this browser. The Windows app also writes MP4s to the Desktop folder.");
  }

  async function loadPreview(id) {
    const video = $("editVideo");
    if (!video) return;
    let rec = null;
    if (String(id).startsWith("disk:") && window.gotDesktop && window.gotDesktop.readRecording) {
      const name = String(id).slice(5);
      const bytes = await window.gotDesktop.readRecording(name);
      const type = /\.mp4$/i.test(name) ? "video/mp4" : "application/octet-stream";
      rec = { id, name, duration: 0, program: new Blob([new Uint8Array(bytes)], { type }) };
      rec.duration = await blobDuration(rec.program).catch(() => 0);
    } else {
      rec = await idbGet("blobs", `rec:${id}`).catch(() => null);
    }
    if (!rec) return;
    activeId = id;
    if (!clips.length || clips[0].id !== id) clips.splice(0, clips.length, { id, in: 0, out: rec.duration || 0, transition: "cut" });
    video.src = URL.createObjectURL(rec.program);
    $("trimIn").max = String(rec.duration || 1);
    $("trimOut").max = String(rec.duration || 1);
    $("trimIn").value = String(clips[0].in || 0);
    $("trimOut").value = String(clips[0].out || rec.duration || 0);
    paintGrade();
  }

  function paintGrade() {
    const video = $("editVideo");
    if (!video) return;
    video.style.filter = gradeFilter(currentGrade());
  }

  function currentGrade() {
    const preset = $("gradePreset").value;
    const base = { brightness: 1, contrast: 1, saturation: 1, warmth: 0 };
    if (preset === "warm") base.warmth = 0.8;
    if (preset === "bleach") { base.saturation = 0.45; base.contrast = 1.15; }
    if (preset === "noir") { base.saturation = 0; base.contrast = 1.2; }
    if (preset === "neon") { base.saturation = 1.5; base.brightness = 1.05; }
    base.brightness = Number($("gradeBright").value);
    base.contrast = Number($("gradeContrast").value);
    base.saturation = Number($("gradeSat").value);
    if (preset !== "none") base.warmth += Number($("gradeWarm").value) - 0;
    else base.warmth = Number($("gradeWarm").value);
    return base;
  }

  function applyTrimToClip() {
    if (!clips.length) return;
    clips[0].in = Number($("trimIn").value) || 0;
    clips[0].out = Number($("trimOut").value) || clips[0].in + 0.1;
    clips[0].transition = $("clipTransition").value;
    if (clips[0].out <= clips[0].in) clips[0].out = clips[0].in + 0.1;
  }

  function splitClip() {
    const video = $("editVideo");
    if (!clips.length || !video) return;
    applyTrimToClip();
    const at = video.currentTime;
    const clip = clips[0];
    if (at <= clip.in + 0.2 || at >= clip.out - 0.2) {
      toast("Move the playhead inside the clip, then split.");
      return;
    }
    const second = { id: clip.id, in: at, out: clip.out, transition: $("clipTransition").value };
    clip.out = at;
    clips.splice(1, 0, second);
    toast("Split into two clips.");
  }

  async function renderTimeline({ vertical = false } = {}) {
    applyTrimToClip();
    if (!clips.length) throw new Error("Record something first.");
    const width = vertical ? 720 : 1280;
    const height = vertical ? 1280 : 720;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d");
    const video = document.createElement("video");
    video.playsInline = true;
    video.muted = true;
    const stream = out.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp8") ? "video/webm;codecs=vp8" : "video/webm" });
    const chunks = [];
    rec.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
    const done = new Promise((resolve) => { rec.onstop = () => resolve(new Blob(chunks, { type: "video/webm" })); });
    rec.start(200);
    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      const stored = await idbGet("blobs", `rec:${clip.id}`);
      if (!stored) continue;
      video.src = URL.createObjectURL(stored.program);
      await new Promise((resolve, reject) => {
        video.onloadeddata = () => resolve();
        video.onerror = () => reject(new Error("Playback failed"));
      });
      video.currentTime = clip.in;
      await new Promise((resolve) => { video.onseeked = () => resolve(); });
      await video.play();
      const filter = gradeFilter(currentGrade());
      await new Promise((resolve) => {
        const draw = () => {
          if (video.currentTime >= clip.out || video.ended) {
            resolve();
            return;
          }
          ctx.filter = filter;
          ctx.fillStyle = "#000";
          ctx.fillRect(0, 0, width, height);
          if (vertical) {
            const side = video.videoHeight * (9 / 16);
            const sx = Math.max(0, (video.videoWidth - side) / 2);
            ctx.drawImage(video, sx, 0, side, video.videoHeight, 0, 0, width, height);
          } else {
            ctx.drawImage(video, 0, 0, width, height);
          }
          if (i > 0 && video.currentTime - clip.in < 0.35 && clip.transition !== "cut") {
            ctx.filter = "none";
            ctx.fillStyle = clip.transition === "glitch" ? "rgba(255,26,0,.35)" : "rgba(0,0,0,.45)";
            const k = (video.currentTime - clip.in) / 0.35;
            if (clip.transition === "wipe") ctx.fillRect(0, 0, width * (1 - k), height);
            else ctx.fillRect(0, 0, width, height);
          }
          requestAnimationFrame(draw);
        };
        draw();
      });
      video.pause();
    }
    rec.stop();
    return done;
  }

  async function exportCut(vertical) {
    applyTrimToClip();
    if (!clips.length) throw new Error("Record something first.");
    const magic = !!($("magicAudio") && $("magicAudio").checked);
    toast(vertical ? "Making the vertical clip…" : "Exporting…");
    if (clips.length === 1 && window.gotDesktop && window.gotDesktop.exportMp4) {
      const stored = await idbGet("blobs", `rec:${clips[0].id}`);
      const bytes = new Uint8Array(await stored.program.arrayBuffer());
      const saved = await window.gotDesktop.exportMp4(bytes, {
        magic,
        vertical,
        ss: clips[0].in,
        to: clips[0].out,
      });
      toast(saved ? "MP4 saved." : "Export canceled.");
      return;
    }
    const blob = await renderTimeline({ vertical });
    const name = vertical ? "gas-or-trash-vertical.webm" : "gas-or-trash-edit.webm";
    if (window.gotDesktop && window.gotDesktop.exportMp4) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const saved = await window.gotDesktop.exportMp4(bytes, { magic, vertical });
      toast(saved ? "MP4 saved." : "Export canceled.");
      return;
    }
    downloadBlob(blob, name);
    toast("Saved a WebM. The Windows app writes an MP4 with magic audio.");
  }

  function openThumb() {
    const src = canvas;
    const thumb = $("thumbCanvas");
    const ctx = thumb.getContext("2d");
    ctx.fillStyle = "#070406";
    ctx.fillRect(0, 0, 1280, 720);
    try { ctx.drawImage(src, 0, 0, 1280, 720); } catch { /* */ }
    paintThumb();
    $("thumbDialog").showModal();
  }

  function paintThumb() {
    const thumb = $("thumbCanvas");
    const ctx = thumb.getContext("2d");
    ctx.drawImage(canvas, 0, 0, 1280, 720);
    const title = $("thumbTitle").value || "GAS OR TRASH";
    const sub = $("thumbSub").value || "";
    ctx.fillStyle = "rgba(7,4,6,.72)";
    ctx.fillRect(0, 520, 1280, 200);
    ctx.fillStyle = "#ffe14a";
    ctx.font = "92px Anton, Impact, sans-serif";
    ctx.fillText(title, 48, 620);
    ctx.fillStyle = "#f6e8c3";
    ctx.font = "36px Bebas Neue, Impact, sans-serif";
    ctx.fillText(sub, 48, 670);
    const sticker = $("thumbSticker").value;
    if (sticker && sticker !== "none") {
      ctx.font = "120px Anton, Impact, sans-serif";
      ctx.fillStyle = sticker === "GAS" ? "#ff4d00" : "#d5d8de";
      ctx.fillText(sticker, 980, 180);
    }
  }

  async function startWhip(url, stream) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await new Promise((resolve) => {
      if (pc.iceGatheringState === "complete") resolve();
      else {
        pc.addEventListener("icegatheringstatechange", () => {
          if (pc.iceGatheringState === "complete") resolve();
        });
        setTimeout(resolve, 2000);
      }
    });
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/sdp" },
      body: pc.localDescription.sdp,
    });
    if (!res.ok) throw new Error(`WHIP answered ${res.status}`);
    await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });
    return pc;
  }

  async function goLive() {
    const keys = keysFromForm();
    saveKeys(keys);
    const urls = destinations(keys);
    const stream = programStream();
    if (window.gotDesktop && window.gotDesktop.startRtmp && urls.length) {
      await window.gotDesktop.startRtmp(urls);
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : "video/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000, audioBitsPerSecond: 160_000 });
      rec.ondataavailable = async (ev) => {
        if (!ev.data || !ev.data.size || !desktopLive) return;
        const bytes = new Uint8Array(await ev.data.arrayBuffer());
        window.gotDesktop.pushRtmp(bytes);
      };
      rec.start(200);
      desktopLive = true;
      whip = { stop() { rec.stop(); window.gotDesktop.stopRtmp(); } };
      $("liveStatus").textContent = `Desktop encoder is pushing ${urls.length} destination${urls.length === 1 ? "" : "s"}.`;
      $("btnGoLive").textContent = "Stop stream";
      return;
    }
    if (keys.whip) {
      const pc = await startWhip(keys.whip, stream);
      whip = { stop() { pc.close(); } };
      desktopLive = false;
      $("liveStatus").textContent = "WHIP is connected. This browser can send one WHIP ingest, not a raw RTMP key.";
      $("btnGoLive").textContent = "Stop stream";
      return;
    }
    if (urls.length && !window.gotDesktop) {
      throw new Error("RTMP keys need the Windows app. In the browser, paste a WHIP URL or pair this phone to the desktop.");
    }
    throw new Error("Add a stream key or a WHIP URL first.");
  }

  async function stopLive() {
    desktopLive = false;
    if (whip) {
      try { whip.stop(); } catch { /* */ }
      whip = null;
    }
    $("btnGoLive").textContent = "Go live";
    $("liveStatus").textContent = "Stream stopped.";
  }

  function bind() {
    const saved = loadKeys();
    if ($("ytKey")) $("ytKey").value = saved.youtube || "";
    if ($("fbKey")) $("fbKey").value = saved.facebook || "";
    if ($("rtmpUrl")) $("rtmpUrl").value = saved.custom || "";
    if ($("whipUrl")) $("whipUrl").value = saved.whip || "";
    ["ytKey", "fbKey", "rtmpUrl", "whipUrl"].forEach((id) => {
      if ($(id)) $(id).addEventListener("change", () => saveKeys(keysFromForm()));
    });
    $("btnGoLive").onclick = () => {
      if (whip || desktopLive) stopLive();
      else goLive().catch((err) => {
        const text = err.message || "Could not go live";
        if ($("liveStatus")) $("liveStatus").textContent = text;
        toast(text);
      });
    };
    $("btnRecord").onclick = () => {
      if (recording) stopRecord().catch((err) => toast(err.message || "Recording failed"));
      else startRecord().catch((err) => toast(err.message || "Recording failed"));
    };
    $("btnEditor").onclick = () => toast("Trim and split, pick a look, then Export. Desktop writes an MP4. The browser saves a WebM.");
    $("recList").onchange = () => loadPreview($("recList").value);
    $("btnSplit").onclick = () => splitClip();
    $("trimIn").oninput = applyTrimToClip;
    $("trimOut").oninput = applyTrimToClip;
    ["gradePreset", "gradeBright", "gradeContrast", "gradeSat", "gradeWarm"].forEach((id) => {
      $(id).oninput = paintGrade;
    });
    $("btnExport").onclick = () => exportCut(false).catch((err) => toast(err.message || "Export failed"));
    $("btnVertical").onclick = () => exportCut(true).catch((err) => toast(err.message || "Export failed"));
    $("btnThumb").onclick = () => openThumb();
    $("thumbTitle").oninput = paintThumb;
    $("thumbSub").oninput = paintThumb;
    $("thumbSticker").onchange = paintThumb;
    $("btnThumbSave").onclick = () => {
      paintThumb();
      $("thumbCanvas").toBlob((blob) => {
        if (blob) downloadBlob(blob, "gas-or-trash-thumb.png");
      }, "image/png");
    };
    renderList().catch(() => {});
    if ($("btnOpenRec") && window.gotDesktop && window.gotDesktop.openRecordings) {
      $("btnOpenRec").onclick = () => window.gotDesktop.openRecordings();
      $("btnRecFolder").onclick = async () => {
        const dir = await window.gotDesktop.chooseRecordingsDir();
        if (dir && $("recFolder")) $("recFolder").textContent = `Recordings folder: ${dir}`;
      };
      $("btnLoadRec").onclick = async () => {
        const rows = await window.gotDesktop.listRecordings();
        const sel = $("recList");
        rows.filter((row) => /\.mp4$/i.test(row.name)).forEach((row) => {
          const opt = document.createElement("option");
          opt.value = `disk:${row.name}`;
          opt.textContent = row.name;
          sel.appendChild(opt);
        });
        toast(rows.length ? "Saved recordings are in the list." : "That folder has no recordings yet.");
      };
      window.gotDesktop.recordingsDir().then((dir) => {
        if ($("recFolder")) $("recFolder").textContent = `Recordings folder: ${dir}`;
      }).catch(() => {});
    }
    if (getExtraVideo) getExtraVideo();
  }

  return { bind, startRecord, stopRecord };
}
