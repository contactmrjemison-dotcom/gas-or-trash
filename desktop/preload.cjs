const { contextBridge, ipcRenderer } = require("electron");

function arg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((item) => item.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : "";
}

const port = arg("got-port") || "47831";

contextBridge.exposeInMainWorld("gotDesktop", {
  port: Number(port),
  obsUrl: `http://127.0.0.1:${port}/live/?output=1&nosw=1`,
  startRtmp: (urls) => ipcRenderer.invoke("rtmp-start", urls),
  pushRtmp: (bytes) => ipcRenderer.send("rtmp-chunk", bytes),
  stopRtmp: () => ipcRenderer.invoke("rtmp-stop"),
  exportMp4: (bytes, opts) => ipcRenderer.invoke("export-mp4", bytes, opts || {}),
});
