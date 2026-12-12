const { app, BrowserWindow, session, desktopCapturer, shell } = require("electron");
const path = require("path");
const { createAppServer, listen } = require("./server.cjs");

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
      const screen = sources.find((item) => String(item.id).startsWith("screen")) || sources[0];
      if (!screen) {
        callback({});
        return;
      }
      callback({
        video: screen,
        audio: request && request.audioRequested ? "loopback" : undefined,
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
    try {
      ses.setDisplayMediaRequestHandler(showDisplay, { useSystemPicker: true });
    } catch {
      try { ses.setDisplayMediaRequestHandler(showDisplay); } catch { /* display share unavailable */ }
    }
    if (typeof ses.setDevicePermissionHandler === "function") {
      ses.setDevicePermissionHandler((details) => allowPermission(details.deviceType || "media"));
    }
  }

  async function createMain() {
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

  app.whenReady().then(createMain).catch((err) => {
    console.error(err);
    app.quit();
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}
