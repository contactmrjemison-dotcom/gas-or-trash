const CHANNEL = "got-live-v1";

function iceConfig() {
  return { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
}

async function tuneSender(sender) {
  if (!sender || !sender.track || sender.track.kind !== "video") return;
  try {
    const p = sender.getParameters();
    if (!p.encodings || !p.encodings.length) p.encodings = [{}];
    p.encodings[0].maxBitrate = 8_000_000;
    p.encodings[0].maxFramerate = 60;
    p.degradationPreference = "maintain-framerate";
    await sender.setParameters(p);
  } catch { /* optional */ }
}

export function createDirectorLink(getTracks, onStatus) {
  const bus = new BroadcastChannel(CHANNEL);
  let pc = null;
  let senders = null;
  const pending = [];

  function status(text) {
    if (onStatus) onStatus(text);
  }

  async function flushIce() {
    if (!pc || !pc.remoteDescription) return;
    while (pending.length) {
      const c = pending.shift();
      try { await pc.addIceCandidate(c); } catch { /* */ }
    }
  }

  async function offer() {
    if (pc) {
      try { pc.close(); } catch { /* */ }
    }
    pending.length = 0;
    pc = new RTCPeerConnection(iceConfig());
    const tracks = getTracks() || {};
    const cam = pc.addTransceiver("video", { direction: "sendonly" });
    const audio = pc.addTransceiver("audio", { direction: "sendonly" });
    senders = { cam: cam.sender, audio: audio.sender };
    if (tracks.video) {
      tracks.video.contentHint = "motion";
      await senders.cam.replaceTrack(tracks.video);
    }
    if (tracks.audio) await senders.audio.replaceTrack(tracks.audio);
    pc.onicecandidate = (e) => {
      if (e.candidate) bus.postMessage({ from: "dir", type: "ice", candidate: e.candidate });
    };
    pc.onconnectionstatechange = async () => {
      status(pc.connectionState);
      if (pc.connectionState === "connected") {
        await tuneSender(senders.cam);
      }
    };
    const desc = await pc.createOffer();
    await pc.setLocalDescription(desc);
    bus.postMessage({ from: "dir", type: "offer", sdp: pc.localDescription });
  }

  bus.onmessage = async (ev) => {
    const m = ev.data;
    if (!m || m.from === "dir") return;
    if (m.type === "hello") {
      if (pc && (pc.connectionState === "connected" || pc.connectionState === "connecting")) return;
      await offer();
    } else if (m.type === "answer" && pc) {
      await pc.setRemoteDescription(m.sdp);
      await flushIce();
    } else if (m.type === "ice") {
      if (!pc || !pc.remoteDescription) pending.push(m.candidate);
      else {
        try { await pc.addIceCandidate(m.candidate); } catch { /* */ }
      }
    }
  };

  return {
    publish(state) {
      bus.postMessage({ from: "dir", type: "state", state });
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
  const bus = new BroadcastChannel(CHANNEL);
  let pc = null;
  const pending = [];
  let helloTimer = 0;

  function hello() {
    bus.postMessage({ from: "out", type: "hello" });
  }

  async function ensure() {
    if (pc) return pc;
    pc = new RTCPeerConnection(iceConfig());
    pc.onicecandidate = (e) => {
      if (e.candidate) bus.postMessage({ from: "out", type: "ice", candidate: e.candidate });
    };
    pc.ontrack = (e) => {
      onStream(e.track);
    };
    pc.onconnectionstatechange = () => {
      if (onStatus) onStatus(pc.connectionState);
      if (pc.connectionState === "connected") {
        clearInterval(helloTimer);
        try {
          pc.getReceivers().forEach((r) => {
            if ("playoutDelayHint" in r) r.playoutDelayHint = 0;
          });
        } catch { /* */ }
      }
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        try { pc.close(); } catch { /* */ }
        pc = null;
        hello();
        helloTimer = setInterval(hello, 1200);
      }
    };
    return pc;
  }

  bus.onmessage = async (ev) => {
    const m = ev.data;
    if (!m || m.from === "out") return;
    if (m.type === "state") {
      onState(m.state);
      return;
    }
    if (m.type === "offer") {
      const conn = await ensure();
      await conn.setRemoteDescription(m.sdp);
      while (pending.length) {
        try { await conn.addIceCandidate(pending.shift()); } catch { /* */ }
      }
      const answer = await conn.createAnswer();
      await conn.setLocalDescription(answer);
      bus.postMessage({ from: "out", type: "answer", sdp: conn.localDescription });
    } else if (m.type === "ice") {
      if (!pc || !pc.remoteDescription) pending.push(m.candidate);
      else {
        try { await pc.addIceCandidate(m.candidate); } catch { /* */ }
      }
    }
  };

  hello();
  helloTimer = setInterval(hello, 1200);
  return {
    close() {
      clearInterval(helloTimer);
      if (pc) pc.close();
      bus.close();
    },
  };
}
