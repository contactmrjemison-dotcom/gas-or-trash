const { contextBridge } = require("electron");

function arg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((item) => item.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : "";
}

const port = arg("got-port") || "47831";

contextBridge.exposeInMainWorld("gotDesktop", {
  port: Number(port),
  obsUrl: `http://127.0.0.1:${port}/live/?output=1&nosw=1`,
});
