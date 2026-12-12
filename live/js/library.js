import { idbGet, idbSet } from "./idb.js";

const AUDIO = /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus|aiff|aif)$/i;
const VIDEO = /\.(mp4|webm|mov|mkv|m4v)$/i;
const COVER_NAME = /^(cover|folder|front|album|artwork)\.(jpe?g|png|webp)$/i;

export function titleFrom(file) {
  return file.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();
}

/** Classify a relative path inside the library root. */
export function classifyPath(path) {
  const parts = String(path || "").split(/[/\\]/).filter(Boolean);
  const file = parts[parts.length - 1] || "";
  if (!AUDIO.test(file)) return null;
  const title = titleFrom(file);
  const idx = parts.findIndex((p) => /^(songs|tags|sfx)$/i.test(p));
  if (idx >= 0) {
    const kind = parts[idx].toLowerCase();
    if (kind === "sfx") return { kind: "sfx", artist: "", title, file };
    const artist = parts[idx + 1];
    if (!artist || artist === file) return null;
    return { kind, artist, title, file };
  }
  if (parts.length >= 2) {
    return { kind: "songs", artist: parts[parts.length - 2], title, file };
  }
  return { kind: "songs", artist: "Dropped", title, file };
}

function isAudio(name) {
  return AUDIO.test(name);
}

function parentPath(filePath) {
  const parts = String(filePath || "").split(/[/\\]/);
  parts.pop();
  return parts.join("/");
}

async function collectDir(dir, prefix, out, covers) {
  const iter = dir.entries ? dir.entries() : null;
  if (iter) {
    for await (const [name, handle] of iter) {
      const path = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === "directory") await collectDir(handle, path, out, covers);
      else if (isAudio(name)) out.push({ path, handle, name });
      else if (COVER_NAME.test(name)) covers.push({ path, handle, name });
    }
    return;
  }
  for await (const handle of dir.values()) {
    const path = prefix ? `${prefix}/${handle.name}` : handle.name;
    if (handle.kind === "directory") await collectDir(handle, path, out, covers);
    else if (isAudio(handle.name)) out.push({ path, handle, name: handle.name });
    else if (COVER_NAME.test(handle.name)) covers.push({ path, handle, name: handle.name });
  }
}

function attachCovers(items, covers) {
  const byDir = new Map();
  (covers || []).forEach((cover) => byDir.set(parentPath(cover.path), cover));
  items.forEach((item) => {
    item.cover = byDir.get(parentPath(item.path)) || item.cover || null;
  });
  return items;
}

function readEntries(reader) {
  return new Promise((resolve, reject) => {
    const all = [];
    const next = () => {
      reader.readEntries((batch) => {
        if (!batch.length) resolve(all);
        else {
          all.push(...batch);
          next();
        }
      }, reject);
    };
    next();
  });
}

async function walkEntry(entry, prefix, out) {
  if (entry.isFile) {
    const file = await new Promise((res, rej) => entry.file(res, rej));
    out.push({ file, path: `${prefix}${entry.name}` });
    return;
  }
  if (!entry.isDirectory) return;
  const reader = entry.createReader();
  const kids = await readEntries(reader);
  for (const kid of kids) await walkEntry(kid, `${prefix}${entry.name}/`, out);
}

function bucket(items) {
  const songs = [];
  const tags = [];
  const sfx = [];
  items.forEach((item, i) => {
    const info = classifyPath(item.path);
    if (!info) return;
    const row = {
      id: `${info.kind}:${info.artist}:${info.title}:${i}`,
      artist: info.artist,
      title: info.title,
      file: item.file || null,
      handle: item.handle || null,
      cover: item.cover || null,
    };
    if (info.kind === "tags") tags.push(row);
    else if (info.kind === "sfx") sfx.push(row);
    else songs.push(row);
  });
  const by = (a, b) => (a.artist || "").localeCompare(b.artist || "") || a.title.localeCompare(b.title);
  songs.sort(by);
  tags.sort(by);
  sfx.sort((a, b) => a.title.localeCompare(b.title));
  return { songs, tags, sfx };
}

export function createLibrary(onChange, onStatus) {
  const state = { songs: [], tags: [], sfx: [], videos: [], rootName: "" };

  async function ingest(items, rootName) {
    const grouped = bucket(items);
    state.songs = grouped.songs;
    state.tags = grouped.tags;
    state.sfx = grouped.sfx;
    state.rootName = rootName || "";
    onStatus(
      `${state.songs.length} songs · ${state.tags.length} tags · ${state.sfx.length} sfx`
    );
    emit();
  }

  function emit() {
    onChange({
      songs: state.songs,
      tags: state.tags,
      sfx: state.sfx,
      videos: state.videos,
      rootName: state.rootName,
    });
  }

  return {
    get state() {
      return state;
    },
    async pickFolder() {
      if (!window.showDirectoryPicker) {
        onStatus("This browser needs the file picker below.");
        return false;
      }
      const handle = await window.showDirectoryPicker({ id: "got-live-library", mode: "read" });
      await idbSet("kv", "library", handle);
      await ingest(await this.scanHandle(handle), handle.name);
      return true;
    },
    async scanHandle(handle) {
      const out = [];
      const covers = [];
      await collectDir(handle, "", out, covers);
      return attachCovers(out, covers);
    },
    async restore() {
      let handle;
      try {
        handle = await idbGet("kv", "library");
      } catch {
        return;
      }
      if (!handle || !handle.queryPermission) return;
      const perm = await handle.queryPermission({ mode: "read" });
      if (perm === "granted") {
        await ingest(await this.scanHandle(handle), handle.name);
        onStatus(`Library ready · ${handle.name}`);
        return;
      }
      onStatus("Library remembered. Tap to allow it again.");
      state.rootName = handle.name || "";
      emit();
    },
    async regrant() {
      const handle = await idbGet("kv", "library");
      if (!handle || !handle.requestPermission) return false;
      const perm = await handle.requestPermission({ mode: "read" });
      if (perm !== "granted") return false;
      await ingest(await this.scanHandle(handle), handle.name);
      return true;
    },
    async addFiles(fileList) {
      const items = [];
      for (const entry of fileList) {
        if (entry && entry.file && entry.path) items.push({ file: entry.file, path: entry.path });
        else if (entry && entry.name) items.push({ file: entry, path: entry.webkitRelativePath || entry.name });
      }
      if (!items.length) return;
      const grouped = bucket(items);
      const merge = (key, rows) => {
        const seen = new Set(state[key].map((r) => `${r.artist}|${r.title}`));
        rows.forEach((row) => {
          const k = `${row.artist}|${row.title}`;
          if (seen.has(k)) return;
          seen.add(k);
          state[key].push(row);
        });
      };
      merge("songs", grouped.songs);
      merge("tags", grouped.tags);
      merge("sfx", grouped.sfx);
      onStatus(`${state.songs.length} songs · ${state.tags.length} tags · ${state.sfx.length} sfx`);
      emit();
      this.rememberDrops(items).catch(() => {});
    },
    async rememberDrops(items) {
      const index = (await idbGet("kv", "drops").catch(() => null)) || [];
      for (const item of items) {
        if (!item.file) continue;
        const id = `drop:${item.path || item.file.name}:${item.file.size}`;
        if (index.some((row) => row.id === id)) continue;
        await idbSet("blobs", id, item.file);
        index.unshift({ id, path: item.path || item.file.name, kind: "audio" });
      }
      await idbSet("kv", "drops", index.slice(0, 80));
    },
    async restoreDrops() {
      const index = (await idbGet("kv", "drops").catch(() => null)) || [];
      const audio = [];
      const videos = [];
      for (const row of index) {
        const file = await idbGet("blobs", row.id).catch(() => null);
        if (!file) continue;
        if (row.kind === "video" || VIDEO.test(row.path || file.name || "")) videos.push({ id: row.id, name: file.name || row.path, file });
        else audio.push({ file, path: row.path || file.name });
      }
      if (audio.length) await this.addFiles(audio);
      state.videos = videos;
      emit();
    },
    async addVideos(files) {
      const index = (await idbGet("kv", "drops").catch(() => null)) || [];
      for (const file of files) {
        const id = `drop:video:${file.name}:${file.size}:${file.lastModified || 0}`;
        await idbSet("blobs", id, file);
        if (!index.some((row) => row.id === id)) index.unshift({ id, path: file.name, kind: "video" });
        if (!state.videos.some((row) => row.id === id)) state.videos.unshift({ id, name: file.name, file });
      }
      await idbSet("kv", "drops", index.slice(0, 80));
      emit();
    },
    async addDropItems(dataTransfer) {
      const items = [];
      const entries = [];
      if (dataTransfer.items) {
        for (const item of dataTransfer.items) {
          const entry = item.webkitGetAsEntry && item.webkitGetAsEntry();
          if (entry) entries.push(entry);
        }
      }
      if (entries.length) {
        for (const entry of entries) await walkEntry(entry, "", items);
      } else if (dataTransfer.files) {
        for (const file of dataTransfer.files) items.push({ file, path: file.webkitRelativePath || file.name });
      }
      if (!items.length) return;
      await this.addFiles(items);
    },
  };
}

export async function fileOf(item) {
  if (item.file) return item.file;
  if (item.handle) return item.handle.getFile();
  throw new Error("Missing file");
}
