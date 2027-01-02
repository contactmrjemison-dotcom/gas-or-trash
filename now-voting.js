/* Now Voting: latest submissions, live Abacus GAS/TRASH, one vote per device, one player at a time. */
(function () {
  "use strict";

  var ABACUS = "https://abacus.jasoncameron.dev";
  var POLL_MS = 20000;
  var queue = window.GOT_QUEUE || { gasToMakeShow: 10, maxCards: 6, submissions: [] };
  var threshold = Number(queue.gasToMakeShow) || 10;
  var grid = document.getElementById("now-voting-grid");
  if (!grid) return;

  var cards = [];
  var ytPlayers = [];
  var burst = document.getElementById("comic-burst");

  function slug(value) {
    return String(value || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "gas-or-trash";
  }

  function artistRecord(entry) {
    var id = entry.artistId || "";
    var bag = window.GOT_ARTISTS || {};
    return (id && bag[id]) || null;
  }

  function voteKey(entry) {
    var rec = artistRecord(entry);
    if (rec && (rec.voteKey || rec.id)) return rec.voteKey || rec.id;
    if (entry.artistId) return entry.artistId;
    return slug((entry.artist || "") + "-" + (entry.song || ""));
  }

  function youtubeId(entry) {
    if (entry.youtubeId) return String(entry.youtubeId).trim();
    var rec = artistRecord(entry);
    var raw = (rec && rec.socials && rec.socials.youtube) || "";
    var match = String(raw).match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : "";
  }

  function audioUrl(entry) {
    if (entry.audioUrl) return entry.audioUrl;
    var rec = artistRecord(entry);
    return (rec && rec.songUrl) || "";
  }

  function coverUrl(entry) {
    var rec = artistRecord(entry);
    return (rec && rec.cover) || "";
  }

  function storageKey(entry) {
    return "got-queue-vote:" + voteKey(entry);
  }

  function readVote(entry) {
    try { return localStorage.getItem(storageKey(entry)) || ""; } catch (err) { return ""; }
  }

  function writeVote(entry, side) {
    try { localStorage.setItem(storageKey(entry), side); } catch (err) { /* private mode */ }
  }

  function parseCount(payload) {
    if (!payload || payload.error) return 0;
    var n = Number(payload.value);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function fetchCount(key, side) {
    return fetch(ABACUS + "/get/" + encodeURIComponent(key) + "/" + side, { cache: "no-store" })
      .then(function (res) {
        if (res.status === 404) return 0;
        if (!res.ok) return null;
        return res.json().then(parseCount);
      })
      .catch(function () { return null; });
  }

  function hitCount(key, side) {
    return fetch(ABACUS + "/hit/" + encodeURIComponent(key) + "/" + side, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("tally");
        return res.json();
      })
      .then(function (data) {
        var n = Number(data && data.value);
        if (!isFinite(n)) throw new Error("tally");
        return n;
      });
  }

  function newestFirst(list) {
    return list.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
  }

  function showBurst(side) {
    if (!burst) return;
    burst.textContent = side === "gas" ? "GAS!" : "TRASH!";
    burst.className = "comic-burst " + side;
    void burst.offsetWidth;
    burst.classList.add("show");
  }

  function pauseAllMedia(except) {
    grid.querySelectorAll("audio").forEach(function (audio) {
      if (audio !== except) audio.pause();
    });
    ytPlayers.forEach(function (player) {
      if (!player || player === except) return;
      try { player.pauseVideo(); } catch (err) { /* player not ready */ }
    });
    grid.querySelectorAll("iframe.nv-video").forEach(function (frame) {
      if (except && except.getIframe && except.getIframe() === frame) return;
      try {
        frame.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "*");
      } catch (err) { /* iframe not ready */ }
    });
    var showAudio = document.getElementById("audio");
    if (showAudio && showAudio !== except) showAudio.pause();
  }

  window.GOT_PAUSE_MEDIA = pauseAllMedia;

  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    return new Promise(function (resolve) {
      var previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof previous === "function") previous();
        resolve();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        var tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        document.head.appendChild(tag);
      }
    });
  }

  function bindYouTube(frame) {
    if (!window.YT || !window.YT.Player) return;
    var player = new YT.Player(frame, {
      events: {
        onStateChange: function (event) {
          if (event.data === YT.PlayerState.PLAYING) pauseAllMedia(player);
        }
      }
    });
    ytPlayers.push(player);
  }

  function paint(card) {
    var gas = card.gas;
    var trash = card.trash;
    var made = gas >= threshold;
    var pct = Math.max(0, Math.min(100, Math.round((gas / threshold) * 100)));
    card.gasN.textContent = String(gas);
    card.trashN.textContent = String(trash);
    card.fill.style.width = pct + "%";
    card.progress.setAttribute("aria-valuenow", String(Math.min(gas, threshold)));
    if (made) {
      card.root.classList.add("made");
      card.badge.hidden = false;
      card.label.textContent = gas + " GAS · MADE THE SHOW";
    } else {
      card.root.classList.remove("made");
      card.badge.hidden = true;
      card.label.textContent = gas + " / " + threshold + " GAS to make the show";
    }
    var voted = readVote(card.entry);
    card.gasBtn.disabled = !!voted || card.busy;
    card.trashBtn.disabled = !!voted || card.busy;
    card.gasBtn.classList.toggle("picked", voted === "gas");
    card.trashBtn.classList.toggle("picked", voted === "trash");
    if (voted) {
      card.status.textContent = "You voted " + voted.toUpperCase() + " on this device.";
    } else if (card.error) {
      card.status.textContent = card.error;
    } else {
      card.status.textContent = "One vote per device. 10 GAS gets this record on the show.";
    }
  }

  function refreshCard(card) {
    var key = voteKey(card.entry);
    return fetchCount(key, "gas").then(function (gas) {
      return fetchCount(key, "trash").then(function (trash) {
        if (gas !== null) card.gas = gas;
        if (trash !== null) card.trash = trash;
        card.error = (gas === null && trash === null) ? "Live tally is catching up. Counts stay on this screen." : "";
        paint(card);
      });
    });
  }

  function vote(card, side) {
    if (card.busy || readVote(card.entry)) return;
    card.busy = true;
    card.error = "";
    if (side === "gas") card.gas += 1;
    else card.trash += 1;
    paint(card);
    showBurst(side);
    hitCount(voteKey(card.entry), side)
      .then(function (value) {
        if (side === "gas") card.gas = value;
        else card.trash = value;
        writeVote(card.entry, side);
        card.busy = false;
        paint(card);
        return refreshCard(card);
      })
      .catch(function () {
        if (side === "gas") card.gas = Math.max(0, card.gas - 1);
        else card.trash = Math.max(0, card.trash - 1);
        card.busy = false;
        card.error = "Could not reach the live tally. Try that vote again.";
        paint(card);
      });
  }

  function mediaBlock(entry, index) {
    var yt = youtubeId(entry);
    if (yt) {
      var frame = document.createElement("iframe");
      frame.className = "nv-video";
      frame.id = "nv-yt-" + index;
      frame.src = "https://www.youtube.com/embed/" + encodeURIComponent(yt) + "?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&autoplay=0";
      frame.title = (entry.artist || "Artist") + " — " + (entry.song || "Song");
      frame.allow = "accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.allowFullscreen = true;
      frame.loading = "lazy";
      return frame;
    }
    var src = audioUrl(entry);
    var wrap = document.createElement("div");
    wrap.className = "nv-audio-wrap";
    var cover = coverUrl(entry);
    if (cover) {
      var img = document.createElement("img");
      img.className = "nv-cover";
      img.src = cover;
      img.alt = (entry.artist || "Artist") + " cover art";
      wrap.appendChild(img);
    }
    if (src) {
      var audio = document.createElement("audio");
      audio.className = "nv-audio";
      audio.controls = true;
      audio.preload = "metadata";
      audio.autoplay = false;
      audio.src = src;
      audio.setAttribute("playsinline", "");
      audio.addEventListener("play", function () { pauseAllMedia(audio); });
      wrap.appendChild(audio);
    } else {
      var missing = document.createElement("p");
      missing.className = "nv-missing";
      missing.textContent = "Media coming soon.";
      wrap.appendChild(missing);
    }
    return wrap;
  }

  function buildCard(entry, index) {
    var root = document.createElement("article");
    root.className = "nv-card";
    root.setAttribute("data-vote-key", voteKey(entry));

    var top = document.createElement("div");
    top.className = "nv-card-top";
    var kicker = document.createElement("p");
    kicker.className = "nv-kicker";
    kicker.textContent = "NOW VOTING";
    var badge = document.createElement("p");
    badge.className = "nv-badge";
    badge.hidden = true;
    badge.textContent = "MADE THE SHOW";
    top.appendChild(kicker);
    top.appendChild(badge);

    var who = document.createElement("h3");
    who.className = "nv-artist";
    who.textContent = entry.artist || "Artist";
    var song = document.createElement("p");
    song.className = "nv-song";
    song.textContent = entry.song || "Untitled";
    var media = mediaBlock(entry, index);

    var votes = document.createElement("div");
    votes.className = "nv-votes";
    var gasBtn = document.createElement("button");
    gasBtn.type = "button";
    gasBtn.className = "nv-btn nv-gas";
    gasBtn.setAttribute("aria-label", "Vote GAS");
    gasBtn.innerHTML = '<img class="nv-can-img" src="assets/chrome-stamp/vote-gas.png" alt="" width="126" height="100"><span class="nv-count">0</span>';
    var trashBtn = document.createElement("button");
    trashBtn.type = "button";
    trashBtn.className = "nv-btn nv-trash";
    trashBtn.setAttribute("aria-label", "Vote TRASH");
    trashBtn.innerHTML = '<img class="nv-can-img" src="assets/chrome-stamp/vote-trash.png" alt="" width="128" height="90"><span class="nv-count">0</span>';
    votes.appendChild(gasBtn);
    votes.appendChild(trashBtn);

    var meter = document.createElement("div");
    meter.className = "nv-meter";
    var progress = document.createElement("div");
    progress.className = "nv-progress";
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(threshold));
    progress.setAttribute("aria-valuenow", "0");
    var fill = document.createElement("i");
    progress.appendChild(fill);
    var label = document.createElement("p");
    label.className = "nv-progress-label";
    label.textContent = "0 / " + threshold + " GAS to make the show";
    var counts = document.createElement("p");
    counts.className = "nv-live-counts";
    counts.innerHTML = "<span>GAS <b>0</b></span><span>TRASH <b>0</b></span>";
    meter.appendChild(progress);
    meter.appendChild(label);
    meter.appendChild(counts);

    var status = document.createElement("p");
    status.className = "nv-status";

    root.appendChild(top);
    root.appendChild(who);
    root.appendChild(song);
    root.appendChild(media);
    root.appendChild(votes);
    root.appendChild(meter);
    root.appendChild(status);

    var card = {
      entry: entry,
      root: root,
      badge: badge,
      gasBtn: gasBtn,
      trashBtn: trashBtn,
      gasN: gasBtn.querySelector(".nv-count"),
      trashN: trashBtn.querySelector(".nv-count"),
      progress: progress,
      fill: fill,
      label: label,
      status: status,
      gas: 0,
      trash: 0,
      busy: false,
      error: ""
    };
    gasBtn.addEventListener("click", function () { vote(card, "gas"); });
    trashBtn.addEventListener("click", function () { vote(card, "trash"); });
    paint(card);
    return card;
  }

  function refreshAll() {
    cards.reduce(function (chain, card) {
      return chain.then(function () {
        return refreshCard(card).then(function () {
          return new Promise(function (resolve) { setTimeout(resolve, 180); });
        });
      });
    }, Promise.resolve());
  }

  var list = newestFirst(queue.submissions || []).slice(0, Number(queue.maxCards) || 6);
  if (!list.length) {
    grid.innerHTML = '<p class="nv-empty">No submissions in the queue yet. Add one in submissions.js.</p>';
    return;
  }
  list.forEach(function (entry, index) {
    var card = buildCard(entry, index);
    cards.push(card);
    grid.appendChild(card.root);
  });

  loadYouTubeApi().then(function () {
    grid.querySelectorAll("iframe.nv-video").forEach(bindYouTube);
  });

  refreshAll();
  setInterval(function () {
    if (document.hidden) return;
    refreshAll();
  }, POLL_MS);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) refreshAll();
  });
  window.GOT_NOW_VOTING = { refresh: refreshAll, cards: cards, threshold: threshold };
})();
