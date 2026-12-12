const { app, BrowserWindow, session, desktopCapturer, shell, ipcMain, dialog, Menu } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const { createAppServer, listen } = require("./server.cjs");

function ffmpegPath() {
  let bin = require("ffmpeg-static");
  if (typeof bin !== "string") throw new Error("ffmpeg is not in this build");
  if (bin.includes("app.asar")) bin = bin.replace("app.asar", "app.asar.unpacked");
  return bin;
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath(), args, { windowsHide: true });
    let err = "";
    child.stderr.on("data", (chunk) => { err += chunk.toString(); });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(err.slice(-500) || `ffmpeg exited ${code}`));
    });
  });
}

let encoder = null;
let pendingShare = null;

function recordingsDir() {
  const cfg = path.join(app.getPath("userData"), "recordings-path.txt");
  try {
    if (fs.existsSync(cfg)) {
      const saved = fs.readFileSync(cfg, "utf8").trim();
      if (saved) return saved;
    }
  } catch { /* default */ }
  return path.join(app.getPath("desktop"), "Gas or Trash Recordings");
}

function ensureRecordingsDir() {
  const dir = recordingsDir();
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function safeRecordingName(name) {
  const base = path.basename(String(name || "show"));
  if (base !== name || base.includes("..")) throw new Error("Bad recording name");
  return base;
}

function editItems() {
  return [
    { role: "undo" },
    { role: "redo" },
    { type: "separator" },
    { role: "cut" },
    { role: "copy" },
    { role: "paste" },
    { role: "selectAll" },
  ];
}

function installIpc() {
  ipcMain.handle("rtmp-start", async (_event, urls) => {
    if (!Array.isArray(urls) || !urls.length) throw new Error("No stream destination");
    if (encoder) {
      try { encoder.stdin.end(); } catch { /* */ }
      try { encoder.kill(); } catch { /* */ }
      encoder = null;
    }
    const args = [
      "-hide_banner", "-loglevel", "warning",
      "-fflags", "+genpts", "-i", "pipe:0",
      "-c:v", "libx264", "-preset", "veryfast", "-tune", "zerolatency",
      "-pix_fmt", "yuv420p", "-g", "60", "-b:v", "4000k",
      "-c:a", "aac", "-b:a", "160k", "-ar", "44100",
    ];
    if (urls.length === 1) args.push("-f", "flv", urls[0]);
    else args.push("-f", "tee", urls.map((url) => `[f=flv]${url}`).join("|"));
    encoder = spawn(ffmpegPath(), args, { windowsHide: true });
    encoder.on("exit", () => { encoder = null; });
    return { destinations: urls.length };
  });
  ipcMain.on("rtmp-chunk", (_event, bytes) => {
    if (!encoder || !encoder.stdin.writable) return;
    try { encoder.stdin.write(Buffer.from(bytes)); } catch { /* pipe closed */ }
  });
  ipcMain.handle("rtmp-stop", async () => {
    if (!encoder) return false;
    try { encoder.stdin.end(); } catch { /* */ }
    encoder = null;
    return true;
  });
  ipcMain.handle("export-mp4", async (_event, bytes, opts = {}) => {
    const dir = app.getPath("temp");
    const stamp = Date.now();
    const input = path.join(dir, `got-${stamp}.webm`);
    const output = path.join(dir, `got-${stamp}.mp4`);
    fs.writeFileSync(input, Buffer.from(bytes));
    const vf = opts.vertical ? "crop=ih*9/16:ih,scale=720:1280" : "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2";
    const af = opts.magic
      ? "highpass=f=90,equalizer=f=300:t=q:w=1:g=-3,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-18dB:ratio=3:attack=8:release=180,loudnorm=I=-16:TP=-1.5:LRA=11"
      : "anull";
    const args = ["-y", "-i", input];
    if (opts.ss != null) args.push("-ss", String(opts.ss));
    if (opts.to != null) args.push("-to", String(opts.to));
    args.push("-vf", vf, "-af", af, "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", output);
    await runFfmpeg(args);
    const save = await dialog.showSaveDialog({
      defaultPath: opts.vertical ? "gas-or-trash-vertical.mp4" : "gas-or-trash.mp4",
      filters: [{ name: "MP4", extensions: ["mp4"] }],
    });
    if (save.canceled || !save.filePath) return false;
    fs.copyFileSync(output, save.filePath);
    return true;
  });
  ipcMain.handle("list-sources", async () => {
    const sources = await desktopCapturer.getSources({
      types: ["screen", "window"],
      thumbnailSize: { width: 320, height: 180 },
      fetchWindowIcons: false,
    });
    const own = (name) => /gas or trash/i.test(String(name || ""));
    return sources
      .map((source) => ({
        id: source.id,
        name: source.name,
        app: own(source.name),
        screen: String(source.id).startsWith("screen:"),
        thumb: source.thumbnail && !source.thumbnail.isEmpty() ? source.thumbnail.toDataURL() : "",
      }))
      .sort((a, b) => Number(b.screen) - Number(a.screen) || Number(a.app) - Number(b.app));
  });
  ipcMain.handle("arm-share", async (_event, pick) => {
    pendingShare = pick && pick.id ? { id: pick.id, audio: !!pick.audio } : null;
    return true;
  });
  ipcMain.handle("recordings-dir", async () => ensureRecordingsDir());
  ipcMain.handle("choose-recordings-dir", async () => {
    const pick = await dialog.showOpenDialog({
      defaultPath: ensureRecordingsDir(),
      properties: ["openDirectory", "createDirectory"],
    });
    if (pick.canceled || !pick.filePaths[0]) return recordingsDir();
    fs.writeFileSync(path.join(app.getPath("userData"), "recordings-path.txt"), pick.filePaths[0]);
    return ensureRecordingsDir();
  });
  ipcMain.handle("open-recordings", async () => {
    const dir = ensureRecordingsDir();
    await shell.openPath(dir);
    return dir;
  });
  ipcMain.handle("list-recordings", async () => {
    const dir = ensureRecordingsDir();
    return fs.readdirSync(dir)
      .filter((name) => /\.(mp4|m4a|webm|wav)$/i.test(name))
      .map((name) => ({ name, path: path.join(dir, name) }));
  });
  ipcMain.handle("read-recording", async (_event, name) => {
    const dir = ensureRecordingsDir();
    const file = path.join(dir, safeRecordingName(name));
    if (!file.startsWith(dir)) throw new Error("Outside the recordings folder");
    return fs.readFileSync(file);
  });
  ipcMain.handle("save-recording", async (_event, payload) => {
    const dir = ensureRecordingsDir();
    const stamp = safeRecordingName(payload.name || `show-${Date.now()}`);
    const programIn = path.join(dir, `${stamp}.webm`);
    const programOut = path.join(dir, `${stamp}.mp4`);
    fs.writeFileSync(programIn, Buffer.from(payload.program || []));
    await runFfmpeg(["-y", "-i", programIn, "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", programOut]);
    fs.unlinkSync(programIn);
    const written = [programOut];
    const stems = payload.stems || {};
    for (const key of ["mic", "music", "sfx"]) {
      if (!stems[key]) continue;
      const stemIn = path.join(dir, `${stamp}-${key}.webm`);
      const stemOut = path.join(dir, `${stamp}-${key}.m4a`);
      fs.writeFileSync(stemIn, Buffer.from(stems[key]));
      await runFfmpeg(["-y", "-i", stemIn, "-c:a", "aac", stemOut]);
      fs.unlinkSync(stemIn);
      written.push(stemOut);
    }
    return { dir, programPath: programOut, files: written };
  });
}

app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("disable-features", "WebRtcHideLocalIpsWithMdns");

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let mainWindow = null;
  let outputWindow = null;
  let port = 47831;

  function appRoot() {
    if (app.isPackaged) return path.join(process.resourcesPath, "app");
    return path.join(__dirname, "..");
  }

  function allowPermission(permission) {
    return /media|audio|video|display|file|notification|pointer|clipboard|persistent|fullscreen/i.test(String(permission || ""));
  }

  function webPrefs() {
    return {
      preload: path.join(__dirname, "preload.cjs"),
      additionalArguments: [`--got-port=${port}`],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    };
  }

  function controlUrl() {
    return `http://127.0.0.1:${port}/live/?nosw=1`;
  }

  function attachNavigation(win) {
    win.webContents.setWindowOpenHandler(({ url }) => {
      let parsed;
      try { parsed = new URL(url); }
      catch { return { action: "deny" }; }
      const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
      if (!local) {
        shell.openExternal(url);
        return { action: "deny" };
      }
      if (parsed.searchParams.get("output") === "1") {
        openOutput(url);
        return { action: "deny" };
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show();
        mainWindow.focus();
      }
      return { action: "deny" };
    });
    win.webContents.setBackgroundThrottling(false);
    win.webContents.on("context-menu", (_event, params) => {
      const menu = Menu.buildFromTemplate([
        { role: "cut", enabled: params.editFlags.canCut },
        { role: "copy", enabled: params.editFlags.canCopy },
        { role: "paste", enabled: params.editFlags.canPaste },
        { type: "separator" },
        { role: "selectAll", enabled: params.editFlags.canSelectAll },
      ]);
      menu.popup({ window: win });
    });
  }

  function openOutput(url) {
    const target = url || `http://127.0.0.1:${port}/live/?output=1&nosw=1`;
    if (outputWindow && !outputWindow.isDestroyed()) {
      outputWindow.loadURL(target);
      outputWindow.show();
      outputWindow.focus();
      return;
    }
    outputWindow = new BrowserWindow({
      width: 1280,
      height: 720,
      backgroundColor: "#000000",
      autoHideMenuBar: true,
      title: "Gas or Trash Program",
      webPreferences: webPrefs(),
    });
    attachNavigation(outputWindow);
    outputWindow.loadURL(target);
    outputWindow.on("closed", () => { outputWindow = null; });
  }

  async function showDisplay(request, callback) {
    try {
      const sources = await desktopCapturer.getSources({
        types: ["screen", "window"],
        thumbnailSize: { width: 0, height: 0 },
      });
      const armed = pendingShare;
      pendingShare = null;
      const chosen = armed && sources.find((item) => item.id === armed.id);
      const source = chosen || sources.find((item) => String(item.id).startsWith("screen:")) || sources[0];
      if (!source) {
        callback({});
        return;
      }
      const wantAudio = armed ? !!armed.audio : !!(request && request.audioRequested);
      // loopback is the Windows mix of what other apps play. It is not sent back
      // to the speakers unless Monitor shared audio is on, so it cannot howl.
      callback({
        video: source,
        audio: wantAudio ? "loopback" : undefined,
      });
    } catch {
      callback({});
    }
  }

  function installSessionHandlers() {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(allowPermission(permission));
    });
    ses.setPermissionCheckHandler((_wc, permission) => allowPermission(permission));
    try { ses.setDisplayMediaRequestHandler(showDisplay); } catch { /* display share unavailable */ }
    if (typeof ses.setDevicePermissionHandler === "function") {
      ses.setDevicePermissionHandler((details) => allowPermission(details.deviceType || "media"));
    }
  }

  async function createMain() {
    installIpc();
    const { server } = createAppServer(appRoot());
    port = await listen(server, 47831);
    installSessionHandlers();
    mainWindow = new BrowserWindow({
      width: 1440,
      height: 900,
      minWidth: 960,
      minHeight: 640,
      backgroundColor: "#070406",
      autoHideMenuBar: true,
      title: "Gas or Trash Live Control",
      webPreferences: webPrefs(),
    });
    attachNavigation(mainWindow);
    mainWindow.loadURL(controlUrl());
    mainWindow.on("closed", () => { mainWindow = null; });
  }

  app.on("second-instance", () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: "Edit", submenu: editItems() }]));
  app.whenReady().then(createMain).catch((err) => {
    console.error(err);
    app.quit();
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}
