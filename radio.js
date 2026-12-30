/* TrunkBang Sessions Radio — shuffle player + engagement gate.
   Playlist lives in radio-playlist.js (window.GOT_RADIO_PLAYLIST).

   Gate: artist cards / rest of the site stay blurred + inert until the
   visitor likes or comments on the track that's playing. One-time per
   device (localStorage "got-radio-gate-v1").
   Likes are real counts on the same Abacus counter the votes use
   (key "radio-like-<track id>", read /get, +1 /hit).
   Comments have NO backend yet: they are stored only in this browser's
   localStorage ("got-radio-comments-v1") and are not visible to Jovaun
   until a backend (Firebase/Supabase) is wired up. */
(function () {
  "use strict";
  var playlist = (window.GOT_RADIO_PLAYLIST || []).filter(function (t) { return t && t.src; });
  var section = document.getElementById("radio");
  if (!section || !playlist.length) return;

  var $ = function (id) { return document.getElementById(id); };
  var screen = $("radio-screen");
  var songEl = $("radio-song");
  var artistEl = $("radio-artist");
  var playBtn = $("radio-play");
  var nextBtn = $("radio-next");
  var tapBtn = $("radio-tap");
  var likeBtn = $("radio-like");
  var likeCount = $("radio-like-count");
  var commentForm = $("radio-comment-form");
  var commentInput = $("radio-comment-input");
  var gatePrompt = $("radio-gate-prompt");
  var cardAudio = document.getElementById("audio"); // artist-card player

  var GATE_KEY = "got-radio-gate-v1";
  var COMMENTS_KEY = "got-radio-comments-v1";

  var audio = new Audio();
  audio.preload = "auto";
  var videoEl = null;
  var current = -1;
  var started = false;   // visitor has tapped/clicked (sound allowed)
  var playing = false;
  var failStreak = 0;

  function loadGate() {
    try { return JSON.parse(localStorage.getItem(GATE_KEY)) || {}; }
    catch (err) { return {}; }
  }
  function saveGate(data) {
    try { localStorage.setItem(GATE_KEY, JSON.stringify(data)); } catch (err) { /* private mode */ }
  }
  function isUnlocked() { return !!loadGate().unlocked; }

  /* ---------- engagement gate ---------- */
  function lockedElements() {
    /* Only page content BELOW the radio gets blurred. Fixed overlays
       (paywall sheet, count popup, lightbox, toast) are also siblings
       after #radio in the DOM — blurring/inerting them made any modal
       open as one big blur over the whole viewport (Dec 15 screenshot),
       with no way to tap Close. Never gate them, the nav, hero, or radio. */
    var els = [];
    var node = section.nextElementSibling;
    while (node) {
      var tag = node.tagName;
      var isOverlay = node.classList && (
        node.classList.contains("sheet") ||
        node.classList.contains("count-pop") ||
        node.classList.contains("lightbox") ||
        node.classList.contains("toast") ||
        node.classList.contains("broadcast-open"));
      var gated = node.id === "tape-deck" || node.id === "show" || (node.classList && node.classList.contains("layout"));
      if (tag !== "SCRIPT" && tag !== "AUDIO" && !isOverlay && gated) els.push(node);
      node = node.nextElementSibling;
    }
    return els;
  }
  function applyGate() {
    var locked = !isUnlocked();
    document.body.classList.toggle("gate-locked", locked);
    lockedElements().forEach(function (el) {
      el.classList.toggle("gate-blur", locked);
      if (locked) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    });
    if (gatePrompt) {
      gatePrompt.textContent = locked
        ? "Like or comment on the track to unlock the artist cards 🔥"
        : "Artist cards unlocked 🔥";
    }
  }
  function unlock(via) {
    var data = loadGate();
    if (!data.unlocked) {
      data.unlocked = true;
      data.via = via;
      data.at = Date.now();
      saveGate(data);
    }
    applyGate();
  }

  /* ---------- likes (Abacus, same pattern as votes) ---------- */
  function likeKey(track) { return encodeURIComponent("radio-like-" + track.id); }
  function paintLike(track, count) {
    var liked = !!(loadGate().liked || {})[track.id];
    likeBtn.classList.toggle("liked", liked);
    likeBtn.setAttribute("aria-pressed", liked ? "true" : "false");
    likeBtn.firstChild.textContent = liked ? "❤️ Liked " : "🤍 Like ";
    if (typeof count === "number") likeCount.textContent = count.toLocaleString();
  }
  function refreshLikes(track) {
    paintLike(track);
    fetch("https://abacus.jasoncameron.dev/get/" + likeKey(track) + "/likes")
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && playlist[current] === track) paintLike(track, Number(data.value) || 0);
      })
      .catch(function () { /* count just stays blank */ });
  }
  likeBtn.addEventListener("click", function () {
    var track = playlist[current];
    if (!track) return;
    var data = loadGate();
    data.liked = data.liked || {};
    if (!data.liked[track.id]) {
      data.liked[track.id] = true;
      saveGate(data);
      fetch("https://abacus.jasoncameron.dev/hit/" + likeKey(track) + "/likes")
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data2) {
          if (data2 && playlist[current] === track) paintLike(track, Number(data2.value) || 0);
        })
        .catch(function () { /* like still counts on this device */ });
    }
    paintLike(track);
    unlock("like");
  });

  /* ---------- comments (local only, no backend yet) ---------- */
  commentForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = commentInput.value.trim();
    if (!text) return;
    var track = playlist[current];
    try {
      var comments = JSON.parse(localStorage.getItem(COMMENTS_KEY)) || [];
      comments.push({ trackId: track ? track.id : "", text: text.slice(0, 500), at: Date.now() });
      localStorage.setItem(COMMENTS_KEY, JSON.stringify(comments));
    } catch (err) { /* private mode */ }
    commentInput.value = "";
    commentInput.placeholder = "Comment posted 🔥 Drop another one";
    unlock("comment");
  });

  /* ---------- shuffle player ---------- */
  function isEmbed(track) { return track.type === "spotify" || track.type === "youtube"; }
  function pickNext() {
    if (playlist.length === 1) return 0;
    var next = current;
    while (next === current) next = Math.floor(Math.random() * playlist.length);
    return next;
  }
  // Jovaun's call: radio opens on a RANDOM track every load.
  // Any song can open, John2tact included.
  function pickFirst() {
    // Embeds can't autoplay with sound, so open on a random
    // audio/video track. Any song can open.
    var playable = playlist
      .map(function (t, i) { return i; })
      .filter(function (i) { return !isEmbed(playlist[i]); });
    var pool = playable.length ? playable : playlist.map(function (t, i) { return i; });
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function paintPlay() {
    var track = playlist[current];
    if (track && isEmbed(track)) {
      playBtn.textContent = "▶ Press play in the player";
      playBtn.disabled = true;
    } else {
      playBtn.disabled = false;
      playBtn.textContent = playing ? "⏸ Pause" : "▶ Play";
    }
  }

  function render(track) {
    songEl.textContent = track.title;
    artistEl.textContent = track.artist + " · on shuffle 🔀";
    screen.innerHTML = "";
    videoEl = null;
    if (track.type === "video") {
      videoEl = document.createElement("video");
      videoEl.className = "radio-media";
      videoEl.src = track.src;
      videoEl.poster = track.cover || "";
      videoEl.playsInline = true;
      videoEl.muted = !started; // muted autoplay until first tap
      videoEl.addEventListener("ended", function () { go(pickNext(), true); });
      videoEl.addEventListener("error", onMediaError);
      screen.appendChild(videoEl);
    } else if (isEmbed(track)) {
      var frame = document.createElement("iframe");
      frame.className = "radio-media";
      frame.src = track.src + (track.type === "youtube" && started ? "?autoplay=1" : "");
      frame.title = track.artist + " — " + track.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture";
      frame.allowFullscreen = true;
      frame.loading = "lazy";
      screen.appendChild(frame);
    } else {
      var img = document.createElement("img");
      img.className = "radio-media";
      img.src = track.cover || "assets/brand/square-fire-text.jpg";
      img.alt = track.artist + " — " + track.title + " cover";
      screen.appendChild(img);
      audio.src = track.src;
    }
    refreshLikes(track);
    paintPlay();
  }

  function play() {
    var track = playlist[current];
    if (!track || isEmbed(track)) { paintPlay(); return; }
    if (cardAudio && !cardAudio.paused) cardAudio.pause(); // one song at a time
    var el = track.type === "video" ? videoEl : audio;
    if (!el) return;
    if (track.type === "video") el.muted = !started;
    var attempt = el.play();
    if (attempt && attempt.then) {
      attempt.then(function () {
        playing = true;
        failStreak = 0;
        if (started) tapBtn.hidden = true;
        paintPlay();
      }).catch(function () {
        playing = false;
        if (!started) tapBtn.hidden = false;
        paintPlay();
      });
    }
  }
  function pause() {
    audio.pause();
    if (videoEl) videoEl.pause();
    playing = false;
    paintPlay();
  }
  function onMediaError() {
    failStreak += 1;
    if (failStreak >= playlist.length) { pause(); return; }
    go(pickNext(), started);
  }
  audio.addEventListener("ended", function () { go(pickNext(), true); });
  audio.addEventListener("error", onMediaError);
  if (cardAudio) {
    cardAudio.addEventListener("play", function () { if (playing) pause(); });
  }

  function go(index, autoplay) {
    pause();
    current = index;
    render(playlist[current]);
    if (autoplay) play();
  }

  playBtn.addEventListener("click", function () {
    started = true;
    tapBtn.hidden = true;
    if (playing) pause();
    else play();
  });
  nextBtn.addEventListener("click", function () {
    started = true;
    tapBtn.hidden = true;
    go(pickNext(), true);
  });
  tapBtn.addEventListener("click", function () {
    started = true;
    tapBtn.hidden = true;
    play();
  });

  // Browsers block sound before interaction: start on the first
  // tap/click/keypress anywhere. Taps on the radio's own controls
  // are handled by those controls, so don't double-fire here.
  function firstGesture(event) {
    document.removeEventListener("pointerdown", firstGesture, true);
    document.removeEventListener("keydown", firstGesture, true);
    started = true;
    tapBtn.hidden = true;
    var t = event.target;
    if (t && t.closest && t.closest("#radio-play, #radio-next, #radio-like, #radio-comment-form")) return;
    if (!playing) play();
  }
  document.addEventListener("pointerdown", firstGesture, true);
  document.addEventListener("keydown", firstGesture, true);

  applyGate();
  current = pickFirst();
  render(playlist[current]);
  play(); // muted video autoplay if possible; audio waits for first tap
})();
