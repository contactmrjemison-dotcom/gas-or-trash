const CHANNEL = "got-live-v2";
const SIGNAL_KEY = "got-live-signal";
const BEAT_KEY = "got-live-director-beat";

function localPage() {
  const host = location.hostname;
  return location.protocol === "http:" && (host === "127.0.0.1" || host === "localhost");
}

function iceConfig() {
  // On this PC, host candidates are enough and STUN would only add delay.
  if (localPage()) return { iceServers: [] };
  return { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
}

function descOf(description) {
  if (!description) return null;
  return { type: description.type, sdp: description.sdp };
}

function candidateOf(candidate) {
  if (!candidate) return null;
  if (typeof candidate.toJSON === "function") return candidate.toJSON();
  return {
    candidate: candidate.candidate,
    sdpMid: candidate.sdpMid,
    sdpMLineIndex: candidate.sdpMLineIndex,
    usernameFragment: candidate.usernameFragment,
  };
}

async function tuneSender(sender) {
  if (!sender || !sender.track || sender.track.kind !== "video") return;
  try {
    const params = sender.getParameters();
    if (!params.encodings || !params.encodings.length) params.encodings = [{}];
    params.encodings[0].maxBitrate = 8_000_000;
    params.encodings[0].maxFramerate = 60;
    params.degradationPreference = "maintain-framerate";
    await sender.setParameters(params);
  } catch { /* optional */ }
}

function createBus(role) {
  const bus = new BroadcastChannel(CHANNEL);
  const listeners = new Set();
  const seen = new Set();
  let socket = null;
  let socketTimer = 0;
  let socketAttempt = 0;
  let closed = false;

  function emit(message) {
    if (!message || message.from === role) return;
    if (message.id) {
      if (seen.has(message.id)) return;
      seen.add(message.id);
      if (seen.size > 300) seen.delete(seen.values().next().value);
    }
    listeners.forEach((fn) => {
      try { fn(message); } catch (err) { console.warn(err); }
    });
  }

  bus.onmessage = (ev) => emit(ev.data);
  window.addEventListener("storage", (ev) => {
    if (ev.key !== SIGNAL_KEY || !ev.newValue) return;
    try { emit(JSON.parse(ev.newValue)); } catch { /* ignore malformed relay */ }
  });

  function connectSocket() {
    if (closed || !localPage()) return;
    let next;
    try { next = new WebSocket(`ws://${location.host}/got-signal`); }
    catch { return; }
    socket = next;
    next.onmessage = async (ev) => {
      try {
        const raw = typeof ev.data === "string" ? ev.data : await ev.data.text();
        emit(JSON.parse(raw));
      } catch { /* ignore */ }
    };
    next.onopen = () => { socketAttempt = 0; };
    next.onclose = () => {
      if (socket === next) socket = null;
      if (closed) return;
      const delay = Math.min(8000, 400 * (2 ** socketAttempt));
      socketAttempt += 1;
      socketTimer = setTimeout(connectSocket, delay);
    };
    next.onerror = () => { try { next.close(); } catch { /* */ } };
  }

  connectSocket();

  let seq = 0;
  function send(message) {
    message.from = role;
    message.id = message.id || `${role}-${Date.now().toString(36)}-${seq++}`;
    try { bus.postMessage(message); } catch { /* */ }
    try { localStorage.setItem(SIGNAL_KEY, JSON.stringify(message)); } catch { /* private mode */ }
    if (socket && socket.readyState === 1) {
      try { socket.send(JSON.stringify(message)); } catch { /* */ }
    }
  }

  return {
    send,
    on(fn) { listeners.add(fn); },
    close() {
      closed = true;
      clearTimeout(socketTimer);
      try { bus.close(); } catch { /* */ }
      try { if (socket) socket.close(); } catch { /* */ }
    },
  };
}

export function directorBeat() {
  try { localStorage.setItem(BEAT_KEY, String(Date.now())); } catch { /* */ }
}

export function directorAge() {
  try {
    const then = Number(localStorage.getItem(BEAT_KEY) || 0);
    if (!then) return Infinity;
    return Date.now() - then;
  } catch {
    return Infinity;
  }
}

export function createDirectorLink(getTracks, onStatus) {
  const bus = createBus("dir");
  let pc = null;
  let senders = null;
  const pending = [];
  let makingOffer = false;
  let offeredAt = 0;
  let activeClient = "";
  let pendingAnswer = null;

  function status(text) {
    if (onStatus) onStatus(text);
  }

  async function flushIce(conn) {
    if (!conn || !conn.remoteDescription) return;
    while (pending.length && pc === conn) {
      const candidate = pending.shift();
      try { await conn.addIceCandidate(candidate); } catch { /* stale */ }
    }
  }

  async function offer() {
    if (makingOffer) return;
    const healthy = pc && (pc.connectionState === "connected" || pc.connectionState === "connecting");
    const waiting = pc && pc.localDescription && !["failed", "closed", "disconnected"].includes(pc.connectionState) && (Date.now() - offeredAt < 8000);
    if (healthy || waiting) return;
    makingOffer = true;
    const client = activeClient;
    try {
      if (pc) {
        try { pc.close(); } catch { /* */ }
      }
      pending.length = 0;
      pendingAnswer = null;
      const conn = new RTCPeerConnection(iceConfig());
      pc = conn;
      const tracks = getTracks() || {};
      const cam = conn.addTransceiver("video", { direction: "sendonly" });
      const audio = conn.addTransceiver("audio", { direction: "sendonly" });
      senders = { cam: cam.sender, audio: audio.sender };
      if (tracks.video) {
        tracks.video.contentHint = "motion";
        await senders.cam.replaceTrack(tracks.video);
      }
      if (tracks.audio) await senders.audio.replaceTrack(tracks.audio);
      if (pc !== conn) return;
      conn.onicecandidate = (e) => {
        if (pc !== conn || !e.candidate) return;
        bus.send({ type: "ice", candidate: candidateOf(e.candidate), client });
      };
      conn.onconnectionstatechange = async () => {
        if (pc !== conn) return;
        status(conn.connectionState);
        if (conn.connectionState === "connected" && senders) await tuneSender(senders.cam);
        if (conn.connectionState === "failed" || conn.connectionState === "disconnected") offeredAt = 0;
      };
      const desc = await conn.createOffer();
      if (pc !== conn) return;
      await conn.setLocalDescription(desc);
      offeredAt = Date.now();
      bus.send({ type: "offer", sdp: descOf(conn.localDescription), client });
      status("connecting");
      if (pendingAnswer && pc === conn) {
        const answer = pendingAnswer;
        pendingAnswer = null;
        await conn.setRemoteDescription(answer);
        await flushIce(conn);
      }
    } catch (err) {
      console.warn(err);
      offeredAt = 0;
    } finally {
      makingOffer = false;
    }
  }

  bus.on(async (message) => {
    if (message.type === "hello") {
      const same = message.client && activeClient && message.client === activeClient;
      const healthy = pc && (pc.connectionState === "connected" || pc.connectionState === "connecting");
      if (same && healthy) return;
      if (!same && pc && pc.connectionState === "connected") {
        bus.send({ type: "busy" });
        return;
      }
      activeClient = message.client || activeClient;
      await offer();
      return;
    }
    if (message.type === "answer") {
      if (message.client && activeClient && message.client !== activeClient) return;
      if (!pc || !pc.localDescription) {
        pendingAnswer = message.sdp;
        return;
      }
      try {
        if (pc.signalingState === "stable") return;
        await pc.setRemoteDescription(message.sdp);
        await flushIce(pc);
      } catch (err) {
        console.warn(err);
      }
      return;
    }
    if (message.type === "ice") {
      if (message.client && activeClient && message.client !== activeClient) return;
      if (!pc || !pc.remoteDescription) pending.push(message.candidate);
      else {
        try { await pc.addIceCandidate(message.candidate); } catch { /* */ }
      }
    }
  });

  bus.send({ type: "ready" });

  return {
    publish(state) {
      directorBeat();
      bus.send({ type: "state", state });
    },
    async setTracks(tracks) {
      if (!senders) return;
      if (tracks.video) {
        tracks.video.contentHint = "motion";
        await senders.cam.replaceTrack(tracks.video);
      }
      if (tracks.audio) await senders.audio.replaceTrack(tracks.audio);
    },
    connected() {
      return !!(pc && pc.connectionState === "connected");
    },
    close() {
      if (pc) pc.close();
      bus.close();
    },
  };
}

export function createOutputLink(onState, onStream, onStatus) {
  const bus = createBus("out");
  const client = Math.random().toString(36).slice(2, 10);
  let pc = null;
  let pending = [];
  let lastDirector = 0;
  let lastStatus = "waiting";

  function age() {
    const beat = directorAge();
    const seen = lastDirector ? Date.now() - lastDirector : Infinity;
    return Math.min(beat, seen);
  }

  function report(state) {
    lastStatus = state || lastStatus;
    if (onStatus) onStatus(lastStatus, { age: age() });
  }

  function hello() {
    bus.send({ type: "hello", client });
  }

  async function acceptOffer(sdp) {
    if (pc) {
      try { pc.close(); } catch { /* */ }
    }
    pending = [];
    const conn = new RTCPeerConnection(iceConfig());
    pc = conn;
    conn.onicecandidate = (e) => {
      if (pc !== conn || !e.candidate) return;
      bus.send({ type: "ice", candidate: candidateOf(e.candidate), client });
    };
    conn.ontrack = (e) => {
      if (e.track) onStream(e.track);
    };
    conn.onconnectionstatechange = () => {
      if (pc !== conn) return;
      report(conn.connectionState);
      if (conn.connectionState === "connected") {
        try {
          conn.getReceivers().forEach((receiver) => {
            if ("playoutDelayHint" in receiver) receiver.playoutDelayHint = 0;
          });
        } catch { /* */ }
      }
    };
    await conn.setRemoteDescription(sdp);
    while (pending.length && pc === conn) {
      try { await conn.addIceCandidate(pending.shift()); } catch { /* */ }
    }
    const answer = await conn.createAnswer();
    if (pc !== conn) return;
    await conn.setLocalDescription(answer);
    bus.send({ type: "answer", sdp: descOf(conn.localDescription), client });
    report(conn.connectionState || "connecting");
  }

  bus.on(async (message) => {
    lastDirector = Date.now();
    if (message.type === "state") {
      onState(message.state);
      report(pc ? pc.connectionState : "waiting");
      return;
    }
    if (message.type === "ready") {
      hello();
      report(pc ? pc.connectionState : "waiting");
      return;
    }
    if (message.type === "busy") {
      report("busy");
      return;
    }
    if (message.type === "offer") {
      if (message.client && message.client !== client) return;
      if (pc && pc.connectionState === "connected" && pc.remoteDescription && message.sdp && pc.remoteDescription.sdp === message.sdp.sdp) {
        report("connected");
        return;
      }
      try { await acceptOffer(message.sdp); }
      catch (err) { console.warn(err); }
      return;
    }
    if (message.type === "ice") {
      if (message.client && message.client !== client) return;
      if (!pc || !pc.remoteDescription) pending.push(message.candidate);
      else {
        try { await pc.addIceCandidate(message.candidate); } catch { /* */ }
      }
    }
  });

  hello();
  const helloTimer = setInterval(hello, 1500);
  const presence = setInterval(() => {
    const state = (pc && pc.connectionState) || lastStatus;
    if (onStatus) onStatus(state, { age: age() });
  }, 700);

  return {
    close() {
      clearInterval(helloTimer);
      clearInterval(presence);
      if (pc) pc.close();
      bus.close();
    },
  };
}
